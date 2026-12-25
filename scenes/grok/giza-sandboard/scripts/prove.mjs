import { chromium } from "playwright";
import { spawn, spawnSync } from "node:child_process";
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
    // start our own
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

await page.goto(base, { waitUntil: "domcontentloaded", timeout: 30000 });
await page.waitForFunction(() => window.__giza && window.__giza.ready, { timeout: 15000 });
await wait(500);

const errors = () => consoleLines.filter((l) => l.type === "error" || l.type === "pageerror");

const first = await page.evaluate(() => ({
  gates: window.__giza.gatesPassed(),
  progress: window.__giza.progress(),
  frames: window.__giza.frameCount(),
}));
await page.screenshot({ path: path.join(outDir, "giza_first_frame.png") });

await page.evaluate(() => window.__giza.autopilot(true));
await page.waitForFunction(
  () => window.__giza.gatesPassed() >= 5,
  { timeout: 120000 }
);
await wait(800);
const mid = await page.evaluate(() => ({
  gates: window.__giza.gatesPassed(),
  progress: window.__giza.progress(),
  speed: window.__giza.speed(),
}));
await page.screenshot({ path: path.join(outDir, "giza_mid_run.png") });

await page.waitForFunction(
  () => window.__giza.finished(),
  { timeout: 180000 }
);
await wait(600);
const finish = await page.evaluate(() => ({
  gates: window.__giza.gatesPassed(),
  finished: window.__giza.finished(),
  timeLeft: window.__giza.timeLeft(),
  progress: window.__giza.progress(),
}));
await page.screenshot({ path: path.join(outDir, "giza_oasis_finish.png") });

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
  videoPath = path.join(outDir, "giza_sandboard_run.webm");
  fs.copyFileSync(raw, videoPath);
  fs.unlinkSync(raw);
  const mb = fs.statSync(videoPath).size / (1024 * 1024);
  if (mb > 14) {
    const trimmed = path.join(outDir, "giza_sandboard_run_trim.webm");
    const ff = spawnSync(
      "ffmpeg",
      ["-y", "-t", "12", "-i", videoPath, "-c:v", "libvpx-vp9", "-b:v", "800k", trimmed],
      { encoding: "utf8" }
    );
    if (ff.status === 0 && fs.existsSync(trimmed)) {
      fs.unlinkSync(videoPath);
      videoPath = trimmed;
    }
  }
}

const report = {
  renderer: "headless Chromium + ANGLE SwiftShader",
  first,
  mid,
  finish,
  fps: fpsMedian,
  console: consoleLines,
  consoleErrors: errors(),
  artifacts: {
    first: path.join(outDir, "giza_first_frame.png"),
    mid: path.join(outDir, "giza_mid_run.png"),
    finish: path.join(outDir, "giza_oasis_finish.png"),
    video: videoPath,
  },
};

fs.writeFileSync(path.join(outDir, "giza_proof_report.json"), JSON.stringify(report, null, 2));
fs.writeFileSync(
  path.join(outDir, "giza_console.log"),
  (consoleLines.length ? consoleLines.map((l) => `${l.type}: ${l.text}`).join("\n") : "no console messages") + "\n"
);

const failed =
  !finish.finished ||
  finish.gates < 10 ||
  errors().length > 0;

console.log(JSON.stringify(report, null, 2));
if (failed) {
  console.error("PROOF FAILED");
  process.exit(1);
}
console.log("PROOF PASSED");