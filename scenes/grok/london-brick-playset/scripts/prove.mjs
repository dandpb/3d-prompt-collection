import { chromium } from "playwright";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = "/opt/cursor/artifacts";
const port = 8766;
const base = `http://127.0.0.1:${port}/index.html?prove=1`;

fs.mkdirSync(outDir, { recursive: true });

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function ensureServer() {
  try {
    const res = await fetch(base);
    if (res.ok) return null;
  } catch {
    // start local server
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
await page.waitForFunction(() => window.__london && window.__london.ready, { timeout: 15000 });
await wait(900);

const errors = () => consoleLines.filter((l) => l.type === "error" || l.type === "pageerror");

const overviewState = await page.evaluate(() => ({
  bricks: window.__london.brickCount(),
  checksum: window.__london.checksum(),
  landmarks: window.__london.landmarks.length,
}));
await page.screenshot({ path: path.join(outDir, "london_brick_overview.png") });

await page.evaluate(() => window.__london.preset("westminster"));
await wait(700);
await page.screenshot({ path: path.join(outDir, "london_brick_landmark.png") });

await page.evaluate(() => window.__london.preset("skyline"));
await wait(700);
await page.screenshot({ path: path.join(outDir, "london_brick_closeup.png") });

await page.evaluate(() => window.__london.preset("hero"));
await wait(2600);

const fpsMedian = await page.evaluate(() => window.__london.sampleFps());

const video = page.video();
await context.close();
await browser.close();
if (server) server.kill();

let videoPath = null;
if (video) {
  const raw = await video.path();
  videoPath = path.join(outDir, "london_brick_clip.webm");
  fs.copyFileSync(raw, videoPath);
  fs.unlinkSync(raw);
  const trimmed = path.join(outDir, "london_brick_clip_trim.webm");
  const { spawnSync } = await import("node:child_process");
  const ff = spawnSync("ffmpeg", ["-y", "-ss", "1.5", "-i", videoPath, "-c", "copy", trimmed], { encoding: "utf8" });
  if (ff.status === 0 && fs.existsSync(trimmed)) {
    fs.renameSync(trimmed, videoPath);
  }
}

const report = {
  renderer: "headless Chromium + ANGLE SwiftShader",
  madeBy: "Grok (Playground 3D)",
  overviewState,
  fps: {
    samples: fpsMedian.samples,
    median: fpsMedian.median,
    note: "SwiftShader software WebGL; discrete GPU laptops should exceed this.",
  },
  console: consoleLines,
  consoleErrors: errors(),
  artifacts: {
    overview: path.join(outDir, "london_brick_overview.png"),
    landmark: path.join(outDir, "london_brick_landmark.png"),
    closeup: path.join(outDir, "london_brick_closeup.png"),
    video: videoPath,
  },
};

fs.writeFileSync(path.join(outDir, "london_brick_proof.json"), JSON.stringify(report, null, 2));
fs.writeFileSync(
  path.join(outDir, "london_brick_console.log"),
  (consoleLines.length ? consoleLines.map((l) => `${l.type}: ${l.text}`).join("\n") : "no console messages") + "\n"
);

const failed = overviewState.landmarks < 7 || overviewState.bricks < 500 || errors().length > 0;

console.log(JSON.stringify(report, null, 2));
if (failed) {
  console.error("PROOF FAILED");
  process.exit(1);
}
console.log("PROOF PASSED");