# Judge — rooftop-parkour (#31) — critical-improver r4

## Evidence citations

| Requirement | Print | Visual evidence |
|---|---|---|
| NYC rooftop course | wide | Street canyon towers, green start pad, checkpoint ring chain into haze. |
| Rooftop life (billboards, water, laundry) | wide | Laundry planes on facades; tanks/AC on rooflines; yellow cabs in street slit. |
| Auto-run parkour + HUD | medium | Timer, checkpoints, Jump/Reset; runner in cyan ring mid-route. |
| Timer + reset | wide/detail | Countdown + control panel. |

## Scores (0–10)

| Category | Score | Notes |
|---|---:|---|
| **1. Prompt fidelity** | 8 | Rooftop route + checkpoint chain + street life cited. |
| **2. Visual polish** | 8.5 | Golden-hour sky gradient + warm fog; laundry adds rooftop story on wide. |
| **3. Playability & feel** | 8.5 | Autopilot progression on medium/detail; 20 s runway. |
| **4. Technical** | 7.5 | Console clean; fps ~6 SwiftShader. |

**Average:** 8.125 — **PASS** (no regression vs 8.0)

## UPGRADES (critical-improver round)

1. **Golden-hour canyon read** (S) — wide lacked warmth → sunset gradient + warm fog; evidence: peach horizon in `01_wide_establishing`.
2. **Clotheslines on facades** (S) — prompt asks clotheslines; added colored laundry planes on canyon towers (wide).
3. **Attribution line** (S) — HUD footer → `Made by Grok (Playground 3D)`.

## Top 5 fixes

1. Optional: billboard finale more legible on wide.  
2. Slightly richer fire-escape geometry on nearest towers.  
3. goalReached hook if full autopilot win needed for CI.  
4. —  
5. —

## One-line verdict

**PASS** — brighter golden canyon with rooftop laundry life; scores held or up.