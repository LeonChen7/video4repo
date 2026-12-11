/**
 * hook-engine.ts — shared runtime for project hook films (2D canvas).
 *
 * Copy once into app/vendor/project-scenes/ next to the scene files.
 * Scene files import from here and only contain the film's content:
 *
 *   export const film = defineFilm({ acts, total, triggerAt, background });
 *   export const { SCRIPT, TOTAL_DURATION, TRIGGER_AT, renderFrame,
 *                  captionAt, actAt, createScene } = film;
 *
 * `renderFrame` is pure (no DOM) so `video4repo.mjs frames|export` can render it
 * headless. `createScene` is the browser controller the site wrapper uses.
 */

// ===========================================================================
// ENGINE: types
// ===========================================================================
export type Ctx = CanvasRenderingContext2D;

export interface Beat {
  /** Absolute timeline second at which this caption starts. */
  at: number;
  /** One line, ≤ 95 chars, "Topic · concrete claim with a real number". */
  caption: string;
}

export interface Act {
  label: string; // "01"
  start: number; // absolute seconds
  beats: Beat[];
  /** t = seconds since act start; triggerAge = seconds since trigger(), or -1. */
  render: (ctx: Ctx, t: number, triggerAge: number) => void;
}

export interface FrameState {
  act: number;
  progress: number;
  caption: string;
}

export interface SceneCallbacks {
  onActChange: (act: number) => void;
  onFrame: (frame: FrameState) => void;
}

export interface SceneController {
  setAct: (act: number) => void;
  setPlaying: (playing: boolean) => void;
  replay: () => void;
  /** The project's one accent interaction (e.g. "chaos drill"). */
  trigger: () => void;
  dispose: () => void;
}

// Logical stage: everything is drawn in this coordinate space and scaled to fit.
/**
 * Active theme. Scenes read colours and fonts from here AT DRAW TIME
 * (C.ink, F.head), never copy them into module constants, so the CLI can
 * re-render the same frame in other styles (`v4r styles <scene>`).
 */
export interface Theme {
  bg: { inner: string; outer: string };
  colors: { ink: string; muted: string; rule: string; paper: string; good: string; bad: string; accent: string; info: string } & Record<string, string>;
  fonts: { head: string; body: string; mono: string };
}
export const theme: Theme = {
  bg: { inner: "#f7f9fc", outer: "#e9eef5" },
  colors: { ink: "#14202e", muted: "#5b6b7c", rule: "#cfd8e3", paper: "#ffffff", good: "#167c5a", bad: "#c7342b", accent: "#c97b10", info: "#0c718c" },
  fonts: {
    head: "Georgia, 'Times New Roman', serif",
    body: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    mono: "ui-monospace, Menlo, 'Courier New', monospace",
  },
};
/** Shorthands for scenes: C.ink, F.mono. Same objects as theme.colors / theme.fonts. */
export const C = theme.colors;
export const F = theme.fonts;
/** Merge a style into the active theme in place (keeps C / F identities). */
export function setTheme(t: { bg?: Partial<Theme["bg"]>; colors?: Partial<Theme["colors"]>; fonts?: Partial<Theme["fonts"]> }) {
  if (t.bg) Object.assign(theme.bg, t.bg);
  if (t.colors) Object.assign(theme.colors, t.colors);
  if (t.fonts) Object.assign(theme.fonts, t.fonts);
}

/** Stage presets (logical px). Pick one per film with defineFilm({ stage }). */
export const STAGES = {
  wide: { w: 1280, h: 760 }, // websites, README, X/LinkedIn landscape
  square: { w: 1080, h: 1080 }, // feeds
  tall: { w: 1080, h: 1920 }, // reels / shorts / stories
} as const;
export type StageName = keyof typeof STAGES;
/** Live bindings: defineFilm() sets them, so helpers and scenes always see the film's stage. */
export let LOGICAL_W: number = STAGES.wide.w;
export let LOGICAL_H: number = STAGES.wide.h;
/** Keep all text/props inside this inset so nothing touches the frame edge. */
export const SAFE = 48;

// ===========================================================================
// ENGINE: timing & easing
// ===========================================================================
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** Progress 0→1 of a window [a, b] inside an act. The core choreography tool. */
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

/** Fade in over [a, a+d], hold, fade out over [b-d, b]. */
export function window01(t: number, a: number, b: number, d = 0.35): number {
  return Math.min(seg(t, a, a + d), 1 - seg(t, b - d, b));
}

export const easeInOutCubic = (p: number) => {
  const x = clamp01(p);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOutExpo = (p: number) => {
  const x = clamp01(p);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
};
export const easeOutBack = (p: number) => {
  const x = clamp01(p);
  if (x <= 0) return 0; // the polynomial gives ~1e-16 at 0; `> 0` checks would read that as visible
  const c1 = 1.70158;
  return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
/** Damped shake for impacts (stamps, breakers). Returns px offset. */
export const shake = (age: number, amp = 6, dur = 0.35) =>
  age < 0 || age > dur ? 0 : Math.sin(age * 90) * amp * (1 - age / dur);

// ===========================================================================
// ENGINE: drawing primitives
// ===========================================================================
export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function card(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { fill: string; stroke?: string; r?: number; shadow?: string; lw?: number }
) {
  ctx.save();
  if (opts.shadow) {
    ctx.shadowColor = opts.shadow;
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
  }
  roundRect(ctx, x, y, w, h, opts.r ?? 8);
  ctx.fillStyle = opts.fill;
  ctx.fill();
  ctx.restore();
  if (opts.stroke) {
    roundRect(ctx, x, y, w, h, opts.r ?? 8);
    ctx.strokeStyle = opts.stroke;
    ctx.lineWidth = opts.lw ?? 1.5;
    ctx.stroke();
  }
}

/**
 * Draw text that never overflows maxW: shrinks font down to minPx, then
 * ellipsizes. Use for every label whose content length you don't control.
 */
export function fitText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  maxW: number,
  font: { weight?: number; px: number; family: string; minPx?: number },
  color: string,
  align: CanvasTextAlign = "left"
) {
  let px = font.px;
  const min = font.minPx ?? Math.max(11, Math.round(font.px * 0.75));
  const set = () => (ctx.font = `${font.weight ?? 400} ${px}px ${font.family}`);
  set();
  while (ctx.measureText(text).width > maxW && px > min) {
    px -= 1;
    set();
  }
  let s = text;
  if (ctx.measureText(s).width > maxW) {
    while (s.length > 1 && ctx.measureText(s + "…").width > maxW) s = s.slice(0, -1);
    s += "…";
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(s, x, y);
  ctx.textAlign = "left";
}

/** Word-wrap into lines ≤ maxW; returns the y after the last line. */
export function wrapText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lineH: number,
  font: string,
  color: string,
  maxLines = 6
): number {
  ctx.font = font;
  ctx.fillStyle = color;
  const words = text.split(" ");
  let line = "";
  let lines = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y);
      y += lineH;
      line = w;
      if (++lines >= maxLines) return y;
    } else line = test;
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineH;
  }
  return y;
}

