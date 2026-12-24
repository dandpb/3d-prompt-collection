#!/usr/bin/env node
/**
 * Generic scene player: local http server, Playwright + SwiftShader, screenshots + webm + play log.
 * Output: <scene>/judge/
 */
import { chromium } from "playwright";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { detectHookName, hookGlobal } from "./lib/detect-hook.mjs";
import { promptMetaForSlug, resolveScenePath, slugFromScenePath } from "./lib/prompt-for-scene.mjs";

const toolRoot = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const out = { scene: null, port: 0, duration: 14 };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === "--scene" && argv[i + 1]) out.scene = argv[++i];
    else if (argv[i] === "--port" && argv[i + 1]) out.port = Number(argv[++i]);
    else if (argv[i] === "--duration" && argv[i + 1]) out.duration = Number(argv[++i]);
  }
  if (!out.scene) {
    console.error("Usage: node play.mjs --scene <path-or-slug> [--port N] [--duration seconds]");
    process.exit(2);
  }
  return out;
}

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function ensureServer(root, port) {
  const base = `http://127.0.0.1:${port}/index.html`;
  try {
    const res = await fetch(base);
    if (res.ok) return { child: null, base };
  } catch {
    // spawn
  }
  const child = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
    cwd: root,
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(base);
      if (res.ok) return { child, base };
    } catch {
      await wait(100);
    }
  }
  child.kill();
  throw new Error(`server did not start on port ${port}`);
}

function loadPlayerConfig(sceneRoot) {
  const cfgPath = path.join(sceneRoot, "player.json");
  if (!fs.existsSync(cfgPath)) return null;
  return JSON.parse(fs.readFileSync(cfgPath, "utf8"));
}

function pickPort(requested, slug) {
  if (requested > 0) return requested;
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  return 8800 + (h % 400);
}

async function measureMedianFps(page) {
  return page.evaluate(async () => {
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
}

async function runScriptStep(page, hookName, step) {
  const name = step.name || "step";
  const waitMs = step.waitMs ?? 800;
  if (step.type === "evaluate" && step.source) {
    await page.evaluate(
      ({ src, hook }) => {
        const api = window[hook];
        // eslint-disable-next-line no-eval
        const fn = new Function("api", "window", src);
        return fn(api, window);
      },
      { src: step.source, hook: hookName },
    );
  } else if (step.type === "keys" && step.keys) {
    await page.keyboard.press(step.keys);
  } else if (step.type === "click" && step.selector) {
    await page.click(step.selector, { timeout: 5000 }).catch(() => {});
  }
  await wait(waitMs);
  return name;
}

async function defaultPlaybook(page, hookName, judgeDir) {
  const shots = [];
  const log = [];

  const snap = async (label) => {
    const file = path.join(judgeDir, `${label}.png`);
    await page.screenshot({ path: file });
    shots.push({ label, file });
    log.push({ t: Date.now(), event: "screenshot", label });
    return file;
  };

  const callHook = async (method, ...args) => {
    return page.evaluate(
      ({ hook, m, a }) => {
        const api = window[hook];
        if (!api || typeof api[m] !== "function") return { ok: false, reason: "missing" };
        return { ok: true, result: api[m](...a) };
      },
      { hook: hookName, m: method, a: args },
    );
  };

  await snap("01_first_frame");

  const hasOverview = await callHook("overview");
  if (hasOverview.ok) {
    await wait(900);
    await snap("02_overview");
  }

  const presets = await page.evaluate((hook) => {
    const api = window[hook];
    if (!api) return [];
    return Object.keys(api).filter((k) => k === "preset" || k.startsWith("preset"));
  }, hookName);

  if (presets.length) {
    for (const p of ["hero", "table", "trail", "bridge", "station", "default"]) {
      const r = await callHook("preset", p);
      if (r.ok) {
        await wait(1600);
        await snap(`03_preset_${p}`);
        break;
      }
    }
  }

  await wait(2200);
  await snap("04_mid_action");

  for (const m of ["setCoupling", "setSpeed", "setSwitch", "accelerate", "start", "play"]) {
    const probe = await page.evaluate(
      ({ hook, method }) => typeof window[hook]?.[method] === "function",
      { hook: hookName, method: m },
    );
    if (probe && m === "setCoupling") {
      await callHook("setCoupling", 1);
      await wait(3500);
      await snap("05_climax_sync");
      break;
    }
    if (probe && m === "setSpeed") {
      await callHook("setSpeed", 130);
      await wait(2800);
      await snap("05_climax_motion");
      break;
    }
    if (probe && m === "start") {
      await callHook("start");
      await wait(2800);
      await snap("05_climax_start");
      break;
    }
  }

  await wait(1200);
  await snap("06_finish");

  const follow = await callHook("follow", 0);
  if (follow.ok) {
    await wait(1400);
    await snap("07_closeup");
  } else {
    await page.evaluate(
      ({ hook }) => {
        const api = window[hook];
        if (typeof api?.preset === "function") api.preset("close");
      },
      hookName,
    );
    await wait(1000);
    await snap("07_closeup");
  }

  return { shots, log };
}

const args = parseArgs(process.argv);
const sceneRoot = resolveScenePath(args.scene);
const slug = slugFromScenePath(sceneRoot);
const hookSuffix = detectHookName(sceneRoot);
if (!hookSuffix) {
  console.error(`No window.__ hook found in ${sceneRoot}/index.html`);
  process.exit(1);
}
const hookName = hookGlobal(hookSuffix);

const judgeDir = path.join(sceneRoot, "judge");
fs.mkdirSync(judgeDir, { recursive: true });

const port = pickPort(args.port, slug);
const { child: serverChild, base } = await ensureServer(sceneRoot, port);

const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});

