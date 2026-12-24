#!/usr/bin/env node
// Builds the single-file offline deliverable `index.html`:
//   - three.js r188 is bundled, minified and inlined as a base64 data: URL behind an importmap,
//   - OrbitControls gets its own base64 importmap entry,
//   - the readable app modules in src/ are bundled (three left external) into one inline module script.
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

async function bundle(options) {
  const result = await build({
    bundle: true,
    write: false,
    format: "esm",
    target: "es2022",
    platform: "browser",
    logLevel: "warning",
    ...options,
  });
  return result.outputFiles[0].text;
}

const dataUrl = (code) => `data:text/javascript;base64,${Buffer.from(code, "utf8").toString("base64")}`;

const threeCode = await bundle({
  stdin: { contents: 'export * from "three";', resolveDir: root, loader: "js" },
  minify: true,
  legalComments: "inline",
});

const orbitCode = await bundle({
  entryPoints: [path.join(root, "node_modules/three/examples/jsm/controls/OrbitControls.js")],
  external: ["three"],
  minify: true,
  legalComments: "inline",
});

const appCode = await bundle({
  entryPoints: [path.join(root, "src/main.js")],
  external: ["three", "three/addons/*"],
  minify: false,
  legalComments: "inline",
});

if (/<\/script/i.test(appCode)) throw new Error("app bundle contains a closing script tag");

const importMap = JSON.stringify({
  imports: {
    three: dataUrl(threeCode),
    "three/addons/controls/OrbitControls.js": dataUrl(orbitCode),
  },
});

const shell = read("src/shell.html");
const html = shell
  .replace("<!--IMPORTMAP-->", () => `<script type="importmap">${importMap}</script>`)
  .replace("<!--APP-->", () => `<script type="module">\n${appCode}</script>`);

if (html.includes("<!--IMPORTMAP-->") || html.includes("<!--APP-->")) {
  throw new Error("shell.html placeholders were not replaced");
}

fs.writeFileSync(path.join(root, "index.html"), html);
const kb = (s) => `${(Buffer.byteLength(s) / 1024).toFixed(0)} KB`;
console.log(`index.html ${kb(html)} (three ${kb(threeCode)}, controls ${kb(orbitCode)}, app ${kb(appCode)})`);