/** Typewriter: the visible prefix of text at progress p. */
export const typed = (text: string, p: number) => text.slice(0, Math.round(text.length * clamp01(p)));

/** Count-up number with formatting, e.g. countUp(0, 1284, p, 0) -> "1,284". */
export const countUp = (from: number, to: number, p: number, digits = 0) =>
  lerp(from, to, easeOutExpo(p)).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

/** Point along a quadratic curve — use for packets/particles travelling A→B. */
export function alongQuad(
  x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, p: number
): [number, number] {
  const q = clamp01(p);
  const a = (1 - q) * (1 - q), b = 2 * (1 - q) * q, c = q * q;
  return [a * x0 + b * cx + c * x1, a * y0 + b * cy + c * y1];
}

/** Rubber stamp (VOID / LOCKED / ✓). age = seconds since impact. */
export function stamp(ctx: Ctx, x: number, y: number, text: string, color: string, age: number, angle = -0.12) {
  if (age < 0) return;
  const s = lerp(1.6, 1, easeOutBack(seg(age, 0, 0.25)));
  ctx.save();
  ctx.translate(x + shake(age, 3), y);
  ctx.rotate(angle);
  ctx.scale(s, s);
  ctx.globalAlpha = clamp01(age / 0.12) * 0.92;
  ctx.font = "800 26px ui-monospace, Menlo, monospace";
  const w = ctx.measureText(text).width + 36;
  roundRect(ctx, -w / 2, -24, w, 48, 6);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.fillText(text, 0, 9);
  ctx.restore();
}

/**
 * Camera move between two shots. Wrap a shot's drawing in
 *   withCamera(ctx, {x, y, zoom}, () => drawShot())
 * where (x, y) is the logical point that ends up at stage centre.
 * Use it for the "zoom into the boundary" transitions — never hard-cut
 * between two dense shots.
 */
