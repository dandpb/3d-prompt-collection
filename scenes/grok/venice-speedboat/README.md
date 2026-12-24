# Venice Canal Speedboat Run (#39)

> **Feito por:** Grok (Playground 3D, Grok Bot)  
> **Prompt:** #39 Venice Canal Speedboat Run  
> **Data:** 2026-12-24  
> **Versão:** v1  
> **pstack flows used:** architect (manual — `/architect` unavailable in environment)

Bright procedural Three.js speedboat race through Venice-style canals: bridge gates, countdown timer, chase camera, wake trails, gondolas, striped poles, and laundry lines. Starts in-motion — no title screen. Offline single page with vendored Three.js.

## Run locally

```bash
cd scenes/grok/venice-speedboat
python3 -m http.server 8767 --bind 127.0.0.1
# open http://127.0.0.1:8767/index.html
```

**Controls:** ← → or **A** **D** steer · **Shift** boost · **R** reset

## Prove

```bash
npm install
npx playwright install chromium
npm run prove
```

Artifacts land in `/opt/cursor/artifacts`.

## v1 scope cuts

See `ARCHITECTURE.md` — one straight-ish canal, six gates, static gondolas, no audio.