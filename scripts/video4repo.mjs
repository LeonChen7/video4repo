#!/usr/bin/env node
/**
 * video4repo.mjs — the CLI for project hook films.
 *
 *   node video4repo.mjs check    <storyboard.md>                 lint the storyboard (no deps)
 *   node video4repo.mjs check    <film-folder | scene.ts>         motion check: static stretches ≥ 2 s, empty frames
 *   node video4repo.mjs table    <storyboard.md>                 compact review table (no deps)
 *   node video4repo.mjs verify   <storyboard.md> [--film f] [--lock]  every number checked against the line it cites (no deps)
 *   node video4repo.mjs scaffold <storyboard.md> --out <dir>/<id>  film folder: film.ts + theme.ts + acts/actNN.ts (no deps)
 *   node video4repo.mjs freeze   <film-folder> 01,02              make accepted acts read-only (thaw to undo)
 *   node video4repo.mjs styles   [film] --worlds <id>.worlds.json   board of this project's own worlds (sample frame, or your film restyled)
 *   node video4repo.mjs setup                                    once: render deps + a `v4r` command on PATH
 *   node video4repo.mjs frames   <scene.ts> [opts]               contact-sheet PNG + automatic checks
 *   node video4repo.mjs export   <scene.ts> --out film.mp4 [opts] MP4 (and --gif) via ffmpeg
 *   node video4repo.mjs bundle   <scene.ts> --out film.html      one self-contained HTML player (any site / iframe)
 *
 * Render deps (@napi-rs/canvas, esbuild) live in $V4R_HOME
 * (default ~/.cache/video4repo) so no project gets new dependencies.
 */
import { createRequire } from "node:module";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, copyFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(HERE, "..");
const V4R_HOME = process.env.V4R_HOME || path.join(homedir(), ".cache", "video4repo");

const argv = process.argv.slice(2);
const cmd = argv[0];
const rest = argv.slice(1);
let VALUED; // set before dispatch
const opt = (name, dflt) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 && rest[i + 1] !== undefined && !rest[i + 1].startsWith("--") ? rest[i + 1] : dflt;
};
const flag = (name) => rest.includes(`--${name}`);
const die = (msg, code = 2) => {
  console.error(msg);
  process.exit(code);
};

// ---------------------------------------------------------------------------
// Storyboard parsing
// ---------------------------------------------------------------------------
const CAPTION_MAX = 95;
const STYLES = JSON.parse(readFileSync(path.join(SKILL_DIR, "assets", "styles.json"), "utf8"));
/** Seeds (assets/styles.json) + this project's own worlds (--worlds file / `worlds:` frontmatter). */
let WORLDS = { ...STYLES };
const ROLES = ["ink", "muted", "rule", "paper", "good", "bad", "accent", "info"];
function useWorlds(file) {
  if (!file) return [];
  if (!existsSync(file)) die(`worlds file not found: ${file}`);
  let data;
  try { data = JSON.parse(readFileSync(file, "utf8")); } catch (e) { die(`✗ ${file} is not valid JSON: ${e.message}`, 1); }
  const problems = [];
  for (const [id, w] of Object.entries(data)) {
    if (STYLES[id]) problems.push(`${id}: name collides with a seed preset; give the world its own name`);
    for (const k of ["label", "mood", "tone", "bg", "colors", "fonts", "props"]) if (!w[k]) problems.push(`${id}: missing "${k}"`);
    if (w.tone && !["light", "cool", "dark"].includes(w.tone)) problems.push(`${id}: tone must be light | cool | dark`);
    for (const r of ROLES) if (w.colors && !w.colors[r]) problems.push(`${id}: colors.${r} missing (roles: ${ROLES.join(", ")})`);
    for (const r of ["head", "body", "mono"]) if (w.fonts && !w.fonts[r]) problems.push(`${id}: fonts.${r} missing`);
    if (w.bg && (!w.bg.inner || !w.bg.outer)) problems.push(`${id}: bg needs inner and outer`);
  }
  if (problems.length) die(`✗ ${file}:\n  ${problems.join("\n  ")}\n  Correct example: references/styles.md#worlds-file`, 1);
  WORLDS = { ...STYLES, ...data };
  return Object.keys(data);
}

const STAGES = { wide: [1280, 760], square: [1080, 1080], tall: [1080, 1920] };
const LAYOUTS = new Set(["focus", "full", "two", "three", "hero+two", "two+wide", "wide+two", "side+main", "main+side", "grid4"]);
const SLOTS = { focus: 1, full: 1, two: 2, three: 3, "hero+two": 3, "two+wide": 3, "wide+two": 3, "side+main": 2, "main+side": 2, grid4: 4 };
const TONES = new Set(["neutral", "good", "bad", "accent", "info", "muted"]);
const ABSTRACT = /\b(cards?|panels?|tables?|lists?|diagrams?|charts?|dashboards?|slides?|bullets?|text blocks?|labels?)\b/i;

function parseStoryboard(file) {
  const raw = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const lines = raw.split("\n");
  const sb = { meta: {}, metaLine: {}, acts: [], issues: [], baseDir: path.dirname(path.resolve(file)) };
  const issue = (sev, line, msg, example) => sb.issues.push({ sev, line, msg, example });

  let i = 0;
  if (lines[0]?.trim() === "---") {
    i = 1;
    for (; i < lines.length && lines[i].trim() !== "---"; i++) {
      const m = lines[i].match(/^([a-z_]+):\s*(.*)$/);
      if (m) {
        sb.meta[m[1]] = m[2].trim();
        sb.metaLine[m[1]] = i + 1;
      } else if (lines[i].trim()) issue("warn", i + 1, "frontmatter line not understood", "key: value");
    }
    i++;
  } else issue("error", 1, "missing frontmatter", "---\nproject: panflow\nworld: …\nframe: light\npitch: …\n---");

  let act = null;
  let inComment = false;
  for (; i < lines.length; i++) {
    const ln = i + 1;
    const line = lines[i];
    const t = line.trim();
    if (inComment) {
      if (t.includes("-->")) inComment = false;
      continue;
    }
    if (t.startsWith("<!--")) {
      if (!t.includes("-->")) inComment = true;
      continue;
    }
    if (!t) continue;

    const h = t.match(/^##\s+(\d{2})\s+(.+?)\s*(\{len=([\d.]+)\})?$/);
    if (t.startsWith("## ")) {
      if (!h || !h[4]) {
        issue("error", ln, "act heading needs a two-digit label and {len=seconds}", "## 02 Closed-book scoring {len=11}");
        act = null;
        continue;
      }
      act = { label: h[1], title: h[2], len: Number(h[4]), line: ln, shots: [], cams: [], numbers: [], texts: [], beats: [], ui: [], pre: { panels: [], status: [], takeaway: [] } };
      sb.acts.push(act);
      continue;
    }
    if (!act) {
      issue("warn", ln, "text before the first act is ignored", "## 01 <title> {len=9}");
      continue;
    }
    let m;
    const scope = act.shots.length ? act.shots[act.shots.length - 1] : act.pre;
    if ((m = t.match(/^>\s*([\d.]+)\s*\|\s*(.+)$/))) act.beats.push({ t: Number(m[1]), caption: m[2].trim(), line: ln });
    else if ((m = t.match(/^(shot|camera)\s+([\d.]+)\s*-\s*([\d.]+)\s*:\s*(.+)$/))) {
      const item = { a: Number(m[2]), b: Number(m[3]), desc: m[4].trim(), line: ln, panels: [], status: [], takeaway: [] };
      (m[1] === "shot" ? act.shots : act.cams).push(item);
    }
    else if ((m = t.match(/^(headline|sub|layout):\s*(.+)$/))) { scope[m[1]] = m[2].trim(); scope[m[1] + "Line"] = ln; }
    else if ((m = t.match(/^panel:\s*(.+?)\s*(?:\|\s*(.+))?$/))) scope.panels.push({ label: m[1], desc: m[2] || "", line: ln });
    else if ((m = t.match(/^(status|takeaway)(?:\s+([\d.]+))?:\s*(.+?)\s*(?:\|\s*(\w+))?$/)))
      scope[m[1] === "status" ? "status" : "takeaway"].push({ at: Number(m[2] || 0), text: m[3], tone: (m[4] || "neutral").toLowerCase(), line: ln });
    else if ((m = t.match(/^number:\s*(.+?)\s*\|\s*(.+)$/))) act.numbers.push({ value: m[1], source: m[2].trim(), line: ln });
    else if ((m = t.match(/^text:\s*(.+)$/))) act.texts.push({ text: m[1], line: ln });
    else if ((m = t.match(/^ui:\s*(.+?)\s*(?:\|\s*(.+))?$/))) act.ui.push({ src: m[1], desc: m[2] || "", line: ln });
    else if ((m = t.match(/^(ask|prop|premise|see):\s*(.+)$/))) {
      act[m[1]] = m[2].trim();
      act[m[1] + "Line"] = ln;
    } else issue("error", ln, "line not understood", examplesFor(t));
  }
  return sb;
}

function examplesFor(t) {
  if (t.startsWith(">")) return "> 4.5 | Hard budget gate · one word over (13 / 12) voids the reward to 0.00";
  if (/^(shot|camera)/.test(t)) return "shot 0-4.5: wide desk, clipping + Morse key + 12-box form";
  if (t.startsWith("number")) return "number: 0.83 F1 | README.md:93";
  if (t.startsWith("ui")) return "ui: screens/feed.png | the vertical feed with the X-ray toggle";
  if (/^(status|takeaway)/.test(t)) return "status 4.6: 14 / 12 · VOID | bad";
  return "ask: / see: / prop: / premise: / ui: / shot a-b: / camera a-b: / headline: / sub: / layout: / panel: / status t: / takeaway t: / number: v | src / text: / > t | caption";
}

const words = (s) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’._/-]*/gu) || []).length;
const tokens = (s) => new Set(s.toLowerCase().match(/[a-z0-9]{3,}/g) || []);
const jaccard = (a, b) => {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const x of A) if (B.has(x)) n++;
  return n / (A.size + B.size - n);
};

