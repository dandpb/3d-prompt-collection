// Burst choreography as data. Every number the GPU needs for a star's whole life
// is decided here at spawn; nothing is integrated afterwards.

export const IGNITE = 0.38; // time fuse: flash and shock play before stars light

export const SHELLS = {
  willow: {
    label: 'Golden willow',
    index: 0,
    duration: 10.5,
    // Small offset from the eye so paths do not foreshorten into dots.
    // The ride loop adds this to the shell's world position at the break.
    origin: [5.0, 4.5, -7.5],
    core: 14,
    drag: 1.55,
    gravity: 7.2,
    sag: 0.75,
    sparksPerStar: 4,
    sparkLife: 1.5,
    viewPitch: -0.05,
  },
  chrysanthemum: {
    label: 'Chrysanthemum',
    index: 1,
    duration: 6.2,
    origin: [7.0, 5.0, -11.0],
    core: 18,
    drag: 2.1,
    gravity: 4.6,
    sag: 0.3,
    sparksPerStar: 1,
    sparkLife: 0.6,
    viewPitch: 0.02,
  },
  ring: {
    label: 'Ring shell',
    index: 2,
    duration: 6.8,
    origin: [0.0, 7.0, -4.0],
    core: 12,
    drag: 1.75,
    gravity: 2.6,
    sag: 0.25,
    sparksPerStar: 2,
    sparkLife: 0.8,
    viewPitch: 0.17,
  },
};

export const SHELL_ORDER = ['willow', 'chrysanthemum', 'ring'];
export const MAX_STARS = 5200;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

function fibonacci(i, n, rand, jitter) {
  const y = 1 - (2 * (i + 0.5)) / n;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const phi = i * GOLDEN;
  return normalize([
    Math.cos(phi) * r + (rand() - 0.5) * jitter,
    y + (rand() - 0.5) * jitter,
    Math.sin(phi) * r + (rand() - 0.5) * jitter,
  ]);
}

function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function star(dir, speed, life, trail, width, gain, rand, group = 0) {
  return {
    vel: [dir[0] * speed, dir[1] * speed, dir[2] * speed],
    life,
    trail,
    width,
    gain,
    group,
    seed: rand(),
  };
}

// Willow: ribs, not noise. Each rib is one heavy comet with a frond of thinner
// stars around it, so the dome has structure and dark gaps between limbs.
function willow(rand) {
  const stars = [];
  const limbs = 320;
  const perFrond = 28;
  for (let i = 0; i < limbs; i++) {
    const axis = fibonacci(i, limbs, rand, 0.16);
    // A few short limbs hang close to the seat and cross in front of the far wall.
    const near = i % 23 === 7;
    const speed = (near ? 17 + rand() * 9 : 47 + rand() * 6);
    const life = 7.2 + rand() * 1.8;
    stars.push(star(axis, speed, life, 3.0, near ? 0.18 : 0.28, near ? 0.9 : 2.3, rand, 1));
    for (let j = 1; j < perFrond; j++) {
      const d = normalize([
        axis[0] + (rand() - 0.5) * 0.17,
        axis[1] + (rand() - 0.5) * 0.17,
        axis[2] + (rand() - 0.5) * 0.17,
      ]);
      stars.push(
        star(d, speed * (0.7 + rand() * 0.34), life * (0.55 + rand() * 0.4),
          0.9 + rand() * 1.2, 0.045 + rand() * 0.04, 0.32, rand),
      );
    }
  }
  return stars;
}

// Chrysanthemum: a hard outer sphere plus a slower inner pistil, so the seat
// sits between two shells instead of inside one even cloud.
function chrysanthemum(rand) {
  const stars = [];
  const outer = 3600;
  const pistil = 1200;
  for (let i = 0; i < outer; i++) {
    const d = fibonacci(i, outer, rand, 0.075);
    const lead = rand() < 0.1;
    const straggler = i % 173 === 0;
    const speed = straggler ? 16 + rand() * 20 : 60 * (0.955 + rand() * 0.065);
    stars.push(
      star(d, speed, 3.5 + rand() * 0.9, lead ? 1.8 : 1.0 + rand() * 0.4,
        lead ? 0.16 : 0.07, lead ? 1.05 : 0.55, rand, lead ? 1 : 0),
    );
  }
  for (let i = 0; i < pistil; i++) {
    const d = fibonacci(i, pistil, rand, 0.11);
    stars.push(
      star(d, 28 * (0.92 + rand() * 0.1), 3.1 + rand() * 0.7, 0.85 + rand() * 0.3,
        0.055, 0.7, rand, 2),
    );
  }
  return stars;
}

// Ring: three concentric flat bands on one tilted plane, with gaps between them.
function ring(rand) {
  const stars = [];
  // Speeds are spread so a dark gap opens between the inner halo and the outer one.
  const bands = [
    { n: 2100, speed: 62, spread: 0.05, width: 0.08, gain: 0.38, group: 0 },
    { n: 1400, speed: 40, spread: 0.04, width: 0.07, gain: 0.46, group: 2 },
    { n: 900, speed: 24, spread: 0.04, width: 0.06, gain: 0.32, group: 0 },
  ];
  const tilt = 0.34;
  const roll = -0.14;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  for (const band of bands) {
    for (let i = 0; i < band.n; i++) {
      const a = ((i + rand() * 0.8) / band.n) * Math.PI * 2;
      const x = Math.cos(a);
      const y = (rand() - 0.5) * 0.022;
      const z = Math.sin(a);
      const y1 = y * ct - z * st;
      const z1 = y * st + z * ct;
      const d = [x * cr - y1 * sr, x * sr + y1 * cr, z1];
      const lead = i % 19 === 0;
      stars.push(
        star(d, band.speed * (1 + (rand() - 0.5) * band.spread), 4.2 + rand() * 1.0,
          lead ? 1.7 : 0.95 + rand() * 0.35, lead ? band.width * 2.1 : band.width,
          lead ? 1.2 : band.gain, rand, lead ? 1 : band.group),
      );
    }
  }
  return stars;
}

const BUILDERS = { willow, chrysanthemum, ring };

export function buildStars(name, seed) {
  return BUILDERS[name](mulberry32(seed));
}
