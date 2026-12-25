// Analytic ember pool.
//
// Linear drag plus constant gravity has a closed form, so a star's position at any
// past time is a function, not a stored sample. Each ribbon vertex evaluates the
// star's position at its own emission time tau. Trails are therefore exact
// world-space curves at any time dilation, with no history buffer and no per-frame
// CPU work per star.

import * as THREE from 'three';
import { SHELLS, MAX_STARS, IGNITE, buildStars } from './shells.js';

const SEGMENTS = 30;

const COMMON = /* glsl */ `
  uniform float uTime;       // seconds since burst charge
  uniform float uDrag;
  uniform float uGravity;
  uniform float uSag;
  uniform float uPixScale;   // world units per pixel at distance 1
  uniform float uShell;
  uniform float uCore;
  uniform vec3 uOrigin;

  attribute vec3 aVel;
  attribute vec4 aInfo;      // life, trail seconds, width, gain
  attribute vec2 aSeed;      // random, group

  float hash(float n) { return fract(sin(n) * 43758.5453123); }
  vec3 hash3(float n) { return vec3(hash(n), hash(n + 17.13), hash(n + 41.7)) * 2.0 - 1.0; }

  float starDrag() { return uDrag * (0.93 + 0.14 * fract(aSeed.x * 7.31)); }

  // Stars light on a sphere wider than the camera's offset from the break, so the
  // first bloom frame surrounds the viewer. Launch speed drops to match, which
  // leaves the far end of every path where it was.
  vec3 starCore(float k) { return normalize(aVel) * min(uCore, 0.75 * length(aVel) / k); }

  vec3 starPos(float tau) {
    float k = starDrag();
    vec3 term = vec3(0.0, -uGravity / k, 0.0);
    float e = (1.0 - exp(-k * tau)) / k;
    vec3 core = starCore(k);
    vec3 p = uOrigin + core + term * tau + (aVel - core * k - term) * e;
    float w = aSeed.x * 39.0;
    p += vec3(sin(tau * 1.3 + w), 0.35 * sin(tau * 1.9 + w * 2.0), cos(tau * 1.1 + w * 3.0))
         * 0.16 * tau;
    return p;
  }

  vec3 starVel(float tau) {
    float k = starDrag();
    vec3 term = vec3(0.0, -uGravity / k, 0.0);
    return term + (aVel - starCore(k) * k - term) * exp(-k * tau);
  }

  vec3 ramp(float a) {
    vec3 c = mix(vec3(1.0, 0.86, 0.56), vec3(1.0, 0.60, 0.17), smoothstep(0.02, 0.28, a));
    c = mix(c, vec3(1.0, 0.33, 0.045), smoothstep(0.28, 0.58, a));
    c = mix(c, vec3(0.72, 0.085, 0.018), smoothstep(0.58, 0.86, a));
    return mix(c, vec3(0.20, 0.012, 0.008), smoothstep(0.86, 1.05, a));
  }

  // Chrysanthemum stars are layered compositions: hard colour changes mid-burn,
  // each star switching at its own instant, then the common cooling ramp.
  vec3 starColor(float a) {
    if (uShell < 0.5) return ramp(a);
    float j = (fract(aSeed.x * 13.7) - 0.5) * 0.07;
    if (uShell < 1.5) {
      vec3 c = mix(vec3(1.0, 0.84, 0.52), vec3(0.06, 0.78, 0.62), smoothstep(0.11, 0.17, a + j));
      c = mix(c, vec3(1.0, 0.09, 0.40), smoothstep(0.37, 0.43, a + j));
      c = mix(c, vec3(1.0, 0.50, 0.10), smoothstep(0.64, 0.70, a + j));
      if (aSeed.y > 0.5) c = mix(c, vec3(1.0, 0.82, 0.5), 0.45);
      return mix(c, ramp(a), smoothstep(0.72, 0.9, a));
    }
    vec3 c = ramp(a * 0.95);
    if (aSeed.y > 1.5) c = mix(vec3(0.34, 0.55, 1.0), c, smoothstep(0.45, 0.66, a + j));
    return c;
  }

  float flicker(float t, float a) {
    float f = 9.0 + 14.0 * fract(aSeed.x * 3.7);
    float n = 0.5 + 0.5 * sin(t * f + aSeed.x * 80.0) * sin(t * f * 0.63 + aSeed.x * 31.0);
    float soft = mix(0.72, 1.18, n);
    float crackle = step(0.45, hash(floor(t * 17.0) + aSeed.x * 911.0)) * 1.5;
    return mix(soft, crackle, smoothstep(0.72, 0.92, a));
  }

  float depthGain(float d) { return clamp(pow(22.0 / max(d, 1.0), 1.25), 0.26, 1.8); }
  // Thousands of stars stacked at the break would read as a second flash.
  float spreadGain(float t) { return mix(0.018, 1.0, smoothstep(0.02, 1.15, t)); }
  float lensFade(float d) { return smoothstep(0.6, 3.5, d); }
`;

