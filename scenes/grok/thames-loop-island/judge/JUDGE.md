# Judge: thames-loop-island (#37)

## Evidence citations

| Requirement | Print | Visual evidence |
|---|---|---|
| Tabletop island on plinth | wide | Circular tan plinth with green+tiered brown island reads as toy base. |
| Thames loop ribbon | wide | Bright blue voxel channel wraps around and through the island. |
| Landmark clusters (Shard, Eye, Tower, St Paul's, Battersea, Westminster, Buckingham) | wide, medium | Shard spire, yellow Eye ring, striped towers, dome stack, chimneys, clock tower cluster visible. |
| Bridges crossing loop | wide, detail | Stone bridges span the blue ribbon at multiple points. |
| Sunny high-key palette | wide | Blue→peach sky, crisp blue water, green grass, red buses. |
| Micro-motion (boats/trains) | medium | Boats on river loop; tube train on viaduct in motion on video/PLAY. |
| Controls / presets | medium | HUD shows traffic slider, plinth, labels; preset buttons respond. |

No must-have missing on wide. No flat wash (>40% single color) on wide.

## Scores (0–10)

| Category | Score | Notes |
|---|---:|---|
| **1. Prompt fidelity** | 8.5 | Island+loop+clusters identifiable on wide with cited landmarks. |
| **2. Visual polish** | 8 | Gradient sky, clean plinth, cheerful materials post SwiftShader instancing fix. |
| **3. Playability & feel** | 8 | Presets, traffic slider, plinth spin hook; toy charm on medium. |
| **4. Technical** | 8 | Headless capture stable after removing InstancedMesh on SwiftShader; hook `__thamesIsland`. |

**Average:** 8.125

**Pass:** average ≥ **8.0** and no category below **7**.

## Top 5 fixes

1. Re-enable mild landmark highlight without mutating shared materials.
2. Add voxel cloud accents to match other London scenes.
3. Restore shadow maps on real GPUs only (keep off for SwiftShader captures).
4. Tube tunnel cutaway visibility could read clearer on bridge preset.
5. Slightly denser south-bank trees for park zone.

## One-line verdict

PASS — readable Thames loop toy island with landmark clusters and sunny polish on calibrated wide/medium/detail captures.