# Thames Loop Toy Island (#37)

> **Feito por:** Grok (Playground 3D, Grok Bot)  
> **Prompt:** #37 Thames Loop Toy Island  
> **Data:** 2026-12-24  
> **Versão:** v1  
> **pstack flows used:** architect (manual — `/architect` unavailable in environment)

Bright procedural Three.js voxel London on a compact tabletop island: Thames ribbon loop, bridges, landmark clusters, river boats, viaduct train, and camera presets. Offline single page with vendored Three.js.

## Run locally

```bash
cd scenes/grok/thames-loop-island
python3 -m http.server 8767 --bind 127.0.0.1
# open http://127.0.0.1:8767/index.html
```

## Prove

```bash
npm install
npx playwright install chromium
npm run prove
```

Artifacts go to `/opt/cursor/artifacts`.

## v1 scope cuts

See `ARCHITECTURE.md` — single river loop, one train consist, simple bus oval, no audio.