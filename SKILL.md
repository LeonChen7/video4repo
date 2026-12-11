---
name: video4repo
argument-hint: "[<repo path or URL> | redo <scene.ts> | qa <scene.ts> | export <scene.ts>]"
description: >-
  Turns any repo into a short interactive film that introduces the project (4–6 acts, ~36–65 s):
  story first, physical metaphors a non-expert gets with the sound off, real UI where there is one.
  Proactively proposes story angles, three worlds derived from the project (rendered as a board) and screenshots; the bundled CLI lints the
  storyboard, scaffolds a 2D-canvas scene, renders QA frames and exports HTML / MP4 / GIF. Use when
  asked to introduce, showcase, pitch or make a video / demo / trailer / hook for a project or repo.
---

# video4repo

A video4repo film introduces one project to two viewers at once: a
**curious non-expert**, who gets the story from the pictures alone, and an
**expert reviewer**, who finds a real mechanism and a real number in every
caption. It is a trailer, not a README.

Three things decide quality, in this order:

1. **Story.** A one-sentence logline (pain → move → twist → payoff) agreed
   before anything is drawn. → `references/story.md`
2. **Physical intuition.** Every act is an object doing the mechanism (a
   sieve, a shield, a scale, a ripple), readable with captions muted. This
   is the most important visual rule. → `references/physical-intuition.md`
3. **Finish at the bar.** Dense frames with real content in the shared frame
   grammar, time to read, camera moves between shots, a style that fits.
   → `references/frame-anatomy.md`, `references/quality-bar.md`, `references/styles.md`

## The bar

`examples/films/` holds the three reference films (reelzero — product,
telegraph-rl — research/RL, panflow — data infra): full source and a contact
sheet each (`*-sheet.jpg`, 3 frames per act). **Open the three sheets before
the first storyboard of a session.** Every film you make should hold up next
to them. `examples/films/v1/` keeps their first, denser versions as a prop
library; take pacing from the current ones (one focal action per beat). Each
reference file exports the v4r film contract (`export const film`), so
`v4r frames / check / bundle examples/films/<x>-scene.ts` work on them: run
your own film through the same checks and compare. `references/technique-index.md` maps each technique (a sluice that
filters, a gold pan, a punched tape that collapses, a rate-limit barrier, a
real app rebuilt in canvas…) to the exact line range to read and adapt.

## How to work: proactive

Do the work first, then ask once, with things to look at:
- Never ask "what style do you want?" — derive three worlds from the project
  itself, render them as a board and recommend one. Never reuse a preset or
  another film's world as-is.
- Never ask "do you have screenshots?" — search the repo and, if it's cheap,
  run the app and capture it; ask only with a specific shot list. For
  projects without a UI, don't start anything at all (intake path B).
- Never ask "what should the video say?" — write two story angles from the
  facts and recommend one.
