// Cheap harbour far below the seat. It exists to be a light meter and to be seen
// through the lower curtain, so everything responds to the burst-light uniforms.

import * as THREE from 'three';
import { mulberry32 } from './shells.js';

export const GROUND_Y = -78;
const WATER_CENTER = new THREE.Vector2(0, -75);
const WATER_RADIUS = 92;

const LIGHT_UNIFORMS = /* glsl */ `
  uniform vec3 uGlow;       // colour and intensity of burst light
  uniform vec3 uOrigin;
  uniform float uShockR;
  uniform float uShockS;
  float shockBand(vec3 w) {
    float d = distance(w, uOrigin) - uShockR;
    return exp(-d * d / 30.0) * uShockS;
  }
`;

const DOT_VERT = /* glsl */ `
  ${LIGHT_UNIFORMS}
  uniform float uTime;
  uniform float uHeight;
  attribute vec3 color;
  attribute vec2 aDot;     // size, stretch
  varying vec3 vColor;
  varying float vStretch;
  void main() {
    vec4 w = vec4(position, 1.0);
    vec4 mv = viewMatrix * w;
    float want = aDot.x * uHeight * 0.75 / -mv.z;
    float px = max(want, 1.7);
    float twinkle = 0.88 + 0.12 * sin(uTime * 2.3 + position.x * 7.0 + position.z * 3.0);
    vColor = color * twinkle * clamp(want / px, 0.55, 1.0) * (1.0 + dot(uGlow, vec3(1.75)))
             + uGlow * 0.36 + vec3(1.0, 0.8, 0.55) * shockBand(position) * 1.4;
    vStretch = aDot.y;
    gl_PointSize = px * aDot.y;
    gl_Position = projectionMatrix * mv;
  }
`;

const DOT_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vColor;
  varying float vStretch;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float a;
    if (vStretch > 1.5) {
      float wob = sin(gl_PointCoord.y * 38.0 + uTime * 3.0) * 0.035;
      float x = (c.x + wob) * vStretch;
      a = exp(-x * x * 9.0) * (1.0 - abs(c.y) * 2.0)
          * (0.55 + 0.45 * sin(gl_PointCoord.y * 61.0 - uTime * 4.0));
    } else {
      a = 1.0 - smoothstep(0.28, 0.5, length(c));
    }
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor * a, 1.0);
  }
