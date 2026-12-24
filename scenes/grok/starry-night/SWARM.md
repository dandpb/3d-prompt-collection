# SWARM: painted brushstroke look (`/arena`)

Three techniques were explored for Van Gogh–style moving strokes (v1 budget: 2–3 variants, pick one for shipping).

## Variant A — Instanced stroke sprites + flow field (winner)

**File:** `arena/variant-a-flow-sprites.html`

Thousands of elongated `PlaneGeometry` instances with a procedural brush dab in the fragment shader. Each instance carries base position, hue, and phase. Vertex stage advects position along a cheap 3D curl-noise field shaped into a double spiral; instances wrap when they leave the sky shell.

**Pros:** Best FPS on SwiftShader; parallax reads instantly when the camera moves; easy per-star color bias; scales to ~12k strokes.

**Cons:** Far strokes are still billboards (acceptable at distance); extreme close-up lacks true ribbon thickness.

## Variant B — Full-screen flow paint shader

**File:** `arena/variant-b-flow-shader.html`

A single interior sphere (or quad) with a heavy custom fragment shader: multi-octave noise, palette-mapped “rivers,” fake stroke direction from noise gradients.

**Pros:** Continuous painted look with no instance gaps; very few draw calls.

**Cons:** Flat parallax until camera moves a lot; feels like a wobbling texture, not individual paint; fails the “strokes slide past each other” brief.

## Variant C — Ribbon tubes along flow lines

**File:** `arena/variant-c-ribbon-tubes.html`

Hundreds of `TubeGeometry` segments traced along flow-line integrate steps, each with emissive/matte split.

**Pros:** True 3D ribbons; gorgeous in stills at hero count (~200).

**Cons:** Too heavy for a full sky at laptop targets; popping when recycling paths; not chosen for v1.

## Decision

**Ship Variant A** in `index.html`: instanced flow-advected stroke sprites for the sky and hills, plus a smaller ribbon-style stack for the cypress hero. Variant B kept as reference for underpainting tone only (deep gradient background). Variant C informed cypress taper styling, not full geometry count.