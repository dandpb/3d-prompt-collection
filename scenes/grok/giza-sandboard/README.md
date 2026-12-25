## Atribuição

- **Feito por:** Grok (Playground 3D, Grok Bot)
- **Prompt:** #40 Giza Pyramid Sandboard Sprint
- **Data:** 2026-12-24
- **Versão:** v1
- **Fluxo pstack:** `/sharpen` (SPEC.md) + **architect** (ARCHITECTURE.md)

---

# Giza Pyramid Sandboard Sprint

Instant-play sandboard run down golden dunes with pyramids on the horizon. Carve through 10 gates and hit the oasis finish before 90 seconds.

## Run

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/). Three.js is vendored under `vendor/three` (offline).

## Controls

| Input | Action |
| --- | --- |
| ← → or A D | Carve / steer |
| W | Tuck (lower drag, higher top speed) |
| R / Reset | Restart from the ridge |

## Proof

```bash
npm install && npm run prove
```

Serves the folder, runs headless Chromium with autopilot to the oasis, writes artifacts to `/opt/cursor/artifacts`.

Design notes: `ARCHITECTURE.md` (Shape A vs B) and `SPEC.md` (sharpened feel).