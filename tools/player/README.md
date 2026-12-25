# 3D scene player + judge harness

Reusable **player** (Playwright) and **judge** brief generator for offline Three.js scenes in `scenes/grok/<slug>/`.

## Setup

```bash
cd tools/player
npm install
npx playwright install chromium
```

## Play a scene

```bash
node play.mjs --scene london-toy-train
# or full path: node play.mjs --scene scenes/grok/london-toy-train
```

Writes to `scenes/grok/<slug>/judge/`:

- `01_first_frame.png` … (5–8 frames)
- `play.webm`
- `PLAY.json` (fps, console, goal)
- `PLAY.log`
- `PROMPT.txt`

Mirrors best shots + video to `/opt/cursor/artifacts/<slug>/`.

### Custom script

Optional `scenes/grok/<slug>/player.json`:

```json
{
  "steps": [
    { "name": "overview", "type": "evaluate", "source": "api.overview();", "waitMs": 900 },
    { "name": "bridge", "type": "evaluate", "source": "api.preset('bridge');", "waitMs": 2000 }
  ]
}
```

## Judge (independent subagent)

After play:

```bash
node write-judge-brief.mjs --scene london-toy-train
```

Spawn a **different-model** reviewer with only `judge/BRIEF.md` (no scene code). It writes `judge/JUDGE.md` using `JUDGE_RUBRIC.md`.

**Pass bar:** average ≥ 8.0, no category below 7.

## Scene contract

Each scene exposes `window.__<name>` with at least:

- `ready()` → boolean when the first frame is drawable
- optional: `preset()`, `overview()`, `goalReached()`, gameplay setters

Feito por: Grok (Playground 3D)