// The ride: mortar, climb, apex, then the burst seat. Camera motion is a
// function of cycle time so a proof can seek any moment.

import * as THREE from 'three';

export const GROUND_Y = -78;
export const APEX_Y = 8;
export const TUBE_HOLD = 1.15;
export const LAUNCH = 0.42;
export const CLIMB = 3.0;
export const HUSH = 0.48;
export const BURST_AT = TUBE_HOLD + LAUNCH + CLIMB + HUSH;

const TUBE_Y = GROUND_Y + 1.35;

function smoother(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function ridePose(cycleTime, burstAge, fall) {
  const pose = {
    x: 0,
    y: TUBE_Y,
    z: 0,
    yaw: 0,
    pitch: 1.15,
    roll: 0,
    inTube: cycleTime < TUBE_HOLD + LAUNCH + 0.35,
    phase: 'tube',
  };

  if (cycleTime < TUBE_HOLD) {
    pose.pitch = 0.58;
    pose.roll = Math.sin(cycleTime * 9) * 0.008;
    return pose;
  }

  const launched = cycleTime - TUBE_HOLD;
  if (launched < LAUNCH) {
    const u = launched / LAUNCH;
    pose.phase = 'launch';
    pose.y = TUBE_Y + smoother(u) * 7;
    pose.pitch = 1.22 - u * 0.25;
    pose.roll = Math.sin(u * 18) * 0.03;
    return pose;
  }

  const climbed = launched - LAUNCH;
  if (climbed < CLIMB) {
    const u = climbed / CLIMB;
    const ease = smoother(u);
    pose.phase = 'climb';
    pose.y = TUBE_Y + 7 + ease * (APEX_Y - (TUBE_Y + 7));
    pose.yaw = ease * 0.55;
    pose.pitch = 0.55 - ease * 0.85;
    pose.roll = Math.sin(cycleTime * 1.7) * 0.025;
    pose.x = Math.sin(cycleTime * 0.7) * 0.4;
    return pose;
  }

  const hushed = climbed - CLIMB;
  if (hushed < HUSH) {
    const u = hushed / HUSH;
    pose.phase = 'apex';
    pose.y = APEX_Y + Math.sin(u * Math.PI) * 0.6;
    pose.yaw = 0.55;
    pose.pitch = -0.28;
    return pose;
  }

  pose.phase = burstAge < 0.08 ? 'flash' : burstAge < 0.38 ? 'shock' : 'bloom';
  pose.y = APEX_Y - fall;
  pose.yaw = 0.15;
  pose.pitch = -0.12;
  pose.x = Math.sin(cycleTime * 0.43) * 0.35;
  pose.roll = Math.sin(cycleTime * 0.31) * 0.02;
  return pose;
}

export class Mortar {
  constructor(scene) {
    this.group = new THREE.Group();
    this.steel = new THREE.MeshStandardMaterial({
      color: 0x1c2228,
      roughness: 0.42,
      metalness: 0.78,
      side: THREE.BackSide,
      emissive: 0x3a2818,
      emissiveIntensity: 0.72,
    });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 4.2, 28, 1, true), this.steel);
    tube.position.y = 1.5;
    this.lipGlow = new THREE.Mesh(
      new THREE.TorusGeometry(1.62, 0.09, 8, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffc890,
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.lipGlow.rotation.x = Math.PI / 2;
    this.lipGlow.position.y = 3.45;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(1.55, 28),
      new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.9, metalness: 0.2 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.55;
    this.fuse = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffb24a }),
    );
    this.fuse.position.set(0.15, 1.55, -1.15);
    this.fuse.scale.setScalar(1.65);
    this.fuseGlow = new THREE.PointLight(0xffb15a, 3.2, 6, 2);
    this.fuseGlow.position.copy(this.fuse.position);
    this.fire = new THREE.Mesh(
      new THREE.CircleGeometry(1.2, 20),
      new THREE.MeshBasicMaterial({
        color: 0xffc878,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.fire.rotation.x = -Math.PI / 2;
    this.fire.position.y = -0.5;
    this.group.add(tube, floor, this.lipGlow, this.fuse, this.fuseGlow, this.fire);
    this.group.position.set(0, GROUND_Y, 0);
    scene.add(this.group);

    const hemi = new THREE.HemisphereLight(0x8a90a8, 0x3a2414, 1.1);
    scene.add(hemi);
    this.launchLight = new THREE.PointLight(0xffc078, 0, 18, 2);
    this.launchLight.position.set(0, GROUND_Y + 0.4, 0);
    scene.add(this.launchLight);
  }

  update(cycleTime, glow) {
    const fusePulse = 0.55 + 0.45 * Math.sin(cycleTime * 14);
    this.fuse.material.color.setRGB(1, 0.55 * fusePulse, 0.12 * fusePulse);
    this.steel.emissiveIntensity = 0.62 + fusePulse * 0.38;
    const inTube = cycleTime < 1.05;
    this.lipGlow.material.opacity = inTube ? 0.28 + fusePulse * 0.22 + glow * 0.08 : 0.12 + glow * 0.06;
    const launching = cycleTime > TUBE_HOLD && cycleTime < TUBE_HOLD + LAUNCH + 0.5;
    const u = launching ? Math.min(1, (cycleTime - TUBE_HOLD) / 0.18) : 0;
    this.fire.material.opacity = launching ? 0.85 * (1 - Math.max(0, cycleTime - TUBE_HOLD - LAUNCH) / 0.5) : 0;
    this.launchLight.intensity = launching ? 14 * u : 2.4 + glow * 0.4;
    this.group.visible = cycleTime < BURST_AT + 0.2;
  }
}
