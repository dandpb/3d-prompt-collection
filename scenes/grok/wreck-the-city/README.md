## Atribuição

- **Feito por:** Grok (Playground 3D, Grok Bot)
- **Prompt:** #32 Wreck the City - Demolition Physics Playground
- **Data:** 2026-12-24
- **Versão:** v1 (um quarteirão)
- **Fluxo pstack:** `/architect` + `/prove-it-works`

---

# Wreck the City

A sunlit one-block demolition toy. Swing the crane ball, watch the block come apart, then rewind until it stands whole again.

## Run

Needs a local static server (ES modules will not load from `file://`).

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/). Three.js 0.188.0 is vendored under `vendor/three`, so the page runs offline.

## Controls

| Input | Action |
| --- | --- |
| Drag the glowing ball | Pull and release to swing |
| Click a building | Swing the ball toward that point |
| A / D | Yaw the crane |
| Left drag (empty space) | Orbit |
| Right drag | Pan |
| Wheel | Zoom |
| Slow-mo or Space | Toggle slow motion |
| Rewind or R | Play the recorded collapse backwards |
| Timeline | Scrub the tape; release to resume live from that point |
| Reset camera | Restore the opening view |
| Reset city | Animated rewind to a pristine block |

The readout shows tons dropped and the chain multiplier.

## Proof

```bash
npm install
npx playwright install chromium
python3 -m http.server 8765 --bind 127.0.0.1
node scripts/prove.mjs
```

Artifacts land in `/opt/cursor/artifacts`.
