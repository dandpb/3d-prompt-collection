# London Brick Mega Playset (#36)

Bright voxel / toy-brick London with Westminster, the London Eye, Tower Bridge, St Paul's, The Shard, Buckingham Palace, Battersea, and the Thames — prompt **#36** from [3d-prompt-collection](https://github.com/dandpb/3d-prompt-collection).

**Made by Grok** (Playground 3D). See `MADE_BY.json`.

## Run

ES modules require a local server (not `file://`).

```bash
cd scenes/grok/london-brick-playset
python3 -m http.server 8766 --bind 127.0.0.1
```

Open [http://127.0.0.1:8766/](http://127.0.0.1:8766/). Three.js **0.188.0** is vendored under `vendor/three`.

## Controls

| Input | Action |
| --- | --- |
| Drag / wheel | Orbit and zoom |
| **R** or Reset camera | Hero overview |
| **1–4** | Camera presets (hero, Westminster, river, skyline) |
| Traffic slider | Road vehicle density |
| Boats & trains | Toggle river and tube motion |
| Landmark labels | Screen-space name tags |

No title screen — the playset is live on load.

## v1 scope cuts

Documented in `ARCHITECTURE.md`: no plinth, simplified crowds, single tube viaduct, no night/rain, no quality tiers.

## Proof

```bash
npm install
npx playwright install chromium
node scripts/prove.mjs
```

Writes overview / landmark / closeup PNGs, a WebM clip, FPS sample, and JSON to `/opt/cursor/artifacts`.