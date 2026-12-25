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
await page.waitForFunction(() => window.__sync && window.__sync.ready(), { timeout: 20000 });

await page.evaluate(() => window.__sync.setCoupling(0.08));
await wait(2200);
const lowOrder = await page.evaluate(() => window.__sync.order());
await page.screenshot({ path: path.join(outDir, "fireflies_dark_between_pulses.png") });

await page.evaluate(() => window.__sync.setCoupling(1));
await wait(14000);
const waveOrder = await page.evaluate(() => window.__sync.order());
await wait(600);
await page.screenshot({ path: path.join(outDir, "fireflies_synchronized_wave.png") });

await page.evaluate(() => window.__sync.preset("trail"));
await wait(1400);
const trailOrder = await page.evaluate(() => window.__sync.order());
await page.screenshot({ path: path.join(outDir, "fireflies_close_trail.png") });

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
  videoPath = path.join(outDir, "fireflies_synchrony_capture.webm");
  fs.copyFileSync(raw, videoPath);
  try {
    fs.unlinkSync(raw);
  } catch {
    // ignore
  }
  const trimmed = path.join(outDir, "fireflies_synchrony_trim.webm");
  const { spawnSync } = await import("node:child_process");
  const ff = spawnSync(
    "ffmpeg",
    ["-y", "-t", "12", "-i", videoPath, "-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", trimmed],
    { encoding: "utf8" }
  );
  if (ff.status === 0 && fs.existsSync(trimmed)) {
    fs.renameSync(trimmed, videoPath);
  }
}

const errors = consoleLines.filter((l) => l.type === "error" || l.type === "pageerror");

const report = {
  renderer: "headless Chromium + ANGLE SwiftShader",
  lowOrder,
  waveOrder,
  trailOrder,
  couplingIncreasesOrder: waveOrder >= lowOrder + 0.25,
  fps: fpsMedian,
  consoleErrors: errors,
  artifacts: {
    darkBetween: path.join(outDir, "fireflies_dark_between_pulses.png"),
    wave: path.join(outDir, "fireflies_synchronized_wave.png"),
    trail: path.join(outDir, "fireflies_close_trail.png"),
    video: videoPath,
  },
};

fs.writeFileSync(path.join(outDir, "fireflies_proof_report.json"), JSON.stringify(report, null, 2));
fs.writeFileSync(
  path.join(outDir, "fireflies_console.log"),
  (consoleLines.length ? consoleLines.map((l) => `${l.type}: ${l.text}`).join("\n") : "no console messages") + "\n"
);

console.log(JSON.stringify(report, null, 2));
const failed = errors.length > 0 || waveOrder < 0.45 || !report.couplingIncreasesOrder;
if (failed) {
  console.error("PROOF FAILED");
  process.exit(1);
}
console.log("PROOF PASSED");