# Thames Loop Toy Island — v1 architecture

Compact voxel London on a tabletop plinth: one hero island, the Thames as a toy-blue ribbon looping around and through it, landmark clusters, bridges, river boats, and a short viaduct line. Architect step: two layout shapes, a pick, then types the single `index.html` module fills.

## Systems

| System | Owns | Must not own |
| --- | --- | --- |
| Plinth | Pedestal slab, optional slow spin | Landmark meshes |
| Island terrain | Grass cap, earth rim, park tiles | River sampling |
| River network | Splines, water instancing, boat paths | Bridge rigid bodies |
| Bridges | Deck + towers at fixed crossings | Boat logic |
| Landmarks | Voxel groups per cluster | Camera presets |
| Viaduct / tunnel | Short train spline, cutaway arch | River mesh |
| Traffic | Boats, trains, buses, ducks | HUD wiring |
| Props | Instanced trees, flags, crowd specks | Animation timing |
| Camera | Orbit, plinth-compensated target, presets | Label DOM |
| HUD | Sliders, toggles, labels overlay | Three.js loop |

## Shape A — perimeter moat only

River as a single oval channel around the island; landmarks on the disk; one outer boat loop.

- Clear tabletop read; Thames does not cut through the island.
- Weaker “ribbon through the city” fantasy from the prompt.

## Shape B — outer ribbon plus inner channel loop

Closed spline: outer arc (~60% of loop) plus inner channel bisecting the island (Westminster ↔ Tower corridor). Three bridges: north park, center (Tower), west spur. Boats share one parameter along the full loop.

- Matches prompt “looping around **and through**”.
- Single `sampleRiver(t)` for boats and water tiles.
- Bridges placed at fixed `t` values on the spline.

## Pick: Shape B

Readable loops, bridge hero shots, and boats visibly circling the full ribbon. Cut: separate side-pool animation (all traffic uses main loop).

## River / spline types

```text
RiverPoint { x, y, z }

RiverLoop {
  points[]              // CatmullRom control polyline (closed)
  length                // total arc length
}

RiverSample {
  pos: Vector3
  tangent: Vector3
  u: number             // 0..1
}

BridgeSlot { u, name, towerSpan }
```

`sampleRiver(loop, u)` → world pose on water surface (`y ≈ 0.45` on plinth top).

## Boat / train types

```text
Boat { group, phase, speedMul }
Train { group, phase, edge: viaductSpline }
Bus { instanced index, path on island roads (circular) }

PlinthState { spinEnabled, spinSpeed }
TrafficState { boatCount, boatSpeedMul }
```

## Landmarks (clusters on island)

| Cluster | Silhouette cues (v1) |
| --- | --- |
| Westminster | Clock tower, gold crown, gothic flank |
| South Bank | London Eye rim + pods, pier hint |
| Tower Bridge | Twin towers, blue deck, bascule gap |
| St Paul's | Grey dome, paired towers |
| The Shard | Blue glass wedge |
| Battersea | Four cream chimneys |
| Buckingham + park | Low palace block, green forecourt, flags |

Highlight mode: emissive pulse on cluster root + HUD label pins.

## Interaction + camera

- **Rotating plinth** — toggles `worldGroup.rotation.y` drift.
- **River traffic** — boat count 0–6, speed scalar.
- **Labels / highlight** — show cluster names + emissive boost.
- **Presets** — `island`, `river`, `bridge`, `skyline` fixed eye/target.
- Orbit always enabled; plinth spin does not hijack camera (target stays world center).

## Render / perf

- `InstancedMesh` for water tiles, trees, windows, crowd dots.
- `devicePixelRatio` clamp 2; shadow map 1024.
- Target ≥55 FPS; proof uses SwiftShader headless.

## Module order (`index.html`)

1. `palette` / materials  
2. `voxel` helpers  
3. `plinth` + `worldGroup`  
4. `river` — loop build, water instances, boats  
5. `island` — grass, parks, roads  
6. `bridges`  
7. `landmarks` — seven builders  
8. `viaduct` + train + buses + ducks  
9. `camera` + presets  
10. `hud` + labels  
11. `main` — loop, `window.__thamesIsland` proof API  

`vendor/three` — three.js r168+ (same pin as sibling grok scenes). Import map: `"three"`, `"three/addons/"`.

## Proof hooks (`window.__thamesIsland`)

`ready`, `frame`, `boatCount`, `setRiverTraffic(n)`, `setPlinthSpin(on)`, `setLabels(on)`, `preset(name)`, `overview()`.

`scripts/prove.mjs` — local static server, Playwright, three PNGs + webm + fps + console to `/opt/cursor/artifacts`.

## v1 cuts (quality over quantity)

- One river loop (no secondary dock pool).
- Trains: single short viaduct consist, no junction network.
- Buses follow a simple oval on the island, not road graph AI.
- Buckingham interior omitted; park is instanced trees only.
- No audio; no night mode.