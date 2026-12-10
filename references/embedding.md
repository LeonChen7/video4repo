# Embedding and exporting

Every film is one scene file + `hook-engine.ts` (no runtime deps). Pick the
delivery that fits where the film will live; you can do several.

| Where | How |
|---|---|
| Any website, GitHub Pages, Notion embed, iframe | `v4r bundle <film-folder> --out <id>.html --inline-assets` → one self-contained HTML player (act buttons, play/pause, replay, fullscreen, the trigger button, captions, reduced-motion, pauses off-screen) |
| A React / Vue / Svelte site | import the scene and drive `createScene()` (below) |
| README | `v4r export <film-folder> --out <id>.mp4 --gif` → GIF (720 px, 12 fps); or link the HTML |
| X / LinkedIn / slides | `v4r export` MP4 with captions burned in. Landscape posts: `stage: wide`; feeds: `square`; reels/shorts: `tall` (choose the stage in the storyboard before building) |

Always deliver the bundle HTML too: it is the easiest way for the user to
watch the film, and it works offline.

## Framework embed

```ts
const { createScene } = await import("./scenes/<id>/film"); // lazy: load on open/scroll
const ctrl = createScene(canvas, {
  onActChange: (i) => setAct(i),
  onFrame: ({ progress, caption }) => { bar.style.width = `${progress * 100}%`; setCaption(caption); },
});
// ctrl.setAct(i) · ctrl.setPlaying(b) · ctrl.replay() · ctrl.trigger() · ctrl.dispose() on unmount
```

- Size the canvas's parent with `aspect-ratio: <STAGE.w> / <STAGE.h>`; the
  engine fits a ResizeObserver and handles devicePixelRatio.
- Start paused under `prefers-reduced-motion`; pause when off-screen.
- Show the caption line (mono, one line) and act buttons under the frame,
  plus the trigger button only during its act.
- Keep the host page's own style around the frame; don't add heavy deps.
- Keep the whole film folder in the site repo, including `.v4r/` (frozen
  snapshots and hashes), so a freeze survives clones and other machines.
- Each film folder carries its own `hook-engine.ts` (theme and stage are
  module state), so two films on one page never fight over colours.
- Screenshot assets are fetched by their path (`/v4r/<id>/feed.png`), so put
  them in the site's public folder.

### Worked example: a React Router portfolio (leonchen7.github.io)

Current wiring (Dec 2026):
- `app/content/projects.json` — `{ name, href, status?, meta, description, preview? }`
- `app/routes/projects.tsx` — `[+] preview` fold toggle per project; one open at a time
- `app/components/ProjectPreview.tsx` — `PREVIEW_CONFIG[id] = { bg, frameTone?, acts[] }`,
  caption line, act buttons, play/pause/replay/expand, lightbox, accent buttons
- `app/components/ProjectSceneCanvas.tsx` — `PreviewId` union, lazy `import()`
  per id, forwards `setAct / setPlaying / replay / trigger*`
- `app/vendor/project-scenes/*.ts` — one scene per project
- `app/styles/global.css` — `.preview__frame` is 16:10 inline (~468 px wide),
  16:9 in the lightbox; `--light` / `--cool` frame tones
- `public/videos/` — small local mp4s used inside scenes

The three shipped scenes predate `hook-engine.ts` and expose per-project
trigger names (`triggerGlueGuard`, `triggerBurst`, `triggerChaos`). New
scenes made with `scaffold` expose a generic `trigger()`.

### Adding a new film

1. `video4repo.mjs scaffold <sb.md> --out app/vendor/project-scenes/<id>-scene.ts`
   (copies `hook-engine.ts` there the first time).
2. `ProjectSceneCanvas.tsx`:
   - add `"<id>"` to `PreviewId`; add the engine's `SceneController` to the controller union;
   - add a branch that does `const { createScene } = await import("../vendor/project-scenes/<id>/film")`
     (path `../vendor/project-scenes/<id>/film`) and passes the same
     `onActChange` / `onFrame` callbacks as the other branches;
   - for the trigger: on the first new film, replace the per-project
     `glueGuardSeq / burstSeq / chaosSeq` props with one `triggerSeq` and call
     `"trigger" in ctrl ? ctrl.trigger() : <legacy per-id call>`.
3. `ProjectPreview.tsx`: paste the `PREVIEW_CONFIG` entry that `scaffold --site leon`
   printed. With the `triggerSeq` refactor, render the accent button from
   `config.trigger` (`{ label, act }`) instead of per-id `if`s.
4. `projects.json`: add `"preview": "<id>"`, `"status"` if unfinished, and a
   `meta` of ≤ 5 technologies (e.g. `"Kafka, Iceberg, DuckDB, dbt, Spark"`).
5. Assets: a scene video goes to `public/videos/<id>-demo.mp4` (≤ 3 MB,
   9:16 or 16:9, muted). Copy one from the project repo; the user's Mac has no
   ffmpeg, so cut/compress clips in the cloud workspace and commit them back.
6. `npm run typecheck && npm run build`, then `npm run dev` → `/projects`.
7. Do not commit. Show the result and wait for the user.

Keep the page's minimal look: the fold toggle, a thin progress line, the mono
caption line under the frame and text-only buttons. Nothing autoplays until the
fold opens; `prefers-reduced-motion` starts paused.

