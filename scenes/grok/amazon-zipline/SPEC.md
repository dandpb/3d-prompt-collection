# Amazon Canopy Zipline — Spec

The player is already clipped to the cable and sliding toward the first glowing leaf ring. No title, menu, or press-start. The job is to lean through every ring and land on the platform before the timer ends.

## Instant start

On load the slide is underway, the follow camera is locked behind the rider, the timer is running, and the first ring glows ahead on the cable path. Reset (`R`) restarts the same run: position, lean, rings, mist, and camera snap back. Finish and timeout freeze progress and show elapsed time; they are endpoints, not a front door.

## Lean mechanics

Movement is forward-only along the cable; the player steers **laterally** to thread rings.

- **Always sliding.** Base cable speed sits near 24 m/s with a light gravity sag feel. Speed rises a touch after a clean ring pass; brushing a vine nudges speed down briefly.
- **Lean.** `A`/`D` or `←`/`→` apply lateral lean. Lean builds lateral velocity across the cable; releasing centers slowly with canopy drag.
- **Ring plane.** A ring counts only when the rider crosses its station along the cable **and** lateral offset is inside the leaf opening. Missed alignment flashes the ring but does not count; the slide continues.
- **No fail-death.** Missing the timer ends the run; missing a ring does not. Vines and branches push lateral offset and slow slightly, then recover.

## Speed sense

Speed must read without a speedometer.

- Cable drops and rises through layered canopy; nearby trunks and vines streak past.
- Camera FOV widens slightly with speed, narrows when brushed.
- Wind lines and leaf particles increase with speed.
- Subtle camera sway on lean; brief punch on ring catch.

## Follow camera

Smooth chase behind-above the rider, looking down-line toward the next ring.

- Position and look-at use exponential smoothing—never snap.
- Look-ahead biases toward the next ring's lateral target so offset corrections stay visible.
- Camera stays outside trunk collision volume; soft clamp when diving under canopy shelves.

## Ring feedback

Each gate is a **glowing leaf ring**—bright emissive green-gold, the strongest lights on the course.

- The **next** ring pulses faster and brighter; later rings stay dimmer so the path reads instantly.
- Clean pass: flash, ring count ticks, short speed lift, HUD pulse, next ring takes the bright pulse.
- Near-miss: ring flickers red-edge once; glow remains until a correct pass.
- HUD: time left, rings taken / total, compact controls, reset. Finish shows elapsed; timeout shows landing missed.

## Canopy readability

Green, vivid, joyful—layered rainforest, not a flat green tunnel.

- **Layers:** understory ferns, mid trunks, high canopy plates, sky glimpses. Value separation keeps the cable silhouette clear.
- **Life:** hanging vines, mist cards, distant waterfall quads, sunbeam cones, flower instancing, drifting leaf particles.
- **Path:** cable is a bright rope with slight sag; rings spaced so the next glow is usually visible through gaps.

## Course

One continuous zipline, roughly **60–90 seconds** at a clean run (~1.6 km cable, ~24 m/s cruise).

- About **12** leaf rings on gentle S-lateral weave (lean left, lean right).
- Opens high in sun, threads misty mid-canopy, finishes at a wooden landing platform over a river glow.
- Timer **1:30**—forgiving for first pass, tight if every ring is fumbled.

## Performance and delivery

- Single `index.html`, import map pinning Three.js **0.188.0** for `three` and `three/addons/`, vendored locally, all geometry procedural.
- `devicePixelRatio` clamped to 2. Instancing for trees, flowers, leaves; modest shadow map; fog for depth.
- Keyboard + on-screen hint. Follow camera.

## Proof hooks

Expose `window.__ZIPLINE__` with `ready`, `getState()`, `setInput(lean)`, `clearInput()`, `reset` so a headless pilot can read pose, next ring lateral target, and drive lean through to the landing.