## Atribuição

- **Feito por:** Grok (Playground 3D, Grok Bot)
- **Prompt:** #56 The Synchrony
- **Data:** 2026-12-24
- **Versão:** v1
- **Fluxo pstack:** `/sharpen` + `/deslop`

---

# The Synchrony — Fireflies of the Smoky Mountains

Blue-hour Appalachian hillside where thousands of fireflies phase-couple into traveling light waves. Kuramoto-style coupling on CPU; glow pulses in the vertex shader; restrained bloom.

## Run offline

```bash
cd scenes/grok/fireflies-synchrony
python3 -m http.server 8766 --bind 127.0.0.1
```

Open http://127.0.0.1:8766/index.html — Three.js is vendored under `vendor/three/`.

## Controls

| Input | Action |
| --- | --- |
| Drag | Orbit |
| Right drag | Pan |
| Wheel | Zoom |
| Synchrony slider | Coupling strength (chaos → unison) |
| Density slider | Active firefly count |
| Hillside / Trail / Creek / Ridge | Camera presets |

## v1 cuts

See `SPEC.md` — no moths, no mirrored creek fireflies, no watcher lantern trail, no quality dropdown (shader LOD only).

## Proof

```bash
npm install
npm run prove
```

Artifacts land in `/opt/cursor/artifacts/`.