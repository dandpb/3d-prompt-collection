# Judge calibration (2026-12-24)

Ran `play.mjs` on first-batch scenes with `player.json` scripts. Independent judge: **gemini-4-neon** (no source access).

| Scene | # | Fidelity | Polish | Play | Tech | Avg | Pass |
|---|---:|---:|---:|---:|---:|---:|:---:|
| london-toy-train | 35 | 3 | 2 | 4 | 3 | 3.0 | FAIL |
| fireflies-synchrony | 56 | 3 | 2 | 4 | 4 | 3.25 | FAIL |

Rubric is appropriately harsh for the “tosco” first batch. Note: median FPS on SwiftShader headless is often far below real GPUs; judges should weigh console/glitches over absolute FPS when geometry is simple.

Feito por: Grok (Playground 3D)