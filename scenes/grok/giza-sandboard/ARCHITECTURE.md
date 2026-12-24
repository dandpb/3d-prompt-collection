# Giza Pyramid Sandboard Sprint — v1 architecture

Golden downhill sandboard: 10 gates, oasis finish, 90 s timer, chase camera with carve physics. Architect step: two motion models, a pick, then types the single `index.html` module.

## Systems

| System | Owns | Must not own |
| --- | --- | --- |
| Path | CatmullRom + arc-length table, `samplePath(dist)` | Gate UI flash |
| Terrain | FBM heightfield, vertex slope colors | Player steer |
| Gates | Posts, beacons, ordered `u`, pass tests | Camera FOV |
| Player | Board pose, lateral offset, speed, tuck | Path build |
| FX | Sand spray, gate pulse DOM, FOV bump | Timer bonus math |
| Camera | Chase lag, roll coupling, velocity pull-back | Terrain FBM |
| HUD | Timer, gates, speed, reset | Proof autopilot |
| Proof API | `window.__giza`, autopilot steer | Game balance |

## Shape A — rigid body on heightfield

Sphere/capsule cast along `heightAt(x,z)` with velocity integration, collision response on dunes.

- Rich slides and jumps; unstable gates on steep mesh, heavier proof.

## Shape B — arc-length `pathDist` + lateral `carveOffset`

Forward motion from gravity along `samplePath(dist).tangent`; steering integrates **edge pressure** (lateral velocity with damping). World pose = path position + right × offset. Gates trigger when `pathDist` crosses `gate.u × totalDist` and `|offset| < width`.

- Matches prompt (instant slide, readable gate line); autopilot can finish in headless proof.
- Dunes are visual heightfield; path samples sit slightly above `heightAt`.

## Pick: Shape B

Shipped in v1 with carve banking, sand spray, gate time bonuses (+3 s, capped). See `SPEC.md` for sharpened feel targets.

## Proof (`scripts/prove.mjs`)

Static server → Playwright + SwiftShader → autopilot steers toward active gate → requires 10 gates + finish, no console errors → `/opt/cursor/artifacts`.
