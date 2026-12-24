# Manhattan Cutaway — v1 architecture

One dense Manhattan block shown as a living architectural section: subway, utilities, foundations, stacked interiors, elevators, and street life along the cut edge. v1 trades maximum prompt coverage for a single coherent ant-farm loop that proves in headless WebGL.

## Systems

| System | Owns | Must not own |
| --- | --- | --- |
| Block layout | Footprints, floor stacks, shaft positions | Per-frame mesh rebuild |
| Slice / clip | Cut-plane X, blueprint tint on cut materials | Simulation |
| Subway | Train phases, door cycle, express pass | Camera |
| Elevators | Cab Y, counterweight Y, shaft meshes | Room furniture |
| Interiors | Room templates, instanced props, window glow | Train physics |
| Street | Taxi / pedestrian paths along cut | Building structure |
| Atmosphere | Sun color, interior warmth, steam puffs | Geometry |
| Render | Scene graph, instancing, clipping planes | Game rules |
| HUD / input | Time of day, depth slider, presets, photo | Animation math |

## Shape A — rebuild geometry when section depth changes

Move a clipping plane and regenerate visible room shells each tick. True re-slice of every slab and tunnel ring.

- Geometrically honest when depth slides.
- Cost: popping, CPU churn, awkward instancing; deferred to v2.

## Shape B — fixed shells + clip plane + procedural fill

Build the block once. Cut faces use dedicated materials (blueprint tint). `renderer.clippingPlanes` slides how much of the block is visible along +X. Animation is transform + uniform driven.

- One build path; trains and elevators stay smooth.
- Section depth is a showpiece slider without remeshing.

## Pick: Shape B for v1

Rewind-style tape is unnecessary; the spectacle is continuous motion. Clipping matches the prompt’s “slide the cutting plane” feel without rebuilding the city every frame.

## Core types

```text
BuildingKind = prewar | slim | glass

FloorTemplate {
  y0, y1, z0, z1, xDepth
  kind: apartment | office | retail | mech | parking | vault | laundry | studio | clinic | diner | lobby | boiler | workshop
  warmth: 0..1
}

Shaft { x, z, floors, cabY, counterY, speed }

TrainLine { y, isExpress, phase, speed, length }

StreetActor { kind: taxi | pedestrian | bus | cart, t, speed, z }

SimState {
  clock
  timeOfDay: 0..1
  sectionDepth: 0..1
  activity: 0..1
  localTrainPhase
  expressTrainPhase
  doorsOpen: bool
  shafts: Shaft[]
  street: StreetActor[]
  steamPulse
}

ProbeAPI {
  ready()
  checksum()
  trainLocalPhase()
  trainExpressPhase()
  elevatorYs()
  timeOfDay()
  preset(name)
  setTimeOfDay(t)
  setSectionDepth(d)
  advance(ms)  // prove helper
}
```

## v1 scope (in / out)

| In v1 | Later |
| --- | --- |
| Hero + 4 camera presets | Orbit behind the section |
| Upper local station + express tube | Full door passenger exchange |
| Utility stratum, bedrock, foundations | Rats, workers, maintenance train |
| 3 buildings, 20+ distinct floor templates | Every prompt room type |
| Instanced furniture & figures | Per-room bespoke meshes |
| Elevators + counterweights | Water tank interior level |
| Street taxis / peds / grate puff | Bus + hand-truck coupling |
| Day–night, depth, activity, photo | Quality LOD selector |

## Performance

- `InstancedMesh` for props, figures, rebar dots, tunnel rings.
- Merged shells for facades behind the cut.
- `devicePixelRatio` clamped to 2.
- Prove script measures rAF median in headless SwiftShader; laptop GPU expected higher.