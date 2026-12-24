import fs from "node:fs";
import path from "node:path";

/** @returns {string | null} global name e.g. __londonTrain */
const HOOK_RE = /window\.(__[a-zA-Z][a-zA-Z0-9_]*)\s*=/;

export function detectHookName(sceneRoot) {
  const files = ["index.html", path.join("src", "main.js"), "main.js"];
  for (const rel of files) {
    const p = path.join(sceneRoot, rel);
    if (!fs.existsSync(p)) continue;
    const m = fs.readFileSync(p, "utf8").match(HOOK_RE);
    if (m) return m[1];
  }
  return null;
}

export function hookGlobal(hookName) {
  return hookName.startsWith("__") ? hookName : `__${hookName}`;
}