const RIBBON_VERT = /* glsl */ `
  ${COMMON}
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSide;
  varying float vTau;
  varying float vBehind;
  varying float vSeed;

  void main() {
    float u = position.x;
    float side = position.y;
    float t = uTime - ${IGNITE.toFixed(3)};
    float life = aInfo.x;
    float head = min(t, life);
    float dying = smoothstep(0.55, 1.0, t / life);
    float span = aInfo.y * (1.0 - 0.45 * dying);
    float tail = max(0.0, t - span);
    if (t <= 0.0 || tail >= head - 1e-4) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float tau = mix(head, tail, pow(u, 1.18));
    float behind = t - tau;
    vec3 p = starPos(tau);
    // Left-behind dross sinks after emission, combing old trail downward.
    float sink = uSag * behind * behind / (1.0 + 0.22 * behind);
    p.y -= sink;
    vec3 vel = starVel(tau);
    vel.y += uSag * behind * 1.6;

    vec3 pv = (viewMatrix * vec4(p, 1.0)).xyz;
    vec3 tv = mat3(viewMatrix) * vel;
    vec3 n = cross(tv, pv);
    float nl = length(n);
    n = nl > 1e-5 ? n / nl : vec3(1.0, 0.0, 0.0);

    float dist = length(pv);
    float frac = clamp(behind / max(span, 0.001), 0.0, 1.0);
    float taper = mix(1.0, 0.18, pow(frac, 0.7)) * mix(1.0, 0.5, dying);
    float want = aInfo.z * taper;
    float minW = uPixScale * dist * 1.25;
    float width = max(want, minW);
    float coverage = clamp(want / width, 0.22, 1.0);
    pv += n * side * width;

    float a = clamp(tau / life + behind * (uShell < 0.5 ? 0.17 : 0.1), 0.0, 1.1);
    // Feather the inner end of each path once the stars are well clear of it.
    float fade = pow(1.0 - frac, uShell < 0.5 ? 1.15 : 1.55)
                 * smoothstep(0.0, 0.45, tau + 0.6 * (1.0 - smoothstep(0.2, 0.9, t)));
    float deathFade = 1.0 - smoothstep(life * 0.82, life + span * 0.5, t);
    vColor = starColor(a);
    vAlpha = aInfo.w * fade * coverage * deathFade * spreadGain(t) * depthGain(dist) * lensFade(dist)
             * mix(1.0, flicker(uTime, a), 0.35 + 0.4 * frac);
    vSide = side;
    vTau = tau;
    vBehind = behind;
    vSeed = aSeed.x;
    gl_Position = projectionMatrix * vec4(pv, 1.0);
  }
`;

const RIBBON_FRAG = /* glsl */ `
  uniform float uShell;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSide;
  varying float vTau;
  varying float vBehind;
  varying float vSeed;

  float hash(float n) { return fract(sin(n) * 43758.5453123); }

  void main() {
    float across = 1.0 - vSide * vSide;
    float core = across * across;
    // Grain is keyed on emission time, so it is pinned in world space and the
    // star leaves it behind instead of dragging it along.
    float x = vTau * (uShell < 0.5 ? 26.0 : 40.0) + vSeed * 211.0;
    float g = mix(hash(floor(x)), hash(floor(x) + 1.0), smoothstep(0.0, 1.0, fract(x)));
    float grain = mix(1.0, 0.18 + 1.75 * g * g, smoothstep(0.03, 0.5, vBehind));
    float a = vAlpha * core * grain;
    if (a < 0.002) discard;
    gl_FragColor = vec4(vColor * a * 1.25, 1.0);
  }
`;

