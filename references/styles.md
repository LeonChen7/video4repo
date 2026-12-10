# Styles

Style is chosen **after** the story and **by looking**: render a board, don't
describe styles in words. A style = palette + type + a family of props + a
light/dark tone. Presets live in `assets/styles.json`:

| id | label | tone | fits |
|---|---|---|---|
| letterpress | Letterpress office | light | text / NLP / research with a message or document theme |
| glacier | Glacial blueprint | cool | data, infra, observability, pipelines |
| product-dark | Product night | dark | finished apps with a real UI |
| editorial | Editorial mono | light | minimal personal sites, libraries, algorithms |
| riso | Risograph zine | light | consumer / community apps, side projects |
| chalk | Chalkboard lecture | dark | ML / RL / math-heavy research, optimization |
| lab | Clean lab bench | light | experiments, benchmarks, evaluation, science |
| arcade | Arcade cabinet | dark | games, agents in environments, devtools, CLIs |

## Proposing styles (proactive)

1. Shortlist 3 presets whose `fits` match the project (`v4r styles --list`
   prints moods and fits). For a product with a real UI, one option is
   always `product-dark` or the app's own palette.
2. Optionally add one `custom` world derived from the project's subject
   (see "custom worlds" below) and describe it in one line.
3. Render the board (a dense sample frame in each style):
   `v4r styles --pick glacier,editorial,chalk --out v4r-notes/<id>-styles.png`
   and send the image before the decision card.
4. After act 01 exists, you can re-render the board from the **real frame**:
   `v4r styles <scene.ts> --pick <chosen>,<runner-up> --at <t>` to confirm.
5. Different films on the same page must use different styles.

## Custom worlds

When no preset fits, derive one from the project's nouns and verbs:
1. List them (telegram, budget, compress; trace, filter, lake, drift).
2. Find a physical domain where those verbs are visible (telegraph office,
   river and gold panning, iceberg cross-section, post office sorting, railway
   yard, kitchen pass, observatory, newsroom, cartography, weather station).
3. Set `style: custom` + `world: <one line>` in the storyboard, then in the
   scene call `setTheme({...})` with role-named colours (ink, muted, rule,
   paper, good, bad, accent, info) and fonts (head, body, mono).

## Palette rules

- Colours are named by role; the same role keeps the same colour in every act.
- One accent carries "the thing to watch"; red only for failure / guard.
- Light worlds: ink ≥ 7:1 contrast on paper. Dark worlds: lift surfaces off
  pure black (#0b0f14–#121821); signal colours ≥ 4.5:1.

## Exemplars (the three original films)

### reelzero — finished product · dark product UI + X-ray
- Frame `#05070b`, dark. App surfaces `#000` / `#121212`. Signal colours by
  semantics: cyan `#3dd9eb` sync path, amber `#ffb020` async, red `#ff4d4f`
  guard, violet `#a78bfa` storage.
- Act props: real vertical feed with a real mp4 → X-ray toggle zoom; heart tap
  with an 11.1 ms chip and a beam through gateway → rpc → Redis; Kafka
  partition conveyor + live leaderboard overtaking + 5 s countdown ring that
  flushes a batch to MySQL; radial fan-out ripple into follower inboxes;
  300-request burst bouncing off a 429 shield + one service going red while
  the rest stay green; weighted score bars racing to a top pick → poster.
- Trigger: `burst 300` (act 04).

### telegraph-rl — research/RL · sunlit letterpress telegraph office
- Light frame `#f4ecdc`; paper gradient `#f7f1e3 → #eae0cb`. Ink `#1e1914`,
  sepia `#625341`, rule `#cbbda4`, red `#b83726`, green `#1b6b58`, brass
  `#a9721b`, cobalt `#26538d`. Georgia headlines, typewriter mono, system sans body.
- Act props: pinned newspaper clipping + brass Morse key + 12-box telegram
  form with a VOID stamp; sealed exam sheet (closed-book quiz scoring) + GRPO
  sorting board with four slips around a brass mean line; punched teletype
  tape whose spaces collapse (reward hacking) + a brass 16-char ruler
  (glue_guard); strict-vs-lenient ledger + graph-paper trend (metric bias);
  letterpress poster.
- Trigger: `glue_guard` (act 03).

### panflow — data infra (in progress) · arctic observatory & gold panning
- Light-cool frame `#eef3f8`. Navy `#102438`, slate `#4b6178`, rule `#c9d6e3`,
  ice `#0c718c`, emerald `#167c5a`, gold `#c97b10`, red `#c7342b`, indigo `#3d52c7`.
- Act props: sea-level cross-section — calm `200 OK` above, iceberg with a
  cracking trace tree and a token meter below; river sluice with filter screens,
  dedupe magnet, quarantine bin and a 5 % breaker gauge; prompt diff sheets →
  seismograph spike → push-in to a midnight clock where an anchor + chain pins
  a cross-midnight session to v1; gold pan with riffles separating nuggets
  (good retry pairs) from sand → gold ingot → training station; lone laptop vs
  gear-driven 4-worker cluster sharing one vault; file drawers where only 4 of
  14 slide out for the scan; minimal badge poster with "in progress".
- Trigger: `chaos drill` (act 02).

