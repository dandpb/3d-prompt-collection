# SPEC — #56 The Synchrony (Fireflies of the Smoky Mountains)

## Sharpen (pstack `/sharpen`)

**What a top professional would do beyond the prompt**

- Treat flash timing as a **Kuramoto / phase-coupled oscillator** problem on a 2D hillside lattice, not independent sine blinks — tune coupling so **traveling waves** and **metastable chimera** (rebels) read at trail height.
- Separate **brightness budget**: periwinkle sky + apricot rim carry legibility; firefly bloom stays **thresholded** so pulses read as waves, not fog.
- Measure **order parameter** \(R = |\langle e^{i\phi}\rangle|\) live and bind the synchrony slider to coupling strength \(K\), not playback speed.
- **Spatial hash** neighbor lists (~12–24 neighbors) so thousands of agents stay interactive.

**Raw material**

- Synchronous *Photinus carolinus* behavior (Smokies) — collective flash windows, spatial wave propagation.
- Kuramoto model literature (weak coupling → partial sync → full sync).
- Blue-hour forest photography references (layered silhouette, mist bands, warm valley points).

**Methods & tools**

- Three.js `InstancedMesh` + per-instance phase attribute; custom shader for soft lantern falloff.
- CPU Kuramoto step each frame; `UnrealBloomPass` with conservative threshold.
- Playwright proof: dark-between-pulse frame, high-\(R\) wave frame, close trail frame; FPS median; zero console errors.

**What proves it right (besides author taste)**

- Order parameter rises monotonically when synchrony slider increases (logged in proof).
- Screenshots show **spatial bands** of light, not uniform flicker.
- Stable FPS with ≥4k instances in headless SwiftShader (laptop GPU expected higher).

## v1 scope (build)

| In | Out (v1 cuts) |
| --- | --- |
| 5k instanced fireflies, Kuramoto waves, synchrony + density sliders, HUD % | Full rhododendron geometry, moth sprites |
| Blue-hour sky, mist bands, hillside trees/ferns, warm distant cabins | Creek with mirrored duplicate fireflies (water = dark plane + specular glint only) |
| Orbit/pan/zoom, 4 camera presets, hero reset | Red-lantern watcher trail, quality dropdown (distance LOD in shader instead) |
| Restrained bloom, DPR ≤ 2, `__sync` probe API | Loading/title screen (never) |

## Visual targets

1. **First frame**: forest readable, fireflies already pulsing, loose sync forming — never empty black.
2. **Between pulses**: faint afterglow, ~5% phase outliers, sky still luminous.
3. **Wave moment**: bright crest sweeping **across slope** (camera hero + trail).

## Prove hooks (`window.__sync`)

- `ready`, `order()`, `setCoupling(0–1)`, `setDensity(0–1)`, `preset(name)`, `frameCount`, `waitForOrder(min, timeoutMs)`.