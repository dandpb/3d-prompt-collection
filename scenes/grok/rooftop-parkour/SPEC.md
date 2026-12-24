# SPEC — New York Rooftop Parkour (sharpened from prompt #31)

## What a top game-feel engineer would add (beyond the prompt)

- **Coyote time** (~0.12–0.18 s) and **jump buffer** (~0.08–0.12 s) so ledge drops feel fair at speed.
- **Variable jump height** (cut upward velocity on early jump release) for shorter hops vs full arches.
- **Forgiving landing**: horizontal leash snap onto rooftop collider when vertical speed is moderate and feet are within a small XY tolerance of a valid surface.
- **Readable motion**: strong silhouette on the runner, high-contrast **landing pads** and **checkpoint halos**, minimal mid-air camera roll.
- **Close chase camera** with position damping and look-ahead along velocity, not raw player facing.
- **Prototype jump arc** against worst-case gap; tune gravity/jump/speed until a scripted autopilot clears the course in **60–90 s** with zero falls.

## Raw material (start here)

- Side-scroller / platformer **feel curves** (coyote, buffer, apex hang time) rather than “realistic” physics.
- Reference gait: constant forward run on load, gaps as **designed beats** not random spans.
- NYC rooftop vocabulary: brick parapets, water towers, fire-escape zigzags, billboard finale — all **procedural primitives**.

## Methods and tools

- Three.js character controller on axis-aligned rooftop colliders; no external assets.
- In-browser tuning hooks exposed on `window.__parkour` for Playwright autopilot and FPS sampling.
- Headless Chromium + SwiftShader proof run with screenshots, short clip, console capture.

## What proves it’s right (besides human play)

- Autopilot completes all checkpoints and triggers **finish** within timer.
- Proof artifacts: first frame, mid-run, finish screenshots; FPS median sample; **zero** console errors.
- Landing forgiveness verified implicitly by autopilot not failing on marginal ledges.

## Product choices left to the user

- Exact NYC neighborhood fantasy vs generic “comic Manhattan.”
- Competitive leaderboard / ghost replay (out of scope for v1).

## Rewritten build prompt (agent-facing)

Build a bright, offline `index.html` rooftop parkour course above a stylized NYC canyon. Player **already running** on load. Procedural rooftops, props, distant traffic abstraction, glowing checkpoints, finale billboard. **Timer** (90 s), checkpoint counter, **Reset**. Compact on-screen controls legend. **Close third-person camera** with smooth follow.

Tune until a **scripted autopilot** finishes in **60–90 s**: prototype jump gravity/impulse/coyote/landing leash on the longest gap; recommend values observed. Clamped `devicePixelRatio` ≤ 2. Expose `window.__parkour` for proof (`ready`, `checkpoints`, `finished`, `autopilotStep`, `reset`).