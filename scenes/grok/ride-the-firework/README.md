<!--
Feito por: Grok (Playground 3D)
Prompt: #42 Ride the Firework
Data: 2026-12-24
Versão: v1
PSTACK: sharpen → build → prove → publish
-->

# Ride the Firework

A night ride from inside a mortar to the center of a firework bloom, then down with the embers. The next shell launches on its own.

## Run

ES modules will not load from `file://`. Serve the folder:

```bash
python3 -m http.server 8765
```

Open `http://127.0.0.1:8765/`. The ride starts immediately. Three.js r188 is vendored under `vendor/three/`, and the import map pins both `three` and `three/addons/` to that copy. No network is required after the files are on disk.

## Controls

- Drag to look around. Look stays in real time when the ride is slowed.
- **Time** slider: real time down to deep slow motion.
- **Auto**, **Willow**, **Chrysanthemum**, **Ring**: cycle shells, or lock one type.
- **Hide UI** or `H`: photo mode.

## Shells

- Golden willow: long gold limbs that droop around the camera.
- Chrysanthemum: a dense sphere whose stars change color as they burn.
- Ring: a flat halo around the seat, with the harbor below.

## Proof

```bash
node scripts/prove.mjs
```

The script expects Playwright and a Chrome or Chromium binary. It writes screenshots, a short cycle clip, fps, and the console log. Headless runs here use software WebGL, so the fps number is a software-rasterizer measurement, not a laptop GPU measurement.
