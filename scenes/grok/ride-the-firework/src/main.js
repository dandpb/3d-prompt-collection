import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SHELLS, SHELL_ORDER, IGNITE } from './shells.js';
import { EmberPool } from './embers.js';
import { ShockSphere, Smoke, flashStrength, shockRadius, shockStrength } from './beats.js';
import { City, makeSky } from './city.js';
import { Mortar, ridePose, BURST_AT, APEX_Y } from './ride.js';

const FOV = 74;
const NECK = 2.6;

const params = new URLSearchParams(location.search);
const frozenAt = params.has('t') ? Number(params.get('t')) : null;

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: frozenAt !== null,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.05, 2400);
camera.rotation.order = 'YXZ';

makeSky(scene);
scene.fog = new THREE.FogExp2(0x03050f, 0.0018);
const city = new City(scene);
const pool = new EmberPool(scene);
const shock = new ShockSphere(scene);
const smoke = new Smoke(scene);
const mortar = new Mortar(scene);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.38,
  0.28,
  0.78,
);
composer.addPass(bloomPass);
const grade = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    uFlash: { value: 0 },
    uFlashPos: { value: new THREE.Vector2(0.5, 0.5) },
    uAspect: { value: 1 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uFlash;
    uniform vec2 uFlashPos;
    uniform float uAspect;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 d = (vUv - uFlashPos) * vec2(uAspect, 1.0);
      c += vec3(1.0, 0.78, 0.42) * uFlash * (0.22 + 0.7 * exp(-dot(d, d) * 2.5));
      float m = max(max(c.r, c.g), max(c.b, 1e-5));
      float mapped = 1.0 - exp(-m * 1.15);
      vec3 hue = c * (mapped / m);
      vec3 col = mix(hue, vec3(mapped), smoothstep(1.6, 9.0, m) * 0.75);
      col = col * col / (col + 0.004);
      col *= 1.0 - 0.28 * smoothstep(0.35, 1.1, length(vUv - 0.5));
      col = mix(col * 12.92, 1.055 * pow(col, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
      float n = fract(sin(dot(vUv * (1.0 + fract(uTime)), vec2(12.9898, 78.233))) * 43758.5453);
      gl_FragColor = vec4(col + (n - 0.5) / 255.0, 1.0);
    }
  `,
});
composer.addPass(grade);

const state = {
  mode: SHELLS[params.get('shell')] ? params.get('shell') : 'auto',
  autoIndex: 0,
  dilation: Number(params.get('dilation') ?? 1),
  simTime: 0,
  cycleStart: 0,
  bursts: 0,
  active: 0,
  burstStart: [-100, -100],
  burstName: ['willow', 'willow'],
  armed: false,
};

const look = {
  yaw: 0,
  pitch: 0,
  targetYaw: 0,
  targetPitch: 0,
  vYaw: 0,
  vPitch: 0,
  touched: params.has('pitch') || params.has('yaw'),
};

function shellForCycle(index) {
  if (state.mode !== 'auto') return state.mode;
  return SHELL_ORDER[index % SHELL_ORDER.length];
}

function cycleLength(name) {
  return BURST_AT + SHELLS[name].duration;
}

function burst(name) {
  const slot = state.bursts % 2;
  const origin = new THREE.Vector3(0, APEX_Y, 0);
  pool.slots[slot].load(name, 1000 + state.bursts * 7, origin);
  state.burstStart[slot] = state.simTime;
  state.burstName[slot] = name;
  state.active = slot;
  state.bursts++;
  state.armed = true;
  syncButtons();
}

const glow = new THREE.Color();
const tmpColor = new THREE.Color();
const projected = new THREE.Vector3();
const GLOW = {
  willow: new THREE.Color(1.0, 0.55, 0.16),
  chrysanthemum: new THREE.Color(0.55, 0.5, 0.7),
  ring: new THREE.Color(0.9, 0.62, 0.36),
};

function burstLight() {
  glow.setRGB(0, 0, 0);
  for (let i = 0; i < 2; i++) {
    const t = state.simTime - state.burstStart[i];
    if (t < 0 || t > 14) continue;
    const embers = t > IGNITE ? 0.95 * Math.exp(-(t - IGNITE) / 2.4) * Math.min(1, (t - IGNITE) * 5) : 0;
    const pop = 3.1 * Math.exp(-t / 0.12) + 0.75 * Math.exp(-t / 0.7);
    tmpColor.copy(GLOW[state.burstName[i]]).multiplyScalar(embers + pop);
    glow.add(tmpColor);
  }
  return glow;
}

function placeCamera(cycleTime, burstAge, name) {
  const duration = SHELLS[name].duration;
  const fall = 2.4 * THREE.MathUtils.smoothstep(burstAge, 3, 8)
    * (1 - THREE.MathUtils.smoothstep(burstAge, duration - 1.6, duration));
  const pose = ridePose(cycleTime, Math.max(0, burstAge), fall);
  const yaw = pose.yaw + look.yaw;
  // Bloom look is the shell's own seat: willow slightly down through the curtain,
  // ring up into the halo. Free-look adds on top of that seat.
  const seated = burstAge >= 0 ? SHELLS[name].viewPitch : pose.pitch;
  const pitch = THREE.MathUtils.clamp(seated + look.pitch, -1.45, 1.45);
  camera.rotation.set(pitch, yaw, pose.roll);
  const fwdX = -Math.sin(yaw) * Math.cos(pitch);
  const fwdY = Math.sin(pitch);
  const fwdZ = -Math.cos(yaw) * Math.cos(pitch);
  const neck = pose.inTube ? 0 : NECK;
  camera.position.set(pose.x - fwdX * neck, pose.y - fwdY * neck, pose.z - fwdZ * neck);
  if (pose.inTube) camera.position.y = pose.y;
  if (burstAge > 0.1 && burstAge < 1.6) {
    camera.position.y += Math.exp(-(burstAge - 0.1) * 4) * Math.sin((burstAge - 0.1) * 26) * 0.28;
  }
  camera.updateMatrixWorld();
  return pose;
}

function renderScene() {
  const name = state.burstName[state.active] || shellForCycle(state.autoIndex);
  const cycleTime = state.simTime - state.cycleStart;
  const burstAge = state.armed ? state.simTime - state.burstStart[state.active] : -1;
  const pose = placeCamera(cycleTime, burstAge, name);
  pool.slots.forEach((slot, i) => slot.setTime(state.simTime - state.burstStart[i]));
  const origin = state.armed
    ? pool.slots[state.active].uniforms.uOrigin.value
    : new THREE.Vector3(0, APEX_Y, 0);
  const light = burstLight();
  const t = Math.max(0, burstAge);
  shock.update(state.armed ? t : -1, origin);
  smoke.update(state.armed ? t : -1, origin, light);
  mortar.update(cycleTime, light.r + light.g);
  const height = renderer.domElement.height;
  pool.pixScale.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / height;
  city.update(state.simTime, height, light, origin, shockRadius(t), shockStrength(t));
  grade.uniforms.uFlash.value = state.armed ? flashStrength(t) * 0.86 : 0;
  projected.copy(origin).project(camera);
  if (projected.z < 1) grade.uniforms.uFlashPos.value.set(projected.x * 0.5 + 0.5, projected.y * 0.5 + 0.5);
  else grade.uniforms.uFlashPos.value.set(0.5, 0.5);
  grade.uniforms.uAspect.value = camera.aspect;
  grade.uniforms.uTime.value = state.simTime;
  composer.render();
  return pose;
}

function damp(dt) {
  const w = 14;
  const e = Math.exp(-w * dt);
  for (const [pos, target, vel] of [['yaw', 'targetYaw', 'vYaw'], ['pitch', 'targetPitch', 'vPitch']]) {
    const x = look[pos] - look[target];
    const temp = (look[vel] + w * x) * dt;
    look[vel] = (look[vel] - w * temp) * e;
    look[pos] = look[target] + (x + temp) * e;
  }
}

const hud = {
  live: document.getElementById('live'),
  phase: document.getElementById('phase'),
};

function liveEmbers() {
  return pool.slots[0].alive() + pool.slots[1].alive();
}

let lastPose = { phase: 'tube' };

function updateHud() {
  hud.live.textContent = liveEmbers().toLocaleString('en-US');
  hud.phase.textContent = lastPose.phase;
}

function advance(dt) {
  state.simTime += dt * state.dilation;
  const name = shellForCycle(state.autoIndex);
  const cycleTime = state.simTime - state.cycleStart;
  if (!state.armed && cycleTime >= BURST_AT) burst(name);
  if (state.armed && cycleTime >= cycleLength(name)) {
    state.cycleStart = state.simTime;
    state.armed = false;
    state.autoIndex++;
    look.touched = false;
    look.targetYaw = 0;
    look.targetPitch = 0;
  }
}

let last = null;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = last === null ? 0 : (now - last) / 1000;
  last = now;
  const dt = Math.min(raw, 1 / 20);
  damp(dt);
  advance(dt);
  lastPose = renderScene();
  updateHud();
}

function syncButtons() {
  for (const b of document.querySelectorAll('[data-shell]')) {
    b.classList.toggle('on', b.dataset.shell === state.mode);
  }
}

for (const b of document.querySelectorAll('[data-shell]')) {
  b.addEventListener('click', () => {
    state.mode = b.dataset.shell;
    syncButtons();
  });
}

const slider = document.getElementById('dilation');
const readout = document.getElementById('dilationOut');
function setDilationFromSlider() {
  state.dilation = Math.pow(0.04, Number(slider.value));
  readout.textContent = `${state.dilation.toFixed(2)}×`;
}
slider.value = String(Math.log(Math.max(state.dilation, 0.04)) / Math.log(0.04));
slider.addEventListener('input', setDilationFromSlider);
setDilationFromSlider();

const panel = document.getElementById('panel');
const togglePhoto = () => panel.classList.toggle('hidden');
document.getElementById('photo').addEventListener('click', togglePhoto);
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyH') togglePhoto();
});
if (params.get('hud') === '0') togglePhoto();

let drag = null;
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const k = 2.4 / window.innerHeight;
  look.targetYaw += (e.clientX - drag.x) * k;
  look.targetPitch = THREE.MathUtils.clamp(look.targetPitch + (e.clientY - drag.y) * k, -1.2, 1.2);
  look.touched = true;
  drag = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('pointercancel', () => { drag = null; });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  if (frozenAt !== null) renderScene();
});

function resetRide() {
  state.simTime = 0;
  state.cycleStart = 0;
  state.bursts = 0;
  state.armed = false;
  state.autoIndex = 0;
  state.burstStart = [-100, -100];
  pool.slots.forEach((slot) => slot.setTime(-1));
}

function seek(t, yawDeg, pitchDeg) {
  if (t < state.simTime) resetRide();
  const saved = state.dilation;
  state.dilation = 1;
  const step = 1 / 60;
  while (state.simTime < t) advance(Math.min(step, t - state.simTime));
  state.dilation = saved;
  if (yawDeg !== undefined) look.yaw = look.targetYaw = THREE.MathUtils.degToRad(yawDeg);
  if (pitchDeg !== undefined) look.pitch = look.targetPitch = THREE.MathUtils.degToRad(pitchDeg);
  lastPose = renderScene();
  updateHud();
}

syncButtons();
if (params.has('yaw')) look.yaw = look.targetYaw = THREE.MathUtils.degToRad(Number(params.get('yaw')));
if (params.has('pitch')) look.pitch = look.targetPitch = THREE.MathUtils.degToRad(Number(params.get('pitch')));

function lockShell(name) {
  if (SHELLS[name]) state.mode = name;
  syncButtons();
}

window.__ride = {
  seek,
  lockShell,
  ready: () => window.__ready === true,
  stats: () => ({
    live: liveEmbers(),
    phase: lastPose.phase,
    shell: state.burstName[state.active],
    time: state.simTime,
  }),
  burstAt: BURST_AT,
};

if (frozenAt !== null) seek(frozenAt);
else requestAnimationFrame(frame);
window.__ready = true;
