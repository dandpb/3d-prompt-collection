# London Toy Train Table — v1 architecture

Bright voxel toy-railway London on a wooden play-table: loops, landmarks, Thames strips, and readable train motion. Architect step: two layout shapes, a pick, then types the single `index.html` module fills.

## Systems

| System | Owns | Must not own |
| --- | --- | --- |
| Table / base | Wood slab, legs, sky backdrop | Track math |
| Track graph | Nodes, edges, splines, switches, tunnel flags | Train meshes |
| Trains | Cars, speed, path parameter `u`, consist type | Landmark geometry |
| Landmarks | Static voxel groups at fixed table coords | Animation |
| Props | Instanced trees, sleepers, river tiles | UI state |
| Camera | Orbit, follow target, preset poses | Track topology |
| HUD | Sliders, toggles, preset buttons | Three.js render loop |

## Shape A — single closed CatmullRom loop

One spline around the table perimeter; landmarks placed outside the loop; trains share one curve with different `u` offsets.

- Simple motion, one switch impossible without branch geometry.
- All trains co-travel; weak “multiple loops” fantasy.

## Shape B — merged spline graph with one junction switch

Main oval plus a inner spur through “Westminster station”; a binary switch at the junction selects **outer loop** vs **river spur** (Tower Bridge ↔ Eye). Separate timing offsets simulate multiple services.

- Trains visibly reroute when the switch flips.
- Still one continuous polyline list for sampling (piecewise splines).
- Fits v1 scope: 2–3 consists, one switch, cutaway tunnel segment on the spur.

## Pick: Shape B

Readable toy layout, switch drama, and staggered consists without simulating full network routing. Cut: DLR third loop as separate spline (DLR is a short consist on the outer loop only).

## Track / spline types

```text
TrackPoint { x, y, z }
SwitchState = outer | spur

TrackEdge {
  id
  points[]           // CatmullRom control polyline
  length             // precomputed arc length
  tunnelStart, tunnelEnd  // normalized 0..1 along edge for cutaway
  isSpur             // false = main oval
}

TrackNetwork {
  edges[]
  junctionU          // parameter on main where spur branches
  switch: SwitchState
}

Sample { pos: Vector3, tangent: Vector3, normal: Vector3, edgeId, u }
```

`sampleAt(network, globalU)` walks accumulated edge lengths and returns world pose + bank angle from tangent.

## Train types

```text
TrainKind = toyRed | tube | dlrShuttle

CarSpec { length, color, windowRows }
Train {
  id, kind
  edgeProgress       // global u along network
  speed              // units per second (table scale)
  cars[]             // local offsets behind engine
  mesh: Group
  routeBias          // optional: prefers spur when switch matches
}
```

Motion: `progress += speed * dt`; at junction, if `switch == spur` and consist is tube/toy, blend onto spur edge via precomputed branch `u` map (v1: all trains follow active branch — switch chooses which spline list is “active” for everyone for toy clarity).

## Landmarks (voxel builders)

Each builder returns `THREE.Group` at a fixed `(x,z)` on the table:

| Landmark | Silhouette cues (v1) |
| --- | --- |
| Elizabeth Tower / Westminster | Clock tower, Big Ben gold, gothic flank, bridge hint |
| Tower Bridge | Twin towers, blue suspension, bascule gap |
| London Eye | White rim, radial spokes, yellow pods |
| St Paul's | Grey dome, paired towers |
| The Shard | Blue glass wedge |
| Battersea | Four cream chimneys, red brick base |

Parks: instanced green voxels; Thames: two parallel blue ribbons with procedural shimmer.

## Interaction + camera

- **Switch toggle** — flips `SwitchState`, animates points (0.4 s).
- **Train count** — 1–3 consists; **speed** — scalar multiplier.
- **Tunnel cutaway** — hides arch mesh segment on spur when on.
- **Follow train** — orbit targets lead car; **Overview** — default three-quarter table.
- **Presets** — `table`, `bridge`, `station`, `tunnel` fixed eye/target.

## Render / perf

- `InstancedMesh` for sleepers (along samples), trees (park scatter), small windows (landmark batches).
- `devicePixelRatio` clamp 2; shadow map 1024; frustum culling on groups.
- Target ≥55 FPS on GPU; proof uses SwiftShader headless.

## Module order (`index.html`)

1. `palette` / materials  
2. `voxel` — unit box helper, stacked bricks  
3. `table` — wood base  
4. `track` — network build, sampling, instanced rails/sleepers  
5. `landmarks` — six builders + river/parks  
6. `trains` — mesh factories, update loop  
7. `camera` — presets + follow  
8. `hud` — controls  
9. `main` — loop, `window.__londonTrain` proof API  

`vendor/three` — three.js r168+ (same pin as sibling grok scenes). Import map: `"three"`, `"three/addons/"`.

## Proof hooks (`window.__londonTrain`)

`ready`, `frame`, `trainCount`, `setSwitch`, `setSpeed`, `setTrainCount`, `setCutaway`, `preset(name)`, `follow(index)`, `overview()`.

`scripts/prove.mjs` — local static server, Playwright, three PNGs + webm + fps + console to `/opt/cursor/artifacts`.

## v1 cuts (quality over quantity)

- One functional switch (not branching tree); all trains share active route for clarity.
- DLR is one short yellow consist, not a separate loop.
- Stations are platforms + signs, not interior detail.
- Battersea / Shard voxel detail reduced vs Westminster / Tower Bridge hero passes.
- No audio; no night mode.