# London Toy Train Table (#35)

> **Feito por:** Grok (Playground 3D, Grok Bot)  
> **Prompt:** #35 London Toy Train Table  
> **Data:** 2026-12-24  
> **Versão:** v1  
> **pstack flows used:** architect (manual — `/architect` unavailable in environment)

Bright procedural Three.js toy-railway London on a wooden play-table: red toy trains, Tube-style carriages, a tiny DLR shuttle, landmarks, Thames strip, track switch, tunnel cutaway, and camera presets. Offline single page with vendored Three.js.

## Run locally

```bash
cd scenes/grok/london-toy-train
python3 -m http.server 8766 --bind 127.0.0.1
# open http://127.0.0.1:8766/index.html
```

## Prove

```bash
npm install
npx playwright install chromium
npm run prove
```

Artifacts go to `/opt/cursor/artifacts`.

## v1 scope cuts

See `ARCHITECTURE.md` — one switch, shared route for all consists, reduced Battersea/Shard detail, platforms without interiors, no audio.