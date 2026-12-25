import { createServer } from "node:http";
import { copyFileSync, readFileSync, mkdirSync, writeFileSync, existsSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright";

const ROOT = resolve(new URL("..", import.meta.url).pathname);
const ARTIFACTS = "/opt/cursor/artifacts";
const PORT = 8771;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
};

mkdirSync(ARTIFACTS, { recursive: true });

function serve() {
  const server = createServer((req, res) => {
    const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
    let path = decodeURIComponent(url.pathname);
    if (path === "/") path = "/index.html";
    const file = join(ROOT, path);
    if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" });
    res.end(readFileSync(file));
  });
  return new Promise((resolveServer) => {
    server.listen(PORT, "127.0.0.1", () => resolveServer(server));
  });
}

async function steerLean(page) {
  await page.evaluate(() => {
    const s = window.__ZIPLINE__.getState();
    const err = s.targetLateral - s.lateral;
    const distU = s.nextRingU - s.u;
    const gain = distU < 0.12 ? 4.4 : 2.6;
    const lean = Math.max(-1, Math.min(1, err * gain));
    window.__ZIPLINE__.setInput(lean);
  });
}

const server = await serve();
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
  recordVideo: { dir: ARTIFACTS, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const consoleLines = [];
const errors = [];
page.on("console", (msg) => {
  consoleLines.push(`[${msg.type()}] ${msg.text()}`);
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("pageerror", (err) => {
  errors.push(err.message);
  consoleLines.push(`[pageerror] ${err.message}`);
});

await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: "networkidle" });
await page.waitForFunction(() => window.__ZIPLINE__?.ready === true, { timeout: 25000 });
await page.waitForTimeout(300);
await page.screenshot({ path: join(ARTIFACTS, "amazon_first_frame.png") });

const fps = await page.evaluate(async () => {
  let frames = 0;
  const start = performance.now();
  await new Promise((resolve) => {
    function tick(now) {
      frames += 1;
      if (now - start >= 2000) resolve();
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  return frames / ((performance.now() - start) / 1000);
});

let ringShot = false;
const t0 = Date.now();
let last = await page.evaluate(() => window.__ZIPLINE__.getState());

while (Date.now() - t0 < 520000) {
  last = await page.evaluate(() => window.__ZIPLINE__.getState());
  if (last.finished || last.failed) break;

  await steerLean(page);

  if (!ringShot && last.rings >= 4 && last.rings < last.totalRings) {
    await page.screenshot({ path: join(ARTIFACTS, "amazon_mid_course_ring.png") });
    ringShot = true;
  }

  await page.waitForTimeout(40);
}

last = await page.evaluate(() => window.__ZIPLINE__.getState());
await page.waitForTimeout(500);
await page.screenshot({ path: join(ARTIFACTS, "amazon_finish_screen.png") });

const video = page.video();
await context.close();
await browser.close();
server.close();

let videoPath = null;
if (video) {
  const raw = await video.path();
  videoPath = join(ARTIFACTS, "amazon_autopilot_run.webm");
  copyFileSync(raw, videoPath);
}

const report = {
  renderer: "headless Chromium + ANGLE SwiftShader",
  finished: last.finished,
  failed: last.failed,
  rings: last.rings,
  totalRings: last.totalRings,
  elapsed: last.elapsed,
  timeLeft: last.timeLeft,
  fpsHeadlessSoftware: Number(fps.toFixed(2)),
  consoleErrors: errors,
  console: consoleLines,
  artifacts: {
    first: join(ARTIFACTS, "amazon_first_frame.png"),
    mid: join(ARTIFACTS, "amazon_mid_course_ring.png"),
    finish: join(ARTIFACTS, "amazon_finish_screen.png"),
    video: videoPath,
  },
};
writeFileSync(join(ARTIFACTS, "amazon_prove_report.json"), JSON.stringify(report, null, 2));
writeFileSync(join(ARTIFACTS, "amazon_browser_console.txt"), consoleLines.join("\n") + "\n");
console.log(JSON.stringify(report, null, 2));

if (!last.finished || last.rings < last.totalRings || errors.length) {
  process.exit(1);
}