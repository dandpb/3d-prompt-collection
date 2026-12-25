import { chromium } from "playwright";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts";
const port = 8765;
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

await page.goto(base, { waitUntil: "networkidle", timeout: 30000 });
await page.waitForFunction(() => window.__wreck && window.__wreck.ready, { timeout: 15000 });
await wait(700);

const errors = () => consoleLines.filter((l) => l.type === "error" || l.type === "pageerror");

const first = await page.evaluate(() => ({
  tons: window.__wreck.tons(),
  pristine: window.__wreck.pristine(),
  checksum: window.__wreck.checksum(),
  frames: window.__wreck.frameCount(),
}));
await page.screenshot({ path: path.join(outDir, "pristine_first_frame.png") });

await page.evaluate(() => window.__wreck.demolish());
await page.waitForFunction(() => window.__wreck.tons() > 120, { timeout: 25000 });
await wait(1400);
const mid = await page.evaluate(() => ({
  tons: window.__wreck.tons(),
  pristine: window.__wreck.pristine(),
  checksum: window.__wreck.checksum(),
  frames: window.__wreck.frameCount(),
  chain: document.getElementById("chain").textContent,
}));
await page.screenshot({ path: path.join(outDir, "mid_collapse.png") });

await page.evaluate(() => window.__wreck.scrub(0.35));
const scrubMid = await page.evaluate(() => ({
  mode: window.__wreck.mode(),
  playhead: window.__wreck.playhead(),
  tons: window.__wreck.tons(),
}));
await page.evaluate(() => window.__wreck.scrub(0));
const scrubZero = await page.evaluate(() => ({
  pristine: window.__wreck.pristine(),
  tons: window.__wreck.tons(),
  checksum: window.__wreck.checksum(),
}));
await page.evaluate(() => window.__wreck.resumeLive());

await page.evaluate(() => window.__wreck.demolish());
await page.waitForFunction(() => window.__wreck.tons() > 40, { timeout: 20000 });
await wait(1200);
await page.evaluate(() => window.__wreck.rewind());
await page.waitForFunction(() => window.__wreck.mode() === "live" && window.__wreck.pristine(), { timeout: 25000 });
await wait(400);
const restored = await page.evaluate(() => ({
  tons: window.__wreck.tons(),
  pristine: window.__wreck.pristine(),
  checksum: window.__wreck.checksum(),
  mode: window.__wreck.mode(),
}));
await page.screenshot({ path: path.join(outDir, "after_rewind_restored.png") });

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
  videoPath = path.join(outDir, "swing_collapse_rewind_final.webm");
  fs.copyFileSync(raw, videoPath);
  fs.unlinkSync(raw);
  const trimmed = path.join(outDir, "swing_collapse_rewind_final_trim.webm");
  const { spawnSync } = await import("node:child_process");
  const ff = spawnSync("ffmpeg", ["-y", "-ss", "2.2", "-i", videoPath, "-c", "copy", trimmed], { encoding: "utf8" });
  if (ff.status === 0 && fs.existsSync(trimmed)) {
    fs.renameSync(trimmed, videoPath);
  }
}

const report = {
  renderer: "headless Chromium + ANGLE SwiftShader (software WebGL)",
  first,
  mid,
  scrubMid,
  scrubZero,
  restored,
  checksumMatch: first.checksum === restored.checksum && first.checksum === scrubZero.checksum,
  fps: {
    samples: fpsMedian.samples,
    median: fpsMedian.median,
    note: "Counted requestAnimationFrame callbacks over three 1s windows after rewind. Headless Chromium + SwiftShader software WebGL; a laptop GPU is expected to be smoother.",
  },
  console: consoleLines,
  consoleErrors: errors(),
  artifacts: {
    pristine: path.join(outDir, "pristine_first_frame.png"),
    midCollapse: path.join(outDir, "mid_collapse.png"),
    restored: path.join(outDir, "after_rewind_restored.png"),
    video: videoPath,
  },
};

fs.writeFileSync(path.join(outDir, "proof_report_final.json"), JSON.stringify(report, null, 2));
fs.writeFileSync(
  path.join(outDir, "console_final.log"),
  (consoleLines.length ? consoleLines.map((l) => `${l.type}: ${l.text}`).join("\n") : "no console messages") + "\n"
);

const failed =
  !first.pristine ||
  mid.tons <= 40 ||
  !restored.pristine ||
  !report.checksumMatch ||
  errors().length > 0;

console.log(JSON.stringify(report, null, 2));
if (failed) {
  console.error("PROOF FAILED");
  process.exit(1);
}
console.log("PROOF PASSED");
