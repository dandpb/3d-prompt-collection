import * as THREE from "three";
import { mulberry32 } from "./rng.js";

export const TILE_PX = 16;
export const ATLAS_TILES = 32;
export const TILES_PER_MATERIAL = 4;

// Shader behaviour flags per material (mirrored in the voxel shader).
export const F = {
  WINDOWS: 1, // side faces: window grid relative to the box (insula upper floors)
  TOP_VARIANTS: 2, // top faces pick tile 0/2/3 by cell hash
  SIDE_VARIANTS: 4, // side faces pick tile 1/2/3 by cell hash
  SWAY: 8, // foliage sways in the wind
  ROTATE_TOP: 16, // top-face pattern rotated 90 degrees (roof ridges along z)
  BOX_UV: 32, // one tile per box face (people, small props)
  NO_EDGE: 64, // no voxel edge darkening
  FRINGE: 128, // side faces: tile 2 on the top voxel row of the box (grass fringe)
  ARCADE: 256, // side faces: arched openings every 3 voxels (shopfronts, porticoes)
};

const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

// Each painter returns [r,g,b] (sRGB 0-255) or [r,g,b,a] where a < 255 marks "do not tint".
const painters = {
  speckle(base, amount = 0.08, accent = null, accentRate = 0) {
    return (x, y, r) => {
      if (accent && r() < accentRate) return accent;
      return shade(base, 1 - amount + r() * amount * 2);
    };
  },
  grassTop() {
    const base = hex(0x86a84e);
    return (x, y, r) => {
      const v = r();
      if (v < 0.015) return hex(0xf1e3a0);
      if (v < 0.025) return hex(0xe8ecf2);
      if (v < 0.2) return shade(base, 1.12);
      if (v < 0.32) return shade(base, 0.86);
      return shade(base, 0.96 + r() * 0.08);
    };
  },
  grassFringe() {
    const grass = hex(0x86a84e);
    const dirt = hex(0x9b7651);
    return (x, y, r) => {
      const edge = 3 + ((x * 7 + 3) % 5 === 0 ? 2 : (x * 3) % 4 === 1 ? 1 : 0);
      if (y < edge) return shade(grass, 0.88 + r() * 0.16);
      return shade(dirt, 0.9 + r() * 0.16);
    };
  },
  cobble(base, joint) {
    // tileable voronoi paving ("basoli")
    return (x, y, r, seeds) => {
      let d1 = 1e9;
      let d2 = 1e9;
      let id = 0;
      for (let i = 0; i < seeds.length; i++) {
        for (let ox = -16; ox <= 16; ox += 16) {
          for (let oy = -16; oy <= 16; oy += 16) {
            const dx = x + 0.5 - (seeds[i][0] + ox);
            const dy = y + 0.5 - (seeds[i][1] + oy);
            const d = dx * dx + dy * dy;
            if (d < d1) {
              d2 = d1;
              d1 = d;
              id = i;
            } else if (d < d2) d2 = d;
          }
        }
      }
      const edge = Math.sqrt(d2) - Math.sqrt(d1);
      if (edge < 1.1) return joint;
      return shade(base, 0.86 + (id % 5) * 0.06 + r() * 0.05);
    };
  },
  blocks(base, line, bw, bh, pores = 0) {
    return (x, y, r) => {
      const row = Math.floor(y / bh);
      const off = row % 2 ? bw / 2 : 0;
      if (y % bh === 0 || (x + off) % bw === 0) return line;
      if (pores && r() < pores) return shade(base, 0.84);
      return shade(base, 0.95 + r() * 0.08);
    };
  },
  marble(base, vein) {
    return (x, y, r) => {
      const v = Math.sin((x * 0.9 + y * 0.45) + Math.sin(y * 0.7) * 2.2);
      if (Math.abs(v) < 0.09) return vein;
      return shade(base, 0.97 + r() * 0.04);
    };
  },
  roofTop(base, rotate) {
    return (x, y, r) => {
      const a = rotate ? y : x;
      const b = rotate ? x : y;
      const ridge = a % 4;
      let c = ridge === 0 ? shade(base, 0.78) : ridge === 1 ? shade(base, 1.12) : ridge === 2 ? shade(base, 1.02) : shade(base, 0.92);
      if (b % 8 === 0) c = shade(c, 0.88);
      return shade(c, 0.95 + r() * 0.08);
    };
  },
  roofSide(base) {
    return (x, y, r) => {
      if (y < 5) return shade(base, (x % 4 < 2 ? 1.08 : 0.86) * (0.95 + r() * 0.08));
      return shade(base, 0.8 + r() * 0.06);
    };
  },
  gold() {
    const base = hex(0xe0ad3a);
    return (x, y, r) => {
      const ridge = x % 4;
      const k = ridge === 0 ? 0.78 : ridge === 1 ? 1.18 : 1.0;
      const glint = (x + y * 2) % 13 === 0 ? 1.15 : 1;
      return shade(base, k * glint * (0.96 + r() * 0.06));
    };
  },
  plaster(base, window = 0) {
    return (x, y, r) => {
      if (window === 1 && x >= 3 && x <= 12 && y >= 2 && y <= 15) {
        if (x === 3 || x === 12 || y === 2) return shade(base, 0.72);
        return hex(0x2b211b);
      }
      if (window === 2 && x >= 3 && x <= 12 && y >= 2 && y <= 15) {
        if (x === 3 || x === 12 || y === 2) return shade(base, 0.72);
        if (x === 7 || x === 8) return hex(0x4a3221);
        return hex(0x7a5232);
      }
      const n = Math.sin(x * 0.7 + y * 0.3) * 0.02;
      return shade(base, 0.96 + n + r() * 0.05);
    };
  },
  shopfront() {
    const wall = hex(0xefe2c8);
    return (x, y, r) => {
      if (x >= 2 && x <= 13 && y >= 4) {
        if (x === 2 || x === 13) return hex(0x6b4a2c);
        if (y < 8) return hex(0x2a1f18);
        return (x % 3 === 0 ? hex(0x5c3d24) : hex(0x7b5533)).map((c) => c * (0.95 + r() * 0.08));
      }
      return shade(wall, 0.95 + r() * 0.06);
    };
  },
  arcade(base) {
    // round-headed opening, opening spans x 3..12
    return (x, y, r) => {
      const cx = 7.5;
      const dx = x - cx;
      const inArch = (y >= 6 && Math.abs(dx) <= 4.6) || (y < 6 && dx * dx + (y - 6) * (y - 6) <= 4.6 * 4.6 && y >= 2);
      if (inArch) return [34, 27, 22, 128];
      return shade(base, 0.95 + r() * 0.06);
    };
  },
  wood() {
    const base = hex(0x8a5a32);
    return (x, y, r) => {
      if (x % 4 === 0) return shade(base, 0.7);
      return shade(base, 0.9 + Math.sin(y * 0.9 + x) * 0.06 + r() * 0.06);
    };
  },
  foliage(base) {
    return (x, y, r) => {
      const v = r();
      if (v < 0.12) return shade(base, 0.68);
      if (v < 0.3) return shade(base, 1.18);
      return shade(base, 0.92 + r() * 0.14);
    };
  },
  bark() {
    const base = hex(0x6b4a33);
    return (x, y, r) => shade(base, (x % 3 === 0 ? 0.78 : 1) * (0.9 + r() * 0.15));
  },
  cloth(base, stripe = null) {
    return (x, y, r) => {
      if (stripe && (x % 8 < 3)) return shade(stripe, 0.95 + r() * 0.05);
      return shade(base, ((x + y) % 2 ? 0.98 : 1.02) * (0.97 + r() * 0.04));
    };
  },
  bronze() {
    const base = hex(0xb08445);
    return (x, y, r) => {
      if (r() < 0.06) return hex(0x6f8f6a);
      return shade(base, 0.85 + Math.sin(x * 0.8 + y * 0.4) * 0.12 + r() * 0.06);
    };
  },
  person() {
    // seated spectator, front: hair, face, tunic (tinted), legs
    return (x, y, r) => {
      if (y < 2) return [58, 42, 30, 128];
      if (y < 6) return x >= 3 && x <= 12 ? [214, 164, 120, 128] : [214, 164, 120, 128];
      if (y < 13) return shade([250, 250, 250], 0.92 + r() * 0.08);
      return [120, 92, 70, 128];
    };
  },
  personTop() {
    return () => [58, 42, 30, 128];
  },
  fields(base, rowColor) {
    return (x, y, r) => (y % 4 === 0 ? rowColor : shade(base, 0.92 + r() * 0.12));
  },
  water() {
    const base = hex(0x3f86a8);
    return (x, y, r) => shade(base, 0.92 + r() * 0.12);
  },
  fluted(base) {
    return (x, y, r) => shade(base, (x % 4 === 0 ? 0.8 : x % 4 === 2 ? 1.05 : 0.97) * (0.98 + r() * 0.03));
  },
  frieze(base, accent) {
    return (x, y, r) => {
      if (y < 2 || y > 13) return shade(base, 0.85);
      if ((x + (y >> 2)) % 6 < 2 && y > 4 && y < 11) return accent;
      return shade(base, 0.97 + r() * 0.04);
    };
  },
};

