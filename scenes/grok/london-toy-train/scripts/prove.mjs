import { chromium } from "playwright";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts";
const port = 8766;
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
await page.waitForFunction(() => window.__londonTrain && window.__londonTrain.ready(), { timeout: 20000 });
await wait(1200);

const errors = () => consoleLines.filter((l) => l.type === "error" || l.type === "pageerror");

await page.evaluate(() => window.__londonTrain.overview());
await wait(800);
await page.screenshot({ path: path.join(outDir, "london_train_overview.png") });

await page.evaluate(() => {
  window.__londonTrain.setSwitch(false);
  window.__londonTrain.preset("bridge");
});
await wait(2200);
await page.screenshot({ path: path.join(outDir, "london_train_landmark.png") });

await page.evaluate(() => {
  window.__londonTrain.preset("station");
  window.__londonTrain.follow(0);
});
await wait(1600);
await page.screenshot({ path: path.join(outDir, "london_train_closeup.png") });

await page.evaluate(() => {
  window.__londonTrain.setSwitch(true);
  window.__londonTrain.setSpeed(140);
});
await wait(2500);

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

const state = await page.evaluate(() => ({
  trains: window.__londonTrain.trainCount(),
  blend: window.__londonTrain.switchBlend(),
}));

const video = page.video();
await context.close();
await browser.close();
if (server) server.kill();

let videoPath = null;
if (video) {
  const raw = await video.path();
  videoPath = path.join(outDir, "london_train_clip.webm");
  fs.copyFileSync(raw, videoPath);
  fs.unlinkSync(raw);
  const { spawnSync } = await import("node:child_process");
  const trimmed = path.join(outDir, "london_train_clip_trim.webm");
  const ff = spawnSync(
    "ffmpeg",
    ["-y", "-t", "12", "-i", videoPath, "-c", "copy", trimmed],
    { encoding: "utf8" },
  );
  if (ff.status === 0 && fs.existsSync(trimmed)) {
    fs.renameSync(trimmed, videoPath);
  }
}

const report = {
  renderer: "headless Chromium + ANGLE SwiftShader",
  state,
  fps: fpsMedian,
  console: consoleLines,
  consoleErrors: errors(),
  artifacts: {
    overview: path.join(outDir, "london_train_overview.png"),
    landmark: path.join(outDir, "london_train_landmark.png"),
    closeup: path.join(outDir, "london_train_closeup.png"),
    video: videoPath,
  },
};

fs.writeFileSync(path.join(outDir, "london_train_proof.json"), JSON.stringify(report, null, 2));
fs.writeFileSync(
  path.join(outDir, "london_train_console.log"),
  (consoleLines.length ? consoleLines.map((l) => `${l.type}: ${l.text}`).join("\n") : "no console messages") + "\n",
);

const failed = errors().length > 0 || !state.trains;

console.log(JSON.stringify(report, null, 2));
if (failed) {
  console.error("PROOF FAILED");
  process.exit(1);
}
console.log("PROOF PASSED");