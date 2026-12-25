import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const toolRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(toolRoot, "../..");
const slugs = JSON.parse(
  fs.readFileSync(path.join(toolRoot, "scene-slugs.json"), "utf8"),
);

let promptsCache = null;

function loadPrompts() {
  if (!promptsCache) {
    const raw = JSON.parse(fs.readFileSync(path.join(repoRoot, "prompts.json"), "utf8"));
    promptsCache = raw.prompts;
  }
  return promptsCache;
}

export function resolveScenePath(sceneArg) {
  const p = path.resolve(process.cwd(), sceneArg);
  if (fs.existsSync(path.join(p, "index.html"))) return p;
  const underGrok = path.join(repoRoot, "scenes/grok", sceneArg);
  if (fs.existsSync(path.join(underGrok, "index.html"))) return underGrok;
  return p;
}

export function slugFromScenePath(scenePath) {
  return path.basename(scenePath);
}

export function promptMetaForSlug(slug) {
  const num = slugs[slug];
  const prompts = loadPrompts();
  if (num == null || !prompts[num - 1]) {
    return { number: num ?? null, title: slug, prompt: null };
  }
  const entry = prompts[num - 1];
  return { number: num, title: entry.title, prompt: entry.prompt };
}