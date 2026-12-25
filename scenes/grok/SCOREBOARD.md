# Grok scene scoreboard

Daniel ranks from this table. **Pass:** average ≥ 8.0 and no category below 7.

| # | Scene | Branch | PR | Fidelity | Polish | Play | Tech | Avg | Upgrade (crit.) | Rounds | Pass |
|---:|---|---|---|---:|---:|---:|---:|---:|---|---:|:---:|
| 35 | london-toy-train | `grok/london-toy-train` | TBD | 8 | 8.5 | 8.5 | 8 | 8.375 | PG3D approved wide | `ea509c7` | **closed** |
| 56 | fireflies-synchrony | `grok/fireflies-synchrony` | TBD | 8 | 8 | 8.5 | 7.5 | 8.0 | 9d1847c params + chão | `6a7158e` | **última PG3D** |
| 31 | rooftop-parkour | `grok/rooftop-parkour` | [#14](https://github.com/dandpb/3d-prompt-collection/pull/14) | 8 | 8.5 | 8.5 | 7.5 | 8.125 | 8.0→8.125 | `45c7fb8` | **closed** |
| 32 | wreck-the-city | `grok/wreck-the-city` | [#1](https://github.com/dandpb/3d-prompt-collection/pull/1) | 8 | 8 | 8.5 | 8 | 8.125 | 8.125→8.125 | `5d43a81` | **closed** |
| 34 | manhattan-cutaway | `grok/manhattan-cutaway` | [#2](https://github.com/dandpb/3d-prompt-collection/pull/2) | 8 | 7.5 | 8 | 8 | 7.875 | arena A→canonical | TBD | PG3D wide |
| 36 | london-brick-playset | `grok/london-brick-playset` | TBD | 8.5 | 8 | 8 | 7.5 | 8.0 | labels off wide; Eye | `1f94e2f` | pendente PG3D |
| 37 | thames-loop-island | `grok/thames-loop-island` | TBD | 8.5 | 8 | 8 | 8 | 8.125 | 8.125→8.125 | `12ebef3` | PASS |
| 38 | rainbow-london | `grok/rainbow-london` | TBD | 8.5 | 8 | 8 | 7.5 | 8.0 | 8.0→8.0 | `a77f3ad` | **closed** |
| 39 | venice-speedboat | `grok/venice-speedboat` | #8 | 8 | 7.5 | 8.5 | 8 | 8.0 | 8.0→8.0 | `a037d47` | **closed** |
| 1 | billion-piece-manhattan | `grok/billion-piece-manhattan` | #16 | — | — | — | — | — | arena A/B | **travado** (wide: sem grade/ilha inteira/pontes após arena 2×) |
| 2 | ancient-rome-voxel | `grok/ancient-rome-voxel` | #18 | — | — | — | — | — | WIP | revisão wide (Circus sul, Tibre, sem tábuas) |
| 3 | seven-wonders-horizon | `grok/seven-wonders-horizon` | #17 | — | — | — | — | — | — | **travado** (deck/aerial não passam must-haves) |
| 40 | giza-sandboard | `grok/giza-sandboard` | TBD | 8 | 8 | 8 | 8 | 8.0 | 8.0→8.0 detail≠oásis | `85e947c` | **closed** |
| 41 | amazon-zipline | `grok/amazon-zipline` | [#9](https://github.com/dandpb/3d-prompt-collection/pull/9) | 8 | 8 | 8.5 | 7.5 | 8.0 | arena A+B REPROVADO | `55fa638` | **travado** (god-ray planes bloom estourado + pirulitos; ver nota) |
| 42 | ride-the-firework | `grok/ride-the-firework` | [#15](https://github.com/dandpb/3d-prompt-collection/pull/15) | 8 | 8.5 | 8.5 | 7.5 | 8.125 | 8.125→8.125 | `a8bdb8e` | PASS |
| 45 | starry-night | `grok/starry-night` | TBD | 8.5 | 8 | 8 | 8 | 8.125 | PG3D approved wide | `5caca45` | **closed** |

| — | player+judge harness | `grok/player-agent` | [#12](https://github.com/dandpb/3d-prompt-collection/pull/12) | — | — | — | — | — | — | tools |

**Wide gate:** juiz calibrado só em cima dos frames do `player.json` (mesmo wide entregue); cena fecha só com **approved by Playground 3D review** no wide.

**Notas PG3D 3:08:** #35 `ea509c7` e #45 `5caca45` **approved** → closed. #45 retoque opcional depois: vórtice duplo no céu, colinas atrás da aldeia. #36 micro-fix Eye/pernas → `1f94e2f`. #56 reprovado `cfea590` → última tentativa `6a7158e` (params 9d1847c).

**#34 arena:** A `968840f` ✓ (104 janelas, metro, skyline); B `8c9cf4a` reprovado (moiré, sem sala). Graft A → `grok/manhattan-cutaway` (SHA após push).

**In flight:** #2 Ancient Rome; **#4** thames-riverbank; PG3D **#34**, **#36** (`1f94e2f`), **#56 última** (`6a7158e`); fila **#4+**. **Closed PG3D:** #35, #45. **Paused:** #1, #3, **#41** (travado); **#56** → travado se reprovar de novo.

**#41 travado — diagnóstico (futuro):** remover planos additive de god-rays colados na câmera; ACES exposure ~1.0; fog menta suave; cabo visível; troncos grossos + copas leaf-card (não esferas pirulito). Branches `grok/amazon-zipline-arena-a/b` preservadas.

_Queue: #1 → #63 README order (skip #31 built on #14). Step 3 re-polish for batch #32–#41, #45, #56 pending._

Feito por: Grok (Playground 3D)