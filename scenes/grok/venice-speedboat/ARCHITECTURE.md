# Venice Canal Speedboat Run — v1 architecture

Bright procedural Venice canal race: steer a speedboat through glowing bridge gates before the timer hits zero. Architect step: two locomotion shapes, a pick, then types the single `index.html` module fills.

## Systems

| System | Owns | Must not own |
| --- | --- | --- |
| Course | Centerline samples, gate placements, finish dock | Boat physics |
| City | Procedural façades, bridges, poles, gondolas, laundry | HUD |
| Water | Plane mesh, shimmer uniform, wake sprites | Collision rules |
| Boat | Mesh, yaw, speed, lateral pose | Building geometry |
| Gates | Arch meshes, pass detection, glow pulse | Timer UI |
| Camera | Chase offset, look-ahead, damped follow | Input rebinding |
| Game | Timer, win/lose, reset, gate tally | Three render loop |
| HUD | Timer, gate count, compact keys, reset | Course gen |

## Shape A — spline-locked runner

Boat progress is a scalar `u` on a fixed CatmullRom; player input only nudges lateral offset within canal width. Forward speed is constant.

- Predictable route; gates trivially placed at `u` knots.
- Steering feels “on rails”; weak sense of piloting.

## Shape B — free yaw + thrust in canal corridor

Boat has `(x, z, yaw)` with constant forward thrust along heading; steering adjusts yaw. Invisible corridor clamps position and applies soft bank toward centerline samples.

- Responsive arcade steer; wake and camera read direction clearly.
- Gates are oriented planes at fixed `z` with lateral tolerance.

## Pick: Shape B

Matches prompt (“already steering”, chase camera, readable gates). Cut: no reverse gear, no open-water physics outside the canal volume.

## Course / gate types

```text
CourseSample { x, z, width, yawHint }
Gate {
  index, z, centerX, width, mesh: Group, passed: bool
}
FinishDock { z, mesh: Group }
```

Centerline polyline (~12 samples, 0..420 m); buildings offset perpendicular ±(width/2 + setback).

## Boat types

```text
BoatState {
  x, z, yaw, speed, lateralVel
  mesh: Group
  wakeRing: RingGeometry trail points[]
}
```

Steer: `yaw += steerInput * turnRate * dt`; thrust along `(sin(yaw), cos(yaw))`; soft centering force from nearest sample.

## Venice builders (procedural)

- `facade(seed, height, palette)` — stacked boxes, arched windows, roof trim.
- `bridgeGate(gate)` — stone arch + emissive torus “portal”.
- `gondola(side)` — black hull, striped stern post.
- `mooringPole(x,z)` — red/white bands.
- `laundryLine(a,b)` — thin ropes + colored quads.

Instancing for poles and windows where possible; hero bridges are full groups.

## Game loop

- `TIME_LIMIT = 90`; count down while `phase === playing`.
- On gate cross: `passed = true`, increment HUD, pulse gate color.
- All gates + dock overlap → `won`; timer 0 → `lost`.
- **R** / HUD reset → snap boat to start, clear gates, refill timer.

## Camera

Chase: target = boat position + forward * 6; eye = target − forward * 14 + up * 7; `lerp` factor 4·dt. Slight roll from steer input.

## Render / perf

- `devicePixelRatio` clamp 2; one directional + hemisphere; water additive shimmer pass optional in fragment.
- Target ≥55 FPS; proof uses SwiftShader.

## Module order (`index.html`)

1. `palette` / materials  
2. `water` + wake  
3. `course` — samples, gates, finish  
4. `city` — façades, props, bridges  
5. `boat` — mesh + update  
6. `game` — timer, collisions  
7. `camera` — chase  
8. `hud` + input  
9. `main` — loop, `window.__veniceSpeedboat`

`vendor/three` — pinned sibling copy. Import map: `"three"`, `"three/addons/"`.

## Proof hooks (`window.__veniceSpeedboat`)

`ready`, `reset`, `state`, `steer`, `boost`, `setBoat`, `tick`, `gatesRemaining`.

`scripts/prove.mjs` — static server :8767, Playwright, PNGs + webm + fps + console → `/opt/cursor/artifacts`.

## v1 cuts

- Single canal (no branching); decorative side canals as geometry only.
- Six gates + finish dock; no lap mode.
- Gondolas static; no NPC traffic.
- No audio; no night variant.
- AI traffic and multiplayer explicitly out of scope.