`;

const SURFACE_VERT = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vec4 local = vec4(position, 1.0);
    vec3 nrm = normal;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      nrm = mat3(instanceMatrix) * nrm;
    #endif
    vec4 w = modelMatrix * local;
    vWorld = w.xyz;
    vNormalW = normalize(nrm);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const SURFACE_FRAG = /* glsl */ `
  ${LIGHT_UNIFORMS}
  uniform float uTime;
  uniform float uWater;
  uniform vec3 uBase;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  void main() {
    vec3 toLight = uOrigin - vWorld;
    float d = length(toLight);
    float lit = max(dot(normalize(vNormalW), toLight / d), 0.0) * 5200.0 / (d * d + 800.0);
    vec3 col = uBase + uGlow * lit * 0.14;
    if (uWater > 0.5) {
      float ripple = sin(vWorld.x * 0.55 + sin(vWorld.z * 0.21 + uTime) * 2.0)
                   * sin(vWorld.z * 0.9 - uTime * 1.4 + sin(vWorld.x * 0.13) * 3.0);
      vec3 v = normalize(cameraPosition - vWorld);
      vec3 r = reflect(-v, normalize(vec3(ripple * 0.09, 1.0, ripple * 0.14)));
      float spec = pow(max(dot(r, toLight / d), 0.0), 60.0);
      col += uGlow * (spec * 1.3 + smoothstep(0.6, 1.0, ripple) * lit * 0.05);
    }
    col += vec3(1.0, 0.72, 0.42) * shockBand(vWorld) * 0.45;
    float haze = smoothstep(120.0, 420.0, length(vWorld - cameraPosition));
    col = mix(col, vec3(0.012, 0.011, 0.022), haze);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function inWater(x, z, pad = 0) {
  return Math.hypot(x - WATER_CENTER.x, z - WATER_CENTER.y) < WATER_RADIUS + pad;
}

export class City {
  constructor(scene) {
    this.light = {
      uGlow: { value: new THREE.Vector3() },
      uOrigin: { value: new THREE.Vector3() },
      uShockR: { value: 1 },
      uShockS: { value: 0 },
      uTime: { value: 0 },
      uHeight: { value: 720 },
    };
    const rand = mulberry32(4242);
    const dots = { pos: [], col: [], dot: [] };
    const addDot = (x, y, z, c, size, gain, stretch = 1) => {
      dots.pos.push(x, y, z);
      dots.col.push(c[0] * gain, c[1] * gain, c[2] * gain);
      dots.dot.push(size, stretch);
    };

    this.addGround(scene);
    this.addBuildings(scene, rand, addDot);
    this.addWaterfront(rand, addDot);
    this.addBridge(rand, addDot);
    this.addWheel(addDot);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(dots.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(dots.col, 3));
    geo.setAttribute('aDot', new THREE.Float32BufferAttribute(dots.dot, 2));
    const points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: DOT_VERT,
        fragmentShader: DOT_FRAG,
        uniforms: this.light,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    points.frustumCulled = false;
    points.renderOrder = 2;
    scene.add(points);
  }

  surface(base, water) {
    return new THREE.ShaderMaterial({
      vertexShader: SURFACE_VERT,
      fragmentShader: SURFACE_FRAG,
      uniforms: {
        ...this.light,
        uWater: { value: water ? 1 : 0 },
        uBase: { value: new THREE.Vector3(...base) },
      },
    });
  }

  addGround(scene) {
    const land = new THREE.Mesh(new THREE.CircleGeometry(520, 96), this.surface([0.0065, 0.006, 0.009], false));
    land.rotation.x = -Math.PI / 2;
    land.position.y = GROUND_Y;
    const water = new THREE.Mesh(new THREE.CircleGeometry(WATER_RADIUS, 96), this.surface([0.0025, 0.006, 0.014], true));
    water.rotation.x = -Math.PI / 2;
    water.position.set(WATER_CENTER.x, GROUND_Y + 0.15, WATER_CENTER.y);
    scene.add(land, water);
  }

  addBuildings(scene, rand, addDot) {
    const sodium = [1.0, 0.52, 0.16];
    const led = [0.55, 0.72, 1.0];
    const warm = [1.0, 0.78, 0.45];
    const spots = [];
    for (let gx = -15; gx <= 15; gx++) {
      for (let gz = -16; gz <= 13; gz++) {
        const x = gx * 19 + (rand() - 0.5) * 8;
        const z = gz * 19 + (rand() - 0.5) * 8;
        const r = Math.hypot(x, z);
        if (inWater(x, z, 12) || r > 285 || rand() < 0.28) continue;
        const tall = rand() < 0.12 ? 2.1 : 1;
        spots.push({ x, z, w: 6 + rand() * 7, d: 6 + rand() * 7, h: (4 + rand() * 13) * tall });
      }
    }
    const boxes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      this.surface([0.018, 0.017, 0.028], false),
      spots.length,
    );
    const m = new THREE.Matrix4();
    spots.forEach((b, i) => {
      m.makeScale(b.w, b.h, b.d).setPosition(b.x, GROUND_Y + b.h / 2, b.z);
      boxes.setMatrixAt(i, m);
      const hue = rand() < 0.22 ? led : rand() < 0.5 ? sodium : warm;
      // Only the faces turned toward the seat get windows.
      const sx = -Math.sign(b.x || 1);
      const sz = -Math.sign(b.z || 1);
      for (let y = 1.8; y < b.h - 0.8; y += 2.6) {
        for (let k = -b.w / 2 + 1; k < b.w / 2 - 0.5; k += 2.1) {
          if (rand() < 0.2) addDot(b.x + k, GROUND_Y + y, b.z + sz * (b.d / 2 + 0.15), hue, 0.95, 0.45 + rand() * 0.6);
        }
        for (let k = -b.d / 2 + 1; k < b.d / 2 - 0.5; k += 2.1) {
          if (rand() < 0.2) addDot(b.x + sx * (b.w / 2 + 0.15), GROUND_Y + y, b.z + k, hue, 0.95, 0.45 + rand() * 0.6);
        }
      }
      if (rand() < 0.1) addDot(b.x, GROUND_Y + b.h + 0.8, b.z, [1.0, 0.08, 0.05], 1.1, 0.9);
    });
    scene.add(boxes);
  }

  addWaterfront(rand, addDot) {
    for (let i = 0; i < 230; i++) {
      const a = (i / 230) * Math.PI * 2;
      const x = WATER_CENTER.x + Math.cos(a) * (WATER_RADIUS + 2);
      const z = WATER_CENTER.y + Math.sin(a) * (WATER_RADIUS + 2);
      addDot(x, GROUND_Y + 2.2, z, [1.0, 0.55, 0.18], 1.3, 1.0);
      if (i % 5 === 0) {
        const inset = 9 + rand() * 9;
        addDot(
          WATER_CENTER.x + Math.cos(a) * (WATER_RADIUS - inset),
          GROUND_Y + 0.4,
          WATER_CENTER.y + Math.sin(a) * (WATER_RADIUS - inset),
          [0.9, 0.46, 0.15], 3.6, 0.45, 5.5,
        );
      }
    }
    // Promenade crowd on the near shore.
    for (let i = 0; i < 1100; i++) {
      const a = Math.PI / 2 + (rand() - 0.5) * 1.9;
      const r = WATER_RADIUS + 4 + rand() * 9;
      addDot(
        WATER_CENTER.x + Math.cos(a) * r,
        GROUND_Y + 1 + rand() * 0.5,
        WATER_CENTER.y + Math.sin(a) * r,
        [1.0, 0.64, 0.36], 0.55, 0.25 + rand() * 0.5,
      );
    }
  }

  addBridge(rand, addDot) {
    for (let i = 0; i <= 90; i++) {
      const k = i / 90;
      const x = -90 + 180 * k;
      const z = -112 + Math.sin(k * Math.PI) * -10;
      addDot(x, GROUND_Y + 7, z, [1.0, 0.6, 0.22], 1.1, 1.1);
      const cable = GROUND_Y + 8 + 17 * Math.pow(Math.cos(k * Math.PI * 2), 2);
      addDot(x, cable, z, [0.6, 0.75, 1.0], 0.8, 0.7);
      if (i % 7 === 0) addDot(x, GROUND_Y + 0.4, z + 7, [0.8, 0.45, 0.18], 3.2, 0.35 + rand() * 0.2, 5.5);
    }
  }

  addWheel(addDot) {
    const cx = -112, cz = -55, R = 21;
    const cy = GROUND_Y + R + 3;
    for (let i = 0; i < 84; i++) {
      const a = (i / 84) * Math.PI * 2;
      const c = i % 14 < 7 ? [1.0, 0.25, 0.4] : [0.3, 0.7, 1.0];
      addDot(cx + Math.cos(a) * R * 0.45, cy + Math.sin(a) * R, cz + Math.cos(a) * R * 0.89, c, 1.1, 0.9);
    }
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      for (let j = 1; j < 7; j++) {
        const r = (R * j) / 7;
        addDot(cx + Math.cos(a) * r * 0.45, cy + Math.sin(a) * r, cz + Math.cos(a) * r * 0.89, [0.9, 0.85, 0.7], 0.6, 0.35);
      }
    }
  }

  update(time, height, glow, origin, shockR, shockS) {
    this.light.uTime.value = time;
    this.light.uHeight.value = height;
    this.light.uGlow.value.set(glow.r, glow.g, glow.b);
    this.light.uOrigin.value.copy(origin);
    this.light.uShockR.value = shockR;
    this.light.uShockS.value = shockS;
  }
}

export function makeSky(scene) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vDir;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir);
          vec3 col = mix(vec3(0.0045, 0.006, 0.016), vec3(0.0012, 0.0016, 0.006), smoothstep(-0.1, 0.7, d.y));
          col += vec3(0.018, 0.010, 0.011) * exp(-pow((d.y + 0.17) * 11.0, 2.0));
          vec3 cell = floor(d * 260.0);
          float h = hash(cell);
          if (h > 0.9974 && d.y > -0.05) col += vec3(0.5, 0.56, 0.75) * (h - 0.9974) * 90.0 * d.y;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  scene.add(sky);
}
