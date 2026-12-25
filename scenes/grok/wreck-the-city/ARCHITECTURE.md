# Wreck the City — v1 architecture

One sunlit city block, a crane-mounted wrecking ball, structural collapse, and rewind as the hero feature. This note is the architect step: two shapes, a pick, then the types the implementation fills in.

## Systems the toy touches

| System | Owns | Must not own |
| --- | --- | --- |
| City / structure | Nodes, joints, rest poses, building identity | GPU buffers, input |
| Damage | Joint strength, connectivity, lean, chain hits | Mesh creation |
| Debris + dust pools | Live particle slots | Building topology |
| Crane / ball | Yaw, cable, ball pose, swing input | Camera orbit |
| Recorder / timeline | Transform history, playhead, mode | Re-simulating physics |
| Render | Scene, instanced meshes, materials | Simulation rules |
| HUD / input | Buttons, scrubber, pointer routing | Structural graph |

Rewind is designed first: every visible pose is a number the recorder can store and write back. Playback never steps the sim.

## Shape A — physics-engine world

Cannon-es (or Rapier) owns every column, slab, facade chunk, debris body, and the ball. Joints are engine constraints. The recorder snapshots the engine world each tick; rewind writes those snapshots back.

- One owner for motion: the physics world.
- Debris bounce comes “for free.”
- Costs: constraint breaking is a poor fit for pancake floors; a full-city brick sim is exactly what the brief forbids; engine worlds are bulky to snapshot; rewind still cannot be reverse integration, so the engine’s internals (sleep, contacts, warm-start) become extra recorded state. Callers of rewind would need to know the physics library.

## Shape B — joint graph + pooled debris + transform tape

Buildings are coarse structural assemblies. A joint graph decides what is still supported. Unsupported clusters fall as rigid groups, then shed instanced debris. A custom ball and debris integrator is enough. Each sim tick writes a compact pose frame onto a tape. Live, rewind, and scrub all end as “apply this pose to the scene.”

- Structure graph owns support. Debris pool owns free chunks. Tape owns history. Render only reads poses.
- Pancake, lean, and chain-collapse are graph events, not thousands of contacts.
- Rewind is interpolation on the tape. Scrubbing is a playhead seek. Reset-city is rewind to frame 0.

## Pick: Shape B

Each piece of state has one owner, rewind has one path (the tape), and callers never touch a physics engine. Shape A’s bounce quality is not worth making the hero feature depend on engine snapshots. Debris uses a tiny integrator (gravity, ground bounce, sleep) and instancing.

Custom sim, not a physics library: the joint graph is the interesting simulation; a library would still need the graph beside it.

## Core types

```text
NodeKind   = foundation | column | slab | facade | roof | tank | prop
Material   = brick | stone | glass | concrete | steel | wood | paint
NodeState  = supported | falling | rubble

Node {
  id, buildingId, kind, material
  restPos, restQuat, pos, quat
  halfExtents, mass, state
  vel, angVel
}

Joint { a, b, strength, damage }   // broken iff damage >= strength

Building {
  id, name, material
  nodeIds[], jointIds[]
  lean, leanDir          // accumulated unsupported offset
  collapsed
}

DebrisSlot { alive, material, pos, quat, vel, angVel, scale, sleep }
DustSlot   { alive, pos, vel, size, age, life }

Ball { pos, vel, radius, cableLen, pivot }

PoseFrame {
  tick
  nodes:  Float32Array   // per node: px py pz qx qy qz qw flags
  debris: Float32Array
  dust:   Float32Array
  ball, craneYaw, hudTons, hudChain
}

TimelineMode = live | rewinding | scrubbing | pausedReplay
```

Flags pack visibility and state so a restored frame can hide shattered facades and show rubble without re-deriving history.

## Damage and collapse

1. Ball (or a falling cluster) overlaps a node → damage joints of that node and nearby facade joints.
2. Facade joints fail → hide the panel, emit material debris (brick chunks, glass shards, stone slabs).
3. Flood-fill from foundations across unbroken joints. Unreached nodes become `falling`.
4. Falling nodes integrate gravity. A slab that loses side columns tips; lean grows from the support centroid vs mass centroid.
5. When lean aims at a neighbour and the cluster overlaps it, damage the neighbour (chain). Increment the chain multiplier.
6. Falling nodes that hit the ground or another slab convert to rubble debris and add tonnage.

No per-brick rigid bodies for intact walls. Intact facades are textured panels; only failure emits pooled instances.

## Recorder / rewind

- Fixed sim step: 1/60 s. Record every step (cap ~60 s).
- Frame 0 is the pristine block, captured before the first live step.
- `applyFrame(world, frame)` writes poses; render always draws world poses.
- Rewind: playhead moves backward, apply interpolated frames, sim frozen.
- Scrub: playhead = slider, apply, sim frozen. Releasing into live play truncates the tape after the playhead (tape semantics).
- Reset-city: animated rewind to frame 0, then live on a pristine tape.
- Slow-mo scales sim dt only; the tape still stores sim ticks, so rewind stays aligned.

## Crane, camera, HUD

- First frame: ball already on a small spherical-pendulum sway; emissive pulse on the ball.
- Drag the ball to pull and release; click a point on the block to swing toward it; A/D yaw the crane.
- Orbit / pan / zoom via OrbitControls. Pointer on the ball steals the drag from orbit.
- Compact HUD: tons, chain, slow-mo, rewind, timeline, reset camera, reset city. No title screen.

## Module layout (single `index.html`)

Inline module sections, in dependency order:

1. `math` — vectors, quat, AABB
2. `textures` — procedural canvas brick / stone / glass / asphalt
3. `city` — build nodes, joints, props, crane mesh
4. `structure` — damage, connectivity, lean, chain
5. `debris` / `dust` — pools
6. `crane` — pendulum + swing
7. `recorder` — capture, apply, interpolate
8. `render` — three.js scene sync
9. `hud` / `input`
10. `main` — mode machine and loop

`vendor/three` holds three.js 0.188.0 (`three.module.js`, `three.core.js`, `OrbitControls.js`). Import map maps `"three"` and `"three/addons/"` to that tree so the page runs offline.

## Proof hooks

`window.__wreck` exposes ready, pose checksum, tons, timeline length, scripted strikes, rewind, and scrub. `scripts/prove.mjs` serves the folder, drives Chromium, and writes screenshots, a clip, fps, and console logs to `/opt/cursor/artifacts`.

## Out of scope (v1)

Crowd, pigeons, water burst, multi-block district, LOD imposters, quality selector, demolition charges.
