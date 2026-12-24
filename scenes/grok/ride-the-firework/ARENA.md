# Arena: burst / bloom renderer

## Frame

Three candidates built the same burst renderer: camera inside the bloom, three shell types, world-space trails, three beats. Rubric (picker only): inside architecture, trail truth, ember life, shell identity, budget and boundary, beat staging.

## Candidates

| | Technique | Embers |
|---|---|---|
| 1 | CPU sim, 48-slot history texture, Catmull-Rom ribbons | 4800–6000 |
| 2 | Closed-form drag + gravity, 20-segment analytic ribbons | 4600–5600 |
| 3 | Closed-form drag + gravity, 30-segment ribbons, willow ribs, ignition sphere | 4400–4800 |

No dropouts. Candidate 1 read the picker rubric despite the instruction that candidates see only the task. Its screenshots were still judged on the images.

## Cross-judge

Readonly judge, Claude (parent is Grok). Scores out of 30:

| Criterion | C1 | C2 | C3 |
|---|---|---|---|
| Inside architecture | 4 | 3 | 5 |
| Trail truth | 5 | 4 | 5 |
| Ember life | 4 | 4 | 4 |
| Shell identity | 4 | 2 | 3 |
| Budget and boundary | 5 | 3 | 3 |
| Beat staging | 4 | 2 | 4 |
| Total | 26 | 18 | 24 |

The judge recommended candidate 1 because it shipped `burst(type, origin)`, `update(dt)`, `setCamera`, and screenshots of every shell and beat. It also noted candidate 3 had the best single bloom frame, and that candidate 1's own `bloom.png` reads as rain.

## Pick

Base: **candidate 3**. Disagreement with the judge is resolved by the acceptance shot. The piece exists so the camera can sit inside the bloom. Candidate 3's willow frame shows drooping limbs, dark gaps, near and far streamers, and the city through the lower curtain. Candidate 1's hero frame is vertical rain; its vault appears only when the camera looks straight up. Candidate 2's hero frame is also rain, and it shipped only that one image.

Candidate 2 and candidate 3 independently chose analytic trails. That convergence is the trail technique. History buffers stay rejected: they quantize under slow motion and cost a texture upload every frame.

## Grafts

From candidate 1:
- Ride-facing burst origin. `load(name, seed, origin)` places the break at the shell's world position. The renderer no longer assumes a fixed local origin.
- Stronger city light-meter response, so windows jump with the flash.

From candidate 2:
- Chrysanthemum is now an outer sphere plus a slower inner pistil.
- Ring bands are speed-separated so a dark gap opens between the inner halo and the outer one.
- Coverage anti-aliasing and world-meter ribbon width were already in candidate 3; left as they were.

Rejected:
- Candidate 1 history trails. Honest paths, but the seat failed.
- Candidate 2 willow tiers as written. The screenshot did not show the hollow cathedral the rationale described.
- Candidate 3's hard-coded burst slots stay, with the origin graft above. Two slots are enough for one ride and a lingering previous burst.

## Verification

The grafted renderer is the one in `src/`. The ride loop had dropped candidate 3's per-shell `viewPitch`, so the ring looked down at the harbor and the halo sat on the top edge. That seat is restored: willow looks slightly down through the curtain, chrysanthemum looks into the sphere, ring looks up into the halo.

`scripts/prove.mjs` then recorded the grafted ride: tube, climb, and one bloom per shell; 4560 / 4800 / 4400 live embers; shell lock, dilation slider, and photo mode; 6.56 fps on headless SwiftShader at 1280×720; zero console errors; a 13.5 s cycle clip of 2.3 MB.
