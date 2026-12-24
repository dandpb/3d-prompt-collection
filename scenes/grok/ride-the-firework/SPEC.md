# Ride the Firework — v1 spec

Sharpened from the v1 brief and the full "Ride the Firework" prompt. Deeper, not bigger: the loop stays the scoped v1 loop. What changes is the standard for the one shot the piece exists for — sitting at the center of the bloom.

## What a professional would add that the brief does not ask for

A fireworks cinematographer and a real-time VFX artist would not start from "thousands of particles." They would start from the **seat**:

- The camera is a point *inside a hollow shell of stars*. The first read is negative space: a dark core, a glittering inner surface, streamers rushing past the lens, and the city visible *through* the falling curtain below. Screen-space sparkle fills the frame evenly. Architecture has a near wall, a far wall, and a hole in the middle.
- Every star is a physical object with a history. The trail is the recent path of that star, so gravity combs the ribbons downward over time. A velocity-stretched sprite is a highlight, not a trail.
- The three burst beats are three different optical events, readable even at 1×: a one-frame exposure blowout, a translucent pressure sphere the camera is *inside*, then the bloom. If they smear into one flash, the burst has no drama.
- Color is cooling metal, not a hue cycle. White-gold → amber → dying red, with per-ember flicker, and trails that thin as the star dies.
- The city is a light meter. Each burst writes a flash uniform; windows and crowd dots jump, then fall back into flash-lag darkness. Without that, the harbor is wallpaper.

## Raw material (start here, not from particle-demo habits)

- Shell construction: lift charge, time fuse, burst charge, stars packed as a sphere (chrysanthemum / peony), long-burning charcoal stars (willow), stars on a plane (ring).
- Willow: slower stars, heavy gravity, long droop — a cathedral of hanging gold.
- Chrysanthemum: hard spherical break, dense, stars that shift color as they burn.
- Ring: a flat expanding halo; the camera sits in the hole, like the center of Saturn.
- Night harbor: sodium and LED windows, promenade crowd as warm dots, black water with stretched fake reflections, lingering smoke strata.

## Methods

- One pooled, instanced ember system. CPU (or GPU) tracks position, velocity, age, lifetime, seed, hue. Dead slots recycle. No per-ember `Mesh`.
- Trails are world-space ribbons built from each ember's recent positions (history buffer or equivalent), camera-facing, additive, depth-tested, depth-write off. Trail length and width shrink with age.
- Burst choreography is data: direction, speed, gravity, drag, lifetime, palette, and trail budget per shell type, computed at spawn.
- Camera motion is critically damped. Free-look changes yaw/pitch only. Time dilation scales simulation dt; look remains real-time so the slider never fights the mouse.
- `devicePixelRatio` clamped to 2. No external assets. Three.js r188 vendored; import map pins `"three"` and `"three/addons/"` to that same local copy.

## What would show the result is right

Not "it looks like fireworks." These checks:

1. **Inside test.** At bloom center, a screenshot shows a dark-ish core, trails crossing in front of and behind the camera, and the city through the lower curtain. Turning the camera slides near ribbons faster than far ones.
2. **Shell identity.** Willow droops. Chrysanthemum is a dense sphere whose stars shift color. Ring is a flat halo around the camera, not a sphere.
3. **Beat test.** Flash, shock-sphere, bloom are three readable events at 1×.
4. **Loop test.** Tube → launch → ~3s climb → apex hush → burst → fall among dying embers → next launch, with no idle, menu, or press-start.
5. **Budget test.** Several thousand live embers per burst; laptop-class frame time recorded; console has zero errors; page runs with the network disabled after load.

Prototype any renderer choice an experiment can settle (trail technique, history length, ember count). Product choices the owner already made (v1 scope, three shell types, time-dilation as hero control) stay fixed.

---

## Experience

Open in the mortar. Near-dark steel, fuse glow, a circle of night sky, faint crowd-glow over the lip. About one second of held breath. Ignition: white-gold fire on the floor, walls streak, camera thrown upward.

Climb ~3 seconds. City shrinks below: promenade, bridge, boats, ferris wheel, window grid, water reflections. Other shells may rise in the distance on thin threads. Spin eases. Apex hush: coast, stars close, city far. Burst charge fires.

Burst, three beats: **flash** (blinding gold), **shock ring** (translucent sphere racing out through smoke), **bloom** (embers erupt past and around the camera). Camera stays at the burst origin through the bloom, then drifts down with dying embers. Next shell launches. Endless auto-cycle. No idle state.

Camera: subtle climb spin, a small pressure nudge at burst, gentle fall sway. Smooth. Never nauseating. Free-look while riding.

## Shells (v1)

Auto-cycle, or lock one type:

1. **Golden willow** — long-droop cathedral, gold cooling to red.
2. **Chrysanthemum** — dense sphere, color-shifting stars.
3. **Ring shell** — flat halo around the camera.

Crossette, palm, strobe, and finale are out of v1 unless a leftover budget makes one cheap. Do not spend the bloom budget on them.

## Embers

- Individually tracked, instanced, pooled.
- Target: several thousand embers per burst on a laptop (aim ≥ 4000 live; 2500 is the floor if trails stay convincing).
- Trail ribbons, or a trail technique that still reads as a curved world-space path.
- Gravity arcs, per-ember flicker, color cooling white-gold → amber → red.
- Trails thin and dim as the star dies.

## World

Cheap merged harbor geometry. Instanced crowd and window dots. Per-burst flash uniform lights the city. Dark water, faked reflections. Lingering smoke as a few billboards. Previous smoke may linger as the next shell climbs.

## Controls

Compact, always available, never a title screen:

- Time dilation slider: real time → deep slow-mo. Hero control.
- Shell type: auto, or lock willow / chrysanthemum / ring.
- Photo mode: hide UI.
- Free-look: drag or pointer.

Out of scope: free-fly, presets list, triple-break finale, quality selector, menus, idle attract mode.

## Delivery

- Single experience rooted at `index.html`. Everything procedural.
- Import map before the module script. `"three"` and `"three/addons/"` both resolve to vendored r188.
- Runs fully offline.
- `README.md`: how to run, controls.
- Proof: local serve, headless Chromium, screenshots (tube, mid-climb, bloom per shell type if possible), a short cycle clip if possible, measured fps, console with zero errors. Artifacts in `/opt/cursor/artifacts`. Proof script committed.

## Bloom architecture checklist (acceptance)

The bloom fails if any of these is true:

- Embers are the same size and brightness regardless of depth.
- Trails are screen-space streaks or a single stretched billboard with no curvature.
- The camera could be outside the burst and the frame would look the same.
- The city is invisible through the lower curtain.
- All three shell types share one silhouette.
- Slow-mo changes look sensitivity or makes the camera stutter.
