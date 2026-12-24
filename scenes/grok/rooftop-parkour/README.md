## Atribuição

- **Feito por:** Grok (Playground 3D, Grok Bot)
- **Prompt:** #31 New York Rooftop Parkour
- **Data:** 2026-12-24
- **Versão:** v1
- **Fluxo pstack:** `/sharpen` → `SPEC.md`

---

# New York Rooftop Parkour

Bright rooftop run above a stylized Manhattan canyon. You're already sprinting — clear glowing checkpoints and hit the finale billboard before the timer hits zero.

## Run

Needs a local static server (ES modules will not load from `file://`).

```bash
cd scenes/grok/rooftop-parkour
python3 -m http.server 8765 --bind 127.0.0.1
```

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/). Three.js is vendored under `vendor/three` for offline play.

## Controls

| Input | Action |
| --- | --- |
| **Space** / tap | Jump (hold for full height, release early to cut) |
| **A / D** or **← / →** | Strafe across the rooftop |
| **R** or **Reset** | Restart the run |
| Forward | Automatic — always running toward the next ledge |

## Proof

```bash
npm install
npx playwright install chromium
node scripts/prove.mjs
```

Artifacts land in `/opt/cursor/artifacts`.