// The two non-ember optical events: the pressure sphere and the smoke it leaves.

import * as THREE from 'three';
import { mulberry32 } from './shells.js';

export const SHOCK_START = 0.07;
export const SHOCK_END = 0.95;

export function shockRadius(t) {
  const s = Math.max(0, t - SHOCK_START);
  return 2.0 + 120.0 * Math.pow(s, 0.82);
}

export function shockStrength(t) {
  if (t < SHOCK_START || t > SHOCK_END) return 0;
  const k = (t - SHOCK_START) / (SHOCK_END - SHOCK_START);
  return Math.min(1, k * 14) * Math.pow(1 - k, 1.5);
}

export function flashStrength(t) {
  if (t < 0) return 0;
  return 11.0 * Math.exp(-t / 0.04) + 0.35 * Math.exp(-t / 0.2);
}

const SHOCK_VERT = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const SHOCK_FRAG = /* glsl */ `
  uniform vec3 uOrigin;
  uniform float uRadius;
  uniform float uStrength;
  varying vec3 vWorld;

  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                   mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                   mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }

  void main() {
    vec3 view = normalize(vWorld - cameraPosition);
    vec3 nrm = normalize(vWorld - uOrigin);
    float rim = pow(1.0 - abs(dot(nrm, view)), 2.2);
    // World-space noise: as the membrane grows its cells shrink on screen,
    // which is what reads as the wall racing away from the seat.
    vec3 q = vWorld * 0.11;
    float n = noise(q) * 0.65 + noise(q * 2.7) * 0.35;
    float filament = pow(1.0 - abs(2.0 * n - 1.0), 9.0);

    // A hard pressure ring sweeping outward in angle from the break point.
    vec3 toBreak = normalize(uOrigin - cameraPosition);
    float ang = acos(clamp(dot(view, toBreak), -1.0, 1.0));
    float front = atan(uRadius * 0.55, length(uOrigin - cameraPosition)) * 1.5 - 0.35;
    float ring = exp(-pow((ang - front) * 34.0, 2.0)) + 0.3 * exp(-pow((ang - front * 0.82) * 60.0, 2.0));

    vec3 cool = vec3(0.45, 0.62, 1.0);
    vec3 warm = vec3(1.0, 0.72, 0.42);
    vec3 col = mix(warm, cool, smoothstep(8.0, 70.0, uRadius));
    float a = (0.008 + filament * 0.085 + rim * 0.16) * uStrength;
    vec3 rgb = col * a + vec3(1.0, 0.88, 0.7) * ring * uStrength * 0.75;
    gl_FragColor = vec4(rgb, 1.0);
  }
`;

export class ShockSphere {
  constructor(scene) {
    this.uniforms = {
      uOrigin: { value: new THREE.Vector3() },
      uRadius: { value: 1 },
      uStrength: { value: 0 },
    };
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 64),
      new THREE.ShaderMaterial({
        vertexShader: SHOCK_VERT,
        fragmentShader: SHOCK_FRAG,
        uniforms: this.uniforms,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
  }

  update(t, origin) {
    const s = shockStrength(t);
    this.mesh.visible = s > 0;
    if (!this.mesh.visible) return;
    const r = shockRadius(t);
    this.mesh.position.copy(origin);
    this.mesh.scale.setScalar(r);
    this.uniforms.uOrigin.value.copy(origin);
    this.uniforms.uRadius.value = r;
    this.uniforms.uStrength.value = s;
  }
}

function puffTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  const rand = mulberry32(91);
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.pow(rand(), 0.7) * size * 0.3;
    const x = size / 2 + Math.cos(a) * d;
    const y = size / 2 + Math.sin(a) * d;
    const r = size * (0.06 + rand() * 0.13);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.13)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return new THREE.CanvasTexture(canvas);
}

export class Smoke {
  constructor(scene) {
    const map = puffTexture();
    const rand = mulberry32(17);
    this.puffs = [];
    for (let i = 0; i < 16; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          rotation: rand() * 6.28,
        }),
      );
      const theta = rand() * Math.PI * 2;
      const y = rand() * 2 - 1;
      const r = Math.sqrt(1 - y * y);
      sprite.userData = {
        dir: new THREE.Vector3(r * Math.cos(theta), y * 0.5, r * Math.sin(theta)),
        reach: 12 + rand() * 14,
        size: 5 + rand() * 8,
      };
      sprite.renderOrder = 4;
      this.puffs.push(sprite);
      scene.add(sprite);
    }
    this.tint = new THREE.Color();
  }

  update(t, origin, glow) {
    const born = Math.max(0, t);
    const spread = 1 - Math.exp(-born * 2.2);
    const fade = Math.exp(-born / 7);
    for (const p of this.puffs) {
      const { dir, reach, size } = p.userData;
      p.visible = t > SHOCK_START;
      p.position.copy(dir).multiplyScalar(reach * spread).add(origin);
      p.position.y -= born * 0.35;
      p.position.x += born * 0.5;
      p.scale.setScalar(size * (0.4 + spread) + born * 0.8);
      this.tint.copy(glow).multiplyScalar(0.0022 * fade);
      this.tint.r += 0.0008 * fade;
      this.tint.g += 0.0008 * fade;
      this.tint.b += 0.0014 * fade;
      p.material.color.copy(this.tint);
    }
  }
}
