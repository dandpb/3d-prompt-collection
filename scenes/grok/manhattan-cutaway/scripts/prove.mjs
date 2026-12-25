import { chromium } from "playwright";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts";
const port = 8767;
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
    // start server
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
      await wait(100);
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
await page.waitForFunction(() => window.__manhattanCutaway && window.__manhattanCutaway.ready(), {
  timeout: 20000,
});
await wait(900);

const errors = () => consoleLines.filter((l) => l.type === "error" || l.type === "pageerror");

const first = await page.evaluate(() => ({
  checksum: window.__manhattanCutaway.checksum(),
  localPhase: window.__manhattanCutaway.trainLocalPhase(),
  elevators: window.__manhattanCutaway.elevatorYs(),
}));
await page.screenshot({ path: path.join(outDir, "manhattan_cutaway_hero.png") });

await page.evaluate(() => window.__manhattanCutaway.preset("platform"));
await wait(600);
await page.evaluate(() => window.__manhattanCutaway.advance(2800));
const mid = await page.evaluate(() => ({
  localPhase: window.__manhattanCutaway.trainLocalPhase(),
  expressPhase: window.__manhattanCutaway.trainExpressPhase(),
  doorsOpen: window.__manhattanCutaway.doorsOpen(),
  elevators: window.__manhattanCutaway.elevatorYs(),
}));
await page.screenshot({ path: path.join(outDir, "manhattan_cutaway_platform.png") });

await page.evaluate(() => {
  window.__manhattanCutaway.preset("utilities");
  window.__manhattanCutaway.setTimeOfDay(0.15);
});
await wait(500);
await page.screenshot({ path: path.join(outDir, "manhattan_cutaway_utilities.png") });

await page.evaluate(() => {
  window.__manhattanCutaway.preset("apts");
  window.__manhattanCutaway.setTimeOfDay(0.75);
});
await wait(800);
await page.screenshot({ path: path.join(outDir, "manhattan_cutaway_apartments.png") });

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

const moved = await page.evaluate(() => {
  const a = window.__manhattanCutaway.trainLocalPhase();
  const e0 = window.__manhattanCutaway.elevatorYs()[0];
  window.__manhattanCutaway.advance(1200);
  const b = window.__manhattanCutaway.trainLocalPhase();
  const e1 = window.__manhattanCutaway.elevatorYs()[0];
  return { phaseDelta: Math.abs(b - a), elevatorDelta: Math.abs(e1 - e0) };
});

const video = page.video();
await context.close();
await browser.close();
if (server) server.kill();

let videoPath = null;
if (video) {
  const raw = await video.path();
  videoPath = path.join(outDir, "manhattan_cutaway_clip.webm");
  fs.copyFileSync(raw, videoPath);
  fs.unlinkSync(raw);
}

const report = {
  renderer: "headless Chromium + ANGLE SwiftShader (software WebGL)",
  first,
  mid,
  moved,
  fps: {
    samples: fpsMedian.samples,
    median: fpsMedian.median,
    note: "requestAnimationFrame over three 1s windows; laptop GPU expected smoother.",
  },
  console: consoleLines,
  consoleErrors: errors(),
  artifacts: {
    hero: path.join(outDir, "manhattan_cutaway_hero.png"),
    platform: path.join(outDir, "manhattan_cutaway_platform.png"),
    utilities: path.join(outDir, "manhattan_cutaway_utilities.png"),
    apartments: path.join(outDir, "manhattan_cutaway_apartments.png"),
    video: videoPath,
  },
};

fs.writeFileSync(path.join(outDir, "manhattan_cutaway_proof.json"), JSON.stringify(report, null, 2));
fs.writeFileSync(
  path.join(outDir, "manhattan_cutaway_console.log"),
  (consoleLines.length ? consoleLines.map((l) => `${l.type}: ${l.text}`).join("\n") : "no console messages") + "\n"
);

const failed =
  errors().length > 0 ||
  !first.checksum ||
  moved.phaseDelta < 0.02 ||
  moved.elevatorDelta < 0.5;

console.log(JSON.stringify(report, null, 2));
if (failed) {
  console.error("PROOF FAILED");
  process.exit(1);
}
console.log("PROOF PASSED");