export function withCamera(ctx: Ctx, cam: { x: number; y: number; zoom: number }, draw: () => void) {
  ctx.save();
  ctx.translate(LOGICAL_W / 2, LOGICAL_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  draw();
  ctx.restore();
}

/**
 * Camera position at act-time t, easing from `from` to `to` over [a, b].
 * Keep the same object drawn in both shots so it glides instead of cutting.
 */
export function camAt(
  t: number, a: number, b: number,
  from: { x: number; y: number; zoom: number },
  to: { x: number; y: number; zoom: number }
) {
  const p = easeInOutCubic(seg(t, a, b));
  return { x: lerp(from.x, to.x, p), y: lerp(from.y, to.y, p), zoom: lerp(from.zoom, to.zoom, p) };
}

/** Full-stage camera (identity). */
export const WIDE = { x: LOGICAL_W / 2, y: LOGICAL_H / 2, zoom: 1 };

/**
 * Set the stage size. Scaffolded scenes call this right after the imports so
 * module-level layout constants already see the right LOGICAL_W / LOGICAL_H.
 */
export function useStage(name: StageName) {
  setStage(name);
}

function setStage(name: StageName) {
  LOGICAL_W = STAGES[name].w;
  LOGICAL_H = STAGES[name].h;
  WIDE.x = LOGICAL_W / 2;
  WIDE.y = LOGICAL_H / 2;
}

// ===========================================================================
// ENGINE: image assets (UI screenshots, photos, logos)
// ===========================================================================
type Img = CanvasImageSource & { width: number; height: number };
export interface AssetHandle { src: string; img: Img | null }
const ASSETS = new Map<string, AssetHandle>();
type Loader = (src: string) => Promise<Img>;

const browserLoader: Loader | null =
  typeof Image === "undefined"
    ? null
    : (src) =>
        new Promise((resolve, reject) => {
          const inlined = (globalThis as { __V4R_ASSETS?: Record<string, string> }).__V4R_ASSETS?.[src];
          const im = new Image();
          im.decoding = "async";
          im.onload = () => resolve(im as Img);
          im.onerror = reject;
          im.src = inlined ?? src;
        });

/**
 * Declare an image the film draws (call at module top level):
 *   const FEED = asset("/screens/feed.png");
 * In the browser it starts loading at once; headless renders preload it.
 * Draw with drawCover(); it shows a neutral placeholder until loaded.
 */
export function asset(src: string): AssetHandle {
  let h = ASSETS.get(src);
  if (!h) {
    h = { src, img: null };
    ASSETS.set(src, h);
    const hh = h;
    browserLoader?.(src).then((im) => (hh.img = im)).catch(() => {});
  }
  return h;
}

/** Used by the CLI to load every declared asset before rendering headless. */
export async function preloadAssets(load: Loader): Promise<string[]> {
  const missing: string[] = [];
  await Promise.all(
    [...ASSETS.values()].map(async (h) => {
      try {
        h.img = await load(h.src);
      } catch {
        missing.push(h.src);
      }
    })
  );
  return missing;
}

/**
 * Draw an image like CSS object-fit: cover (or contain) into a rounded box.
 * focus = which part of the image stays in view when cropping (0..1).
 */
export function drawCover(
  ctx: Ctx, h: AssetHandle | null, x: number, y: number, w: number, hgt: number,
  opts: { r?: number; fit?: "cover" | "contain"; focusX?: number; focusY?: number; placeholder?: string } = {}
) {
  ctx.save();
  roundRect(ctx, x, y, w, hgt, opts.r ?? 10);
  ctx.clip();
  const img = h?.img;
  if (!img || !img.width) {
    ctx.fillStyle = opts.placeholder ?? "rgba(128,128,128,0.18)";
    ctx.fillRect(x, y, w, hgt);
    ctx.restore();
    return;
  }
  const s = (opts.fit ?? "cover") === "cover" ? Math.max(w / img.width, hgt / img.height) : Math.min(w / img.width, hgt / img.height);
  const dw = img.width * s, dh = img.height * s;
  const dx = x + (w - dw) * (opts.focusX ?? 0.5);
  const dy = y + (hgt - dh) * (opts.focusY ?? 0.5);
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

/** Crossfade helper: draws a with alpha (1-p) and b with alpha p. */
export function crossfade(ctx: Ctx, p: number, a: () => void, b: () => void) {
  const q = easeInOutCubic(p);
  if (q < 1) { ctx.save(); ctx.globalAlpha *= 1 - q; a(); ctx.restore(); }
  if (q > 0) { ctx.save(); ctx.globalAlpha *= q; b(); ctx.restore(); }
}


// ===========================================================================
// COMPOSITION KIT — the frame grammar of the original films
// (header band · paper panels with mono labels · footer takeaway · two-shot
// transitions · ghost reveals). Use these before inventing new layout.
// ===========================================================================
export type Tone = "neutral" | "good" | "bad" | "accent" | "info" | "muted";
export const toneColor = (tone: Tone = "neutral") =>
  tone === "neutral" ? C.ink : tone === "muted" ? C.muted : (C as Record<string, string>)[tone];

/** Hex/rgb colour → rgba with alpha (for tinted panel fills and glows). */
export function tint(color: string, a: number): string {
  if (color.startsWith("#")) {
    const h = color.length === 4 ? color.slice(1).split("").map((c) => c + c).join("") : color.slice(1, 7);
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  }
  return color;
}

/** Rounded pill with text; returns its width. Status pills, chips, tags. */
export function pill(
  ctx: Ctx, x: number, y: number, text: string, tone: Tone = "neutral",
  o: { h?: number; px?: number; filled?: boolean; align?: "left" | "right" } = {}
): number {
  const h = o.h ?? 26, px = o.px ?? 11.5;
  ctx.save();
  ctx.font = `700 ${px}px ${F.mono}`;
  const w = Math.ceil(ctx.measureText(text).width + 24);
  const x0 = o.align === "right" ? x - w : x;
  const col = toneColor(tone);
  roundRect(ctx, x0, y, w, h, h / 2);
  ctx.fillStyle = o.filled ? col : tint(col, 0.1);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = o.filled ? C.paper : col;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x0 + 12, y + h / 2 + 0.5);
  ctx.restore();
  return w;
}

export interface PillState { text: string; tone: Tone }

/**
 * Header band used by every content act:
 *   mono chapter (accent) · headline = a hook CLAIM · one-line subhead with specifics ·
 *   status pill top-right that changes with the act's state · double rule.
 * Body starts at BODY_TOP.
 */
export function headerBand(ctx: Ctx, chapter: string, headline: string, sub: string, status?: PillState | null, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.textBaseline = "middle";
  const right = LOGICAL_W - SAFE;
  let pillW = 0;
  if (status) {
    ctx.font = `700 12px ${F.mono}`;
    pillW = Math.max(150, Math.ceil(ctx.measureText(status.text).width + 30));
  }
  const maxW = right - SAFE - (pillW ? pillW + 24 : 0);
  ctx.font = `700 11.5px ${F.mono}`;
  ctx.fillStyle = C.accent;
  ctx.fillText(chapter.toUpperCase(), SAFE, 36, maxW);
  fitText(ctx, headline, SAFE, 72, maxW, { weight: 700, px: 28, family: F.head }, C.ink);
  fitText(ctx, sub, SAFE, 99, maxW, { weight: 400, px: 15, family: F.body, minPx: 12 }, C.muted);
  if (status) {
    const col = toneColor(status.tone);
    roundRect(ctx, right - pillW, 42, pillW, 34, 17);
    ctx.fillStyle = tint(col, 0.1);
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = `700 12px ${F.mono}`;
    ctx.fillStyle = col;
    ctx.textAlign = "center";
    ctx.fillText(status.text, right - pillW / 2, 59.5);
    ctx.textAlign = "left";
  }
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.25;
  ctx.beginPath(); ctx.moveTo(SAFE, 114); ctx.lineTo(right, 114); ctx.stroke();
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(SAFE, 118); ctx.lineTo(right, 118); ctx.stroke();
  ctx.restore();
}
export const BODY_TOP = 136;
/** Body bottom (above the footer rule). */
export const bodyBottom = () => LOGICAL_H - 104;

/** Pick the status pill for act-time t from [{at, text, tone}] (last one whose at <= t). */
export function statusAt(t: number, states: Array<PillState & { at: number }>): PillState | null {
  let cur: PillState | null = null;
  for (const s of states) if (t >= s.at) cur = s;
  return cur;
}

/** Footer takeaway: rule + one bold sentence, coloured by state. */
export function footer(ctx: Ctx, text: string, tone: Tone = "neutral", alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const y = LOGICAL_H - 84;
  ctx.strokeStyle = C.rule;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(SAFE, y); ctx.lineTo(LOGICAL_W - SAFE, y); ctx.stroke();
  fitText(ctx, text, SAFE, y + 30, LOGICAL_W - 2 * SAFE, { weight: 700, px: 16, family: F.body, minPx: 12 }, toneColor(tone));
  ctx.restore();
}

export interface Rect { x: number; y: number; w: number; h: number }
export type LayoutName = "focus" | "full" | "two" | "three" | "hero+two" | "two+wide" | "wide+two" | "side+main" | "main+side" | "grid4";

/** Top of the body in a focus frame (below focusHeader). */
export const FOCUS_TOP = 140;

/**
 * Focus frame header: one big claim and one line of specifics, nothing else.
 * No chapter, no status pill, no rules, no footer: the frame has one hero object
 * (layout("focus")) and every word on it must read at inline size (≥ 14 logical px).
 */
export function focusHeader(ctx: Ctx, headline: string, sub = "", alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.textBaseline = "middle";
  const maxW = LOGICAL_W - 2 * SAFE;
  fitText(ctx, headline, SAFE, 76, maxW, { weight: 700, px: 34, family: F.head, minPx: 24 }, C.ink);
  if (sub) fitText(ctx, sub, SAFE, 112, maxW, { weight: 400, px: 17, family: F.body, minPx: 14 }, C.muted);
  ctx.restore();
}

/**
 * App window chrome (rounded card, title bar with three dots and a centred mono title)
 * for an imagined product UI. Returns the content rect below the title bar.
 */
export function appWindow(ctx: Ctx, r: Rect, title: string, o: { dark?: boolean; alpha?: number } = {}): Rect {
  const bar = 40, rad = 16, dark = !!o.dark;
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.save();
  ctx.shadowColor = "rgba(16, 36, 56, 0.16)";
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, r.x, r.y, r.w, r.h, rad);
  ctx.fillStyle = dark ? "#0f1f30" : C.paper;
  ctx.fill();
  ctx.restore();
  roundRect(ctx, r.x, r.y, r.w, r.h, rad);
  ctx.strokeStyle = dark ? "#24384d" : C.rule;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.save();
  roundRect(ctx, r.x, r.y, r.w, r.h, rad);
  ctx.clip();
  ctx.fillStyle = dark ? "#16293d" : tint(C.rule, 0.35);
  ctx.fillRect(r.x, r.y, r.w, bar);
  ctx.restore();
  ["#ec6a5e", "#f4bf4f", "#61c554"].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(r.x + 22 + i * 18, r.y + bar / 2, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.font = `700 14px ${F.mono}`;
  ctx.fillStyle = dark ? "#8fa6bd" : C.muted;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, r.x + r.w / 2, r.y + bar / 2 + 1, r.w - 140);
  ctx.restore();
  return { x: r.x, y: r.y + bar, w: r.w, h: r.h - bar };
}

