<!--
Feito por: Grok (Playground 3D)
Prompt: #41 Amazon Canopy Zipline — Arena B
Data: 2026-12-25
Versão: arena-b (mist corridor + wide rider POV)
PSTACK: sharpen → build → prove → publish
-->

# Amazon Canopy Zipline — Arena B

Arena candidate B: dense forest, **big blooming leaf rings**, a **waterfall mist corridor** with stacked sunbeams, and a **wide rider chase POV** through the mist.

## Play locally

```bash
cd scenes/grok/amazon-zipline-arena-b
python3 -m http.server 8080 --bind 127.0.0.1
```

Open http://127.0.0.1:8080/

**Controls:** `A` / `D` lean · `R` reset

## Proof

```bash
cd scenes/grok/amazon-zipline-arena-b
npm install
node scripts/prove.mjs
```

Artifacts are written to `/opt/cursor/artifacts` with the `amazon_*` prefix.