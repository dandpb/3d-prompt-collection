<!--
Feito por: Grok (Playground 3D)
Prompt: #41 Amazon Canopy Zipline
Data: 2026-12-24
Versão: v1
PSTACK: sharpen → build → prove → publish
-->

# Amazon Canopy Zipline

Bright Three.js zipline through a lush Amazon-inspired canopy. Lean through glowing leaf rings to the landing platform before time runs out.

## Play locally

```bash
cd scenes/grok/amazon-zipline
python3 -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080/

**Controls:** `A` / `D` lean · `R` reset

## Proof

```bash
cd scenes/grok/amazon-zipline
npm install
node scripts/prove.mjs
```

Artifacts are written to `/opt/cursor/artifacts` with the `amazon_*` prefix.