/**
 * Panel rectangles for the body area. Stage-aware: on tall stages columns stack.
 *   focus (one hero rect under focusHeader, down to the safe edge: no footer) · full · two · three · hero+two (full-width strip on top, two below) ·
 *   side+main / main+side (1/3 + 2/3) · grid4 · two+wide / wide+two (two on top, wide below / reverse)
 */
export function layout(name: LayoutName, o: { gap?: number; top?: number; bottom?: number; heroH?: number } = {}): Rect[] {
  const gap = o.gap ?? 24, top = o.top ?? BODY_TOP, bottom = o.bottom ?? bodyBottom();
  const L = SAFE, W = LOGICAL_W - 2 * SAFE, H = bottom - top;
  const tall = LOGICAL_H > LOGICAL_W;
  const row = (y: number, h: number, n: number, fr?: number[]): Rect[] => {
    const f = fr ?? Array(n).fill(1);
    const sum = f.reduce((a, b) => a + b, 0);
    let x = L;
    return f.map((k) => { const w = ((W - gap * (n - 1)) * k) / sum; const r = { x, y, w, h }; x += w + gap; return r; });
  };
  const col = (n: number, fr?: number[]): Rect[] => {
    const f = fr ?? Array(n).fill(1);
    const sum = f.reduce((a, b) => a + b, 0);
    let y = top;
    return f.map((k) => { const h = ((H - gap * (n - 1)) * k) / sum; const r = { x: L, y, w: W, h }; y += h + gap; return r; });
  };
  const heroH = o.heroH ?? Math.round(H * 0.36);
  switch (name) {
    case "focus": { const ft = o.top ?? FOCUS_TOP, fb = o.bottom ?? LOGICAL_H - SAFE; return [{ x: L, y: ft, w: W, h: fb - ft }]; }
    case "full": return [{ x: L, y: top, w: W, h: H }];
    case "two": return tall ? col(2) : row(top, H, 2);
    case "three": return tall ? col(3) : row(top, H, 3);
    case "side+main": return tall ? col(2, [1, 2]) : row(top, H, 2, [1, 2]);
    case "main+side": return tall ? col(2, [2, 1]) : row(top, H, 2, [2, 1]);
    case "grid4": { const h = (H - gap) / 2; return [...row(top, h, 2), ...row(top + h + gap, h, 2)]; }
    case "hero+two": return [{ x: L, y: top, w: W, h: heroH }, ...(tall ? col(2).map((r) => ({ ...r, y: top + heroH + gap + (r.y - top) * ((H - heroH - gap) / H), h: r.h * ((H - heroH - gap) / H) })) : row(top + heroH + gap, H - heroH - gap, 2))];
    case "two+wide": { const h1 = H - heroH - gap; return [...row(top, h1, 2), { x: L, y: top + h1 + gap, w: W, h: heroH }]; }
    case "wide+two": return [{ x: L, y: top, w: W, h: heroH }, ...row(top + heroH + gap, H - heroH - gap, 2)];
  }
}

/**
 * Paper panel: shadowed card with a mono UPPERCASE label top-left and an
 * optional tag top-right. tone tints the fill and stroke (state change =
 * change the tone). Returns the inner content rect (below the label).
 */
export function panel(ctx: Ctx, r: Rect, label: string, o: { tone?: Tone; tag?: PillState; alpha?: number; r?: number; tilt?: number } = {}): Rect {
  const tone = o.tone ?? "neutral";
  const col = tone === "neutral" ? C.rule : toneColor(tone);
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  if (o.tilt) {
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
    ctx.rotate(o.tilt);
    ctx.translate(-(r.x + r.w / 2), -(r.y + r.h / 2));
  }
  ctx.save();
  ctx.shadowColor = "rgba(20, 24, 32, 0.12)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundRect(ctx, r.x, r.y, r.w, r.h, o.r ?? 8);
  ctx.fillStyle = C.paper;
  ctx.fill();
  ctx.restore();
  if (tone !== "neutral") {
    roundRect(ctx, r.x, r.y, r.w, r.h, o.r ?? 8);
    ctx.fillStyle = tint(col, 0.07);
    ctx.fill();
  }
  roundRect(ctx, r.x, r.y, r.w, r.h, o.r ?? 8);
  ctx.strokeStyle = col;
  ctx.lineWidth = tone === "neutral" ? 1.3 : 1.8;
  ctx.stroke();
  let tagW = 0;
  if (o.tag) tagW = pill(ctx, r.x + r.w - 16, r.y + 14, o.tag.text, o.tag.tone, { h: 22, px: 10.5, align: "right" }) + 12;
  if (label) fitText(ctx, label.toUpperCase(), r.x + 20, r.y + 30, r.w - 40 - tagW, { weight: 700, px: 11.5, family: F.mono, minPx: 9 }, tone === "neutral" ? C.muted : col);
  ctx.restore();
  return { x: r.x + 20, y: r.y + 48, w: r.w - 40, h: r.h - 62 };
}


