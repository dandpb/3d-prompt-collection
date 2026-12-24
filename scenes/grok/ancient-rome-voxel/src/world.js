import { MAT } from "./palette.js";
import { Rng, clamp, fbm2, hash2 } from "./rng.js";

const GRID = 96;
const HALF = GRID / 2;
const R = (name) => MAT[name];

const HILL_ANCHORS = [
  [HALF - 30, HALF - 28, 5],
  [HALF + 28, HALF - 22, 4.5],
  [HALF - 34, HALF + 10, 4],
  [HALF + 32, HALF + 8, 4.2],
  [HALF - 12, HALF - 38, 3.5],
  [HALF + 10, HALF + 34, 3.8],
  [HALF - 38, HALF + 30, 3.2],
];

function hillHeight(x, z) {
  const nx = (x - HALF) * 0.055;
  const nz = (z - HALF) * 0.055;
  let h = fbm2(nx, nz, 42, 5) * 9;
  h += fbm2(nx * 2.1 + 5, nz * 1.8, 99, 4) * 4;
  for (const [hx, hz, amp] of HILL_ANCHORS) {
    const d = Math.hypot(x - hx, z - hz);
    h += amp * Math.exp(-(d * d) / 220);
  }
  const dCol = Math.hypot(x - HALF, z - HALF);
  if (dCol < 24) h *= dCol / 24;
  const riverMid = HALF + 30;
  const dRiver = Math.abs(z - riverMid);
  if (dRiver < 20) h -= (20 - dRiver) * 0.45;
  return Math.floor(clamp(h, 0, 16));
}

function tiberChannel(z) {
  return z >= HALF + 18 && z <= HALF + 42;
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
        x === HALF || z === HALF || (x + z) % 11 === 0 || (x * 3 + z) % 17 === 0
        || Math.abs(x - HALF) <= 2 || Math.abs(z - HALF) <= 2;
      const ground = road ? R("cobble") : y < 3 ? R("grass") : R("dirt");
      const y0 = Math.max(0, y - 2);
      for (let yy = y0; yy <= y; yy++) batch.push(x, yy, z, yy === y ? ground : R("dirt"));
      if (road && y >= 0) batch.push(x, y + 1, z, R("paving"));
    }
  }

  for (let z = HALF + 18; z <= HALF + 42; z++) {
    for (let x = 4; x < GRID - 4; x++) {
      batch.push(x, 0, z, R("embank"));
      batch.push(x, 1, z, R("embank"));
    }
  }
  const bridgeZ = HALF + 30;
  for (let x = HALF - 22; x <= HALF + 26; x++) {
    const y = 3;
    for (let dx = 0; dx < 7; dx++) {
      batch.push(x + dx, y, bridgeZ, R("travertine"));
      batch.push(x + dx, y + 1, bridgeZ, R("paving"));
      batch.push(x + dx, y + 2, bridgeZ + 1, R("travertine"));
      batch.push(x + dx, y + 2, bridgeZ - 1, R("travertine"));
    }
    break;
  }

  buildColosseum(batch, HALF, HALF, hillHeight(HALF, HALF) + 1);
  placeCircusMaximus(batch, HALF - 38, HALF + 22, hillHeight(HALF - 38, HALF + 22) + 1, mark);
  placeAqueduct(batch, HALF + 34, 8, GRID - 12);
  mark(HALF - 22, HALF - 18, 44, 36);

  placeForum(batch, HALF, HALF - 34, hillHeight(HALF, HALF - 34) + 1, mark);
  placeArch(batch, HALF + 24, HALF + 8, hillHeight(HALF + 24, HALF + 8) + 1);
  placeTemple(batch, HALF - 20, HALF - 38, "Venus", mark);
  placeBasilica(batch, HALF + 6, HALF - 40, mark);
  placeInsulae(batch, rng, occupied, canPlace, mark, hillHeight);
  for (let bx = HALF - 40; bx < HALF + 36; bx += 5) {
    for (let bz = HALF + 12; bz < GRID - 8; bz += 5) {
      if (!canPlace(bx, bz, 5, 5, 1)) continue;
      if (tiberChannel(bz)) continue;
      mark(bx, bz, 5, 5);
      const base = hillHeight(bx, bz) + 1;
      for (let xx = 0; xx < 5; xx++) {
        for (let zz = 0; zz < 5; zz++) {
          for (let yy = 0; yy < 8; yy++) batch.push(bx + xx, base + yy, bz + zz, R("brick"));
          batch.push(bx + xx, base + 8, bz + zz, R("roofZ"));
        }
      }
    }
  }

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
  const w = 22;
  const d = 16;
  mark(cx - w / 2, cz - d / 2, w, d);
  for (let x = cx - w / 2 + 1; x < cx + w / 2 - 1; x++) {
    for (let z = cz - d / 2 + 1; z < cz + d / 2 - 1; z++) {
      if ((x + z) % 4 === 0) batch.push(x, baseY, z, R("paving"));
      else batch.push(x, baseY, z, R("cobble"));
    }
  }
  const cols = 14;
  for (let i = 0; i < cols; i++) {
    const px = cx - w / 2 + 1 + i * 1.55;
    for (let h = 0; h < 9; h++) batch.push(Math.floor(px), baseY + 1 + h, Math.floor(cz - d / 2 + 1), R("column"));
    for (let h = 0; h < 9; h++) batch.push(Math.floor(px), baseY + 1 + h, Math.floor(cz + d / 2 - 2), R("column"));
    for (let h = 0; h < 9; h++) batch.push(Math.floor(cx - d / 2 + 1), baseY + 1 + h, Math.floor(cz - w / 2 + 2 + i * 1.4), R("column"));
  }
  for (let x = cx - 5; x < cx + 5; x++) {
    for (let h = 0; h < 6; h++) batch.push(x, baseY + 1 + h, cz, R("travertine"));
  }
  batch.push(cx - 2, baseY + 7, cz - 2, R("gold"), 4, 2, 4);
  for (let sx = -1; sx <= 1; sx++) {
    for (let sz = -1; sz <= 1; sz++) {
      if (sx === 0 && sz === 0) continue;
      for (let h = 0; h < 4; h++) batch.push(cx + sx * 6, baseY + 1 + h, cz + sz * 5, R("shop"));
    }
  }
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

