import { MAT } from "./palette.js";
import { Rng, clamp, fbm2, hash2 } from "./rng.js";

const GRID = 96;
const HALF = GRID / 2;
const R = (name) => MAT[name];

function hillHeight(x, z) {
  const nx = (x - HALF) * 0.06;
  const nz = (z - HALF) * 0.06;
  let h = fbm2(nx, nz, 42, 4) * 6;
  h += fbm2(nx * 2.1 + 5, nz * 1.8, 99, 3) * 2.5;
  const dCol = Math.hypot(x - HALF, z - HALF);
  if (dCol < 28) h *= dCol / 28;
  const dRiver = Math.abs(z - (HALF + 32));
  if (dRiver < 14) h -= (14 - dRiver) * 0.35;
  return Math.floor(clamp(h, 0, 10));
}

function tiberChannel(z) {
  return z >= HALF + 24 && z <= HALF + 40;
}

export function buildWorld(batch) {
  const rng = new Rng(0x0a11ce);
  const occupied = new Uint8Array(GRID * GRID);

  const mark = (x0, z0, w, d) => {
    for (let x = x0; x < x0 + w; x++) {
      for (let z = z0; z < z0 + d; z++) {
        if (x < 1 || z < 1 || x >= GRID - 1 || z >= GRID - 1) continue;
        occupied[x * GRID + z] = 1;
      }
    }
  };

  const canPlace = (x0, z0, w, d, pad = 1) => {
    for (let x = x0 - pad; x < x0 + w + pad; x++) {
      for (let z = z0 - pad; z < z0 + d + pad; z++) {
        if (x < 2 || z < 2 || x >= GRID - 2 || z >= GRID - 2) return false;
        if (occupied[x * GRID + z]) return false;
        if (tiberChannel(z)) return false;
      }
    }
    return true;
  };

  for (let x = 0; x < GRID; x++) {
    for (let z = 0; z < GRID; z++) {
      const y = hillHeight(x, z);
      if (tiberChannel(z)) {
        batch.push(x, -1, z, R("riverbed"));
        batch.push(x, 0, z, R("channel"));
        batch.push(x, 1, z, R("channel"));
        continue;
      }
      const road =
        x === HALF || z === HALF || (x + z) % 23 === 0 || Math.abs(x - HALF) <= 2 || Math.abs(z - HALF) <= 2;
      const ground = road ? R("cobble") : y < 3 ? R("grass") : R("dirt");
      const y0 = Math.max(0, y - 2);
      for (let yy = y0; yy <= y; yy++) batch.push(x, yy, z, yy === y ? ground : R("dirt"));
      if (road && y >= 0) batch.push(x, y + 1, z, R("paving"));
    }
  }

  for (let z = HALF + 22; z <= HALF + 42; z++) {
    for (let x = 4; x < GRID - 4; x++) {
      batch.push(x, 0, z, R("embank"));
      batch.push(x, 1, z, R("embank"));
    }
  }

  buildColosseum(batch, HALF, HALF, hillHeight(HALF, HALF) + 1);
  mark(HALF - 22, HALF - 18, 44, 36);

  placeForum(batch, HALF, HALF - 34, hillHeight(HALF, HALF - 34) + 1, mark);
  placeArch(batch, HALF + 24, HALF + 8, hillHeight(HALF + 24, HALF + 8) + 1);
  placeTemple(batch, HALF - 20, HALF - 38, "Venus", mark);
  placeBasilica(batch, HALF + 6, HALF - 40, mark);
  placeInsulae(batch, rng, occupied, canPlace, mark, hillHeight);

  scatterTrees(batch, rng, hillHeight);
  return { center: [HALF, hillHeight(HALF, HALF) + 1, HALF], grid: GRID };
}

