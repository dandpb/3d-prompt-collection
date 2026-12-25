import fs from "node:fs";
import path from "node:path";

/** @returns {string | null} global name e.g. __londonTrain */
export function detectHookName(sceneRoot) {
  const indexPath = path.join(sceneRoot, "index.html");
  if (!fs.existsSync(indexPath)) return null;
  const html = fs.readFileSync(indexPath, "utf8");
  const m = html.match(/window\.(__[a-zA-Z][a-zA-Z0-9_]*)\s*=/);
  return m ? m[1] : null;
}

export function hookGlobal(hookName) {
  return hookName.startsWith("__") ? hookName : `__${hookName}`;
}