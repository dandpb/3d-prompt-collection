# Manhattan Cutaway — Living Ant Farm

A bright architectural section through one dense Manhattan block: subway trains, utility strata, foundations in bedrock, elevators, furnished floors, and street life along the cut.

## Run

ES modules need a local static server.

```bash
cd scenes/grok/manhattan-cutaway
python3 -m http.server 8767 --bind 127.0.0.1
```

Open [http://127.0.0.1:8767/index.html](http://127.0.0.1:8767/index.html). Three.js **r18x** is vendored under `vendor/three` (see `vendor/three/LICENSE`); the scene runs offline.

## Controls

| Input | Action |
| --- | --- |
| Drag | Orbit (limited so you stay on the cut side) |
| Right drag | Pan |
| Wheel | Zoom |
| Time slider | Day → night (interior warmth follows) |
| Depth slider | Slide the live clipping plane into the block |
| Activity | Crowd / street density |
| Presets | Hero, platform, utilities, apartments, rooftop |
| Photo | Hide HUD |

## Proof

```bash
npm install
npx playwright install chromium
python3 -m http.server 8767 --bind 127.0.0.1
node scripts/prove.mjs
```

Artifacts land in `/opt/cursor/artifacts`.

## Attribution

This scene uses [Three.js](https://threejs.org/) (vendored in `vendor/three`, MIT license). Prompt #34 from [3d-prompt-collection](https://github.com/dandpb/3d-prompt-collection).