function buildColosseum(batch, cx, cz, baseY) {
  const outerRx = 20;
  const outerRz = 16;
  const innerRx = 13;
  const innerRz = 10;
  const tiers = 22;
  const segments = 72;

  for (let t = 0; t < tiers; t++) {
    const ry = baseY + t;
    const taper = 1 - t * 0.012;
    const orx = outerRx * taper;
    const orz = outerRz * taper;
    const irx = innerRx * taper;
    const irz = innerRz * taper;
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const ox = cx + Math.cos(a) * orx;
      const oz = cz + Math.sin(a) * orz;
      const ix = cx + Math.cos(a) * irx;
      const iz = cz + Math.sin(a) * irz;
      const arch = t % 5 === 1 && Math.sin(a * 6) > 0.45;
      if (!arch) {
        const wallMat = t > 16 ? R("travertine") : t > 8 ? R("giallo") : R("granite");
        batch.push(Math.floor(ox), ry, Math.floor(oz), wallMat);
        batch.push(Math.floor(ix), ry, Math.floor(iz), wallMat);
      }
      if (t % 6 === 0 && !arch) batch.push(Math.floor(ox), ry, Math.floor(oz), R("frieze"));
    }
  }

  for (let x = cx - innerRx + 2; x < cx + innerRx - 2; x++) {
    for (let z = cz - innerRz + 2; z < cz + innerRz - 2; z++) {
      batch.push(x, baseY, z, R("sand"));
    }
  }

  for (let t = 0; t < 4; t++) {
    const posts = 16;
    for (let p = 0; p < posts; p++) {
      const a = (p / posts) * Math.PI * 2;
      const px = cx + Math.cos(a) * (innerRx - 1);
      const pz = cz + Math.sin(a) * (innerRz - 1);
      batch.push(Math.floor(px), baseY + 1 + t * 5, Math.floor(pz), R("wood"));
    }
  }

  const crowdSpots = 140;
  for (let i = 0; i < crowdSpots; i++) {
    const a = (i / crowdSpots) * Math.PI * 2 + hash2(i, 1, 5) * 0.5;
    const r = innerRx + 2 + (hash2(i, 2, 5) * (outerRx - innerRx - 3));
    const tier = 2 + Math.floor(hash2(i, 3, 5) * (tiers - 4));
    batch.push(Math.floor(cx + Math.cos(a) * r), baseY + tier, Math.floor(cz + Math.sin(a) * (r * (outerRz / outerRx))), R("person"));
  }

  for (let g = 0; g < 6; g++) {
    const a = g * 1.05;
    batch.push(Math.floor(cx + Math.cos(a) * 4), baseY + 1, Math.floor(cz + Math.sin(a) * 3), R("skin"));
    batch.push(Math.floor(cx + Math.cos(a) * 4), baseY + 2, Math.floor(cz + Math.sin(a) * 3), R("clothStripe"));
  }
}

function placeForum(batch, cx, cz, baseY, mark) {
  const w = 28;
  const d = 20;
  mark(cx - w / 2, cz - d / 2, w, d);
  for (let x = cx - w / 2; x < cx + w / 2; x++) {
    for (let z = cz - d / 2; z < cz + d / 2; z++) {
      batch.push(x, baseY, z, R("paving"));
    }
  }
  const cols = 10;
  for (let i = 0; i < cols; i++) {
    const px = cx - w / 2 + 2 + i * 2.4;
    for (let h = 0; h < 8; h++) batch.push(Math.floor(px), baseY + 1 + h, Math.floor(cz - d / 2 + 2), R("column"));
    for (let h = 0; h < 8; h++) batch.push(Math.floor(px), baseY + 1 + h, Math.floor(cz + d / 2 - 3), R("column"));
  }
  for (let x = cx - 6; x < cx + 6; x++) {
    for (let h = 0; h < 5; h++) batch.push(x, baseY + 1 + h, cz, R("travertine"));
  }
  batch.push(cx - 3, baseY + 6, cz - 3, R("gold"), 6, 2, 6);
}

function placeArch(batch, cx, cz, baseY) {
  for (let h = 0; h < 12; h++) {
    for (let w = -5; w <= 5; w++) {
      if (h < 6 && Math.abs(w) < 3) continue;
      batch.push(cx + w, baseY + h, cz, R("travertine"));
    }
  }
  batch.push(cx - 6, baseY, cz, R("paving"), 12, 2, 3);
}