const HEAD_VERT = /* glsl */ `
  ${COMMON}
  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vUv;

  void main() {
    float t = uTime - ${IGNITE.toFixed(3)};
    float life = aInfo.x;
    if (t <= 0.0 || t >= life) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float a = t / life;
    vec3 pv = (viewMatrix * vec4(starPos(t), 1.0)).xyz;
    float dist = length(pv);
    float want = aInfo.z * 1.9 * (1.0 - 0.55 * smoothstep(0.5, 1.0, a));
    float size = max(want, uPixScale * dist * 2.2);
    float coverage = clamp(want / size, 0.3, 1.0);
    pv.xy += position.xy * size;
    vColor = mix(starColor(a), vec3(1.0, 0.93, 0.8), 0.30 * (1.0 - a));
    vAlpha = (0.55 + aInfo.w) * coverage * depthGain(dist) * lensFade(dist) * flicker(uTime, a)
             * (1.0 - smoothstep(0.82, 1.0, a)) * spreadGain(t);
    vUv = position.xy;
    gl_Position = projectionMatrix * vec4(pv, 1.0);
  }
`;

const DOT_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vUv;
  void main() {
    float r = dot(vUv, vUv);
    if (r > 1.0) discard;
    float a = (exp(-r * 9.0) + 0.16 * (1.0 - r)) * vAlpha;
    gl_FragColor = vec4(vColor * a * 1.7, 1.0);
  }
`;

const SPARK_VERT = /* glsl */ `
  ${COMMON}
  uniform float uSparkLife;
  attribute float aSpark;
  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vUv;

  void main() {
    float t = uTime - ${IGNITE.toFixed(3)};
    float period = uSparkLife * (0.75 + 0.5 * fract(aSeed.x * 5.3 + aSpark * 0.37));
    float phase = fract(aSeed.x * 91.7 + aSpark * 0.618) * period;
    float s = mod(t + phase, period);
    float tau = t - s;
    if (t <= 0.0 || tau <= 0.0 || tau >= aInfo.x) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec3 r = hash3(floor((t + phase) / period) * 3.1 + aSeed.x * 517.0 + aSpark * 71.0);
    vec3 p = starPos(tau) + r * (0.12 + 0.75 * s);
    p.y -= (0.9 + uSag) * s * s;
    vec3 pv = (viewMatrix * vec4(p, 1.0)).xyz;
    float dist = length(pv);
    float want = 0.055;
    float size = max(want, uPixScale * dist * 1.3);
    pv.xy += position.xy * size;
    float a = clamp(tau / aInfo.x + s * 0.2, 0.0, 1.05);
    float twinkle = step(0.38, hash(floor(uTime * 22.0) + r.x * 300.0));
    vColor = starColor(a);
    vAlpha = (1.0 - s / period) * twinkle * clamp(want / size, 0.3, 1.0)
             * depthGain(dist) * lensFade(dist) * 1.35;
    vUv = position.xy;
    gl_Position = projectionMatrix * vec4(pv, 1.0);
  }