// name: [flags, top, side, alt2, alt3]
const DEFS = {
  grass: [F.TOP_VARIANTS | F.FRINGE, painters.grassTop(), painters.speckle(hex(0x9b7651), 0.1), painters.grassFringe(), painters.grassTop()],
  dirt: [F.TOP_VARIANTS, painters.speckle(hex(0xb48a5a), 0.1, hex(0x8a6844), 0.06), painters.speckle(hex(0x9b7651), 0.1), painters.speckle(hex(0xc29a68), 0.08), painters.speckle(hex(0xa98053), 0.1)],
  sand: [0, painters.speckle(hex(0xdcc08c), 0.06, hex(0xc4a676), 0.08), painters.speckle(hex(0xc9ab7b), 0.08), null, null],
  cobble: [F.TOP_VARIANTS, null, painters.speckle(hex(0x6b6660), 0.1), null, null],
  paving: [F.TOP_VARIANTS, painters.blocks(hex(0xe3d6bb), hex(0xc4b493), 8, 8), painters.blocks(hex(0xd9cbae), hex(0xbcab8b), 8, 4), painters.blocks(hex(0xe8dcc4), hex(0xc8b99a), 16, 8), painters.blocks(hex(0xdfd1b4), hex(0xc4b493), 8, 16)],
  travertine: [F.SIDE_VARIANTS, painters.blocks(hex(0xe9dcc0), hex(0xcdbd9c), 16, 8, 0.05), painters.blocks(hex(0xe6d8ba), hex(0xc9b896), 16, 8, 0.06), painters.blocks(hex(0xece0c6), hex(0xd0c0a0), 8, 8, 0.05), painters.blocks(hex(0xe2d3b3), hex(0xc6b493), 16, 4, 0.06)],
  marble: [0, painters.marble(hex(0xf3f0ea), hex(0xd6d1c8)), painters.marble(hex(0xefebe4), hex(0xd3cec4)), null, null],
  column: [0, painters.marble(hex(0xf3f0ea), hex(0xd6d1c8)), painters.fluted(hex(0xf0ece4)), null, null],
  granite: [0, painters.speckle(hex(0x9a9894), 0.12, hex(0x6e6c6a), 0.15), painters.fluted(hex(0x9a9894)), null, null],
  giallo: [0, painters.speckle(hex(0xe5c873), 0.06), painters.fluted(hex(0xe2c46e)), null, null],
  porphyry: [0, painters.speckle(hex(0x7d2f3c), 0.08, hex(0xc08088), 0.08), painters.speckle(hex(0x772c39), 0.08, hex(0xb77a80), 0.08), null, null],
  frieze: [0, painters.marble(hex(0xf3f0ea), hex(0xd6d1c8)), painters.frieze(hex(0xf0ece4), hex(0xc9a24a)), null, null],
  roofX: [F.NO_EDGE, painters.roofTop(hex(0xc8642e), false), painters.roofSide(hex(0xc8642e)), null, null],
  roofZ: [F.NO_EDGE | F.ROTATE_TOP, painters.roofTop(hex(0xc8642e), false), painters.roofSide(hex(0xc8642e)), null, null],
  gold: [F.NO_EDGE, painters.gold(), painters.gold(), null, null],
  brick: [0, painters.blocks(hex(0xa9583d), hex(0xcbb59b), 8, 2), painters.blocks(hex(0xa5533a), hex(0xc9b49a), 8, 2), null, null],
  plaster: [F.WINDOWS, painters.plaster(hex(0xefe2c8)), painters.plaster(hex(0xefe2c8)), painters.plaster(hex(0xefe2c8), 1), painters.plaster(hex(0xefe2c8), 2)],
  wall: [0, painters.plaster(hex(0xefe2c8)), painters.plaster(hex(0xefe2c8)), null, null],
  shop: [0, painters.plaster(hex(0xefe2c8)), painters.shopfront(), null, null],
  arcade: [F.ARCADE, painters.blocks(hex(0xe9dcc0), hex(0xcdbd9c), 16, 8), painters.arcade(hex(0xe6d8ba)), null, null],
  tufa: [0, painters.blocks(hex(0xbfae80), hex(0x9c8c62), 8, 4, 0.08), painters.blocks(hex(0xb9a77a), hex(0x978759), 8, 4, 0.08), null, null],
  wood: [0, painters.wood(), painters.wood(), null, null],
  cypress: [F.SWAY | F.NO_EDGE, painters.foliage(hex(0x34552d)), painters.foliage(hex(0x2f4f2a)), null, null],
  pine: [F.SWAY | F.NO_EDGE, painters.foliage(hex(0x58833b)), painters.foliage(hex(0x4a7432)), null, null],
  olive: [F.SWAY | F.NO_EDGE, painters.foliage(hex(0x93a26f)), painters.foliage(hex(0x84945f)), null, null],
  hedge: [F.NO_EDGE, painters.foliage(hex(0x5b9440)), painters.foliage(hex(0x4f8638)), null, null],
  bark: [0, painters.bark(), painters.bark(), null, null],
  riverbed: [0, painters.speckle(hex(0x6a6446), 0.12, hex(0x585238), 0.1), painters.speckle(hex(0x6a6446), 0.12), null, null],
  embank: [0, painters.blocks(hex(0xa39d92), hex(0x857f74), 8, 4), painters.blocks(hex(0x9d978c), hex(0x7e786d), 8, 4), null, null],
  cloth: [F.NO_EDGE, painters.cloth(hex(0xf3e9d2)), painters.cloth(hex(0xf3e9d2)), null, null],
  clothStripe: [F.NO_EDGE, painters.cloth(hex(0xf3e9d2), hex(0xb8432f)), painters.cloth(hex(0xf3e9d2), hex(0xb8432f)), null, null],
  bronze: [0, painters.bronze(), painters.bronze(), null, null],
  dark: [F.NO_EDGE, painters.speckle(hex(0x2c231d), 0.08), painters.speckle(hex(0x2a211b), 0.08), null, null],
  wheat: [F.NO_EDGE, painters.fields(hex(0xd8b75e), hex(0xb8963f)), painters.speckle(hex(0x9b7651), 0.1), null, null],
  crops: [F.NO_EDGE, painters.fields(hex(0x91a84c), hex(0x6f8a36)), painters.speckle(hex(0x9b7651), 0.1), null, null],
  rock: [0, painters.speckle(hex(0xa19580), 0.12, hex(0x7f735f), 0.12), painters.blocks(hex(0x9a8f7c), hex(0x7d725f), 16, 5, 0.1), null, null],
  person: [F.BOX_UV | F.NO_EDGE, painters.personTop(), painters.person(), null, null],
  skin: [F.NO_EDGE, painters.speckle(hex(0xd6a478), 0.04), painters.speckle(hex(0xd6a478), 0.04), null, null],
  paint: [F.NO_EDGE, painters.speckle(hex(0xf6f6f6), 0.03), painters.speckle(hex(0xf6f6f6), 0.03), null, null],
  channel: [F.NO_EDGE, painters.water(), painters.blocks(hex(0xa39d92), hex(0x857f74), 8, 4), null, null],
  stone: [0, painters.blocks(hex(0xb3ab9c), hex(0x948b7b), 8, 8, 0.05), painters.blocks(hex(0xada593), hex(0x8d8473), 8, 4, 0.05), null, null],
};