/**
 * Placeholder for a panel that isn't drawn yet: shows the storyboard's
 * description of its content inside the panel. Scaffold puts one in every
 * panel; replace it with the real content + prop. `v4r frames` counts the
 * sketches still on screen, so none can ship by accident.
 */
export function sketch(ctx: Ctx, r: Rect, text: string) {
  const g = globalThis as { __v4rSketches?: number };
  g.__v4rSketches = (g.__v4rSketches ?? 0) + 1;
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = tint(C.muted, 0.5);
  ctx.lineWidth = 1.2;
  roundRect(ctx, r.x, r.y, r.w, r.h, 6);
  ctx.stroke();
  ctx.setLineDash([]);
  wrapText(ctx, text, r.x + 16, r.y + 30, r.w - 32, 22, `italic 400 15px ${F.body}`, C.muted, Math.max(1, Math.floor((r.h - 30) / 22)));
  ctx.restore();
}

/**
 * Reveal alpha for an element that appears at act-time `at`. Before that it
 * shows as a ghost (default 0.28) so the viewer sees what is coming.
 * Pass ghost 0 for a plain fade-in.
 */
export const reveal = (t: number, at: number, dur = 0.6, ghost = 0.28) =>
  t < at ? ghost : lerp(ghost, 1, easeOutExpo((t - at) / dur));

/**
 * Two-shot transition inside an act: shot A scales up toward `focus` and
 * fades while shot B settles in from 0.93 scale. `drawA/drawB` get their own
 * shot-local time. Window [at, at+dur].
 */
export function zoomThrough(ctx: Ctx, t: number, at: number, dur: number, focus: { x: number; y: number }, drawA: (st: number) => void, drawB: (st: number) => void, bStart = at) {
  const z = easeInOutCubic(seg(t, at, at + dur));
  if (z < 1) {
    ctx.save();
    ctx.globalAlpha *= 1 - z;
    ctx.translate(focus.x, focus.y);
    ctx.scale(1 + z * 0.48, 1 + z * 0.48);
    ctx.translate(-focus.x, -focus.y);
    drawA(t);
    ctx.restore();
  }
  if (z > 0) {
    ctx.save();
    ctx.globalAlpha *= z;
    const s = lerp(0.93, 1, z);
    ctx.translate(LOGICAL_W / 2, LOGICAL_H / 2);
    ctx.scale(s, s);
    ctx.translate(-LOGICAL_W / 2, -LOGICAL_H / 2);
    drawB(Math.max(0, t - bStart));
    ctx.restore();
  }
}

/** Two-shot transition as a horizontal (or vertical) camera pan. */
export function panThrough(ctx: Ctx, t: number, at: number, dur: number, drawA: (st: number) => void, drawB: (st: number) => void, dir: "left" | "up" = "left", bStart = at) {
  const p = easeInOutCubic(seg(t, at, at + dur));
  const dx = dir === "left" ? LOGICAL_W : 0, dy = dir === "up" ? LOGICAL_H : 0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, LOGICAL_W, LOGICAL_H);
  ctx.clip();
  if (p < 1) { ctx.save(); ctx.translate(-p * dx, -p * dy); drawA(t); ctx.restore(); }
  if (p > 0) { ctx.save(); ctx.translate((1 - p) * dx, (1 - p) * dy); drawB(Math.max(0, t - bStart)); ctx.restore(); }
  ctx.restore();
}

/** Big mono number (R = 0.80, 11.1 ms, 22%). */
export function heroNumber(ctx: Ctx, text: string, x: number, y: number, tone: Tone = "neutral", px = 46, align: CanvasTextAlign = "left") {
  ctx.save();
  ctx.font = `800 ${px}px ${F.mono}`;
  ctx.fillStyle = toneColor(tone);
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Two-letter service/role badge (GW, IN, RD) as in the product film. */
export function badge(ctx: Ctx, x: number, y: number, code: string, tone: Tone = "accent", w = 40, h = 34) {
  const col = toneColor(tone);
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = tint(col, 0.1);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  ctx.font = `800 13px ${F.mono}`;
  ctx.fillStyle = col;
  ctx.textAlign = "center";
  ctx.fillText(code, x + w / 2, y + h / 2 + 5);
  ctx.restore();
}

/** Labelled horizontal bar (benchmarks, timelines, scores). p = 0..1 fill. */
export function barRow(ctx: Ctx, x: number, y: number, w: number, label: string, valueText: string, p: number, tone: Tone = "accent", o: { labelW?: number; h?: number } = {}) {
  const lw = o.labelW ?? Math.round(w * 0.36), h = o.h ?? 14, bx = x + lw, bw = w - lw - 90;
  fitText(ctx, label, x, y + h - 2, lw - 12, { weight: 600, px: 14, family: F.mono, minPx: 10 }, C.ink);
  roundRect(ctx, bx, y, bw, h, h / 2);
  ctx.fillStyle = tint(C.rule, 0.6);
  ctx.fill();
  if (p > 0) { roundRect(ctx, bx, y, Math.max(h, bw * clamp01(p)), h, h / 2); ctx.fillStyle = toneColor(tone); ctx.fill(); }
  fitText(ctx, valueText, bx + bw + 14, y + h - 2, 76, { weight: 700, px: 14, family: F.mono, minPx: 10 }, toneColor(tone));
}

/** Semicircle gauge with a red zone from redFrom (0..1); value 0..1. */
export function gauge(ctx: Ctx, cx: number, cy: number, r: number, value: number, o: { redFrom?: number; label?: string; valueText?: string } = {}) {
  const red = o.redFrom ?? 0.75;
  ctx.save();
  ctx.lineWidth = Math.max(10, r * 0.16);
  ctx.strokeStyle = tint(C.good, 0.55);
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, Math.PI * (1 + red)); ctx.stroke();
  ctx.strokeStyle = C.bad;
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * (1 + red), Math.PI * 2); ctx.stroke();
  const a = Math.PI * (1 + clamp01(value));
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); ctx.stroke();
  ctx.fillStyle = C.ink;
  ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = "center";
  if (o.valueText) { ctx.font = `800 ${Math.round(r * 0.3)}px ${F.mono}`; ctx.fillStyle = value >= red ? C.bad : C.ink; ctx.fillText(o.valueText, cx, cy + r * 0.42); }
  if (o.label) { ctx.font = `700 11px ${F.mono}`; ctx.fillStyle = C.muted; ctx.fillText(o.label, cx, cy + r * 0.62); }
  ctx.restore();
}

