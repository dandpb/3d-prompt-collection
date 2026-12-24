// Headless proof for Ride the Firework.
// Usage: node scripts/prove.mjs [baseUrl]
// Writes screenshots, a cycle clip, fps, and console output under /opt/cursor/artifacts.

import { createRequire } from 'node:module';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const playwrightPaths = [
  'playwright',
  '/tmp/prove-tools/node_modules/playwright',
];
let chromium;
for (const id of playwrightPaths) {
  try {
    ({ chromium } = require(id));
    break;
  } catch {
    // Try the next install location.
  }
}
if (!chromium) {
  console.error('Playwright is not installed. npm install playwright');
  process.exit(1);
}

const base = process.argv[2] || 'http://127.0.0.1:8765/';
const out = '/opt/cursor/artifacts';
const frames = '/tmp/ride-proof-frames';
await mkdir(out, { recursive: true });
await mkdir(frames, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/local/bin/google-chrome',
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
});

const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

async function open(query) {
  await page.goto(base + query, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 30000 });
}

async function shot(name, query) {
  await open(query);
  const stats = await page.evaluate(() => window.__ride.stats());
  const path = join(out, name);
  await page.screenshot({ path });
  console.log(name, JSON.stringify(stats));
  return stats;
}

const shots = [
  ['tube.png', '?t=0.6&hud=0'],
  ['climb.png', '?t=3.2&hud=0'],
  ['bloom-willow.png', '?shell=willow&t=7.8&hud=0'],
  ['bloom-chrysanthemum.png', '?shell=chrysanthemum&t=6.15&hud=0'],
  ['bloom-ring.png', '?shell=ring&t=6.45&hud=0'],
  ['hud.png', '?shell=willow&t=7.8'],
];

const shotStats = {};
for (const [name, query] of shots) shotStats[name] = await shot(name, query);

// Controls: shell lock, time slider, photo mode, free-look.
await open('');
await page.click('[data-shell="ring"]');
const locked = await page.evaluate(() => document.querySelector('[data-shell="ring"]').classList.contains('on'));
await page.locator('#dilation').fill('0.7');
await page.locator('#dilation').dispatchEvent('input');
const dilationText = await page.locator('#dilationOut').textContent();
await page.keyboard.press('KeyH');
const hidden = await page.evaluate(() => document.getElementById('panel').classList.contains('hidden'));
await page.keyboard.press('KeyH');
const box = await page.locator('canvas').boundingBox();
await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.42, { steps: 8 });
await page.mouse.up();
const controls = { locked, dilationText, photoHidden: hidden };
console.log('controls', JSON.stringify(controls));
if (!locked || !dilationText || dilationText === '1.00×' || !hidden) {
  console.error('control check failed', controls);
  process.exit(1);
}

// Live fps on the running ride, software WebGL.
await open('?hud=0');
const fps = await page.evaluate(async () => {
  let frames = 0;
  const start = performance.now();
  await new Promise((resolve) => {
    const tick = (now) => {
      frames++;
      if (now - start >= 4000) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const elapsed = (performance.now() - start) / 1000;
  return { frames, elapsed, fps: frames / elapsed };
});

// Frame-step one willow cycle: tube, climb, bloom, fall.
await open('?shell=willow&hud=0');
const clipFps = 8;
const clipEnd = 13.5;
const clipFrames = Math.round(clipEnd * clipFps);
for (let i = 0; i < clipFrames; i++) {
  const t = i / clipFps;
  await page.evaluate((time) => window.__ride.seek(time), t);
  await page.screenshot({ path: join(frames, `${String(i).padStart(4, '0')}.png`) });
}

const clipPath = join(out, 'ride-cycle.webm');
const ff = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error',
  '-framerate', String(clipFps),
  '-i', join(frames, '%04d.png'),
  '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '36',
  '-pix_fmt', 'yuv420p',
  clipPath,
], { encoding: 'utf8' });
if (ff.status !== 0) {
  console.error(ff.stderr || 'ffmpeg failed');
  process.exit(1);
}

const report = {
  renderer: 'headless Chrome, ANGLE SwiftShader',
  viewport: '1280x720',
  fps,
  shots: shotStats,
  controls,
  consoleErrors: errors,
  clip: clipPath,
};
await writeFile(join(out, 'proof.json'), JSON.stringify(report, null, 2));
await writeFile(
  join(out, 'console.txt'),
  errors.length ? errors.join('\n') + '\n' : 'zero console errors\n',
);
await writeFile(
  join(out, 'fps.txt'),
  `software WebGL (SwiftShader), 1280x720, live ride\nframes ${fps.frames}\nelapsed ${fps.elapsed.toFixed(2)}s\nfps ${fps.fps.toFixed(2)}\n`,
);

console.log(`fps ${fps.fps.toFixed(2)} over ${fps.elapsed.toFixed(2)}s`);
console.log(errors.length ? errors.join('\n') : 'console: zero errors');
await browser.close();
await rm(frames, { recursive: true, force: true });
if (errors.length) process.exit(1);
