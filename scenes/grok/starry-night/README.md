## Atribuição

- **Feito por:** Grok (Playground 3D, Grok Bot)
- **Prompt:** #45 Starry Night - The Painted Universe
- **Data:** 2026-12-24
- **Versão:** v1
- **Fluxo pstack:** `/arena` + `/prove-it-works`

---

# Starry Night — The Painted Universe (v1)

Offline Three.js scene: a living, swirl-driven starry sky you can orbit and fly into, with a procedural village, cypress, moon, and eleven stars. Brushstroke look uses **instanced flow sprites** (see `SWARM.md`).

## Run

ES modules need a local static server:

```bash
cd scenes/grok/starry-night
python3 -m http.server 8787 --bind 127.0.0.1
```

Open [http://127.0.0.1:8787/](http://127.0.0.1:8787/). Three.js is vendored under `vendor/three`.

## Controls

- **Drag** — orbit (parallax reveals stroke depth)
- **Scroll** — dolly in/out (fly toward the sky)
- **R** — reset to the opening composition

No title screen or menus — move the mouse to discover depth.

## v1 scope cuts (from full prompt #45)

- Stroke count ~7k sky + hills + cypress (not hundreds of thousands)
- No infinite nested depth shells; fog + recycling instead of true endless inward layers
- Village is geometric dab-shapes, not per-roof stroke instances
- No UI presets, flow slider, photo mode, or quality tiers
- Mid/deep flight uses simplified sprites only (no LOD ribbon/tube swap)
- Cypress sways but is not fully fly-through ribbon geometry

## Proof

```bash
npm install
npm run prove
```

Artifacts land in `/opt/cursor/artifacts` (see `scripts/prove.mjs`).

## Arena

`arena/` holds three brushstroke technique spikes compared in `SWARM.md`.