/** Ring meter (tokens burned, countdown). p = 0..1. */
export function ring(ctx: Ctx, cx: number, cy: number, r: number, p: number, center: string, sub = "", tone: Tone = "accent") {
  ctx.save();
  ctx.lineWidth = Math.max(8, r * 0.14);
  ctx.strokeStyle = tint(C.rule, 0.7);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = toneColor(tone);
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp01(p)); ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = `800 ${Math.round(r * 0.38)}px ${F.mono}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(center, cx, cy + r * 0.12);
  if (sub) { ctx.font = `700 ${Math.max(9, Math.round(r * 0.13))}px ${F.mono}`; ctx.fillStyle = C.muted; ctx.fillText(sub, cx, cy + r * 0.38); }
  ctx.restore();
}

/** Toggle switch (deploy switch, guard ON/OFF). p = 0 off → 1 on. */
export function toggle(ctx: Ctx, x: number, y: number, p: number, label = "", tone: Tone = "good") {
  const w = 54, h = 28, q = easeOutBack(clamp01(p));
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = p > 0.5 ? toneColor(tone) : tint(C.rule, 0.9);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.arc(x + h / 2 + q * (w - h), y + h / 2, h / 2 - 4, 0, Math.PI * 2); ctx.fill();
  if (label) fitText(ctx, label, x + w + 12, y + h / 2 + 5, 260, { weight: 700, px: 13, family: F.mono }, C.ink);
}

/** Wall clock (minutes since midnight-ish: 23:57 = -3). */
export function clock(ctx: Ctx, cx: number, cy: number, r: number, minutes: number, label = "") {
  ctx.save();
  ctx.fillStyle = C.paper; ctx.strokeStyle = C.ink; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.lineWidth = i % 3 ? 1.5 : 3; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94); ctx.stroke(); }
  const mA = (minutes / 60) * Math.PI * 2 - Math.PI / 2, hA = (minutes / 720) * Math.PI * 2 - Math.PI / 2;
  ctx.lineCap = "round";
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(hA) * r * 0.5, cy + Math.sin(hA) * r * 0.5); ctx.stroke();
  ctx.strokeStyle = C.bad; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(mA) * r * 0.8, cy + Math.sin(mA) * r * 0.8); ctx.stroke();
  ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (label) {
    ctx.save();
    ctx.font = `700 11px ${F.mono}`;
    const w = ctx.measureText(label).width + 24;
    ctx.restore();
    pill(ctx, cx - w / 2, cy + r + 12, label, "neutral", { h: 24, px: 11 });
  }
}

/** Gear (machinery = complexity, JVM, cluster). angle in radians. */
export function gear(ctx: Ctx, cx: number, cy: number, outerR: number, teeth: number, angle: number, tone: Tone = "info") {
  const innerR = outerR * 0.78, step = (Math.PI * 2) / teeth;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step, a1 = a0 + step * 0.22, a2 = a0 + step * 0.45, a3 = a0 + step * 0.72;
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR); else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  ctx.closePath();
  ctx.fillStyle = tint(toneColor(tone), 0.18);
  ctx.fill();
  ctx.strokeStyle = toneColor(tone);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = C.paper;
  ctx.beginPath(); ctx.arc(0, 0, innerR * 0.36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

/** Brass push-pin for pinned paper props. */
export function pin(ctx: Ctx, x: number, y: number) {
  ctx.save();
  ctx.shadowColor = "rgba(40, 28, 12, 0.25)"; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
  ctx.fillStyle = "#c99438"; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#7a5314"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 6.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#f2d699"; ctx.beginPath(); ctx.arc(x - 1.8, y - 1.8, 2, 0, Math.PI * 2); ctx.fill();
}

/** Mouse cursor with a click ripple (click = 0..1 progress, <0 none). */
export function cursor(ctx: Ctx, x: number, y: number, click = -1) {
  if (click >= 0 && click <= 1) {
    ctx.strokeStyle = tint(C.accent, (1 - click) * 0.85);
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, 8 + easeOutExpo(click) * 28, 0, Math.PI * 2); ctx.stroke();
  }
  const s = click >= 0 && click < 0.25 ? 0.84 : 1;
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 22); ctx.lineTo(6, 17); ctx.lineTo(11, 26); ctx.lineTo(14.5, 24.5); ctx.lineTo(9.5, 15.5); ctx.lineTo(16.5, 15); ctx.closePath();
  ctx.fillStyle = "#ffffff"; ctx.fill(); ctx.strokeStyle = "#000000"; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.restore();
}



export type TermLine = string | { text: string; tone?: Tone; dim?: boolean };
/**
 * Terminal / log window: the visual source for projects with no UI (CLIs,
 * libraries, backends, training runs). Lines type in by progress p (0..1,
 * across all characters) and auto-scroll so the newest line stays visible.
 * Prefix a line with "$ " for a prompt line. Tones colour status words.
 */
export function terminal(ctx: Ctx, r: Rect, lines: TermLine[], o: { title?: string; p?: number; px?: number; alpha?: number } = {}) {
  const px = o.px ?? 14, lh = Math.round(px * 1.55), bar = 30;
  const items = lines.map((l) => (typeof l === "string" ? { text: l } : l));
  const total = items.reduce((k, l) => k + l.text.length, 0);
  let budget = Math.round(total * clamp01(o.p ?? 1));
  const shown: Array<{ text: string; tone?: Tone; dim?: boolean; cursor?: boolean }> = [];
  for (const l of items) {
    if (budget <= 0) break;
    const n = Math.min(l.text.length, budget);
    shown.push({ ...l, text: l.text.slice(0, n), cursor: n < l.text.length });
    budget -= n;
  }
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.25)"; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8;
  roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fillStyle = "#0f1419"; ctx.fill();
  ctx.restore();
  roundRect(ctx, r.x, r.y, r.w, bar, 10); ctx.fillStyle = "#1b222c"; ctx.fill();
  ctx.fillStyle = "#1b222c"; ctx.fillRect(r.x, r.y + bar - 10, r.w, 10);
  ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(r.x + 18 + i * 18, r.y + bar / 2, 5.5, 0, Math.PI * 2); ctx.fill(); });
  if (o.title) fitText(ctx, o.title, r.x + r.w / 2, r.y + bar / 2 + 4.5, r.w - 140, { weight: 600, px: 12, family: F.mono }, "#8b98a8", "center");
  ctx.beginPath(); ctx.rect(r.x, r.y + bar, r.w, r.h - bar); ctx.clip();
  const fit = Math.max(1, Math.floor((r.h - bar - 20) / lh));
  const view = shown.slice(Math.max(0, shown.length - fit));
  ctx.font = `500 ${px}px ${F.mono}`;
  view.forEach((l, i) => {
    const y = r.y + bar + 14 + (i + 1) * lh - lh * 0.3;
    const prompt = l.text.startsWith("$ ");
    const TERM: Record<string, string> = { good: "#7ee787", bad: "#ff7b72", accent: "#e3b341", info: "#79c0ff", muted: "#6b7785", neutral: "#c9d4df" };
    ctx.fillStyle = l.tone ? TERM[l.tone] : prompt ? "#e6edf3" : l.dim ? "#6b7785" : "#c9d4df";
    if (prompt) { ctx.fillStyle = "#7ee787"; ctx.fillText("$", r.x + 16, y); ctx.fillStyle = "#e6edf3"; }
    const tx = r.x + 16 + (prompt ? ctx.measureText("$ ").width : 0);
    const body = prompt ? l.text.slice(2) : l.text;
    ctx.fillText(body, tx, y, r.w - 32);
    if (l.cursor || (i === view.length - 1 && (o.p ?? 1) < 1)) {
      const cx = Math.min(tx + ctx.measureText(body).width + 2, r.x + r.w - 20);
      ctx.fillStyle = "#e6edf3"; ctx.fillRect(cx, y - px * 0.8, px * 0.55, px * 0.95);
    }
  });
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Shots inside an act, and the poster
// ---------------------------------------------------------------------------
export interface Shot { a: number; b: number; draw: (st: number) => void }
export interface Cam { a: number; b: number; kind: "zoom" | "pan" | "pan-up" | "fade"; focus?: { x: number; y: number } }

/**
 * Plays an act's shots on its timeline (act-relative t). During a camera
 * window the shot before it hands over to the shot after it with a zoom
 * (default), pan or fade. Each draw gets shot-local time.
 */
export function playShots(ctx: Ctx, t: number, shots: Shot[], cams: Cam[] = []) {
  const sorted = [...shots].sort((x, y) => x.a - y.a);
  const g = globalThis as { __v4rCameraMove?: boolean };
  g.__v4rCameraMove = false;
  for (const c of cams) {
    if (t >= c.a && t < c.b) {
      g.__v4rCameraMove = true; // `v4r frames` skips the safe-area check while the camera moves
      const before = [...sorted].reverse().find((s) => s.a <= c.a) ?? sorted[0];
      const after = sorted.find((s) => s.a >= c.a && s !== before) ?? before;
      const dA = () => before.draw(t - before.a);
      const dB = () => after.draw(Math.max(0, t - after.a));
      if (c.kind === "pan" || c.kind === "pan-up") panThrough(ctx, t, c.a, c.b - c.a, dA, dB, c.kind === "pan" ? "left" : "up");
      else if (c.kind === "fade") crossfade(ctx, seg(t, c.a, c.b), dA, dB);
      else zoomThrough(ctx, t, c.a, c.b - c.a, c.focus ?? { x: LOGICAL_W / 2, y: LOGICAL_H / 2 }, dA, dB);
      return;
    }
  }
  let cur = sorted[0];
  for (const s of sorted) if (t >= s.a) cur = s;
  cur.draw(t - cur.a);
}

export interface PosterMetric { value: string; label: string; sub?: string; tone?: Tone }

/**
 * Closing poster: kicker · big name (+ status pill) · pitch · metric tiles ·
 * stack line, inside a double-ruled frame. t = act-relative time.
 */
export function poster(ctx: Ctx, t: number, o: { kicker?: string; name: string; pitch: string; status?: string; metrics: PosterMetric[]; stack?: string }) {
  const a = easeOutExpo(seg(t, 0.1, 1.1));
  const fx = SAFE, fy = 40, fw = LOGICAL_W - 2 * SAFE, fh = LOGICAL_H - 80;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6;
  roundRect(ctx, fx, fy, fw, fh, 6); ctx.stroke();
  ctx.strokeStyle = C.rule; ctx.lineWidth = 1;
  roundRect(ctx, fx + 8, fy + 8, fw - 16, fh - 16, 4); ctx.stroke();
  const x = fx + 56;
  // vertical centering: measure the block first
  const tallStage = LOGICAL_H > LOGICAL_W;
  ctx.font = `400 21px ${F.body}`;
  const pitchLines = Math.min(3, Math.ceil(ctx.measureText(o.pitch).width / (fw - 112)) || 1);
  const nM = Math.max(1, o.metrics.length), rowsM = Math.ceil(nM / (tallStage ? 2 : nM));
  const blockH = (o.kicker ? 64 : 0) + 48 + pitchLines * 30 + 30 + rowsM * 148 + (o.stack ? 30 : 0);
  let y = fy + Math.max(70, (fh - blockH) / 2 + 30);
  if (o.kicker) { fitText(ctx, o.kicker.toUpperCase(), x, y, fw - 112, { weight: 700, px: 12, family: F.mono }, C.muted); y += 64; }
  ctx.font = `800 ${LOGICAL_W > LOGICAL_H ? 64 : 72}px ${F.head}`;
  ctx.fillStyle = C.ink;
  ctx.fillText(o.name, x, y);
  if (o.status) pill(ctx, x + ctx.measureText(o.name).width + 16, y - 36, o.status.toUpperCase(), "accent", { h: 26, px: 11 });
  y += 48;
  y = wrapText(ctx, o.pitch, x, y, fw - 112, 30, `400 21px ${F.body}`, C.muted, 3) + 30;
  const n = Math.max(1, o.metrics.length);
  const tall = LOGICAL_H > LOGICAL_W;
  const cols = tall ? 2 : n, rows = Math.ceil(n / cols);
  const gap = 20, tw = (fw - 112 - gap * (cols - 1)) / cols, th = 128;
  o.metrics.forEach((m, i) => {
    const tx = x + (i % cols) * (tw + gap), ty = y + Math.floor(i / cols) * (th + gap);
    const p = easeOutBack(seg(t, 0.6 + i * 0.18, 1.2 + i * 0.18));
    ctx.save();
    ctx.globalAlpha *= clamp01(p);
    ctx.translate(0, (1 - clamp01(p)) * 16);
    const col = toneColor(m.tone ?? "accent");
    roundRect(ctx, tx, ty, tw, th, 8); ctx.fillStyle = tint(col, 0.08); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
    fitText(ctx, m.value, tx + 20, ty + 52, tw - 40, { weight: 800, px: 32, family: F.mono, minPx: 16 }, col);
    fitText(ctx, m.label, tx + 20, ty + 84, tw - 40, { weight: 700, px: 15, family: F.body, minPx: 11 }, C.ink);
    if (m.sub) fitText(ctx, m.sub, tx + 20, ty + 106, tw - 40, { weight: 400, px: 12, family: F.mono, minPx: 9 }, C.muted);
    ctx.restore();
  });
  y += rows * (th + gap) + 20;
  if (o.stack) fitText(ctx, o.stack, x, Math.min(y + 10, fy + fh - 40), fw - 112, { weight: 600, px: 13, family: F.mono, minPx: 10 }, C.muted);
  ctx.restore();
}

// ===========================================================================
// ENGINE: film definition, timeline, renderer, controller
// ===========================================================================
export interface FilmSpec {
  acts: Act[];
  total: number;
  /** Absolute second the accent trigger jumps to; omit if the film has none. */
  triggerAt?: number;
  /** Stage background; defaults to the active theme's bg. */
  background?: { inner: string; outer: string };
  /** Aspect preset; default "wide". */
  stage?: StageName;
}

export interface Film {
  STAGE: { w: number; h: number };
  preloadAssets: typeof preloadAssets;
  setTheme: typeof setTheme;
  SCRIPT: Act[];
  TOTAL_DURATION: number;
  TRIGGER_AT: number;
  actAt: (t: number) => number;
  captionAt: (t: number) => string;
  renderFrame: (ctx: Ctx, t: number, cssW: number, cssH: number, triggerAge?: number) => void;
  createScene: (canvas: HTMLCanvasElement, cb: SceneCallbacks) => SceneController | null;
}

export function defineFilm(spec: FilmSpec): Film {
  setStage(spec.stage ?? "wide");
  const STAGE = { w: LOGICAL_W, h: LOGICAL_H };
  const SCRIPT = spec.acts;
  const TOTAL = spec.total;
  const TRIGGER_AT = spec.triggerAt ?? -1;

  const actAt = (t: number) => {
    let i = 0;
    for (let k = 0; k < SCRIPT.length; k++) if (t >= SCRIPT[k].start) i = k;
    return i;
  };

  const captionAt = (t: number) => {
    const act = SCRIPT[actAt(t)];
    let c = act.beats[0]?.caption ?? "";
    for (const b of act.beats) if (t >= b.at) c = b.caption;
    return c;
  };

  const renderFrame = (ctx: Ctx, t: number, cssW: number, cssH: number, triggerAge = -1) => {
    const bg = ctx.createRadialGradient(cssW * 0.5, cssH * 0.35, 0, cssW * 0.5, cssH * 0.5, Math.max(cssW, cssH) * 0.75);
    const back = spec.background ?? theme.bg;
    bg.addColorStop(0, back.inner);
    bg.addColorStop(1, back.outer);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cssW, cssH);

    const scale = Math.min(cssW / LOGICAL_W, cssH / LOGICAL_H);
    ctx.save();
    ctx.translate((cssW - LOGICAL_W * scale) / 2, (cssH - LOGICAL_H * scale) / 2);
    ctx.scale(scale, scale);
    ctx.textBaseline = "alphabetic";
    const i = actAt(t);
    SCRIPT[i].render(ctx, t - SCRIPT[i].start, triggerAge);
    ctx.restore();
  };

  const createScene = (canvas: HTMLCanvasElement, cb: SceneCallbacks): SceneController | null => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    let cssW = 900, cssH = 560, dpr = 1;
    const resize = () => {
      const host = canvas.parentElement ?? canvas;
      cssW = host.clientWidth || 900;
      cssH = host.clientHeight || 560;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement ?? canvas);

    let time = 0;
    let playing = true;
    let lastAct = -1;
    let last = performance.now();
    let triggeredAt = -1;
    let raf = 0;

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const age = triggeredAt >= 0 ? Math.max(0, time - triggeredAt) : -1;
      renderFrame(ctx, time, cssW, cssH, age);
      const act = actAt(time);
      if (act !== lastAct) {
        lastAct = act;
        cb.onActChange(act);
      }
      cb.onFrame({ act, progress: time / TOTAL, caption: captionAt(time) });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (playing) {
        time += dt;
        if (time >= TOTAL) {
          time -= TOTAL;
          triggeredAt = -1; // looping resets every one-shot state
        }
      }
      draw();
      raf = requestAnimationFrame(tick);
    };

    const jump = (t: number) => {
      time = t;
      triggeredAt = -1;
      draw();
    };

    draw();
    raf = requestAnimationFrame(tick);

    return {
      setAct(a) {
        const k = Math.max(0, Math.min(SCRIPT.length - 1, Math.floor(a)));
        jump(SCRIPT[k].start + 0.05);
      },
      setPlaying(p) {
        playing = p;
      },
      replay() {
        playing = true;
        jump(0);
      },
      trigger() {
        if (TRIGGER_AT < 0) return;
        playing = true;
        jump(TRIGGER_AT);
        triggeredAt = TRIGGER_AT;
      },
      dispose() {
        cancelAnimationFrame(raf);
        ro.disconnect();
      },
    };
  };

  return { STAGE, preloadAssets, setTheme, SCRIPT, TOTAL_DURATION: TOTAL, TRIGGER_AT, actAt, captionAt, renderFrame, createScene };
}
