#!/usr/bin/env node
/**
 * Regenerates docs/og.png with all 6 films:
 *   Row 1: telegraph-rl, panflow, reelzero (reference films)
 *   Row 2: uv, faiss, duckdb (made by an agent from a repo URL)
 *
 * Usage: node docs/make-og.mjs
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const DOCS = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DOCS, "..");
const V4R_HOME = process.env.V4R_HOME || path.join(homedir(), ".cache", "video4repo");

function loadCanvas() {
  for (const base of [ROOT, V4R_HOME, process.cwd()]) {
    try {
      return createRequire(path.join(base, "noop.js"))("@napi-rs/canvas");
    } catch {}
  }
  throw new Error("Missing @napi-rs/canvas. Run `npm i` or `npx video4repo setup` first.");
}

function renderRef(canvasLib, jsPath, globalVar, createFnName, actIdx, actStart, targetT, w, h) {
  const code = readFileSync(jsPath, "utf8");
  let now = 0;
  let raf = null;
  const cv = canvasLib.createCanvas(w, h);
  const mockCanvas = {
    get width() { return cv.width; },
    set width(v) { cv.width = v; },
    get height() { return cv.height; },
    set height(v) { cv.height = v; },
    clientWidth: w,
    clientHeight: h,
    parentElement: { clientWidth: w, clientHeight: h },
    getBoundingClientRect: () => ({ width: w, height: h }),
    getContext: (type) => cv.getContext(type),
  };
  const sandbox = {
    console,
    performance: { now: () => now },
    ResizeObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: (fn) => { raf = fn; return 1; },
    cancelAnimationFrame: () => {},
    devicePixelRatio: 1,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox);
  const ctrl = sandbox[globalVar][createFnName](mockCanvas, { onActChange() {}, onFrame() {} });
  ctrl.setAct(actIdx);
  const steps = Math.max(0, Math.round((targetT - (actStart + 0.05)) / 0.05));
  for (let i = 0; i < steps && raf; i++) {
    now += 50;
    const fn = raf;
    raf = null;
    fn(now);
  }
  ctrl.dispose();
  return cv;
}

function renderCase(canvasLib, htmlPath, t, w, h) {
  const html = readFileSync(htmlPath, "utf8");
  const m = html.match(/<script>(window\.__V4R_ASSETS=[\s\S]*?)<\/script>/);
  if (!m) throw new Error(`No V4R bundle found in ${htmlPath}`);
  const sandbox = { console };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(m[1], sandbox);
  const film = sandbox.V4R.film || sandbox.V4R;
  const cv = canvasLib.createCanvas(w, h);
  film.renderFrame(cv.getContext("2d"), t, w, h, -1);
  return cv;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawCard(ctx, img, x, y, w, h, caption) {
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.09)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  roundRectPath(ctx, x, y, w, h, 6);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, 6);
  ctx.clip();
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();

  roundRectPath(ctx, x, y, w, h, 6);
  ctx.strokeStyle = "#dedede";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#555555";
  ctx.font = '400 13.5px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.fillText(caption, x, y + h + 22);
}

async function main() {
  const canvasLib = loadCanvas();
  const SCALE = 1.25; // 1600x950 output (sharp 2x on GitHub README, 1280:760 aspect)
  const W = 1280;
  const H = 760;
  const sheet = canvasLib.createCanvas(Math.round(W * SCALE), Math.round(H * SCALE));
  const ctx = sheet.getContext("2d");
  ctx.scale(SCALE, SCALE);

  // Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Header
  ctx.fillStyle = "#111111";
  ctx.font = '700 32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText("video4repo", 48, 52);

  ctx.fillStyle = "#666666";
  ctx.font = '400 15.5px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.fillText("Your repo deserves a trailer, not a README.", 232, 51);

  ctx.strokeStyle = "#e6e6e6";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 72);
  ctx.lineTo(1232, 72);
  ctx.stroke();

  const TW = 756;
  const TH = 448;
  const CW = 378;
  const CH = 224;
  const XS = [48, 451, 854];

  // Row 1: Reference films
  ctx.fillStyle = "#777777";
  ctx.font = '600 11.5px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.fillText("REFERENCE FILMS", 48, 100);

  const row1 = [
    {
      img: renderRef(canvasLib, path.join(DOCS, "films", "telegraph-rl.js"), "FILM_telegraph_rl", "createTelegraphScene", 0, 0, 8.15, TW, TH),
      label: "telegraph-rl · research",
    },
    {
      img: renderRef(canvasLib, path.join(DOCS, "films", "panflow.js"), "FILM_panflow", "createPanflowScene", 0, 0, 8.95, TW, TH),
      label: "panflow · data infra",
    },
    {
      img: renderRef(canvasLib, path.join(DOCS, "films", "reelzero.js"), "FILM_reelzero", "createReelzeroScene", 3, 27.2, 32.0, TW, TH),
      label: "reelzero · product",
    },
  ];
  row1.forEach((item, i) => drawCard(ctx, item.img, XS[i], 112, CW, CH, item.label));

  // Row 2: Made by an agent from a repo URL
  ctx.fillStyle = "#777777";
  ctx.font = '600 11.5px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.fillText("MADE BY AN AGENT · FROM A REPO URL (1 PROMPT EACH)", 48, 404);

  const row2 = [
    {
      img: renderCase(canvasLib, path.join(DOCS, "cases", "uv.html"), 7.8, TW, TH),
      label: "uv · astral-sh/uv · tool",
    },
    {
      img: renderCase(canvasLib, path.join(DOCS, "cases", "faiss.html"), 39.8, TW, TH),
      label: "faiss · facebookresearch/faiss · library",
    },
    {
      img: renderCase(canvasLib, path.join(DOCS, "cases", "duckdb.html"), 7.8, TW, TH),
      label: "duckdb · duckdb/duckdb · database",
    },
  ];
  row2.forEach((item, i) => drawCard(ctx, item.img, XS[i], 416, CW, CH, item.label));

  // Footer
  ctx.fillStyle = "#888888";
  ctx.font = '400 13px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  ctx.fillText("interactive 2D canvas films · ~40 KB each · story first · real data · leonchen7.github.io/video4repo", 48, 720);

  const out = path.join(DOCS, "og.png");
  writeFileSync(out, await sheet.encode("png"));
  console.log(`✓ ${out} (${sheet.width}x${sheet.height})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});