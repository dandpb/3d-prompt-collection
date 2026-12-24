import { chromium } from "playwright";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts";
const port = 8787;
const base = `http://127.0.0.1:${port}/index.html`;

fs.mkdirSync(outDir, { recursive: true });

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function ensureServer() {
  try {
    const res = await fetch(base);
    if (res.ok) return null;
  } catch {
    // start below
  }
  const child = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
    cwd: root,
    stdio: "ignore",
  });
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(base);
      if (res.ok) return child;
    } catch {
      await wait(120);
    }
  }
  child.kill();
  throw new Error("local server did not start");
}

const server = await ensureServer();
const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});

const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: outDir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const consoleLines = [];
page.on("console", (msg) => consoleLines.push({ type: msg.type(), text: msg.text() }));
page.on("pageerror", (err) => consoleLines.push({ type: "pageerror", text: String(err) }));

await page.goto(base, { waitUntil: "networkidle", timeout: 45000 });
await page.waitForFunction(() => window.__starryNight && window.__starryNight.ready, { timeout: 20000 });
await wait(900);

const errors = () => consoleLines.filter((l) => l.type === "error" || l.type === "pageerror");

const opening = await page.evaluate(() => window.__starryNight.camera());
await page.screenshot({ path: path.join(outDir, "starry_opening_composition.png") });

await page.evaluate(() => window.__starryNight.orbit(0.55, 0.12));
await wait(400);
await page.evaluate(() => window.__starryNight.flyIntoSky(2));
await wait(1100);
const mid = await page.evaluate(() => window.__starryNight.camera());
await page.screenshot({ path: path.join(outDir, "starry_mid_exploration.png") });

await page.evaluate(() => window.__starryNight.flyIntoSky(5));
await page.evaluate(() => window.__starryNight.orbit(-0.2, -0.08));
await wait(900);
const closeSwirls = await page.evaluate(() => window.__starryNight.camera());
await page.screenshot({ path: path.join(outDir, "starry_close_swirls.png") });

const fpsMedian = await page.evaluate(async () => {
  const samples = [];
  for (let s = 0; s < 3; s++) {
    let n = 0;
    const t0 = performance.now();
    await new Promise((resolve) => {
      function loop(t) {
        n++;
        if (t - t0 >= 1000) resolve();
        else requestAnimationFrame(loop);
      }
      requestAnimationFrame(loop);
    });
    samples.push(n);
  }
  samples.sort((a, b) => a - b);
  return { samples, median: samples[1] };
});

const video = page.video();
await context.close();
await browser.close();
if (server) server.kill();

let videoPath = null;
if (video) {
  const raw = await video.path();
  videoPath = path.join(outDir, "starry_night_explore.webm");
  fs.copyFileSync(raw, videoPath);
  fs.unlinkSync(raw);
}

const report = {
  renderer: "headless Chromium + ANGLE SwiftShader (software WebGL)",
  cameras: { opening, mid, closeSwirls },
  fps: {
    samples: fpsMedian.samples,
    median: fpsMedian.median,
    note: "rAF count over three 1s windows after interaction. Software WebGL; discrete GPUs run higher.",
  },
  console: consoleLines,
  consoleErrors: errors(),
  artifacts: {
    opening: path.join(outDir, "starry_opening_composition.png"),
    mid: path.join(outDir, "starry_mid_exploration.png"),
    closeSwirls: path.join(outDir, "starry_close_swirls.png"),
    video: videoPath,
  },
};

fs.writeFileSync(path.join(outDir, "starry_proof_report.json"), JSON.stringify(report, null, 2));
fs.writeFileSync(
  path.join(outDir, "starry_console.log"),
  (consoleLines.length ? consoleLines.map((l) => `${l.type}: ${l.text}`).join("\n") : "no console messages") + "\n"
);

const failed = errors().length > 0 || !opening || !mid;

console.log(JSON.stringify(report, null, 2));
if (failed) {
  console.error("PROOF FAILED");
  process.exit(1);
}
console.log("PROOF PASSED");