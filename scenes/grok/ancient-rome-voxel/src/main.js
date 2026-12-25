import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { VoxelBatch } from "./voxelBatch.js";
import { buildWorld } from "./world.js";

const state = {
  flyover: false,
  tod: 0,
  center: new THREE.Vector3(),
};

let ready = false;
let frameCount = 0;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc9e4f8);
scene.fog = new THREE.Fog(0xc9e4f8, 220, 420);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.4, 520);
camera.position.set(120, 88, 130);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = false;
controls.screenSpacePanning = true;
controls.mouseButtons = {
  LEFT: THREE.MOUSE.ROTATE,
  MIDDLE: THREE.MOUSE.DOLLY,
  RIGHT: THREE.MOUSE.PAN,
};
controls.minDistance = 18;
controls.maxDistance = 240;
controls.maxPolarAngle = Math.PI * 0.48;

const hemi = new THREE.HemisphereLight(0xfff1d6, 0x9c7b4a, 0.55);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff0cc, 1.35);
sun.position.set(140, 42, -55);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -120;
sun.shadow.camera.right = 120;
sun.shadow.camera.top = 120;
sun.shadow.camera.bottom = -120;
scene.add(sun);
scene.add(sun.target);

const batch = new VoxelBatch();
const worldRoot = new THREE.Group();
scene.add(worldRoot);

const worldMeta = buildWorld(batch);
batch.build(worldRoot);
state.center.set(worldMeta.center[0], worldMeta.center[1] + 12, worldMeta.center[2]);
controls.target.copy(state.center);
sun.target.position.copy(state.center);

function applyLighting() {
  const t = state.tod;
  if (t === 0) {
    scene.background.setHex(0xc9e4f8);
    scene.fog.color.setHex(0xc9e4f8);
    sun.color.setHex(0xfff0cc);
    sun.intensity = 1.35;
    sun.position.set(140, 42, -55);
    hemi.intensity = 0.5;
  } else {
    scene.background.setHex(0xf6a86a);
    scene.fog.color.setHex(0xf6a86a);
    sun.color.setHex(0xffc090);
    sun.intensity = 1.05;
    sun.position.set(-60, 70, 100);
    hemi.intensity = 0.42;
  }
}

const presets = {
  wide() {
    const c = worldMeta.center;
    camera.position.set(c[0] + 72, c[1] + 58, c[2] + 78);
    state.center.set(c[0] - 4, c[1] + 6, c[2] + 8);
    controls.target.copy(state.center);
    camera.fov = 50;
    camera.updateProjectionMatrix();
    controls.update();
  },
  colosseum() {
    camera.position.set(worldMeta.center[0] + 42, worldMeta.center[1] + 36, worldMeta.center[2] + 34);
    controls.target.set(worldMeta.center[0], worldMeta.center[1] + 14, worldMeta.center[2]);
    camera.fov = 42;
    camera.updateProjectionMatrix();
    controls.update();
  },
  forum() {
    const fx = worldMeta.center[0];
    const fz = worldMeta.center[2] - 34;
    camera.position.set(fx + 28, worldMeta.center[1] + 28, fz + 32);
    controls.target.set(fx, worldMeta.center[1] + 8, fz);
    camera.fov = 45;
    camera.updateProjectionMatrix();
    controls.update();
  },
  tiber() {
    camera.position.set(worldMeta.center[0] - 10, worldMeta.center[1] + 22, worldMeta.center[2] + 52);
    controls.target.set(worldMeta.center[0], worldMeta.center[1], worldMeta.center[2] + 32);
    camera.fov = 48;
    camera.updateProjectionMatrix();
    controls.update();
  },
};

function applyPreset(name) {
  const fn = presets[name] || presets.wide;
  fn();
  return name;
}

applyPreset("wide");

function recenter() {
  applyPreset("colosseum");
}

function animate(now = 0) {
  requestAnimationFrame(animate);
  frameCount++;
  if (state.flyover) {
    const a = now * 0.00012;
    const r = 130;
    camera.position.set(
      state.center.x + Math.cos(a) * r,
      state.center.y + 58 + Math.sin(a * 2) * 6,
      state.center.z + Math.sin(a) * r,
    );
    camera.lookAt(state.center);
  } else {
    controls.update();
  }
  renderer.render(scene, camera);
  if (!ready && frameCount > 3) ready = true;
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "r") recenter();
  if (k === "f") {
    state.flyover = !state.flyover;
    if (!state.flyover) applyPreset("wide");
  }
  if (k === "t") {
    state.tod = state.tod ? 0 : 1;
    applyLighting();
  }
});

animate();

window.__ancientRome = {
  ready: () => ready,
  frameCount: () => frameCount,
  goalReached: () => ready && batch.count > 4000,
  preset: applyPreset,
  recenter,
  voxelCount: () => batch.count,
  setFlyover(on) {
    state.flyover = !!on;
  },
  setTimeOfDay(mode) {
    state.tod = mode === "sunset" ? 1 : 0;
    applyLighting();
  },
  checksum() {
    return (batch.count * 31 + frameCount) >>> 0;
  },
};