function lint(sb) {
  const issue = (sev, line, msg, example) => sb.issues.push({ sev, line, msg, example });
  const M = sb.meta, L = sb.metaLine;

  const need = {
    project: "project: telegraph-rl",
    pitch: "pitch: RL post-training that teaches Qwen3 to say everything in a 12-word telegram",
    logline: "logline: A newsroom must squeeze every story into 12 words; RL learns to, then learns to cheat, and two guards keep it honest",
    style: "style: <a world id from your worlds file>   (worlds: v4r-notes/<id>.worlds.json)",
  };
  for (const [k, ex] of Object.entries(need)) if (!M[k]) issue("error", 1, `frontmatter needs ${k}:`, ex);
  const own = M.worlds ? useWorlds(path.resolve(sb.baseDir, M.worlds)) : [];
  if (M.style && !WORLDS[M.style]) issue("error", L.style, `unknown world "${M.style}"${own.length ? ` (this project's worlds: ${own.join(", ")})` : ""}`, "worlds: v4r-notes/<id>.worlds.json\nstyle: <one of its world ids>");
  else if (M.style && STYLES[M.style] && !own.includes(M.style))
    issue("warn", L.style, `"${M.style}" is a seed preset used as-is; derive this project's own world from its subject (styles.md) and put it in a worlds file`, "worlds: v4r-notes/<id>.worlds.json\nstyle: night-railway-yard");
  if (M.stage && !STAGES[M.stage]) issue("error", L.stage, "stage must be wide | square | tall", "stage: wide");
  if (M.logline && words(M.logline) < 12) issue("warn", L.logline, "logline is the story in one sentence: who, the pain, the move, the twist, the payoff", need.logline);
  if (!M.facts) issue("warn", 1, "no facts: file; numbers should trace to a fact sheet", "facts: v4r-notes/<project>.md");
  if (M.title) issue("warn", L.title, "films open inside the action; the name appears only in the poster act", "(remove the title)");
  sb.tone = M.style && WORLDS[M.style] ? WORLDS[M.style].tone : M.frame || "light";

  const acts = sb.acts;
  if (acts.length < 4 || acts.length > 6) issue("error", 1, `${acts.length} acts; a hook has 4–6`, "## 01 … {len=9}\n## 02 … {len=11}\n…");
  const total = acts.reduce((s, a) => s + a.len, 0);
  if (acts.length && (total < 36 || total > 65)) issue("warn", 1, `total ${total.toFixed(1)} s; aim for 36–65 s`, "");

  acts.forEach((a, idx) => {
    const last = idx === acts.length - 1;
    if (a.label !== String(idx + 1).padStart(2, "0")) issue("error", a.line, `act label ${a.label} out of order`, `## ${String(idx + 1).padStart(2, "0")} ${a.title} {len=${a.len}}`);
    if (a.len < 4 || a.len > 25) issue("error", a.line, `act length ${a.len} s (allowed 4–25)`, `{len=12}`);
    else if (!last && (a.len < 7 || a.len > 18)) issue("warn", a.line, `act length ${a.len} s; content acts read best at 7–18 s`, "");
    if (!a.ask) issue("error", a.line, "act needs ask: (the one question a stranger would ask here)", "ask: How is it scored without a reward model?");
    if (!a.prop) issue("error", a.line, "act needs prop: (the physical object that carries the idea)", "prop: sealed exam sheet + GRPO sorting board with four slips");
    if (!last && !a.premise) issue("error", a.line, "act needs premise: (the visible cause shown before any number)", "premise: the receiver sees only the 12-word telegram and answers 5 questions");
    if (!last && !a.see) issue("error", a.line, "act needs see: (what a viewer understands with captions and labels hidden)", "see: grey sand washes over the pan's lip while two heavy nuggets stay behind and glint");
    else if (a.see && words(a.see) < 8) issue("warn", a.seeLine, "see: should describe a visible physical event, not a label", "see: the needle swings past the red line and the breaker lever slams down");
    if (a.prop && ABSTRACT.test(a.prop)) issue("warn", a.propLine, `prop "${a.prop.match(ABSTRACT)[0]}" is abstract; physical intuition comes from an object doing something (a sieve, a scale, a gate, a clock)`, "prop: gold pan with riffles; sand washes out, nuggets stay");
    for (const u of a.ui) if (!existsSync(path.resolve(sb.baseDir, u.src)) && !existsSync(path.resolve(sb.baseDir, M.assets || ".", u.src.replace(/^\//, ""))))
      issue("warn", u.line, `ui file not found: ${u.src} (relative to the storyboard or assets:)`, "ui: screens/feed.png | …");
    if (!a.shots.length) issue("error", a.line, "act needs at least one shot a-b:", "shot 0-5: exam sheet fills in answer by answer");
    if (idx === 0 && /\b(title|logo|intro card|splash)\b/i.test([a.prop, ...a.shots.map((s) => s.desc)].join(" ")))
      issue("error", a.shots[0]?.line || a.line, "act 01 starts with a title/logo; start inside the action", "shot 0-4: the app already playing; cursor taps Following");
    if (last && !/poster|name|badge|summary|finale/i.test(`${a.prop} ${a.title}`))
      issue("warn", a.line, "last act should be the poster (name, pitch, 3–4 measured numbers, stack)", "prop: letterpress poster with name, pitch and 4 numbers");

    // frame grammar: headline / sub / layout+panels / status / takeaway (act-level defaults, shot overrides)
    if (!last) {
      const eff = (sh, k) => sh[k] ?? a.pre[k];
      a.shots.forEach((sh, k) => {
        if (!eff(sh, "headline")) issue("error", sh.line, `shot ${k + 1} needs headline: (a hook claim, e.g. "Your Agent Returned 200 OK — Here's What It Hid")`, "headline: Reward Hacking: RL Learns to Cheat the Word Counter");
        if (!eff(sh, "sub")) issue("warn", sh.line, "add sub: (one line of specifics under the headline)", "sub: The policy deletes spaces so 18 real words pass the counter as 5 — and scores higher");
        const lay = eff(sh, "layout");
        const panels = sh.panels.length ? sh.panels : a.pre.panels;
        if (!lay) issue("warn", sh.line, `shot ${k + 1} has no layout: (${[...LAYOUTS].join(" | ")})`, "layout: hero+two");
        else if (!LAYOUTS.has(lay)) issue("error", sh.layoutLine || a.pre.layoutLine, `unknown layout ${lay}`, `layout: ${[...LAYOUTS].join(" | ")}`);
        else if (panels.length > SLOTS[lay]) issue("error", panels[SLOTS[lay]].line, `${panels.length} panels but layout ${lay} has ${SLOTS[lay]} slots`, "");
        else if (panels.length && panels.length < SLOTS[lay]) issue("warn", sh.line, `layout ${lay} has ${SLOTS[lay]} slots, ${panels.length} panel(s) given`, "panel: LIVE TRENDING LEADERBOARD | the liked clip overtakes #3 → #1");
        for (const pn of panels) if (!pn.desc) issue("warn", pn.line, "panel needs | what is in it (real content)", "panel: PUNCHED TELETYPE TAPE | the 18 words, spaces collapsing into 5 glued tokens");
      });
      const sts = [...a.pre.status, ...a.shots.flatMap((x) => x.status)], tks = [...a.pre.takeaway, ...a.shots.flatMap((x) => x.takeaway)];
      const allFocus = a.shots.length > 0 && a.shots.every((sh) => (sh.layout ?? a.pre.layout) === "focus");
      if (allFocus) {
        // focus frames carry no pill and no footer: the headline is the claim, the hero object is the proof
        for (const x of [...sts, ...tks]) issue("warn", x.line, "status/takeaway are not drawn in a focus frame; put the state change in the hero object", "");
      } else if (!sts.length) issue("warn", a.line, "no status pill; it shows the act's state change at a glance", "status 0: 7 / 12 WORDS | good\nstatus 4.6: 14 / 12 · VOID | bad");
      if (!allFocus && !tks.length) issue("warn", a.line, "no takeaway: (the footer sentence a viewer leaves with)", "takeaway 3.4: RL maximizes whatever you reward — not what you meant | bad");
      for (const x of [...sts, ...tks]) if (!TONES.has(x.tone)) issue("error", x.line, `tone must be ${[...TONES].join(" | ")}`, "status 0: ARMED | good");
    }

    // shots & camera timing
    const segs = [...a.shots.map((s) => ({ ...s, kind: "shot" })), ...a.cams.map((s) => ({ ...s, kind: "camera" }))].sort((x, y) => x.a - y.a);
    for (const s of segs) {
      if (!(s.b > s.a)) issue("error", s.line, `${s.kind} ends before it starts`, `${s.kind} 4-5.2: …`);
      if (s.a < 0 || s.b > a.len + 1e-9) issue("error", s.line, `${s.kind} ${s.a}-${s.b} is outside the act (0-${a.len})`, `${s.kind} 0-${a.len}: …`);
    }
    const shots = [...a.shots].sort((x, y) => x.a - y.a);
    for (let k = 1; k < shots.length; k++) {
      const prev = shots[k - 1], cur = shots[k];
      if (cur.a < prev.b - 1e-9) issue("error", cur.line, `shot overlaps the previous one (${prev.a}-${prev.b})`, `shot ${prev.b}-${cur.b}: …`);
      const bridged = a.cams.some((c) => c.a >= prev.b - 1.0 && c.b <= cur.a + 1.0);
      if (!bridged) issue("warn", cur.line, "hard cut between shots; add a camera move between them", `camera ${prev.b}-${(prev.b + 0.8).toFixed(1)}: push in on <the object both shots share>`);
    }

    // numbers
    for (const n of a.numbers) {
      if (/^planned$/i.test(n.source)) {
        // a result that hasn't been measured yet: allowed in the storyboard, never on screen (`v4r verify --film` enforces it)
      } else if (/^illustr\.?$/i.test(n.source)) {
        if (!a.beats.some((b) => /illustr/i.test(b.caption))) issue("warn", n.line, "illustrative number, but no caption in this act says so", "> 3 | … (illustrative answers)");
      } else if (!/[\w./-]+\.\w+(:\d+(-\d+)?|#[\w./-]+)?/.test(n.source)) issue("error", n.line, "number source must be file:line, file.json#key/path, mean(…) / ratio(…, …), illustr. or planned", "number: 11.1 ms | README.md:58");
      else if (!/:\d+|\.json#/.test(n.source)) issue("warn", n.line, "source has no line number", `number: ${n.value} | ${n.source}:<line>`);
    }
    if (!last && !a.numbers.length) issue("warn", a.line, "no number in this act; the interviewer needs one real figure", "number: 5× tokens | README.md:42");

    // on-screen text budget
    const textWords = a.texts.reduce((s, x) => s + words(x.text), 0);
    const nPanels = a.pre.panels.length + a.shots.reduce((k, x) => k + x.panels.length, 0);
    const need = textWords / 4 + 1.5 * a.shots.length + 0.5 * a.cams.length + 1.0 * nPanels;
    if (a.len + 1e-9 < need) issue("warn", a.line, `needs ~${need.toFixed(1)} s to read (${textWords} words, ${a.shots.length} shots, ${nPanels} panels); act is ${a.len} s — lengthen it, don't cram`, `{len=${Math.ceil(need)}}`);

    // captions
    if (!a.beats.length) issue("error", a.line, "act needs at least one caption beat", "> 0 | Topic · claim with a real number");
    else if (a.beats[0].t !== 0) issue("error", a.beats[0].line, "first caption beat must start at 0", `> 0 | ${a.beats[0].caption}`);
    a.beats.forEach((b, k) => {
      const end = k + 1 < a.beats.length ? a.beats[k + 1].t : a.len;
      if (k && b.t <= a.beats[k - 1].t) issue("error", b.line, "caption beats must be in increasing time", "");
      if (b.t >= a.len) issue("error", b.line, `beat at ${b.t} s is past the act end (${a.len} s)`, "");
      if (b.caption.length > CAPTION_MAX) issue("error", b.line, `caption is ${b.caption.length} chars (max ${CAPTION_MAX}, one line on the page)`, `> ${b.t} | ${shorten(b.caption)}`);
      if (!b.caption.includes(" · ") && !last) issue("warn", b.line, "caption pattern is 'Topic · concrete claim'", `> ${b.t} | Topic · ${b.caption}`);
      if (end - b.t < words(b.caption) / 3.2) issue("warn", b.line, `caption on screen ${(end - b.t).toFixed(1)} s, needs ~${(words(b.caption) / 3.2).toFixed(1)} s`, "");
    });
  });

  if (/product|app/i.test(M.kind || "") && M.ui !== "none" && !acts.some((a) => a.ui.length))
    issue("warn", L.kind || 1, "a product film with no real UI; collect screenshots or a screen recording first (intake: UI)", "ui: screens/home.png | the home feed");

  // props must differ
  for (let x = 0; x < acts.length; x++)
    for (let y = x + 1; y < acts.length; y++)
      if (acts[x].prop && acts[y].prop && jaccard(acts[x].prop, acts[y].prop) > 0.5)
        issue("warn", acts[y].propLine, `prop looks like act ${acts[x].label}'s; every act needs its own prop`, "");

  // trigger
  if (M.trigger) {
    const m = M.trigger.match(/^(.+?)\s*@\s*(\d{2})\s*\+\s*([\d.]+)$/);
    if (!m) issue("error", L.trigger, "trigger format is `<verb> @ <act> +<seconds into act>`", "trigger: chaos drill @ 02 +1.5");
    else {
      const a = acts.find((z) => z.label === m[2]);
      if (!a) issue("error", L.trigger, `trigger act ${m[2]} does not exist`, "");
      else if (Number(m[3]) >= a.len) issue("error", L.trigger, `trigger offset ${m[3]} s is past act ${m[2]} (${a.len} s)`, "");
      sb.trigger = { verb: m[1], act: m[2], offset: Number(m[3]) };
    }
  }
  return sb;
}

function shorten(c) {
  return c.length <= CAPTION_MAX ? c : c.slice(0, CAPTION_MAX - 1).replace(/\s+\S*$/, "") + "…";
}

function report(sb, file) {
  const errs = sb.issues.filter((x) => x.sev === "error").sort((a, b) => a.line - b.line);
  const warns = sb.issues.filter((x) => x.sev === "warn").sort((a, b) => a.line - b.line);
  const show = (x, mark) => {
    console.log(`${mark} L${x.line} ${x.msg}`);
    if (x.example) console.log(`    Correct example: ${x.example.replace(/\n/g, "\n                     ")}`);
  };
  if (errs.length) {
    console.log(`✗ ${errs.length} error${errs.length > 1 ? "s" : ""} in ${file}`);
    errs.forEach((x) => show(x, "✗"));
  }
  if (warns.length) {
    console.log(`! ${warns.length} warning${warns.length > 1 ? "s" : ""}`);
    warns.forEach((x) => show(x, "!"));
  }
  const total = sb.acts.reduce((s, a) => s + a.len, 0);
  if (!errs.length) console.log(`✓ ${file}: ${sb.acts.length} acts, ${total.toFixed(1)} s${sb.trigger ? `, trigger \`${sb.trigger.verb}\` in act ${sb.trigger.act}` : ""}`);
  return errs.length;
}

function loadChecked(file) {
  if (!file || !existsSync(file)) die("usage: node video4repo.mjs check <storyboard.md>");
  return lint(parseStoryboard(file));
}

// ---------------------------------------------------------------------------
// check / table / scaffold
// ---------------------------------------------------------------------------
function cmdCheck(file) {
  const sb = loadChecked(file);
  process.exit(report(sb, file) ? 1 : 0);
}

function cmdTable(file) {
  const sb = loadChecked(file);
  if (sb.issues.some((x) => x.sev === "error")) {
    report(sb, file);
    process.exit(1);
  }
  const esc = (s) => String(s ?? "").replace(/\|/g, "\\|");
  const M = sb.meta;
  let start = 0;
  const total = sb.acts.reduce((s, a) => s + a.len, 0);
  const styleName = WORLDS[M.style]?.label ?? M.style;
  console.log(`**${M.project}** · ${styleName} · ${M.stage || "wide"} · ${total.toFixed(0)} s${sb.trigger ? ` · trigger \`${sb.trigger.verb}\` in ${sb.trigger.act}` : ""}`);
  console.log(`Story: ${M.logline}`);
  console.log(`Poster line: ${M.pitch}\n`);
  console.log("| Act · time | Question | What you see (no captions) | Prop | Premise → shots | Numbers | Captions |");
  console.log("|---|---|---|---|---|---|---|");
  for (const a of sb.acts) {
    const t = `${a.label} ${esc(a.title)} · ${start.toFixed(0)}–${(start + a.len).toFixed(0)} s`;
    const flow = [a.premise, ...[...a.shots, ...a.cams].sort((x, y) => x.a - y.a).map((s) => (s.desc.length > 70 ? s.desc.slice(0, 68) + "…" : s.desc))]
      .filter(Boolean).map(esc).join(" → ");
    const nums = a.numbers.map((n) => `${esc(n.value)}${/illustr/i.test(n.source) ? " (illustr.)" : ""}`).join("; ");
    const caps = a.beats.map((b) => esc(b.caption)).join("<br>");
    console.log(`| ${t} | ${esc(a.ask)} | ${esc(a.see)} | ${esc(a.prop)}${a.ui.length ? ` (UI: ${a.ui.map((u) => esc(path.basename(u.src))).join(", ")})` : ""} | ${flow} | ${nums} | ${caps} |`);
    start += a.len;
  }
}

// ---- freeze: read-only + marker + content hash + snapshot (verified by check/frames/bundle/export)
const FREEZE_MARK = "// @v4r-frozen — accepted by the user; do not edit. Unfreeze first: v4r thaw <film> NN";
const stateDir = (dir) => path.join(dir, ".v4r");
const frozenDb = (dir) => path.join(stateDir(dir), "frozen.json");
const stripMark = (src) => src.split("\n").filter((l) => !l.startsWith("// @v4r-frozen")).join("\n");
const sha = (src) => createHash("sha256").update(stripMark(src)).digest("hex").slice(0, 16);
function loadFrozenDb(dir) {
  try { return JSON.parse(readFileSync(frozenDb(dir), "utf8")); } catch { return {}; }
}
function readFrozen(dir) {
  return Object.keys(loadFrozenDb(dir));
}
/** Compare frozen acts with their recorded hash; returns problem strings. */
function verifyFrozen(dir) {
  const db = loadFrozenDb(dir), bad = [];
  for (const [a, rec] of Object.entries(db)) {
    const f = path.join(dir, "acts", `act${a}.ts`);
    if (!existsSync(f)) { bad.push(`act ${a} is frozen but acts/act${a}.ts is missing`); continue; }
    const src = readFileSync(f, "utf8");
    if (sha(src) !== rec.sha) bad.push(`act ${a} is frozen but acts/act${a}.ts changed since ${rec.at}`);
    else if (!src.startsWith("// @v4r-frozen")) bad.push(`act ${a}: freeze marker line was removed`);
  }
  return bad;
}
/** Run before frames/check/bundle/export. strict = refuse (bundle/export). */
function guardFrozen(scenePath, strict) {
  const dir = path.dirname(path.resolve(scenePath));
  if (!existsSync(frozenDb(dir))) return;
  const bad = verifyFrozen(dir);
  if (!bad.length) return;
  const msg = bad.map((b) => `  ${b}`).join("\n") + `\n  restore the accepted version: v4r restore ${path.relative(process.cwd(), dir) || "."} <NN>   (or, if the user approved the change: v4r thaw … then v4r freeze … again)`;
  if (strict) die(`✗ frozen acts were modified:\n${msg}`, 1);
  console.log(`! frozen acts were modified:\n${msg}`);
}

/** Accept a film folder, its film.ts, or a single-file scene. */
function resolveScene(p) {
  if (!p) return p;
  const r = path.resolve(p);
  if (existsSync(r) && !/\.[cm]?[jt]sx?$/.test(r)) {
    const f = path.join(r, "film.ts");
    if (existsSync(f)) return f;
  }
  return p;
}

function cmdFreeze(target, mode) {
  const dir = path.resolve(target || "");
  if (!existsSync(path.join(dir, "acts"))) die("usage: v4r freeze|thaw|restore <film-folder> 01,03");
  const list = String(rest.find((x, i) => i > 0 && !x.startsWith("--") && /^[\d,\s]+$/.test(x)) || "").split(",").map((x) => x.trim().padStart(2, "0")).filter((x) => x !== "00");
  const db = loadFrozenDb(dir);
  if (!list.length) {
    const bad = verifyFrozen(dir);
    console.log(`frozen: ${Object.keys(db).sort().join(", ") || "(none)"}${bad.length ? "\n! " + bad.join("\n! ") : Object.keys(db).length ? "  ✓ all intact" : ""}`);
    return;
  }
  mkdirSync(path.join(stateDir(dir), "frozen"), { recursive: true });
  for (const a of list) {
    const f = path.join(dir, "acts", `act${a}.ts`);
    const snap = path.join(stateDir(dir), "frozen", `act${a}.ts`);
    if (mode === "restore") {
      if (!db[a] || !existsSync(snap)) { console.log(`! act ${a} has no frozen snapshot`); continue; }
      spawnSync("chmod", ["u+w", f]);
      copyFileSync(snap, f);
      spawnSync("chmod", ["a-w", f]);
      console.log(`↺ act ${a} restored to the version frozen ${db[a].at}`);
      continue;
    }
    if (!existsSync(f)) { console.log(`! no acts/act${a}.ts`); continue; }
    spawnSync("chmod", ["u+w", f]);
    let src = readFileSync(f, "utf8");
    if (mode === "freeze") {
      src = FREEZE_MARK + "\n" + stripMark(src).replace(/^\n+/, "");
      writeFileSync(f, src);
      writeFileSync(snap, src);
      db[a] = { sha: sha(src), at: new Date().toISOString().slice(0, 16).replace("T", " ") };
      spawnSync("chmod", ["a-w", f]);
    } else {
      writeFileSync(f, stripMark(src));
      delete db[a];
    }
  }
  writeFileSync(frozenDb(dir), JSON.stringify(db, null, 2) + "\n");
  if (mode !== "restore") console.log(`frozen: ${Object.keys(db).sort().join(", ") || "(none)"}`);
}

function cmdScaffold(file) {
  const out = opt("out");
  if (!out) die("usage: v4r scaffold <storyboard.md> --out <scenes-dir>/<id>   (creates a film folder)");
  const sb = loadChecked(file);
  if (report(sb, file)) die("fix the errors first", 1);
  const M = sb.meta;
  const style = WORLDS[M.style] || STYLES.editorial;
  const stage = STAGES[M.stage] ? M.stage : "wide";
  const q = (s) => JSON.stringify(s);

  // UI assets: one handle per distinct file
  const uiNames = new Map();
  for (const a of sb.acts)
    for (const u of a.ui)
      if (!uiNames.has(u.src)) uiNames.set(u.src, "UI_" + path.basename(u.src).replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9]+/g, "_").toUpperCase());
  const uiDecl = [...uiNames].map(([src, name]) => `const ${name} = asset(${q(src)});`).join("\n");

  let start = 0;
  const actsTs = [];
  const fns = [];
  for (const a of sb.acts) {
    const fn = `act${a.label}`;
    const last = a === sb.acts[sb.acts.length - 1];
    const head = [
      `// ${a.label} · ${a.title}  (${a.len} s)`,
      `// ask:     ${a.ask}`,
      a.see ? `// see:     ${a.see}   <- with captions muted the picture must say this` : null,
      `// prop:    ${a.prop}`,
      a.premise ? `// premise: ${a.premise}   <- visible before any number` : null,
      ...a.ui.map((u) => `// ui:      ${uiNames.get(u.src)}  ${u.desc}`),
      ...a.numbers.map((n) => `// number:  ${n.value}  [${n.source}]`),
      ...a.texts.map((x) => `// text:    ${x.text}`),
    ].filter((x) => x !== null);
    let body;
    if (last) {
      const tones = ["accent", "good", "info", "bad"];
      const metrics = a.numbers.map((n, i) => {
        const [v, ...rest] = n.value.split(" · ");
        return `    { value: ${q(v.trim())}, label: ${q(rest.join(" · ").trim() || "TODO label")}, tone: ${q(tones[i % 4])} },`;
      });
      body = [...head, `function ${fn}(ctx: Ctx, t: number, trig: number) {`, `  void trig;`,
        `  poster(ctx, t, {`,
        M.kicker ? `    kicker: ${q(M.kicker)},` : null,
        `    name: ${q(M.project)},`, `    pitch: ${q(M.pitch)},`,
        M.status ? `    status: ${q(M.status)},` : null,
        `    metrics: [`, ...metrics, `    ],`,
        M.stack ? `    stack: ${q(M.stack)},` : null,
        `  });`, `}`].filter((x) => x !== null);
    } else {
      const multi = a.shots.length > 1;
      const i0 = (act, k) => (act.ui[0] && k === 0 ? `\n    // drawCover(ctx, ${uiNames.get(act.ui[0].src)}, r1.x, r1.y, r1.w, r1.h, { r: 10 });` : "");
      const shotFns = a.shots.map((sh, k) => {
        const g = (key) => sh[key] ?? a.pre[key];
        const lay = g("layout") || "full";
        const panels = sh.panels.length ? sh.panels : a.pre.panels;
        const status = [...a.pre.status, ...sh.status].map((x) => `{ at: ${x.at}, text: ${q(x.text)}, tone: ${q(x.tone)} }`).join(", ");
        const take = [...a.pre.takeaway, ...sh.takeaway].map((x) => `{ at: ${x.at}, text: ${q(x.text)}, tone: ${q(x.tone)} }`).join(", ");
        const chapter = `${a.label}${multi ? String.fromCharCode(65 + k) : ""} · ${a.title}`;
        const slots = SLOTS[lay] || 1;
        const names = Array.from({ length: slots }, (_, i) => `r${i + 1}`);
        if (lay === "focus") {
          const pn = panels[0];
          return [
            `  // shot ${sh.a}-${sh.b}: ${sh.desc}`,
            `  // focus frame: one hero object fills the body; every label ≥ 14 px so it reads at inline size`,
            `  const shot${k + 1} = (st: number) => {`,
            `    focusHeader(ctx, ${q(g("headline") || a.title)}, ${q(g("sub") || "")}, enter);`,
            `    const [r1] = layout("focus");`,
            `    // const w = appWindow(ctx, r1, "app · window title"); // imagined product UI: draw inside w`,
            `    sketch(ctx, r1, ${q(pn ? pn.desc || pn.label : sh.desc)}); // ← replace with the hero object: one big shape, one moving thing${i0(a, k)}`,
            `    void st;`,
            `  };`,
          ].join("\n");
        }
        const lines = [
          `  // shot ${sh.a}-${sh.b}: ${sh.desc}`,
          `  const shot${k + 1} = (st: number) => {`,
          `    headerBand(ctx, ${q(chapter)}, ${q(g("headline") || a.title)}, ${q(g("sub") || "")}, statusAt(t, [${status}]), enter);`,
          `    const [${names.join(", ")}] = layout(${q(lay)});`,
        ];
        names.forEach((rn, i) => {
          const pn = panels[i];
          const at = i === 0 ? 0.3 : +(0.3 + i * 1.4).toFixed(1);
          lines.push(
            `    // ${pn ? `${pn.label}: ${pn.desc}` : "TODO panel"}`,
            `    const p${i + 1} = panel(ctx, ${rn}, ${q(pn ? pn.label : "")}, { alpha: reveal(st, ${at}${i === 0 ? ", 0.5, 0" : ""}) });`,
            `    sketch(ctx, p${i + 1}, ${q(pn ? pn.desc || pn.label : "TODO: what is in this panel")}); // ← replace with the real content + the physical prop (p${i + 1}: x, y, w, h)${i === 0 && a.ui[0] && k === 0 ? `\n    // drawCover(ctx, ${uiNames.get(a.ui[0].src)}, p1.x, p1.y, p1.w, p1.h, { r: 10 });` : ""}`
          );
        });
        lines.push(take ? `    const take = statusAt(t, [${take}]);\n    if (take) footer(ctx, take.text, take.tone, enter);` : `    // footer(ctx, "takeaway sentence", "neutral", enter);`, `  };`);
        return lines.join("\n");
      });
      const kindOf = (d) => (/\bpan\b|slide|track/i.test(d) ? (/\b(down|up|tilt)\b/i.test(d) ? "pan-up" : "pan") : /fade|dissolve|cross/i.test(d) ? "fade" : "zoom");
      const cams = a.cams.map((c) => `{ a: ${c.a}, b: ${c.b}, kind: ${q(kindOf(c.desc))} /* ${c.desc.replace(/\*\//g, "")} */ }`).join(",\n    ");
      body = [...head, `function ${fn}(ctx: Ctx, t: number, trig: number) {`,
        `  const enter = easeOutExpo(seg(t, 0, 0.45));`,
        ...shotFns,
        `  playShots(ctx, t, [${a.shots.map((sh, k) => `{ a: ${sh.a}, b: ${sh.b}, draw: shot${k + 1} }`).join(", ")}]${a.cams.length ? `, [\n    ${cams},\n  ]` : ""});`,
        sb.trigger && sb.trigger.act === a.label ? `  // trigger \`${sb.trigger.verb}\`: trig >= 0 = seconds since the button was pressed; replay the drama with it\n  void trig;` : `  void trig;`,
        `}`];
    }
    fns.push({ label: a.label, fn, title: a.title, code: body.join("\n").replace(`function ${fn}(`, `export function ${fn}(`), ui: [...new Set(a.ui.map((u) => uiNames.get(u.src)))] });
    const beats = a.beats.map((b) => `{ at: ${+(start + b.t).toFixed(2)}, caption: ${q(b.caption)} }`).join(",\n      ");
    actsTs.push(`  { label: ${q(a.label)}, start: ${+start.toFixed(2)}, render: ${fn},\n    beats: [\n      ${beats},\n    ] },`);
    start += a.len;
  }
  const trigAt = sb.trigger ? (() => { let s0 = 0; for (const a of sb.acts) { if (a.label === sb.trigger.act) return +(s0 + sb.trigger.offset).toFixed(2); s0 += a.len; } return -1; })() : undefined;

  // ---- film folder: film.ts (generated dispatcher) · theme.ts · acts/actNN.ts (yours) · hook-engine.ts
  const dir = path.resolve(out.replace(/\.tsx?$/, ""));
  const actsDir = path.join(dir, "acts");
  mkdirSync(actsDir, { recursive: true });
  const frozen = readFrozen(dir);
  for (const b of verifyFrozen(dir)) console.log(`! ${b} — left as is; v4r restore to get the accepted version back`);
  const only = opt("only") ? String(opt("only")).split(",").map((x) => x.trim().padStart(2, "0")) : null;
  const KIT = `import {
  type Ctx, SAFE, LOGICAL_W, LOGICAL_H, C, F,
  seg, window01, clamp01, lerp, easeInOutCubic, easeOutExpo, easeOutBack, shake,
  card, fitText, wrapText, typed, countUp, alongQuad, stamp, withCamera, camAt, crossfade, drawCover,
  headerBand, focusHeader, appWindow, statusAt, layout, panel, footer, reveal, playShots, poster,
  pill, heroNumber, badge, barRow, gauge, ring, toggle, clock, gear, pin, cursor, tint, terminal, sketch,
} from "../hook-engine";
void [SAFE, LOGICAL_W, LOGICAL_H, C, F, seg, window01, clamp01, lerp, easeInOutCubic, easeOutExpo, easeOutBack, shake,
  card, fitText, wrapText, typed, countUp, alongQuad, stamp, withCamera, camAt, crossfade, drawCover,
  headerBand, focusHeader, appWindow, statusAt, layout, panel, footer, reveal, playShots, poster,
  pill, heroNumber, badge, barRow, gauge, ring, toggle, clock, gear, pin, cursor, tint, terminal, sketch];`;
  const written = [], kept = [];

  // engine (one copy per film: theme and stage are module state, so films never share an engine)
  const eng = path.join(dir, "hook-engine.ts");
  if (!existsSync(eng) || flag("update-engine")) { copyFileSync(path.join(SKILL_DIR, "assets", "hook-engine.ts"), eng); written.push("hook-engine.ts"); }

  // theme.ts: created once (you may tune colours); --force-theme regenerates
  const themeFile = path.join(dir, "theme.ts");
  if (!existsSync(themeFile) || flag("force-theme")) {
    writeFileSync(themeFile, `/** ${M.project} — stage, style and assets. Imported first by film.ts and every act. */
import { useStage, setTheme, asset } from "./hook-engine";
void asset;

useStage(${q(stage)});
// World: ${style.label} — ${style.mood}. Props: ${style.props}.
setTheme(${JSON.stringify({ bg: style.bg, colors: style.colors, fonts: style.fonts }, null, 2).replace(/"(\w+)":/g, "$1:")});
${uiDecl ? `\n// Real UI screenshots (paths as the site serves them)\n${uiDecl.replace(/^const /gm, "export const ")}\n` : ""}`);
    written.push("theme.ts");
  } else kept.push("theme.ts");

  // acts: created when missing; never overwritten unless --only NN --force (old file kept as .bak); frozen acts are never touched
  for (const f of fns) {
    const file = path.join(actsDir, `act${f.label}.ts`);
    const target = !only || only.includes(f.label);
    if (frozen.includes(f.label)) { kept.push(`acts/act${f.label}.ts (frozen)`); continue; }
    if (existsSync(file) && !(target && only && flag("force"))) { kept.push(`acts/act${f.label}.ts`); continue; }
    if (!target) continue;
    if (existsSync(file)) copyFileSync(file, file + ".bak");
    writeFileSync(file, `/** ${M.project} · act ${f.label} · ${f.title}. Yours to edit: scaffold never overwrites this file. */
import "../theme";
${KIT}
${f.ui.length ? `import { ${f.ui.join(", ")} } from "../theme";\nvoid [${f.ui.join(", ")}];\n` : ""}
${f.code}
`);
    written.push(`acts/act${f.label}.ts`);
  }

  // film.ts: GENERATED dispatcher (timings, captions, trigger). Safe to regenerate any time.
  writeFileSync(path.join(dir, "film.ts"), `/**
 * ${M.project} — video4repo film (${style.label}, ${stage}).  GENERATED by \`v4r scaffold\` from ${path.basename(file)}:
 * timings, captions and the trigger live here and are rewritten on every scaffold. Draw in acts/actNN.ts.
 * Story: ${M.logline}
 */
import "./theme";
import { type Act, defineFilm, setTheme } from "./hook-engine";
${fns.map((f) => `import { ${f.fn} } from "./acts/${f.fn}";`).join("\n")}

const ACTS: Act[] = [
${actsTs.join("\n")}
];

export const film = defineFilm({
  acts: ACTS,
  total: ${+start.toFixed(2)},${trigAt !== undefined ? `\n  triggerAt: ${trigAt}, // ${sb.trigger.verb}` : ""}
  stage: ${q(stage)},
});
export const { STAGE, SCRIPT, TOTAL_DURATION, TRIGGER_AT, renderFrame, captionAt, actAt, createScene, preloadAssets } = film;
export { setTheme };
`);
  written.push("film.ts");
  console.log(`✓ ${dir}  (${sb.acts.length} acts, ${start.toFixed(1)} s, ${style.label}, ${stage})`);
  console.log(`  written: ${written.join(", ")}`);
  if (kept.length) console.log(`  kept:    ${kept.join(", ")}`);
  const out_ = path.join(dir, "film.ts");
  if (opt("site") === "leon") {
    const tone = style.tone === "dark" ? "" : `\n    frameTone: ${q(style.tone)},`;
    const actsCfg = sb.acts.map((a) => `      { label: ${q(a.label)}, caption: ${q(a.beats[0]?.caption ?? a.title)} },`).join("\n");
    console.log(`\nPREVIEW_CONFIG entry (ProjectPreview.tsx):\n  ${q(M.project)}: {\n    bg: ${q(style.bg.outer)},${tone}${sb.trigger ? `\n    trigger: { label: ${q(sb.trigger.verb)}, act: ${Number(sb.trigger.act) - 1} },` : ""}\n    acts: [\n${actsCfg}\n    ],\n  },`);
  } else {
    console.log(`Entry: ${out_}  →  v4r frames ${path.relative(process.cwd(), dir)} --act 01 · v4r bundle ${path.relative(process.cwd(), dir)} --out ${M.project}.html`);
  }
}

// ---------------------------------------------------------------------------
// verify: every on-screen number must be in the line it cites; sources are locked
// ---------------------------------------------------------------------------
/** Numeric tokens in a string: value, decimals, and whether it is a percentage. */
function numTokens(str) {
  const out = [];
  for (const m of String(str).matchAll(/(?<![\w.])[-+−]?\$?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(e[-+−]?\d+)?\s?(%|×|x\b|ms\b|s\b|KB\b|MB\b|GB\b)?/g)) {
    const v = Number((m[1] + (m[2] || "") + (m[3] || "").replace("−", "-")).replace(/,/g, ""));
    if (!Number.isFinite(v)) continue;
    out.push({ raw: m[0].trim(), v, dec: m[3] ? 12 : m[2] ? m[2].length - 1 : 0, pct: m[4] === "%", unit: m[4] || "", comma: m[1].includes(",") });
  }
  return out;
}
/** Does token x appear among the numbers of the source window (rounded to x's precision; 52% may be 0.523)? */
function tokenIn(x, pool) {
  const r = (v) => Number(v.toFixed(x.dec));
  const xv = Math.abs(x.v);
  return pool.some((p0) => { const p = Math.abs(p0); return r(p) === xv || (x.pct && r(p * 100) === xv) || Math.abs(p - xv) < 1e-12; });
}
/** A number worth registering: has decimals, a unit, %, $ or thousands separators (not years, not small counts). */
const significant = (x) => x.dec > 0 || x.pct || x.unit || x.comma || x.raw.includes("$");

/** Resolve a cited file across roots; `<repo-folder>/path` picks that repo when several are given. */
function resolveIn(rel, roots) {
  const pref = roots.map((r) => { const b = path.basename(r) + "/"; return rel.startsWith(b) ? path.resolve(r, rel.slice(b.length)) : null; }).find((f) => f && existsSync(f));
  if (pref) return { file: pref };
  const hits = [...new Set(roots.map((r) => path.resolve(r, rel)).filter(existsSync))];
  return { file: hits[0], ambiguous: hits.length > 1 ? hits : null };
}

function sourceWindow(src, roots) {
  // file.json#a.b.0 → just that value (a one-line JSON file would otherwise match any number)
  const jm = src.match(/^(.+?\.json)#(.+)$/);
  if (jm) {
    const { file, ambiguous } = resolveIn(jm[1], roots);
    if (!file) return { file: jm[1], missing: true };
    let v = JSON.parse(readFileSync(file, "utf8"));
    for (const k of jm[2].split("/")) { if (v == null) break; v = v[k]; }
    if (v === undefined) return { file: jm[1], missing: true, why: `no key ${jm[2]}` };
    const text = JSON.stringify(v);
    return { file, rel: src, text, lo: 0, hi: 0, ambiguous, hash: createHash("sha256").update(text).digest("hex").slice(0, 16), json: true };
  }
  const m = src.match(/^(.+?)(?::(\d+)(?:-(\d+))?)?$/);
  const { file, ambiguous } = resolveIn(m[1], roots);
  if (!file) return { file: m[1], missing: true };
  const lines = readFileSync(file, "utf8").split("\n");
  const a = m[2] ? Number(m[2]) : 1, b = m[3] ? Number(m[3]) : m[2] ? a : lines.length;
  const lo = Math.max(1, a - 2), hi = Math.min(lines.length, b + 2);
  const text = lines.slice(lo - 1, hi).join("\n");
  return { file, rel: m[1], a, b, lo, hi, text, ambiguous, hash: createHash("sha256").update(lines.slice(a - 1, b).join("\n")).digest("hex").slice(0, 16), wholeFile: !m[2] };
}

/** mean(src) · sum(src) · ratio(a, b): a number computed from cited values (ratio also gives r − 1, for "+70%"). */
function derivedWindow(fn, srcs, roots) {
  const ws = srcs.map((x) => sourceWindow(x, roots));
  const bad = ws.find((w) => w.missing);
  if (bad) return bad;
  const vals = ws.map((w) => numTokens(w.text).map((x) => x.v));
  let out = [];
  if (fn === "mean") out = [vals[0].reduce((a, b) => a + b, 0) / Math.max(1, vals[0].length)];
  if (fn === "sum") out = [vals[0].reduce((a, b) => a + b, 0)];
  if (fn === "ratio") { const r = vals[0][0] / vals[1][0]; out = [r, r - 1]; }
  const text = out.join(" ");
  return { rel: `${fn}(${srcs.join(", ")})`, text, json: true, hash: createHash("sha256").update(ws.map((w) => w.hash).join("")).digest("hex").slice(0, 16) };
}

/** String literals in the film's own source files (where on-screen text lives). */
function filmStrings(target) {
  const p = path.resolve(target);
  const files = existsSync(path.join(p, "film.ts"))
    ? [path.join(p, "film.ts"), path.join(p, "theme.ts"), ...(existsSync(path.join(p, "acts")) ? readdirSync(path.join(p, "acts")).filter((f) => f.endsWith(".ts")).map((f) => path.join(p, "acts", f)) : [])].filter(existsSync)
    : [p];
  const out = [];
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    const lines = src.split("\n");
    lines.forEach((ln, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(ln)) return; // comments (scaffold notes) are not on screen
      for (const m of ln.matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)) {
        const str = (m[1] ?? m[2] ?? m[3] ?? "").replace(/\$\{[^}]*\}/g, " ");
        if (/^[\w./-]+\.(ts|js|png|jpe?g|mp4|webp|svg)$/.test(str) || /\d(\.\d+)?px\b|rgba?\(|hsla?\(|^#[0-9a-f]{3,8}$/i.test(str)) continue; // paths, fonts, colours
        if (str.trim()) out.push({ file: path.relative(process.cwd(), f), line: i + 1, str });
      }
    });
  }
  return out;
}

function cmdVerify(file) {
  if (!file || !existsSync(file)) die("usage: v4r verify <storyboard.md> [--repo <dir>] [--film <film-folder | scene.ts>] [--lock]");
  const sb = lint(parseStoryboard(file));
  const M = sb.meta;
  // --repo a,b (or `repo:` in the frontmatter): where cited files live; several when facts span repos
  const repos = String(opt("repo", M.repo || "")).split(",").map((x) => x.trim()).filter(Boolean).map((x) => path.resolve(opt("repo") ? process.cwd() : sb.baseDir, x.replace(/^~(?=\/)/, homedir())));
  const repo = repos[0] || process.cwd();
  const roots = [...repos, sb.baseDir, process.cwd()];
  const errs = [], warns = [], ok = [];
  const lock = {};
  const lockFile = path.join(sb.baseDir, `${M.project || path.basename(file, ".md")}.facts.lock.json`);
  const prevLock = existsSync(lockFile) ? JSON.parse(readFileSync(lockFile, "utf8")) : null;
  const registered = [];
  const planned = [];

  for (const a of sb.acts) {
    for (const n of a.numbers) {
      const toks = numTokens(n.value);
      if (/^planned$/i.test(n.source)) { planned.push({ n, toks }); continue; }
      registered.push(...toks);
      if (/^illustr\.?$/i.test(n.source)) { ok.push(`L${n.line} ${n.value} (illustrative)`); continue; }
      const fm = n.source.match(/^(mean|sum|ratio)\((.+)\)$/);
      const w = fm ? derivedWindow(fm[1], fm[2].split(/\s*,\s*/), roots) : sourceWindow(n.source, roots);
      if (w.missing) { errs.push(`L${n.line} source not found: ${n.source}${w.why ? ` (${w.why})` : ` (looked in ${repo})`}`); continue; }
      const pool = numTokens(w.text).map((x) => x.v);
      const miss = toks.filter((x) => !tokenIn(x, pool));
      const where = w.json || w.wholeFile ? w.rel : `${w.rel}:${w.lo}-${w.hi}`;
      if (!toks.length) warns.push(`L${n.line} "${n.value}" has no number to check`);
      else if (miss.length) errs.push(`L${n.line} ${miss.map((x) => x.raw).join(", ")} not found in ${where} — fix the number, cite the right line, or mark it illustr. / planned`);
      else ok.push(`L${n.line} ${n.value}  ✓ ${where}`);
      if (w.ambiguous) warns.push(`L${n.line} ${n.source} exists in ${w.ambiguous.length} repos; used ${path.relative(process.cwd(), w.file)} — prefix the repo folder (e.g. ${path.basename(path.dirname(w.ambiguous[1]))}/${n.source.split(":")[0]})`);
      if (w.wholeFile) warns.push(`L${n.line} ${n.source} has no line; any number in the file matches`);
      lock[n.source] = w.hash;
      if (prevLock && prevLock.sources && prevLock.sources[n.source] && prevLock.sources[n.source] !== w.hash)
        warns.push(`L${n.line} ${n.source} changed since the film was locked — re-check "${n.value}"`);
    }
  }
  // text: and captions count as registered (they come from the storyboard too)
  for (const a of sb.acts) {
    for (const x of a.texts) registered.push(...numTokens(x.text));
    for (const b of a.beats) registered.push(...numTokens(b.caption));
    for (const pn of [...a.pre.panels, ...a.shots.flatMap((s) => s.panels)]) registered.push(...numTokens(pn.desc));
    for (const k of ["headline", "sub"]) for (const sc of [a.pre, ...a.shots]) if (sc[k]) registered.push(...numTokens(sc[k]));
  }

  if (opt("film")) {
    const strs = filmStrings(opt("film"));
    const regPool = registered.map((x) => x.v);
    const seen = new Set();
    for (const s0 of strs) {
      for (const x of numTokens(s0.str)) {
        const pl = planned.find((p) => p.toks.some((y) => significant(y) && y.v === x.v && y.unit === x.unit));
        if (pl) { errs.push(`${s0.file}:${s0.line} shows ${x.raw}, a planned (unmeasured) result: "${pl.n.value}" (storyboard L${pl.n.line})`); continue; }
        if (!significant(x) || tokenIn(x, regPool)) continue;
        const k = `${x.raw}@${s0.file}:${s0.line}`;
        if (seen.has(k)) continue;
        seen.add(k);
        warns.push(`${s0.file}:${s0.line} shows ${x.raw} ("${s0.str.slice(0, 60)}") but no number: line registers it — add a number: with its source, or mark it illustr.`);
      }
    }
  }

  ok.forEach((x) => console.log(`  ${x}`));
  if (errs.length) { console.log(`✗ ${errs.length} unverified number${errs.length > 1 ? "s" : ""}`); errs.forEach((x) => console.log(`✗ ${x}`)); }
  if (warns.length) { console.log(`! ${warns.length} warning${warns.length > 1 ? "s" : ""}`); warns.slice(0, 60).forEach((x) => console.log(`! ${x}`)); }
  if (flag("lock")) {
    if (errs.length) die("✗ not locked: fix the unverified numbers first", 1);
    writeFileSync(lockFile, JSON.stringify({ storyboard: path.resolve(file), repo, repos: roots, film: opt("film") ? path.resolve(opt("film")) : null, lockedAt: new Date().toISOString(), sources: lock }, null, 2) + "\n");
    console.log(`✓ locked ${Object.keys(lock).length} source(s) → ${path.relative(process.cwd(), lockFile)}  (bundle/export warn if they change)`);
  } else if (!errs.length) console.log(`✓ ${ok.length} number(s) verified against ${path.relative(process.cwd(), repo) || "."}`);
  process.exit(errs.length ? 1 : 0);
}

/** bundle/export: warn when a locked fact source changed after the film was verified. */
function checkFactsLock(scenePath) {
  const p = path.resolve(scenePath);
  const dirs = [path.dirname(p), path.dirname(path.dirname(p)), path.join(path.dirname(path.dirname(p)), "v4r-notes"), path.resolve("v4r-notes")];
  for (const d of dirs) {
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).filter((x) => x.endsWith(".facts.lock.json"))) {
      const L = JSON.parse(readFileSync(path.join(d, f), "utf8"));
      if (L.film && !(p === L.film || p.startsWith(L.film + path.sep) || path.dirname(p) === L.film)) continue;
      const changed = Object.entries(L.sources || {}).filter(([src, h]) => {
        const rr = L.repos || [L.repo, path.dirname(L.storyboard)];
        const fm = src.match(/^(mean|sum|ratio)\((.+)\)$/);
        const w = fm ? derivedWindow(fm[1], fm[2].split(/\s*,\s*/), rr) : sourceWindow(src, rr);
        return w.missing || w.hash !== h;
      });
      if (changed.length) console.log(`! facts changed since \`v4r verify --lock\` (${f}): ${changed.map(([s]) => s).join(", ")} — re-run v4r verify`);
      return;
    }
  }
}

// ---------------------------------------------------------------------------
// setup / frames / export
// ---------------------------------------------------------------------------
/** Put a `v4r` command on PATH so every host (Claude Code, Codex, Cursor, Antigravity…) calls the same thing. */
function linkCli() {
  const script = path.join(HERE, "video4repo.mjs");
  const PATHS = (process.env.PATH || "").split(path.delimiter);
  const win = process.platform === "win32";
  const home = homedir();
  const candidates = win
    ? [path.join(process.env.APPDATA || path.join(home, "AppData", "Roaming"), "npm"), path.join(home, ".local", "bin")]
    : [path.join(home, ".local", "bin"), path.join(home, "bin"), "/usr/local/bin", "/opt/homebrew/bin"];
  const onPath = candidates.filter((d) => PATHS.includes(d));
  let target = null;
  for (const d of [...onPath, candidates[win ? 0 : 0]]) {
    try { mkdirSync(d, { recursive: true }); const probe = path.join(d, ".v4r-probe"); writeFileSync(probe, ""); spawnSync(win ? "cmd" : "rm", win ? ["/c", "del", probe] : ["-f", probe]); target = d; break; } catch {}
  }
  if (!target) { console.log(`! could not find a writable bin folder; call: node "${script}" …`); return; }
  if (win) writeFileSync(path.join(target, "v4r.cmd"), `@echo off\r\nnode "${script}" %*\r\n`);
  else { const f = path.join(target, "v4r"); writeFileSync(f, `#!/bin/sh\nexec node "${script}" "$@"\n`); spawnSync("chmod", ["755", f]); }
  writeFileSync(path.join(V4R_HOME, "skill-path"), SKILL_DIR + "\n");
  console.log(`✓ v4r → ${target}${PATHS.includes(target) ? "" : `  (not on PATH yet: add  export PATH="${target}:$PATH"  to your shell profile)`}`);
}

function cmdSetup() {
  mkdirSync(V4R_HOME, { recursive: true });
  if (!flag("link-only")) {
    let have = false;
    for (const base of [SKILL_DIR, V4R_HOME]) {
      try { const req = createRequire(path.join(base, "noop.js")); req.resolve("@napi-rs/canvas"); req.resolve("esbuild"); have = true; break; } catch {}
    }
    if (!have) {
      if (!existsSync(path.join(V4R_HOME, "package.json"))) writeFileSync(path.join(V4R_HOME, "package.json"), '{"name":"v4r-deps","private":true}\n');
      const r = spawnSync("npm", ["i", "--no-audit", "--no-fund", "@napi-rs/canvas@^1.2.1", "esbuild@^0.28.2"], { cwd: V4R_HOME, stdio: "inherit", shell: process.platform === "win32" });
      if (r.status !== 0) die("npm install failed", 1);
    }
    console.log(`✓ render deps ready`);
  }
  if (!flag("no-link")) linkCli();
}

function deps() {
  for (const base of [SKILL_DIR, V4R_HOME, process.cwd()]) {
    try {
      const req = createRequire(path.join(base, "noop.js"));
      const canvas = req("@napi-rs/canvas");
      // scenes may build clip paths with Path2D, which Node has no global for
      if (!globalThis.Path2D && canvas.Path2D) globalThis.Path2D = canvas.Path2D;
      return { canvas, esbuild: req("esbuild") };
    } catch {}
  }
  die(`render deps missing; run once:  node "${path.join(HERE, "video4repo.mjs")}" setup   (also installs the \`v4r\` command)`);
}

/** Where "/x.png"-style asset paths live: --assets, else the nearest public/ above the scene, else the scene dir. */
function assetRoot(scenePath) {
  if (opt("assets")) return path.resolve(opt("assets"));
  let d = path.dirname(path.resolve(scenePath));
  for (let i = 0; i < 8; i++) {
    if (existsSync(path.join(d, "public"))) return path.join(d, "public");
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  return path.dirname(path.resolve(scenePath));
}

async function loadScene(scenePath, esbuild, canvasLib) {
  if (!scenePath || !existsSync(scenePath)) die("scene file not found");
  const dir = mkdtempSync(path.join(tmpdir(), "hook-"));
  const outFile = path.join(dir, "scene.mjs");
  try {
    await esbuild.build({ entryPoints: [path.resolve(scenePath)], bundle: true, format: "esm", platform: "neutral", outfile: outFile, logLevel: "silent" });
  } catch (e) {
    die(`✗ scene does not compile:\n${(e.errors || []).map((x) => `  ${x.location?.file}:${x.location?.line} ${x.text}`).join("\n") || e.message}`, 1);
  }
  const mod = await import(pathToFileURL(outFile).href);
  const film = mod.film || mod;
  for (const k of ["renderFrame", "SCRIPT", "TOTAL_DURATION", "captionAt"]) if (!(k in film)) die(`scene must export ${k} (or a defineFilm() result named film)`);
  film.STAGE = film.STAGE || { w: 1280, h: 760 };
  film.setTheme = film.setTheme || mod.setTheme;
  if (film.preloadAssets && canvasLib) {
    const root = assetRoot(scenePath), sceneDir = path.dirname(path.resolve(scenePath));
    const missing = await film.preloadAssets(async (src) => {
      for (const cand of [path.join(root, src.replace(/^\//, "")), path.resolve(sceneDir, src)])
        if (existsSync(cand)) return canvasLib.loadImage(readFileSync(cand));
      throw new Error("missing");
    });
    if (missing.length) console.log(`! assets not found under ${root}: ${missing.join(", ")} (placeholders drawn; pass --assets <dir>)`);
  }
  return film;
}

/** Wrap fillText so text that leaves the frame or the safe area is reported. */
function instrument(ctx, W, H, sink, t, stage, legib) {
  const orig = ctx.fillText.bind(ctx);
  const scale = Math.min(W / stage.w, H / stage.h);
  const ox = (W - stage.w * scale) / 2, oy = (H - stage.h * scale) / 2;
  const safe = 12 * scale; // tolerate the outer quarter of SAFE
  ctx.fillText = (text, x, y, maxW) => {
    try {
      if (ctx.globalAlpha > 0.05 && String(text).trim()) {
        const w = Math.min(ctx.measureText(text).width, maxW ?? Infinity);
        const px = Number((ctx.font.match(/(\d+(?:\.\d+)?)px/) || [])[1] || 12);
        const al = ctx.textAlign;
        const x0 = al === "center" ? x - w / 2 : al === "right" || al === "end" ? x - w : x;
        const m = ctx.getTransform();
        if (legib && !globalThis.__v4rCameraMove && ctx.globalAlpha > 0.4) {
          const n = String(text).trim().length, lpx = (px * Math.hypot(m.a, m.b)) / scale; // logical px on the stage
          legib.chars += n;
          if (lpx < legib.min) { legib.small += n; if (!legib.ex.includes(text) && legib.ex.length < 3) legib.ex.push(String(text).slice(0, 28)); }
        }
        if (Math.hypot(m.a, m.b) > scale * 1.15 || globalThis.__v4rCameraMove) return orig(text, x, y, maxW); // camera push-in: off-frame text is framing, not a layout bug
        const pts = [[x0, y - px * 0.8], [x0 + w, y - px * 0.8], [x0, y + px * 0.25], [x0 + w, y + px * 0.25]].map(([a, b]) => [m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f]);
        const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
        const out = Math.min(...xs) < ox + safe - 1 || Math.max(...xs) > W - ox - safe + 1 || Math.min(...ys) < oy + safe - 1 || Math.max(...ys) > H - oy - safe + 1;
        if (out) { const k = `text leaves the safe area: "${String(text).slice(0, 48)}"`; if (!sink.has(k)) sink.set(k, t.toFixed(2)); }
      }
    } catch {}
    return orig(text, x, y, maxW);
  };
}

function applyStyle(film, name) {
  const st = WORLDS[name];
  if (!st) die(`unknown world ${name}; one of ${Object.keys(WORLDS).join(", ")}`);
  if (!film.setTheme) die("scene does not export setTheme (re-scaffold or add `export { setTheme }`)");
  film.setTheme({ bg: st.bg, colors: st.colors, fonts: st.fonts });
}

function actLabelAt(film, t) {
  let i = 0;
  film.SCRIPT.forEach((a, k) => { if (t >= a.start) i = k; });
  return film.SCRIPT[i].label;
}

async function cmdFrames(scenePath) {
  guardFrozen(scenePath, false);
  const { canvas: C, esbuild } = deps();
  const film = await loadScene(scenePath, esbuild, C);
  const st = film.STAGE;
  const k0 = Math.min(1280 / st.w, 800 / st.h);
  const W = Number(opt("width", Math.round(st.w * k0))), H = Number(opt("height", Math.round(st.h * k0)));
  const OUT = path.resolve(opt("out", "v4r-frames.png"));
  if (opt("style")) applyStyle(film, opt("style"));
  const PER = Number(opt("per-act", 3));
  const onlyAct = opt("act");
  const SMALLW = Number(opt("small", flag("inline") ? (st.h > st.w ? 270 : 468) : 0));
  const INLINE = SMALLW > 0;
  const { SCRIPT, TOTAL_DURATION } = film;

  let samples = [];
  if (flag("trigger")) {
    const at = film.TRIGGER_AT ?? -1;
    if (at < 0) die("this film has no trigger (TRIGGER_AT < 0)");
    samples = [0.3, 1, 2, 3.5].map((age) => [at + age, age]);
  } else if (opt("times")) samples = opt("times").split(",").map((s) => [Number(s), -1]);
  else
    SCRIPT.forEach((act, i) => {
      if (onlyAct && act.label !== onlyAct) return;
      const end = i + 1 < SCRIPT.length ? SCRIPT[i + 1].start : TOTAL_DURATION;
      const n = onlyAct ? Math.max(PER, 4) : PER;
      for (let k = 0; k < n; k++) samples.push([+(act.start + (end - act.start) * (n === 1 ? 0.5 : 0.1 + (0.82 * k) / (n - 1))).toFixed(2), -1]);
    });
  if (!samples.length) die(`no frames selected (act ${onlyAct} not found?)`);

  const IW = SMALLW, IH = INLINE ? Math.round((SMALLW * st.h) / st.w) : 0, GAP = 16, LAB = 54;
  const rowW = W + (INLINE ? GAP + IW : 0);
  const RH = Math.max(H, IH + 24);
  const sheet = C.createCanvas(rowW + GAP * 2, samples.length * (RH + LAB + GAP) + GAP);
  const s = sheet.getContext("2d");
  s.fillStyle = "#2a2d33";
  s.fillRect(0, 0, sheet.width, sheet.height);
  const problems = new Map();
  // legibility: share of on-screen characters below MINPX logical px (14 px on 1280 ≈ 5 px in a 468 px inline embed)
  const MINPX = Number(opt("min-px", 14)), legibAct = {};

  samples.forEach(([t, age], idx) => {
    const y0 = GAP + idx * (RH + LAB + GAP);
    const big = C.createCanvas(W, H);
    const bctx = big.getContext("2d");
    const act = actLabelAt(film, t);
    if (!legibAct[act]) legibAct[act] = { chars: 0, small: 0, min: MINPX, ex: [] };
    instrument(bctx, W, H, problems, t, st, legibAct[act]);
    globalThis.__v4rSketches = 0;
    try { film.renderFrame(bctx, t, W, H, age); } catch (e) { problems.set(`render threw: ${e.message}`, String(t)); }
    if (globalThis.__v4rSketches) problems.set(`act ${actLabelAt(film, t)}: ${globalThis.__v4rSketches} panel(s) still a sketch — draw the real content + prop`, String(t));
    s.drawImage(big, GAP, y0);
    if (INLINE) {
      const sm = C.createCanvas(IW, IH);
      try { film.renderFrame(sm.getContext("2d"), t, IW, IH, age); } catch {}
      s.drawImage(sm, GAP + W + GAP, y0);
      s.fillStyle = "#9aa3ad";
      s.font = "12px sans-serif";
      s.fillText(`small · ${IW} px wide (inline embed)`, GAP + W + GAP, y0 + IH + 16);
    }
    const cap = film.captionAt(t);
    if (cap.length > CAPTION_MAX) problems.set(`caption ${cap.length} chars > ${CAPTION_MAX}`, String(t));
    s.fillStyle = "#fff";
    s.font = "bold 18px monospace";
    s.fillText(`act ${actLabelAt(film, t)} · t=${t.toFixed(2)}s${age >= 0 ? ` · trigger+${age}s` : ""}`, GAP, y0 + RH + 22);
    s.fillStyle = "#c9d1d9";
    s.font = "16px sans-serif";
    s.fillText(cap, GAP, y0 + RH + 44);
  });

  writeFileSync(OUT, await sheet.encode("png"));
  console.log(`✓ ${OUT}  (${samples.length} frames · film ${TOTAL_DURATION}s · ${SCRIPT.length} acts)`);
  if (problems.size) {
    console.log(`! ${problems.size} layout problem${problems.size > 1 ? "s" : ""}:`);
    [...problems].slice(0, 40).forEach(([k, t]) => console.log(`  first at t=${t}s · ${k}`));
  }
  // legibility per act: reported for --inline (the embed width decides how much small text a frame can carry)
  const rows = Object.entries(legibAct).filter(([, v]) => v.chars);
  if (rows.length) {
    const inlinePx = (MINPX * (INLINE ? SMALLW : 468)) / st.w;
    console.log(`text under ${MINPX} px (≈ ${inlinePx.toFixed(1)} px inline): ` + rows.map(([k, v]) => `${k} ${Math.round((100 * v.small) / v.chars)}%`).join(" · "));
    const LIMIT = Number(opt("max-small", 40));
    const posterLabel = SCRIPT[SCRIPT.length - 1].label; // the poster is a still, read paused / as the cover: reported above, not flagged
    if (INLINE) for (const [k, v] of rows) if (k !== posterLabel && (100 * v.small) / v.chars > LIMIT)
      console.log(`! act ${k}: ${Math.round((100 * v.small) / v.chars)}% of the text is under ${MINPX} px — unreadable inline (e.g. ${v.ex.map((x) => `"${x}"`).join(", ")}); cut it or make it bigger (focus layout)`);
  }
  console.log("Now read the PNG and check it against the quality bar.");
}

async function cmdExport(scenePath) {
  if (scenePath) checkFactsLock(scenePath);
  guardFrozen(scenePath, true);
  if (spawnSync("ffmpeg", ["-version"]).status !== 0) die("ffmpeg not found (macOS: brew install ffmpeg; or export in the cloud workspace)");
  const { canvas: C, esbuild } = deps();
  const film = await loadScene(scenePath, esbuild, C);
  if (opt("style")) applyStyle(film, opt("style"));
  const ev = (n) => n + (n % 2);
  const W = ev(Number(opt("width", film.STAGE.w))), H = ev(Number(opt("height", film.STAGE.h)));
  const FPS = Number(opt("fps", 30));
  const OUT = path.resolve(opt("out", "hook-film.mp4"));
  const CAPS = !flag("no-captions");
  const CAP_H = CAPS ? Math.round(H * 0.08) : 0;
  const TH = H + CAP_H + ((H + CAP_H) % 2);
  const frames = Math.round(film.TOTAL_DURATION * FPS);
  const preset = flag("best") ? "slow" : "veryfast";

  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${TH}`, "-r", String(FPS), "-i", "-",
    "-c:v", "libx264", "-preset", preset, "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT], { stdio: ["pipe", "inherit", "inherit"] });
  const cv = C.createCanvas(W, TH);
  const ctx = cv.getContext("2d");
  const capBg = { light: "#f3ede0", cool: "#eef3f8", dark: "#05070b" };
  const bgOf = () => {
    const d = ctx.getImageData(2, 2, 1, 1).data;
    return (d[0] + d[1] + d[2]) / 3 < 110 ? "dark" : "light";
  };
  const t0 = Date.now();
  for (let f = 0; f < frames; f++) {
    const t = f / FPS;
    ctx.save();
    film.renderFrame(ctx, t, W, H, -1);
    ctx.restore();
    if (CAPS) {
      const tone = bgOf();
      ctx.fillStyle = tone === "dark" ? capBg.dark : capBg.light;
      ctx.fillRect(0, H, W, TH - H);
      ctx.fillStyle = tone === "dark" ? "#c9d1d9" : "#3a3a3a";
      ctx.font = `${Math.round(CAP_H * 0.36)}px sans-serif`;
      ctx.textBaseline = "middle";
      ctx.fillText(`${actLabelAt(film, t)}  ${film.captionAt(t)}`, Math.round(W * 0.03), H + (TH - H) / 2, W * 0.94);
      ctx.fillStyle = tone === "dark" ? "#3dd9eb" : "#111";
      ctx.fillRect(0, H, W * (t / film.TOTAL_DURATION), 2);
      ctx.textBaseline = "alphabetic";
    }
    const buf = Buffer.from(ctx.getImageData(0, 0, W, TH).data.buffer);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (f % (FPS * 5) === 0) process.stdout.write(`\r  ${Math.round((100 * f) / frames)}%`);
  }
  ff.stdin.end();
  const code = await new Promise((r) => ff.on("close", r));
  if (code !== 0) die("ffmpeg failed", 1);
  console.log(`\r✓ ${OUT}  (${film.TOTAL_DURATION}s @ ${FPS}fps, ${W}x${TH}, ${((Date.now() - t0) / 1000).toFixed(1)}s)`);

  if (flag("gif")) {
    const gif = OUT.replace(/\.mp4$/i, "") + ".gif";
    const gw = Number(opt("gif-width", 720));
    const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", OUT, "-vf",
      `fps=12,scale=${gw}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`, gif], { stdio: "inherit" });
    if (r.status === 0) console.log(`✓ ${gif}`);
  }
}



// ---------------------------------------------------------------------------
// motion check: find static-slide stretches and empty frames (`v4r check <scene>`)
// ---------------------------------------------------------------------------
async function cmdMotion(scenePath) {
  guardFrozen(scenePath, false);
  const { canvas: CV, esbuild } = deps();
  const film = await loadScene(scenePath, esbuild, CV);
  const st = film.STAGE;
  const W = 256, H = Math.round((256 * st.h) / st.w);
  const step = Number(opt("step", 0.1));
  const maxStill = Number(opt("max-still", 2.0));
  const thr = Number(opt("motion-threshold", 0.0006)); // mean |Δ| per channel, 0..1
  const minPx = Number(opt("motion-pixels", 6)); // or at least this many clearly changed pixels (small but real motion)
  const cv = CV.createCanvas(W, H);
  const ctx = cv.getContext("2d");
  const { SCRIPT, TOTAL_DURATION } = film;
  const endOf = (i) => (i + 1 < SCRIPT.length ? SCRIPT[i + 1].start : TOTAL_DURATION);
  const actOf = (t) => { let i = 0; SCRIPT.forEach((a, k) => { if (t >= a.start) i = k; }); return i; };

  let prev = null;
  const samples = [];
  for (let t = 0; t < TOTAL_DURATION - 1e-6; t += step) {
    ctx.save();
    try { film.renderFrame(ctx, t, W, H, -1); } catch (e) { die(`✗ render threw at t=${t.toFixed(2)}s: ${e.message}`, 1); }
    ctx.restore();
    const d = ctx.getImageData(0, 0, W, H).data;
    let diff = 0, sum = 0, sum2 = 0, changed = 0;
    for (let i = 0; i < d.length; i += 4) {
      const l = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      sum += l; sum2 += l * l;
      if (prev) {
        const dd = Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]) + Math.abs(d[i + 2] - prev[i + 2]);
        diff += dd;
        if (dd > 36) changed++; // a clearly changed pixel: thin lines growing, a counter ticking
      }
    }
    const n = d.length / 4;
    const std = Math.sqrt(Math.max(0, sum2 / n - (sum / n) ** 2));
    samples.push({ t, act: actOf(t), diff: prev ? diff / (n * 3 * 255) : 1, changed: prev ? changed : n, std });
    prev = new Uint8ClampedArray(d);
  }
  const stds = samples.map((x) => x.std).sort((a, b) => a - b);
  const medStd = stds[Math.floor(stds.length / 2)] || 0;

  const warns = [];
  const summary = [];
  SCRIPT.forEach((a, i) => {
    const xs = samples.filter((x) => x.act === i);
    const last = i === SCRIPT.length - 1;
    // still windows (an act boundary always counts as change)
    let runStart = null;
    const flush = (tEnd) => {
      if (runStart !== null && tEnd - runStart >= maxStill - 1e-6 && !last) // the poster is a deliberate hold
        warns.push(`! act ${a.label} · ${runStart.toFixed(1)}–${tEnd.toFixed(1)} s: nothing moves for ${(tEnd - runStart).toFixed(1)} s (static slide) — add a reveal, a counter, a moving prop or a camera drift`);
      runStart = null;
    };
    for (const x of xs) {
      if (x.diff < thr && x.changed < minPx && x.t > a.start + 1e-6) { if (runStart === null) runStart = x.t - step; }
      else flush(x.t);
    }
    flush(endOf(i));
    // empty frames
    const empty = xs.filter((x) => x.std < medStd * 0.3 && x.t > a.start + 0.35); // ignore the act's own fade-in
    if (empty.length) warns.push(`! act ${a.label} · ${empty[0].t.toFixed(1)} s${empty.length > 1 ? ` (+${empty.length - 1} more)` : ""}: frame looks empty (nothing drawn but the background)`);
    const moving = xs.filter((x) => x.diff >= thr || x.changed >= minPx).length / Math.max(1, xs.length);
    summary.push(`${a.label} ${Math.round(moving * 100)}%`);
  });
  console.log(`motion (share of ${step}s steps with visible change): ${summary.join(" · ")}`);
  if (warns.length) { console.log(`! ${warns.length} warning${warns.length > 1 ? "s" : ""}`); warns.forEach((w) => console.log(w)); }
  else console.log(`✓ no still stretch ≥ ${maxStill} s, no empty frames`);
}

// ---------------------------------------------------------------------------
// styles: a board that shows candidate styles side by side
// ---------------------------------------------------------------------------
/** Palette & type card: what a world looks like before there is any scene. Not a scene. */
function drawWorldCard(ctx, w, title, sub) {
  const c = w.colors, f = w.fonts;
  const g = ctx.createRadialGradient(640, 260, 0, 640, 380, 900);
  g.addColorStop(0, w.bg.inner); g.addColorStop(1, w.bg.outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 760);
  ctx.fillStyle = c.muted; ctx.font = `700 14px ${f.mono}`;
  ctx.fillText("PALETTE & TYPE CARD · NOT A SCENE", 56, 62);
  ctx.fillStyle = c.ink; ctx.font = `700 44px ${f.head}`; ctx.fillText(title, 56, 132, 1168);
  ctx.fillStyle = c.muted; ctx.font = `400 22px ${f.body}`; ctx.fillText(sub, 56, 174, 1168);
  ctx.strokeStyle = c.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(56, 204); ctx.lineTo(1224, 204); ctx.stroke();
  const roles = ["ink", "muted", "rule", "paper", "good", "bad", "accent", "info"];
  roles.forEach((r, i) => {
    const x = 56 + (i % 4) * 296, y = 236 + Math.floor(i / 4) * 150;
    ctx.fillStyle = c[r]; ctx.beginPath(); ctx.roundRect(x, y, 272, 96, 10); ctx.fill();
    ctx.strokeStyle = c.rule; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = c.ink; ctx.font = `700 15px ${f.mono}`; ctx.fillText(r, x, y + 120);
    ctx.fillStyle = c.muted; ctx.font = `400 14px ${f.mono}`; ctx.fillText(c[r], x + 80, y + 120);
  });
  ctx.fillStyle = c.ink; ctx.font = `700 15px ${f.mono}`; ctx.fillText("PROPS", 56, 560);
  ctx.fillStyle = c.muted; ctx.font = `400 19px ${f.body}`;
  const words = String(w.props || "").split(" "); let line = "", y = 596;
  for (const wd of words) { const tst = line ? line + " " + wd : wd; if (ctx.measureText(tst).width > 1168 && line) { ctx.fillText(line, 56, y); y += 28; line = wd; } else line = tst; }
  if (line) ctx.fillText(line, 56, y);
}

/**
 * Worlds board. Three honest modes:
 *   film given        → a real frame of the film, re-themed per world
 *   --storyboard only → act 01 scaffolded from the storyboard (header, panels
 *                       with their described content), re-themed per world
 *   neither           → palette & type cards (explicitly not a scene)
 */
async function cmdStyles(scenePath) {
  let own = useWorlds(opt("worlds") ? path.resolve(opt("worlds")) : null);
  let sb = null;
  if (opt("storyboard")) {
    sb = parseStoryboard(opt("storyboard"));
    if (!own.length && sb.meta.worlds) own = useWorlds(path.resolve(sb.baseDir, sb.meta.worlds));
  }
  const names = (opt("pick") || (own.length ? own : Object.keys(STYLES)).join(",")).split(",").map((x) => x.trim()).filter(Boolean);
  for (const n of names) if (!WORLDS[n]) die(`unknown world ${n}; one of ${Object.keys(WORLDS).join(", ")}`);
  if (!own.length && !flag("list")) console.log("! no worlds file: showing seed palettes. Derive this project's own worlds first (styles.md).");
  for (const n of names) console.log(`${n.padEnd(18)} ${WORLDS[n].label} — ${WORLDS[n].mood}${WORLDS[n].props ? ` · props: ${WORLDS[n].props}` : ""}`);
  if (flag("list")) return;
  const { canvas: CV, esbuild } = deps();

  let film = null, at = Number(opt("at", "-1")), mode = "card";
  if (scenePath) {
    film = await loadScene(scenePath, esbuild, CV);
    mode = `frame of ${path.basename(path.dirname(path.resolve(scenePath)))}/${path.basename(scenePath)}`;
    if (at < 0) { const a = film.SCRIPT[0], end = film.SCRIPT[1]?.start ?? film.TOTAL_DURATION; at = +(a.start + Math.min(end - a.start - 0.3, 4.5)).toFixed(2); }
  } else if (sb) {
    if (sb.issues.some((x) => x.sev === "error")) { report(lint(sb), opt("storyboard")); die("fix the storyboard errors first", 1); }
    const tmp = mkdtempSync(path.join(tmpdir(), "v4r-board-"));
    const r = spawnSync(process.execPath, [path.join(HERE, "video4repo.mjs"), "scaffold", opt("storyboard"), "--out", path.join(tmp, "film")], { encoding: "utf8" });
    if (r.status !== 0) die(`✗ could not scaffold the storyboard:\n${r.stdout}${r.stderr}`, 1);
    film = await loadScene(path.join(tmp, "film", "film.ts"), esbuild, CV);
    const a = sb.acts[0], sh = a.shots[0];
    if (at < 0) at = +Math.min(sh ? sh.b - 0.3 : a.len - 0.3, 5.5).toFixed(2);
    mode = "act 01 scaffolded from the storyboard (panels show their described content; props not drawn yet)";
  }
  const st = film ? film.STAGE : { w: 1280, h: 760 };
  const TW = st.w >= st.h ? 640 : 360, TH = Math.round((TW * st.h) / st.w), GAP = 18, LAB = 46;
  const cols = names.length <= 4 ? Math.min(names.length, 2) || 1 : st.w >= st.h ? 3 : 4;
  const rows = Math.ceil(names.length / cols);
  const board = CV.createCanvas(cols * (TW + GAP) + GAP, rows * (TH + LAB + GAP) + GAP + 30);
  const b = board.getContext("2d");
  b.fillStyle = "#26282c"; b.fillRect(0, 0, board.width, board.height);
  b.fillStyle = "#aab1ba"; b.font = "14px sans-serif"; b.fillText(`worlds board · ${mode}`, GAP, 22);
  const title = sb?.meta.project ? `${sb.meta.project}` : opt("title", "Headline in this world's type");
  const sub = sb?.meta.pitch || "Body text in this world's type, with a real number: 11.1 ms";
  names.forEach((n, i) => {
    const x = GAP + (i % cols) * (TW + GAP), y = 30 + GAP + Math.floor(i / cols) * (TH + LAB + GAP);
    const tile = CV.createCanvas(TW, TH);
    const t = tile.getContext("2d");
    if (film) { applyStyle(film, n); film.renderFrame(t, at, TW, TH, -1); }
    else { t.scale(TW / 1280, TH / 760); drawWorldCard(t, WORLDS[n], title, sub); }
    b.drawImage(tile, x, y);
    b.fillStyle = "#fff"; b.font = "bold 17px sans-serif"; b.fillText(`${String.fromCharCode(65 + i)} · ${WORLDS[n].label}`, x, y + TH + 21, TW);
    b.fillStyle = "#aab1ba"; b.font = "14px sans-serif"; b.fillText(`${WORLDS[n].mood} · props: ${WORLDS[n].props || "-"}`, x, y + TH + 40, TW);
  });
  const OUT = path.resolve(opt("out", "v4r-worlds.png"));
  writeFileSync(OUT, await board.encode("png"));
  console.log(`✓ ${OUT} (${mode})`);
}

// ---------------------------------------------------------------------------
// bundle: one self-contained HTML player (works on any site, as a page or iframe)
// ---------------------------------------------------------------------------
async function cmdBundle(scenePath) {
  if (scenePath) { guardFrozen(scenePath, true); checkFactsLock(scenePath); }
  const { esbuild } = deps();
  if (!scenePath || !existsSync(scenePath)) die("usage: v4r bundle <scene.ts> --out film.html [--inline-assets] [--trigger-label x]");
  const OUT = path.resolve(opt("out", path.basename(scenePath).replace(/\.tsx?$/, "") + ".html"));
  const r = await esbuild.build({ entryPoints: [path.resolve(scenePath)], bundle: true, format: "iife", globalName: "V4R", platform: "browser", minify: true, write: false, logLevel: "silent" }).catch((e) => die(`✗ scene does not compile: ${e.message}`, 1));
  const js = r.outputFiles[0].text;
  let assetsJs = "";
  if (flag("inline-assets")) {
    const sdir = path.dirname(path.resolve(scenePath));
    const files = [scenePath, path.join(sdir, "theme.ts"), ...(existsSync(path.join(sdir, "acts")) ? readdirSync(path.join(sdir, "acts")).filter((f) => f.endsWith(".ts")).map((f) => path.join(sdir, "acts", f)) : [])].filter(existsSync);
    const src = files.map((f) => readFileSync(f, "utf8")).join("\n");
    const root = assetRoot(scenePath);
    const map = {};
    for (const m of src.matchAll(/asset\(\s*["']([^"']+)["']\s*\)/g)) {
      const f = [path.join(root, m[1].replace(/^\//, "")), path.resolve(path.dirname(scenePath), m[1])].find(existsSync);
      if (!f) { console.log(`! asset not found: ${m[1]}`); continue; }
      const ext = path.extname(f).slice(1).toLowerCase().replace("jpg", "jpeg");
      map[m[1]] = `data:image/${ext === "svg" ? "svg+xml" : ext};base64,${readFileSync(f).toString("base64")}`;
    }
    assetsJs = `window.__V4R_ASSETS=${JSON.stringify(map)};`;
  }
  const title = opt("title", path.basename(scenePath).replace(/-scene\.tsx?$|\.tsx?$/, ""));
  const trig = opt("trigger-label", "trigger");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
:root{--bg:#fff;--fg:#111;--mut:#777;--line:rgba(127,127,127,.35)}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.45 ui-monospace,Menlo,monospace}
.v4r{max-width:1100px;margin:0 auto;padding:16px}
.frame{position:relative;width:100%;border:1px solid var(--line);border-radius:8px;overflow:hidden}
.frame canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.bar{position:absolute;left:0;bottom:0;height:2px;background:var(--fg);opacity:.7;width:0}
.cap{margin:10px 2px 6px;min-height:1.45em}.cap b{color:var(--mut);margin-right:8px;font-weight:600}
.ctl{display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between}.ctl div{display:flex;gap:6px;flex-wrap:wrap}
button{font:inherit;color:inherit;background:none;border:1px solid var(--line);border-radius:5px;padding:3px 9px;cursor:pointer}
button.on{background:var(--fg);color:var(--bg)}button.acc{border-color:currentColor}button[hidden]{display:none}
</style></head><body>
<div class="v4r"><div class="frame" id="f"><canvas id="c" aria-label="${title} film"></canvas><div class="bar" id="p"></div></div>
<p class="cap" id="cap"></p>
<div class="ctl"><div id="acts"></div><div><button class="acc" id="trig" hidden>${trig}</button><button id="pp">pause</button><button id="rp">replay</button><button id="fs">fullscreen</button></div></div></div>
<script>${assetsJs}${js}</script>
<script>
(function(){
  var F=V4R.film||V4R, S=F.STAGE||{w:1280,h:760}, f=document.getElementById('f'), cv=document.getElementById('c');
  f.style.aspectRatio=S.w+' / '+S.h;
  var acts=document.getElementById('acts'), cap=document.getElementById('cap'), bar=document.getElementById('p'), cur=-1, btns=[];
  F.SCRIPT.forEach(function(a,i){var b=document.createElement('button');b.textContent=a.label;b.onclick=function(){ctrl.setAct(i)};acts.appendChild(b);btns.push(b)});
  var trigAct=F.TRIGGER_AT>=0?(function(){var k=0;F.SCRIPT.forEach(function(a,i){if(F.TRIGGER_AT>=a.start)k=i});return k})():-1;
  var tb=document.getElementById('trig');
  var ctrl=F.createScene(cv,{onActChange:function(i){cur=i;btns.forEach(function(b,k){b.className=k===i?'on':''});tb.hidden=i!==trigAct},
    onFrame:function(fr){bar.style.width=(fr.progress*100).toFixed(2)+'%';var t='<b>'+F.SCRIPT[fr.act].label+'</b>'+fr.caption.replace(/</g,'&lt;');if(cap.innerHTML!==t)cap.innerHTML=t}});
  if(!ctrl){cap.textContent='canvas unavailable';return}
  requestAnimationFrame(function(){try{var d=cv.getContext('2d').getImageData(3,3,1,1).data,l=(d[0]+d[1]+d[2])/3;var r=document.documentElement.style;
    r.setProperty('--bg','rgb('+d[0]+','+d[1]+','+d[2]+')');r.setProperty('--fg',l<110?'#e9edf2':'#16181c');r.setProperty('--mut',l<110?'#8a96a3':'#7a7a7a')}catch(e){}});
  var playing=!matchMedia('(prefers-reduced-motion: reduce)').matches, vis=true, pp=document.getElementById('pp');
  function sync(){ctrl.setPlaying(playing&&vis);pp.textContent=playing?'pause':'play'}
  pp.onclick=function(){playing=!playing;sync()};
  document.getElementById('rp').onclick=function(){playing=true;ctrl.replay();sync()};
  tb.onclick=function(){playing=true;ctrl.trigger();sync()};
  document.getElementById('fs').onclick=function(){(f.requestFullscreen||f.webkitRequestFullscreen||function(){}).call(f)};
  new IntersectionObserver(function(e){vis=e[0].isIntersecting;sync()}).observe(f);
  sync();
})();
</script></body></html>
`;
  writeFileSync(OUT, html);
  console.log(`✓ ${OUT} (${(html.length / 1024).toFixed(0)} KB, self-contained${flag("inline-assets") ? ", assets inlined" : ""})`);
}

// ---------------------------------------------------------------------------
VALUED = new Set(["--repo", "--film", "--out", "--per-act", "--times", "--width", "--height", "--act", "--fps", "--gif-width", "--pick", "--worlds", "--storyboard", "--title", "--at", "--only", "--step", "--max-still", "--motion-threshold", "--motion-pixels", "--min-px", "--max-small", "--style", "--small", "--assets", "--site", "--trigger-label"]);
const target = rest.find((a, i) => !a.startsWith("--") && !(i > 0 && VALUED.has(rest[i - 1])));
switch (cmd) {
  case "check": if (target && !/\.md$/i.test(target)) await cmdMotion(resolveScene(target)); else cmdCheck(target); break;
  case "freeze": cmdFreeze(target, "freeze"); break;
  case "thaw": cmdFreeze(target, "thaw"); break;
  case "restore": cmdFreeze(target, "restore"); break;
  case "table": cmdTable(target); break;
  case "verify": cmdVerify(target); break;
  case "scaffold": cmdScaffold(target); break;
  case "setup": cmdSetup(); break;
  case "frames": await cmdFrames(resolveScene(target)); break;
  case "export": await cmdExport(resolveScene(target)); break;
  case "styles": await cmdStyles(resolveScene(target)); break;
  case "bundle": await cmdBundle(resolveScene(target)); break;
  default:
    console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(2, 19).map((l) => l.replace(/^ \* ?/, "")).join("\n"));
    process.exit(cmd ? 2 : 0);
}