function placeTemple(batch, cx, cz, _label, mark) {
  const w = 14;
  const d = 10;
  mark(cx - w / 2, cz - d / 2, w, d);
  for (let h = 0; h < 10; h++) {
    for (let x = cx - w / 2 + 1; x < cx + w / 2 - 1; x++) {
      for (let z = cz - d / 2 + 1; z < cz + d / 2 - 1; z++) {
        if (h > 0 && (x === cx - w / 2 + 1 || x === cx + w / 2 - 2 || z === cz - d / 2 + 1 || z === cz + d / 2 - 2))
          batch.push(x, h + 2, z, R("marble"));
        else if (h < 8) batch.push(x, h + 2, z, R("wall"));
      }
    }
  }
  for (let x = cx - 3; x <= cx + 3; x += 3) {
    for (let h = 0; h < 9; h++) batch.push(x, h + 2, cz - d / 2, R("column"));
  }
  for (let x = cx - w / 2; x < cx + w / 2; x++) {
    for (let z = cz - d / 2; z < cz + d / 2; z++) batch.push(x, 12, z, R("gold"));
  }
}

function placeBasilica(batch, cx, cz, mark) {
  const w = 22;
  const d = 8;
  mark(cx - w / 2, cz - d / 2, w, d);
  for (let h = 0; h < 9; h++) {
    for (let x = cx - w / 2; x < cx + w / 2; x++) {
      for (let z = cz - d / 2; z < cz + d / 2; z++) {
        if (h < 7) batch.push(x, h + 2, z, R("tufa"));
      }
    }
  }
  for (let x = cx - w / 2 + 1; x < cx + w / 2 - 1; x += 4) {
    for (let h = 0; h < 10; h++) batch.push(x, h + 2, cz, R("column"));
  }
  for (let x = cx - w / 2; x < cx + w / 2; x++) {
    batch.push(x, 11, cz - 1, R("roofX"));
    batch.push(x, 11, cz + 1, R("roofZ"));
  }
}

function placeInsulae(batch, rng, occupied, canPlace, mark, hillHeight) {
  let placed = 0;
  for (let tries = 0; tries < 400 && placed < 48; tries++) {
    const w = rng.int(4, 8);
    const d = rng.int(4, 8);
    const h = rng.int(5, 12);
    const x0 = rng.int(6, GRID - w - 6);
    const z0 = rng.int(6, GRID - d - 6);
    if (!canPlace(x0, z0, w, d, 2)) continue;
    if (Math.hypot(x0 - HALF, z0 - HALF) < 26) continue;
    mark(x0, z0, w, d);
    const base = hillHeight(x0, z0) + 1;
    for (let xx = 0; xx < w; xx++) {
      for (let zz = 0; zz < d; zz++) {
        for (let yy = 0; yy < h; yy++) {
          const edge = xx === 0 || zz === 0 || xx === w - 1 || zz === d - 1;
          const mat = edge && yy > 2 && yy < h - 1 ? R("plaster") : R("brick");
          batch.push(x0 + xx, base + yy, z0 + zz, mat);
        }
        batch.push(x0 + xx, base + h, z0 + zz, rng.chance(0.5) ? R("roofX") : R("roofZ"));
      }
    }
    if (rng.chance(0.35)) {
      for (let sx = 1; sx < w - 1; sx += 2) {
        batch.push(x0 + sx, base + 1, z0, 1, 2, 1, R("shop"));
      }
    }
    placed++;
  }
}

function scatterTrees(batch, rng, hillHeight) {
  for (let i = 0; i < 120; i++) {
    const x = rng.int(4, GRID - 5);
    const z = rng.int(4, GRID - 5);
    if (tiberChannel(z) || Math.hypot(x - HALF, z - HALF) < 24) continue;
    if (hash2(x, z, 77) < 0.55) continue;
    const y = hillHeight(x, z) + 1;
    const tall = rng.chance(0.45);
    if (tall) {
      for (let h = 0; h < 10; h++) batch.push(x, y + h, z, R("cypress"));
      batch.push(x, y - 1, z, R("bark"));
    } else if (rng.chance(0.5)) {
      const r = 2;
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (dx * dx + dz * dz <= r * r + 1) batch.push(x + dx, y + 3, z + dz, R("pine"));
        }
      }
      batch.push(x, y, z, 1, 3, 1, R("bark"));
    } else {
      batch.push(x, y, z, R("olive"));
      batch.push(x, y + 1, z, R("olive"));
    }
  }
}