# London Brick Mega Playset — v1 architecture

Bright toy-brick London at compressed scale: eight hero landmarks, Thames corridor, instanced life, orbit camera. Architect note before implementation: one render path, one brick pool, landmarks as scripted brick recipes.

## Systems map

| System | Owns | Must not own |
| --- | --- | --- |
| `BrickPool` | Color batches, instance matrices, rebuild | Landmark semantics |
| `Landmarks` | Voxel recipes → pool writes | Animation timing |
| `Terrain` | Base plate, parks, roads, quays | Vehicle physics |
| `Thames` | Water mesh, sparkle shader | Bridge mechanics |
| `Motion` | Buses, cabs, boats, tube, eye, bridge, pigeons, crowds | Three scene graph |
| `CameraRig` | Hero pose, presets, OrbitControls sync | Input DOM |
| `HUD` | Sliders, toggles, labels | Simulation |
| `Render` | Lights, sky, shadows, loop | Brick placement |

## Pick: single-file module graph (Shape A)

**Shape A — one `index.html` with ordered inline modules** (matches collection convention).

**Shape B — split ESM files** would ease maintenance but violates “single self-contained index.html” and complicates publish-app static hosting.

Shape A wins: import map + vendored Three only; logic lives in `<script type="module">` sections.

## World layout (compressed, not geographic)

```
        N (Buckingham, parks)
W ─────────────────────────── E
   Battersea    Westminster │ Eye    St Paul's │ Tower Bridge
   (S bank)     (N bank)     │ (S)    (N bank)  │ Shard (S)
        ═════════ Thames (bright ribbon) ═════════
```

- Origin near Westminster; +X east along the Thames; Z north/south across banks.
- Scale: brick edge **0.42 world units** (~toy stud); city footprint roughly **220 × 140** bricks.

## Core types

```text
BrickColor = number   // 0xRRGGBB
Vec3i      = [ix, iy, iz]  // integer brick coords

LandmarkId =
  | westminster | londonEye | towerBridge | stPauls
  | shard | buckingham | battersea

BrickPool {
  brickSize: number
  batches: Map<BrickColor, { matrices: Matrix4[], count }>
  meshes: InstancedMesh[]
  addBrick(ix, iy, iz, color, tint?)
  addBox(ix0, iy0, iz0, sx, sy, sz, color)   // fill solid
  build(scene): void
}

MotionAgent { path: Curve3, speed, phase, mesh | instanceSlot }
TowerBridgeState { lift: 0..1, timer, boatGate }
LondonEyeState { angle, rpm }
```

## Landmarks (v1 fidelity targets)

Each landmark is a **function `(pool, anchorIx, anchorIz, bankSign)`** that only calls `addBrick` / `addBox`. Silhouette beats floorplan accuracy.

| Landmark | Hero read | v1 detail |
| --- | --- | --- |
| Westminster | Clock tower + palace wings | Elizabeth Tower, 4 clock faces (gold), Gothic layering |
| London Eye | White A-frame + rim | Rotating instanced capsule “pods”, slow RPM |
| Tower Bridge | Blue-white towers + road | Bascules hinge lift ~12s cycle for boat |
| St Paul’s | Grey dome + cross | Stepped drum, west steps |
| The Shard | Blue glass wedge | Tapered extrusion, bright glass material |
| Buckingham | Cream facade | Central arch, balcony, flag |
| Battersea | Four chimneys | Mint-cream brick, stepped roof |

**Filler city**: low brick terraces, bridge decks (Waterloo-style simple slab), pocket parks (green plates + instanced tree bricks), lamp posts.

## Materials and light

- `MeshStandardMaterial` per batch color; emissive accents on clocks, windows (night-free v1).
- **High-key sun**: `HemisphereLight` + directional shadow (1024 map, PCF).
- Sky: gradient shader on large sphere; 6–8 soft cloud billboards.
- Water: simple translucent blue plane, UV scroll + sparkle points (no FFT).

## Motion (already moving on load)

| Layer | Implementation |
| --- | --- |
| Red buses / black cabs | `CatmullRomCurve3` loops on roads; matrix along curve by `phase` |
| River boats | Thames centerline; yield when bridge lift < 0.3 clearance |
| Tube | Short visible viaduct + 3-carriage train loop |
| Eye | Rotate wheel group; pods counter-rotate slightly |
| Tower Bridge | Sinusoidal lift schedule; pause traffic on deck |
| Pigeons / crowds | Instanced dots; bob + slow wander noise |
| Flags | Sin ripple on vertex shader or boneless rotate |

Traffic density slider scales **active agent count** (reuses instances, hides extras).

## Camera and controls

- **Hero**: azimuth ~38°, polar ~52°, target `(30, 8, 0)` — full playset in frame, no title card.
- OrbitControls: damping, min/max distance, polar clamp.
- Presets (keys 1–4): `hero`, `westminster`, `river`, `skyline`.
- Reset button / `R` → hero.

HUD (compact, pointer-events on panel only): labels toggle, traffic slider, boat/train toggle, preset chips — **not** a title menu.

## Module order in `index.html`

1. `constants` — colors, layout anchors  
2. `brickPool` — batching + build  
3. `terrain` + `thames`  
4. `landmarks/*` recipes (inline functions)  
5. `motion` — curves, agents, bridge/eye state machines  
6. `scene` — lights, sky, build all  
7. `hud` + `input`  
8. `main` — resize, DPR clamp ≤ 2, loop, `window.__london`

## Proof hooks (`window.__london`)

```text
ready: boolean
landmarks: LandmarkId[]   // built list
preset(name): void
trafficDensity: number
boatsEnabled: boolean
sampleFps(): Promise<{ median, samples }>
checksum(): number       // instance count hash for regression
```

`scripts/prove.mjs`: static server, Chromium + SwiftShader, wait for `ready`, screenshots (overview / landmark / closeup), ~8s clip with on-screen **“Made-by: Grok (Playground 3D)”** overlay, FPS median, fail on console errors.

## Performance budget

- Target **≥55 FPS** on a modern laptop GPU; headless SwiftShader proof will be lower (documented).
- `devicePixelRatio = min(devicePixelRatio, 2)`.
- Brick instances: aim **< 45k** live instances across batches; filler kept coarse.
- Shadows: one directional; no per-object shadows except hero landmarks optional.
- No postprocessing stack in v1.

## v1 cuts (quality over quantity)

Documented deferrals — not bugs:

| Cut | Reason |
| --- | --- |
| No interior rooms / playset base plinth | Focus on skyline silhouettes |
| No cyclist / pigeon individuation beyond instanced bob | Crowd readability only |
| No physical water or reflections | Bright toy water per brief |
| No rain, night, or mood grade | Bright daylight only |
| Labels: text sprites only, no callout lines | HUD toggle |
| No rotating plinth (prompt #37) | Out of scope for #36 |
| Tube only one visible viaduct loop | Motion hint vs full network |
| Quality selector | Single tier; pool size fixed |

## Attribution (required)

- Scene `README.md` block with prompt #36 + run instructions.
- `MADE_BY.json` with agent metadata.
- Fixed corner DOM: **made by Grok**.
- Proof trailer encodes **Made-by: Grok (Playground 3D)**.

## Vendor

Three.js **0.188.0** under `vendor/three/`; import map `"three"` and `"three/addons/"` → offline addons path (`OrbitControls`).