const artifactsMirror = path.join("/opt/cursor/artifacts", slug);
fs.mkdirSync(artifactsMirror, { recursive: true });

const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir: judgeDir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const consoleLines = [];
page.on("console", (msg) => consoleLines.push({ type: msg.type(), text: msg.text() }));
page.on("pageerror", (err) => consoleLines.push({ type: "pageerror", text: String(err) }));

const playLog = [{ t: 0, event: "navigate", url: base }];
let shots = [];

try {
  await page.goto(base, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForFunction(
    (hook) => window[hook] && (typeof window[hook].ready !== "function" || window[hook].ready()),
    hookName,
    { timeout: 30000 },
  );
  playLog.push({ t: Date.now(), event: "ready" });
  await wait(800);

  const cfg = loadPlayerConfig(sceneRoot);
  if (cfg?.steps?.length) {
    let idx = 0;
    for (const step of cfg.steps) {
      idx++;
      const label = step.name || `step_${idx}`;
      if (step.screenshot !== false) {
        await runScriptStep(page, hookName, step);
        const file = path.join(judgeDir, `${String(idx).padStart(2, "0")}_${label}.png`);
        await page.screenshot({ path: file });
        shots.push({ label, file });
        playLog.push({ t: Date.now(), event: "screenshot", label });
      } else {
        await runScriptStep(page, hookName, step);
      }
    }
  } else {
    const result = await defaultPlaybook(page, hookName, judgeDir);
    shots = result.shots;
    playLog.push(...result.log);
  }

  const fps = await measureMedianFps(page);

  const goalReached = await page.evaluate((hook) => {
    const api = window[hook];
    if (typeof api?.goalReached === "function") return api.goalReached();
    if (typeof api?.order === "function") return api.order() > 0.35;
    if (typeof api?.trainCount === "function") return api.trainCount() > 0;
    return true;
  }, hookName);

  const hookState = await page.evaluate((hook) => {
    const api = window[hook];
    if (!api) return null;
    const out = {};
    for (const k of Object.keys(api)) {
      if (k === "ready") continue;
      try {
        const v = api[k];
        out[k] = typeof v === "function" ? "[function]" : v;
      } catch {
        out[k] = "[error]";
      }
    }
    return out;
  }, hookName);

  const errors = consoleLines.filter((l) => l.type === "error" || l.type === "pageerror");
  const warnings = consoleLines.filter((l) => l.type === "warning");

  const video = page.video();
  await context.close();
  await browser.close();
  if (serverChild) serverChild.kill();

  let videoPath = path.join(judgeDir, "play.webm");
  if (video) {
    const raw = await video.path();
    fs.copyFileSync(raw, videoPath);
    try {
      fs.unlinkSync(raw);
    } catch {
      // ignore
    }
    const trimmed = path.join(judgeDir, "play_trim.webm");
    const ff = spawnSync(
      "ffmpeg",
      ["-y", "-t", String(args.duration), "-i", videoPath, "-c", "copy", trimmed],
      { encoding: "utf8" },
    );
    if (ff.status === 0 && fs.existsSync(trimmed)) {
      fs.renameSync(trimmed, videoPath);
    }
    fs.copyFileSync(videoPath, path.join(artifactsMirror, `${slug}_play.webm`));
  }

  for (const s of shots) {
    const baseName = path.basename(s.file);
    fs.copyFileSync(s.file, path.join(artifactsMirror, `${slug}_${baseName}`));
  }

  const meta = promptMetaForSlug(slug);
  const report = {
    scene: slug,
    promptNumber: meta.number,
    promptTitle: meta.title,
    hook: hookName,
    renderer: "headless Chromium + ANGLE SwiftShader",
    viewport: { width: 1280, height: 720 },
    fps,
    goalReached,
    hookState,
    screenshots: shots.map((s) => ({ label: s.label, path: s.file })),
    video: videoPath,
    consoleErrors: errors,
    consoleWarnings: warnings,
    consoleLineCount: consoleLines.length,
  };

  fs.writeFileSync(path.join(judgeDir, "PLAY.json"), JSON.stringify(report, null, 2));
  fs.writeFileSync(
    path.join(judgeDir, "PLAY.log"),
    [
      ...playLog.map((e) => JSON.stringify(e)),
      "",
      "--- console ---",
      ...consoleLines.map((l) => `${l.type}: ${l.text}`),
    ].join("\n"),
  );
  fs.writeFileSync(path.join(judgeDir, "PROMPT.txt"), meta.prompt ?? "(prompt not found)");

  console.log(JSON.stringify({ ok: true, judgeDir, report }, null, 2));
  if (errors.length) process.exitCode = 1;
} catch (err) {
  await context.close().catch(() => {});
  await browser.close().catch(() => {});
  if (serverChild) serverChild.kill();
  console.error(err);
  process.exit(1);
}