`;

function additive(vertexShader, fragmentShader, uniforms) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function instanced(positions, indices, shared, sparkAttr) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.setAttribute('aVel', shared.vel);
  geo.setAttribute('aInfo', shared.info);
  geo.setAttribute('aSeed', shared.seed);
  if (sparkAttr) geo.setAttribute('aSpark', sparkAttr);
  return geo;
}

function ribbonBase() {
  const pos = new Float32Array((SEGMENTS + 1) * 2 * 3);
  const index = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const u = i / SEGMENTS;
    pos.set([u, -1, 0, u, 1, 0], i * 6);
    if (i < SEGMENTS) {
      const b = i * 2;
      index.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  return [pos, index];
}

function quadBase() {
  return [
    new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]),
    [0, 1, 2, 0, 2, 3],
  ];
}

// One slot holds one burst. Two slots let dying embers overlap the next break.
class Slot {
  constructor(scene, pixScale) {
    this.uniforms = {
      uTime: { value: -1 },
      uDrag: { value: 1 },
      uGravity: { value: 5 },
      uSag: { value: 0 },
      uPixScale: pixScale,
      uShell: { value: 0 },
      uCore: { value: 0 },
      uOrigin: { value: new THREE.Vector3() },
      uSparkLife: { value: 1 },
    };
    this.arrays = {
      vel: new THREE.InstancedBufferAttribute(new Float32Array(MAX_STARS * 3), 3),
      info: new THREE.InstancedBufferAttribute(new Float32Array(MAX_STARS * 4), 4),
      seed: new THREE.InstancedBufferAttribute(new Float32Array(MAX_STARS * 2), 2),
    };
    this.ribbons = new THREE.Mesh(
      instanced(...ribbonBase(), this.arrays),
      additive(RIBBON_VERT, RIBBON_FRAG, this.uniforms),
    );
    this.heads = new THREE.Mesh(
      instanced(...quadBase(), this.arrays),
      additive(HEAD_VERT, DOT_FRAG, this.uniforms),
    );
    this.sparks = [];
    this.sparkMaterial = additive(SPARK_VERT, DOT_FRAG, this.uniforms);
    for (let i = 0; i < 4; i++) {
      const id = new THREE.InstancedBufferAttribute(new Float32Array(MAX_STARS).fill(i), 1);
      const mesh = new THREE.Mesh(
        instanced(...quadBase(), this.arrays, id),
        this.sparkMaterial,
      );
      this.sparks.push(mesh);
    }
    for (const mesh of [this.ribbons, this.heads, ...this.sparks]) {
      mesh.frustumCulled = false;
      mesh.visible = false;
      mesh.renderOrder = 5;
      scene.add(mesh);
    }
    this.lifetimes = new Float32Array(0);
    this.sparkCount = 0;
  }

  load(name, seed, origin) {
    const shell = SHELLS[name];
    const stars = buildStars(name, seed);
    const n = Math.min(stars.length, MAX_STARS);
    const { vel, info, seed: sd } = this.arrays;
    for (let i = 0; i < n; i++) {
      const s = stars[i];
      vel.array.set(s.vel, i * 3);
      info.array.set([s.life, s.trail, s.width, s.gain], i * 4);
      sd.array.set([s.seed, s.group], i * 2);
    }
    for (const a of [vel, info, sd]) a.needsUpdate = true;
    const u = this.uniforms;
    u.uDrag.value = shell.drag;
    u.uGravity.value = shell.gravity;
    u.uSag.value = shell.sag;
    u.uCore.value = shell.core;
    u.uShell.value = shell.index;
    u.uSparkLife.value = shell.sparkLife;
    const ox = origin ? origin.x : 0;
    const oy = origin ? origin.y : 0;
    const oz = origin ? origin.z : 0;
    u.uOrigin.value.set(shell.origin[0] + ox, shell.origin[1] + oy, shell.origin[2] + oz);
    this.ribbons.geometry.instanceCount = n;
    this.heads.geometry.instanceCount = n;
    this.sparks.forEach((mesh, i) => {
      mesh.geometry.instanceCount = i < shell.sparksPerStar ? n : 0;
    });
    this.sparkCount = n * shell.sparksPerStar;
    this.lifetimes = Float32Array.from(stars.slice(0, n), (s) => s.life).sort();
  }

  setTime(t) {
    this.uniforms.uTime.value = t;
    const live = this.alive() > 0;
    this.ribbons.visible = live || (t > IGNITE && t < this.maxLife() + 3.5);
    this.heads.visible = live;
    for (const mesh of this.sparks) {
      mesh.visible = this.ribbons.visible && mesh.geometry.instanceCount > 0;
    }
  }

  maxLife() {
    return this.lifetimes.length ? this.lifetimes[this.lifetimes.length - 1] : 0;
  }

  alive() {
    const t = this.uniforms.uTime.value - IGNITE;
    if (t <= 0) return 0;
    let lo = 0;
    let hi = this.lifetimes.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.lifetimes[mid] <= t) lo = mid + 1;
      else hi = mid;
    }
    return this.lifetimes.length - lo;
  }
}

export class EmberPool {
  constructor(scene) {
    this.pixScale = { value: 0.001 };
    this.slots = [new Slot(scene, this.pixScale), new Slot(scene, this.pixScale)];
  }
}