export const MAT = {};
export const MAT_FLAGS = [];
Object.keys(DEFS).forEach((name, i) => {
  MAT[name] = i;
  MAT_FLAGS[i] = DEFS[name][0];
});
export const MATERIAL_COUNT = Object.keys(DEFS).length;

function cobbleSeeds(rnd) {
  const seeds = [];
  for (let i = 0; i < 5; i++) seeds.push([rnd() * 16, rnd() * 16]);
  return seeds;
}

export function createAtlas() {
  const size = TILE_PX * ATLAS_TILES;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: false });
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rnd = mulberry32(1337);

  const paintTile = (tileIndex, painter, seeds) => {
    const tx = (tileIndex % ATLAS_TILES) * TILE_PX;
    const ty = Math.floor(tileIndex / ATLAS_TILES) * TILE_PX;
    for (let y = 0; y < TILE_PX; y++) {
      for (let x = 0; x < TILE_PX; x++) {
        const c = painter(x, y, rnd, seeds);
        const o = ((ty + y) * size + tx + x) * 4;
        data[o] = Math.max(0, Math.min(255, c[0]));
        data[o + 1] = Math.max(0, Math.min(255, c[1]));
        data[o + 2] = Math.max(0, Math.min(255, c[2]));
        data[o + 3] = c.length > 3 ? c[3] : 255;
      }
    }
  };

  Object.keys(DEFS).forEach((name, m) => {
    const def = DEFS[name];
    for (let k = 0; k < TILES_PER_MATERIAL; k++) {
      let painter = def[1 + k];
      let seeds = null;
      if (name === "cobble" && (k === 0 || k >= 2)) {
        painter = painters.cobble(hex(0x77716a), hex(0x48443f));
        seeds = cobbleSeeds(rnd);
      }
      if (!painter) painter = def[k === 0 ? 1 : 2] || def[1];
      if (name === "cobble" && !seeds && k === 1) painter = def[2];
      paintTile(m * TILES_PER_MATERIAL + k, painter, seeds);
    }
  });

  ctx.putImageData(img, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.premultiplyAlpha = false;
  texture.anisotropy = 4;
  return { texture, canvas };
}

// Reference colours (sRGB hex) used for instance tints.
export const TINT = {
  white: 0xffffff,
  ochre: 0xf2c98a,
  sienna: 0xe0a070,
  rose: 0xf0b8a0,
  pompeian: 0xd98572,
  cream: 0xfff3dc,
  yellow: 0xf7dc9a,
  stoneWarm: 0xf6ead2,
  dryGrass: 0xd9c27a,
  lushGrass: 0x9ccf7a,
};

export const ROOF_TINTS = [0xffffff, 0xf2d6c2, 0xffe2c8, 0xe8c0a8, 0xf8cdb0, 0xd9b49c];
export const WALL_TINTS = [TINT.ochre, TINT.sienna, TINT.rose, TINT.pompeian, TINT.cream, TINT.yellow, 0xf4d9b0, 0xe8c49a, 0xf0d0b8];
export const TUNIC_COLORS = [0xf4f1ea, 0xece6d8, 0xb8432f, 0x3f6fa8, 0xd7a13a, 0x5b8a4a, 0x8a4f9e, 0xc8763a, 0x7a5a3a, 0xe2d5b8, 0x9e2f2f, 0x2f5f8a];
