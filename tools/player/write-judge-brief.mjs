#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveScenePath, slugFromScenePath } from "./lib/prompt-for-scene.mjs";

const rubricPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "JUDGE_RUBRIC.md");

function parseArgs(argv) {
  let scene = null;
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--scene" && argv[i + 1]) scene = argv[++i];
  }
  if (!scene) {
    console.error("Usage: node write-judge-brief.mjs --scene <path-or-slug>");
    process.exit(2);
  }
  return scene;
}

const sceneArg = parseArgs(process.argv);
const sceneRoot = resolveScenePath(sceneArg);
const slug = slugFromScenePath(sceneRoot);
const judgeDir = path.join(sceneRoot, "judge");

for (const f of ["PROMPT.txt", "PLAY.json"]) {
  if (!fs.existsSync(path.join(judgeDir, f))) {
    console.error(`Missing ${f}. Run play.mjs first.`);
    process.exit(1);
  }
}

const play = JSON.parse(fs.readFileSync(path.join(judgeDir, "PLAY.json"), "utf8"));
const prompt = fs.readFileSync(path.join(judgeDir, "PROMPT.txt"), "utf8");
const rubric = fs.readFileSync(rubricPath, "utf8");
const shots = fs
  .readdirSync(judgeDir)
  .filter((n) => n.endsWith(".png"))
  .sort()
  .map((n) => path.join(judgeDir, n));

const brief = `# Judge brief — ${slug} (#${play.promptNumber ?? "?"})

You are an **independent visual judge**. You must **not** read scene source code or repository files other than what is listed below.

## Your inputs (only)

1. Original prompt text (below)
2. **Three mandatory screenshots** (must include \`wide_establishing\`, \`medium_section\`, \`detail_cut\` in the capture set)
3. \`PLAY.json\` play metrics and console excerpt
4. Optional: watch \`play.webm\` in the judge folder

**Calibrated rule:** Map prompt elements per print before scoring; fidelity > 7 only if the wide establishing shot alone identifies the scene. Void backgrounds hurt polish.

## Output

Write **\`${judgeDir}/JUDGE.md\`** with the structure in the rubric at the end of this file.

## Pass bar

Average score ≥ **8.0** and **no** category below **7**.

## Prompt #${play.promptNumber ?? "?"} — ${play.promptTitle}

\`\`\`
${prompt.trim()}
\`\`\`

## Play metrics

\`\`\`json
${JSON.stringify(
  {
    fps: play.fps,
    goalReached: play.goalReached,
    consoleErrors: play.consoleErrors,
    consoleWarnings: play.consoleWarnings?.slice(0, 20),
  },
  null,
  2,
)}
\`\`\`

## Screenshots (${shots.length})

${shots.map((p) => `- ${p}`).join("\n")}

## Video

- ${path.join(judgeDir, "play.webm")}

---

${rubric}
`;

const outPath = path.join(judgeDir, "BRIEF.md");
fs.writeFileSync(outPath, brief);
console.log(outPath);