- Send drafts early (the worlds board, then act 01's frames) so the user can
  redirect before the whole film is built.

Reply in the user's language; keep on-screen text in the language of the place
the film will live (English by default).

## 0. Arguments

`$ARGUMENTS`
- a repo path / URL / project name → new film, the whole workflow (§2)
- `redo <scene.ts>` → rework: reverse-write the storyboard from the scene, re-run §2.2–2.8 for what changes
- `qa <scene.ts>` → §2.7 only, report what's wrong
- `export <scene.ts>` → `v4r bundle` + `v4r export` and deliver

## 1. The CLI

`scripts/video4repo.mjs`, Node 20+. Resolve it **once per session**, first hit wins:

1. `command -v v4r` → just call `v4r …` (works on every host once set up).
2. Claude Code: `node "${CLAUDE_SKILL_DIR}/scripts/video4repo.mjs"` (the variable is already replaced).
3. Other hosts (Codex, Cursor, Antigravity, the Claude app): the directory holding this
   SKILL.md; if you don't know it, one command finds it:
   `find ~ -maxdepth 7 -path '*video4repo/scripts/video4repo.mjs' -not -path '*/node_modules/*' 2>/dev/null | head -1`
4. `npx -y video4repo …` if the package is published.

Then run `<that> setup` once: it installs the render deps and puts a `v4r`
command on PATH (`~/.local/bin`, or `%APPDATA%\npm` on Windows), so from then
on every host, every session, is just `v4r …` — no path substitution. If PATH
doesn't persist in a sandbox, keep using the absolute path from step 2–3;
each shell call is fresh, so don't rely on shell variables between calls.

| Command | Does |
|---|---|
| `v4r check <sb.md>` | lint the storyboard: every error has `L<line>` + a correct example |
| `v4r check <film-folder>` | motion check: renders the film every 0.1 s and flags still stretches ≥ 2 s (static slides) and empty frames, per act |
| `v4r table <sb.md>` | the review table for the user (story, what you see, props, numbers, captions) |
| `v4r verify <sb.md> --repo <dir>[,<dir>] --film <film> [--lock]` | every on-screen number found in the line it cites; unregistered numbers in the film warn; `planned` results on screen fail; `--lock` makes `bundle`/`export` warn when a cited source changes |
| `v4r styles --worlds <file>` · `--storyboard <sb.md>` · `<film> --worlds <file>` | board of **this project's own worlds**, always from the project itself: palette & type cards (before a storyboard) · act 01 scaffolded from the storyboard · a real frame of the film. `--list` prints the seed palettes |
| `v4r scaffold <sb.md> --out <dir>/<id>` | film folder: `film.ts` (generated dispatcher: timings, captions, trigger — rewritten every run) · `theme.ts` (stage, style, screenshots — created once) · `acts/actNN.ts` (one file per act, laid out with the frame grammar — **never overwritten**; `--only 03 --force` regenerates one, keeping `.bak`) · its own `hook-engine.ts` |
| `v4r freeze <film-folder> 01,02` · `thaw` · `restore` | lock accepted acts: read-only + `// @v4r-frozen` marker line + content hash + snapshot. `check`/`frames` warn and `bundle`/`export` refuse if a frozen act changed; `restore` puts the accepted version back; `freeze` with no list shows status |
| `v4r frames <film-folder> [--act 03 \| --times 1,4.5 \| --per-act 3] [--inline] [--trigger]` | contact-sheet PNG + automatic checks (text outside the safe area, long captions, render errors, missing assets; with `--inline`, the share of text under 14 px per act) |
| `v4r bundle <film-folder> --out <id>.html [--inline-assets] [--trigger-label x]` | one self-contained HTML player for any site / iframe |
| `v4r export <film-folder> --out <id>.mp4 [--gif] [--no-captions]` | MP4 with captions burned in, optional README GIF (needs ffmpeg) |
| `v4r setup` | once: render deps (`@napi-rs/canvas`, `esbuild` → `~/.cache/video4repo`) + the `v4r` command on PATH (`--no-link` to skip) |

Rendering is headless (the scene's `renderFrame` is pure). If the user's
machine lacks Node deps or ffmpeg, stage the scene, `hook-engine.ts` and its
screenshots into a cloud workspace, render there and bring results back.

Reading output: `✗` errors → fix every flagged line with your edit tool (not a
rewrite), re-run. `!` warnings → fix, or tell the user why not. `✓` → for
`frames`/`styles`, open the PNG and look; a clean run is not a good film.

## 2. Workflow

Keep a task list. Stop at each bar.

1. **Intake** (`references/intake.md`). Facts with `path:line`, one demo datum,
   outsider traps. Then classify the visuals path in under two minutes:
   - **A · UI** (app, site, dashboard): repo screenshots first; run the app
     only if it is one documented command with no external services, one
     try, 5-minute cap; else a shot list.
   - **B · no UI** (algorithm, library, CLI, backend, training/data pipeline):
     **start nothing, install nothing.** Take logs and CLI output, benchmark
     and eval tables, test output, diffs and the architecture topology from
     the repo files; set `ui: none` in the storyboard.
   Never edit the project. Bar: notes file written; visual sources listed.
2. **Story** (`references/story.md`). Write the logline and two alternative
   angles (different spine or hero). Bar: each angle fits in one sentence and
   has a twist.
3. **Worlds** (`references/styles.md`). Derive three worlds for *this*
   project: list its nouns and verbs, find three physical places where those
   verbs are visible, take each palette from that place's real materials,
   list the props each place offers. For a product, one world is its own UI.
   Write `v4r-notes/<id>.worlds.json` (seeds in `assets/styles.json` are only
   starting palettes), render `v4r styles --worlds v4r-notes/<id>.worlds.json --out v4r-notes/<id>-worlds.png`
   (palette & type cards), look at it, send it. Never preview a world with
   another project's scene: once the storyboard exists re-render with
   `--storyboard`, once act 01 exists with the film itself.
4. **One decision card.** One AskUserQuestion call, recommended option first:
   story angle · world (A/B/C) · length and stage (`wide` site/README,
   `square` feed, `tall` reels) · the trigger verb (one button that replays the
   most dramatic moment) · plus the screenshot shot list if any UI is missing.
   Skip what the user already decided. If no one answers, take the
   recommendations and say so.
5. **Storyboard** (`references/storyboard-format.md`). Write
   `v4r-notes/<id>.storyboard.md`. For every act, design the metaphor with
   `physical-intuition.md` and write its `see:` line first; then per shot the
   frame: hook `headline`, `sub`, and `layout: focus` with one hero object
   for inline embeds, or `status` states, panels and `takeaway` for
   full-width players (`frame-anatomy.md`). Model it on the example
   storyboard, which describes the shipped telegraph-rl film. Every number
   cites its source line; results not measured yet are `planned`.
   Run `v4r check` and `v4r verify` until clean. Then the checks a linter can't do: would the
   `see:` line be true of the picture? Is any example an outsider trap? Show
   `v4r table` and wait for a yes. No scene code before it.
6. **Build.** `v4r scaffold --out <site>/…/scenes/<id>` makes the film folder
   and lays out every frame (focus: headline, sub and one hero rect, with an
   `appWindow` hint; panel layouts: header band, status pill, panels with ghost
   reveals, footer; plus shot transitions and the poster); every panel starts as a
   `sketch()` showing its storyboard description. **One act = one file**
   (`acts/actNN.ts`): open and edit only the act you are working on; never
   touch `film.ts` by hand (timing changes go through the storyboard +
   scaffold); once the user accepts an act, `v4r freeze` it. Fill act 01
   first: for each panel find the closest technique in `technique-index.md`,
   read those lines in `examples/films/`, and replace each `sketch()` with the real content and the
   prop at that density (props: `gauge ring toggle clock gear pin badge barRow
   heroNumber stamp cursor drawCover terminal`). Render
   `v4r frames <film-folder> --act 01 --inline` and run `v4r check <film-folder>`,
   put the frames next to the matching original sheet, fix until they hold
   up, and **send act 01's frames as an early draft**. Then the other acts,
   one file at a time.
   Compact pattern reference: `examples/style-sample-scene.ts`.
7. **QA.** `v4r check <film-folder>` (motion: no static stretch ≥ 2 s, no
   empty frame); `v4r verify <sb.md> --film <film-folder> --lock` (numbers);
   `v4r frames <film-folder> --per-act 3 --inline` (and
   `--trigger`), viewed beside an original sheet; then the checklist at the
   end of `quality-bar.md`, starting with the mute test. Run the motion check
   after every act too, not only at the end.
   Fix and re-render.
8. **Deliver** (`references/embedding.md`). Always `v4r bundle` the HTML player.
   Embed in the user's site if they have one (run its typecheck/build), and
   `v4r export` MP4/GIF when the film is for README or social posts. Don't git
   commit unless asked.

## 3. After feedback

- Map each complaint to the rule it breaks ("can't tell it's gold panning" →
  physical intuition; "too fast" → reading time; "feels like a README" → story
  rule 1), then fix **every act that breaks the same rule**, not only the one named.
- Timing changes go through the storyboard: edit it, `v4r check`, re-run
  `v4r scaffold` (rewrites only `film.ts`; your act files stay). If an act's
  shots changed a lot, `--only NN --force` gives a fresh layout (old file kept
  as `.bak`) — port your drawing over instead of rewriting from memory.
- Edit only the act files the feedback is about. A file starting with
  `// @v4r-frozen` was accepted by the user: don't open it for writing, even
  if your tool could; ask, then `v4r thaw <film> NN`. If a frozen act was
  changed by accident, `v4r restore <film> NN`.
- Re-render the changed acts with `--act`, look, then reply.

## 4. Reply

2–5 lines: what the film now shows (one line per changed act at most), the
frames or worlds board image, the HTML/MP4 path, and anything you could not
run. Report what you rendered and ran, never "checked by hand". No pasted code.

## 5. Never

- Edit the source project, or commit, without being asked.
- Put a number on screen that isn't in the notes, unless it says illustrative.
- Open with a title card, use a card/table as a "metaphor", leave a panel empty, or ship an act you haven't looked at.
