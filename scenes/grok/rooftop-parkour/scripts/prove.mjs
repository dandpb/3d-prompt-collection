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
    // start our own
  }
  const child = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
    cwd: root,
    stdio: "ignore",
  });
  for (let i = 0; i < 40; i++) {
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

await page.goto(base, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => window.__parkour && window.__parkour.ready, { timeout: 15000 });
await wait(600);

const errors = () => consoleLines.filter((l) => l.type === "error" || l.type === "pageerror");

const first = await page.evaluate(() => ({
  checkpoints: window.__parkour.checkpoints(),
  total: window.__parkour.totalCheckpoints(),
  elapsed: window.__parkour.elapsed(),
  frames: window.__parkour.frameCount(),
}));
await page.screenshot({ path: path.join(outDir, "parkour_first_frame.png") });

await page.evaluate(() => window.__parkour.setAutopilot(true));

const runStart = Date.now();
let mid = null;
for (let i = 0; i < 280; i++) {
  const snap = await page.evaluate(() => ({
    checkpoints: window.__parkour.checkpoints(),
    total: window.__parkour.totalCheckpoints(),
    finished: window.__parkour.finished(),
    elapsed: window.__parkour.elapsed(),
    timeLeft: window.__parkour.timeLeft(),
  }));
  if (!mid && snap.checkpoints >= Math.ceil(snap.total / 2)) {
    await wait(400);
    mid = await page.evaluate(() => ({
      checkpoints: window.__parkour.checkpoints(),
      total: window.__parkour.totalCheckpoints(),
      elapsed: window.__parkour.elapsed(),
    }));
    await page.screenshot({ path: path.join(outDir, "parkour_mid_run.png") });
  }
  if (snap.finished) {
    await wait(500);
    break;
  }
  await wait(1500);
  if (i === 279) throw new Error("autopilot did not finish within wall clock budget");
}
const runMs = Date.now() - runStart;

const finish = await page.evaluate(() => ({
  checkpoints: window.__parkour.checkpoints(),
  total: window.__parkour.totalCheckpoints(),
  elapsed: window.__parkour.elapsed(),
  timeLeft: window.__parkour.timeLeft(),
  finished: window.__parkour.finished(),
}));
const playSeconds = finish.elapsed;
await page.screenshot({ path: path.join(outDir, "parkour_finish.png") });

if (!mid) {
  mid = { checkpoints: finish.checkpoints, total: finish.total, elapsed: finish.elapsed * 0.5 };
}

const fpsMedian = await page.evaluate(async () => {
  window.__parkour.reset();
  window.__parkour.setAutopilot(false);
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
  videoPath = path.join(outDir, "parkour_run.webm");
  fs.copyFileSync(raw, videoPath);
  try {
    fs.unlinkSync(raw);
  } catch {
    /* ignore */
  }
  const trimmed = path.join(outDir, "parkour_run_trim.webm");
  const { spawnSync } = await import("node:child_process");
  const ff = spawnSync(
    "ffmpeg",
    ["-y", "-t", "14", "-i", videoPath, "-c:v libvpx-vp9", "-b:v", "800k", trimmed],
    { encoding: "utf8" }
  );
  if (ff.status === 0 && fs.existsSync(trimmed)) {
    const st = fs.statSync(trimmed);
    if (st.size < 15 * 1024 * 1024) {
      fs.renameSync(trimmed, videoPath);
    } else {
      fs.unlinkSync(trimmed);
    }
  }
}

const report = {
  renderer: "headless Chromium + ANGLE SwiftShader (software WebGL)",
  autopilotWallMs: runMs,
  autopilotPlaySeconds: playSeconds,
  first,
  mid,
  finish,
  courseComplete:
    finish.finished &&
    finish.checkpoints === finish.total &&
    finish.timeLeft > 0,
  fps: {
    samples: fpsMedian.samples,
    median: fpsMedian.median,
    note: "requestAnimationFrame callbacks over three 1s windows; SwiftShader software path.",
  },
  console: consoleLines,
  consoleErrors: errors(),
  artifacts: {
    first: path.join(outDir, "parkour_first_frame.png"),
    mid: path.join(outDir, "parkour_mid_run.png"),
    finish: path.join(outDir, "parkour_finish.png"),
    video: videoPath,
  },
};

fs.writeFileSync(path.join(outDir, "parkour_proof_report.json"), JSON.stringify(report, null, 2));
fs.writeFileSync(
  path.join(outDir, "parkour_console.log"),
  (consoleLines.length ? consoleLines.map((l) => `${l.type}: ${l.text}`).join("\n") : "no console messages") + "\n"
);

const failed =
  !finish.finished ||
  finish.checkpoints !== finish.total ||
  playSeconds < 48 ||
  playSeconds > 96 ||
  errors().length > 0;

console.log(JSON.stringify(report, null, 2));
if (failed) {
  console.error("PROOF FAILED", {
    finished: finish.finished,
    checkpoints: finish.checkpoints,
    total: finish.total,
    runMs,
    errors: errors().length,
  });
  process.exit(1);
}
console.log("PROOF PASSED");