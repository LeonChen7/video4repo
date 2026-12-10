#!/usr/bin/env node
// Rebuild the demo players: bundles examples/films/*.ts into docs/films/*.js (IIFE).
// Usage (from the repo root): node docs/build.mjs   — needs esbuild (v4r setup installs it).
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir, homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let esbuild;
for (const base of [ROOT, path.join(homedir(), ".cache", "video4repo"), process.cwd()]) {
  try { esbuild = createRequire(path.join(base, "noop.js"))("esbuild"); break; } catch {}
}
if (!esbuild) { console.error("esbuild not found: run `v4r setup` or `npm i esbuild`"); process.exit(1); }

const FILMS = [
  ["telegraph-rl", "telegraph-rl-scene.ts"],
  ["panflow", "panflow-scene.ts"],
  ["reelzero", "reelzero-scene.ts"],
];
const tmp = mkdtempSync(path.join(tmpdir(), "v4r-site-"));
mkdirSync(path.join(ROOT, "docs", "films"), { recursive: true });
for (const [id, file] of FILMS) {
  // site-relative asset paths (works on github.io/<repo>/ and from file://)
  const src = readFileSync(path.join(ROOT, "examples", "films", file), "utf8").replaceAll('"/videos/', '"videos/');
  const entry = path.join(tmp, file);
  writeFileSync(entry, src);
  await esbuild.build({
    entryPoints: [entry], bundle: true, format: "iife", globalName: "FILM_" + id.replace(/-/g, "_"),
    platform: "browser", minify: true, target: "es2019", outfile: path.join(ROOT, "docs", "films", id + ".js"), logLevel: "warning",
  });
  console.log("✓ docs/films/" + id + ".js");
}
