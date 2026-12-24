#!/usr/bin/env node
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const scenes = [
  { slug: "rooftop-parkour", root: "/agent/repos/wt-rooftop-parkour/scenes/grok/rooftop-parkour", hook: "__parkour", port: 8941 },
  { slug: "rainbow-london", root: "/agent/repos/wt-rainbow-london/scenes/grok/rainbow-london", hook: "__rainbowLondon", port: 8942 },
  { slug: "venice-speedboat", root: "/agent/repos/wt-venice-speedboat/scenes/grok/venice-speedboat", hook: "__veniceSpeedboat", port: 8943 },
];

async function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function server(root, port) {
  const base = `http://127.0.0.1:${port}/index.html`;
  const child = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
    cwd: root,
    stdio: "ignore",
  });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(base)).ok) return { child, base };
    } catch {
      await wait(120);
    }
  }
  throw new Error(`no server ${port}`);
}

const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

for (const sc of scenes) {
  const { child, base } = await server(sc.root, sc.port);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => console.error(sc.slug, e.message));
  const outDir = path.join("/opt/cursor/artifacts", sc.slug, "arena");
  fs.mkdirSync(outDir, { recursive: true });
  for (const layout of [1, 2, 3]) {
    const url = `${base}?wideLayout=${layout}`;
    await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForFunction(
      (hook) => window[hook] && (typeof window[hook].ready !== "function" || window[hook].ready()),
      sc.hook,
      { timeout: 30000 },
    );
    await page.evaluate(
      ({ hook, slug }) => {
        const api = window[hook];
        document.body.classList.add("photo");
        if (api.reset) api.reset();
        if (slug === "rainbow-london" && api.preset) api.preset("hero");
        else if (api.preset) api.preset("wide");
      },
      { hook: sc.hook, slug: sc.slug },
    );
    await wait(2200);
    const file = path.join(outDir, `wide-layout-${layout}.png`);
    await page.screenshot({ path: file });
    console.log(JSON.stringify({ slug: sc.slug, layout, file }));
  }
  await page.close();
  child.kill();
}
await browser.close();