function placeCircusMaximus(batch, cx, cz, baseY, mark) {
  const w = 36;
  const d = 12;
  mark(cx, cz, w, d);
  for (let x = cx; x < cx + w; x++) {
    for (let z = cz; z < cz + d; z++) {
      batch.push(x, baseY, z, R("sand"));
    }
  }
  for (let tier = 0; tier < 6; tier++) {
    for (let x = cx; x < cx + w; x++) {
      batch.push(x, baseY + 1 + tier, cz, R("travertine"));
      batch.push(x, baseY + 1 + tier, cz + d - 1, R("travertine"));
    }
    for (let z = cz; z < cz + d; z++) {
      batch.push(cx, baseY + 1 + tier, z, R("travertine"));
      batch.push(cx + w - 1, baseY + 1 + tier, z, R("travertine"));
    }
  }
}

function placeAqueduct(batch, x0, z0, x1) {
  for (let x = x0; x <= x1; x++) {
    const z = z0 + Math.floor(Math.sin(x * 0.25) * 2);
  for (let arch = 0; arch < 4; arch++) {
      const ax = x + arch * 8;
      for (let h = 0; h < 10; h++) {
        batch.push(ax, 5 + h, z, R("travertine"));
        batch.push(ax + 2, 5 + h, z, R("travertine"));
      }
      batch.push(ax, 15, z, R("paving"));
      batch.push(ax + 1, 15, z, R("paving"));
      batch.push(ax + 2, 15, z, R("paving"));
    }
  }
}

function placeInsulae(batch, rng, occupied, canPlace, mark, hillHeight) {
  let placed = 0;
  for (let tries = 0; tries < 900 && placed < 92; tries++) {
    const w = rng.int(4, 8);
    const d = rng.int(4, 8);
    const h = rng.int(5, 12);
    const x0 = rng.int(6, GRID - w - 6);
    const z0 = rng.int(6, GRID - d - 6);
    if (!canPlace(x0, z0, w, d, 2)) continue;
    if (Math.hypot(x0 - HALF, z0 - HALF) < 22) continue;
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
  for (let i = 0; i < 200; i++) {
    const x = rng.int(4, GRID - 5);
    const z = rng.int(4, GRID - 5);
    if (tiberChannel(z) || Math.hypot(x - HALF, z - HALF) < 24) continue;
    if (hash2(x, z, 77) < 0.55) continue;
    const y = hillHeight(x, z) + 1;
    const tall = rng.chance(0.55);
    if (tall) {
      for (let h = 0; h < 14; h++) batch.push(x, y + h, z, R("cypress"));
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