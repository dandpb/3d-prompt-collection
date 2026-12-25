# SPEC — Giza Pyramid Sandboard Sprint (#40)

Expanded from the short prompt via manual `/sharpen` (pstack CLI unavailable in this environment).

## Core loop

- Player is **already sliding** on frame 1 — no menu, no countdown overlay.
- Goal: pass **10 downhill gates** in order, reach the **oasis finish** before the **90s** timer hits zero.
- **R** or HUD reset restarts the run instantly at the ridge start.

## Carving feel (steering)

- Lateral control applies **edge pressure**: turning builds a sideways velocity that fights straight-line inertia, so release snaps back gradually (not arcade instant).
- Board **banks** into the turn (roll) and **yaws** slightly; camera rolls ~30% of board roll for speed sensation without nausea.
- Hard turns at speed kick **sand spray** (GPU-friendly burst particles) and a brief **FOV pump** (+2°).
- Subtle **speed wobble** on rough dune faces (high-frequency height sampling).

## Speed sense

- Downhill segments use gravity along path tangent; shallow/uphill sections bleed speed.
- HUD shows **speed (km/h)** and a thin **boost bar** filled by clean gate passes (+3s time bonus, capped).
- Chase cam sits low behind the board, **lag-smoothed** with velocity-based pull-back (faster = farther).
- Motion blur via modest **velocity-aligned sand streaks** (billboard particles, not post).

## Dune readability

- Golden **directional sun** (warm key, cool fill) with **vertex slope shading**: crests bright, lee faces amber-shadow.
- **Gate line** visible from start: tall posts with cyan-white banners, emissive rims; next gate gets a **pulsing ground beacon**.
- **Pyramids** on horizon (3 silhouettes, white caps) anchor heading; course weaves but never hides the next gate behind terrain (min ridge height along sight line).
- **Fog** is light desert haze (exponential), not grey wall — keeps distant pyramids readable.

## Gate feedback

- Pass: banner **flash green**, particle **confetti-sand**, HUD gate count increments, soft **screen-edge gold pulse**.
- Miss (wide): no increment; optional **red tick** on timer only if player tries to skip order (enforced by proximity + forward dot).
- Final gate opens view to **oasis** (water plane, palms, shimmer).

## Course timing

- Path length target **~1.4 km** equivalent; average speed **~18–22 m/s** → **~65–80s** skilled run; 90s timer allows one mistake.

## Tech constraints

- Single `index.html`, import map → vendored Three r0.188, `devicePixelRatio` clamp 2.
- `window.__giza` hook for headless proof + autopilot steering toward gate centers.