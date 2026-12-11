# Frame anatomy

There are two frame grammars. Pick per act with `layout:`.

- **Focus frame** (`layout: focus`): one headline, one line of specifics, one
  hero object. Default for films embedded inline (a site card, a README GIF):
  at 468 px wide, 14 logical px is already ~5 px, so a panel grid of 11–13 px
  labels is unreadable. The three v2 reference films use it.
- **Panel frame** (every other layout): header band, status pill, 1–4 labelled
  panels, footer. For full-width players and explainers watched at full size.
  The v1 films (`examples/films/v1/`) use it.

The scaffold lays out either; your job is to fill it. Numbers are logical px
on the wide stage (1280 × 760).

## Focus frame

```
 48                                                                1232
 ┌──────────────────────────────────────────────────────────────────┐
 │ Say it in 12 words, or get paid nothing        (head 34, ink)        y 76
 │ A 0.6B clerk writes the telegram; a 1.7B reader answers (body 17)    y 112
 │ ┌─ hero object, from y 140 to the safe edge (no footer) ─────────┐
 │ │  ONE big shape doing the mechanism: a meter draining, a gate   │
 │ │  dropping, an iceberg's hidden half lighting up, a pan of      │
 │ │  gravel washing out. Labels ≥ 14 px, values ≥ 20 px.           │
 │ │  Imagined product UI goes in appWindow(ctx, r, "title").       │
 │ └────────────────────────────────────────────────────────────────┘
 └──────────────────────────────────────────────────────────────────┘
```

| Part | Rule | Engine |
|---|---|---|
| Headline | the claim, ≤ 60 chars; the only big text | `focusHeader` |
| Sub | one line of specifics with a real number | `focusHeader` |
| Hero object | one focal action per shot; it carries the state change (no pill, no footer: the meter drains, the bar turns red) | `layout("focus")`, `appWindow`, your props |
| Text | ≥ 14 logical px; `v4r frames --inline` reports the share below it per act and warns above 40% | — |
| More than one idea | split into shots (A/B/C) joined by a sideways pan, not into panels | `playShots` cams |

Reference: `examples/films/{telegraph-rl,panflow,reelzero}-scene.ts`
(`technique-index.md`, "v2" section).

## Panel frame

```
 48                                                                1232
 ┌──────────────────────────────────────────────────────────────────┐
 │ 03A · FAILURE MODE A — WHEN THE METRIC IS TOO LOOSE   (mono 11.5, accent)   y 36
 │ Reward Hacking: RL Learns to Cheat the Word Counter   (head 28, ink)        y 72
 │ The policy deletes spaces so 18 real words pass …     (body 15, muted)      y 99
 │                                               ┌───────────────┐  status pill y 42–76,
 │                                               │ ⚠ REGEX EXPLOIT│  text + tone change
 │ ═══════════════════════════════════════════════└───────────────┘  rules y 114 / 118
 │ ┌ PUNCHED TELETYPE TAPE · WATCH SPACES COLLAPSE ─────────────────┐ body from y 136
 │ │  real content + the physical prop, large                       │
 │ └────────────────────────────────────────────────────────────────┘
 │ ┌ REGEX COUNTER ───────────┐  ┌ WHAT A HUMAN READS ─────────────┐ 2–4 panels,
 │ │ 05 / 12 WORDS ✓ (FOOLED!)│  │ 18 REAL WORDS (OVER BUDGET!)     │ mono labels,
 │ └──────────────────────────┘  └──────────────────────────────────┘ hero numbers
 │ ──────────────────────────────────────────────────────────────── rule y 676
 │ RL maximizes whatever you reward — not what you meant. ›  (body 16 bold, tone) y 706
 └──────────────────────────────────────────────────────────────────┘
```

| Part | Rule | Engine |
|---|---|---|
| Chapter | `NN[A/B] · TOPIC — CONTEXT`, uppercase mono, accent colour | `headerBand` |
| Headline | a **claim with a hook**, ≤ 60 chars: "Your Agent Returned 200 OK — Here's What It Hid", "One Service Fails. The App Stays Up." Not a topic, not "How X works". | `headerBand` |
| Subhead | one line of specifics with real numbers | `headerBand` |
| Status pill | the act's state in 1–4 words; **changes** when the state changes (`7 / 12 WORDS` → `14 / 12 · VOID`; `BREAKER · ARMED (5%)` → `9.1% · GATE HALTED`) | `statusAt` |
| Panels | 1–4 per shot, from a layout preset; mono uppercase label naming what's inside; optional tag pill top-right | `layout`, `panel` |
| Panel content | **real** content (the actual words, code, prompt lines, values) + one physical prop doing the mechanism; one hero number per panel at most | your code + props |
| Footer | the sentence the viewer leaves with; colour flips with state | `footer` |
| Caption | under the frame (site) or burned in (export); `Topic · claim with a number` | `beats` |

## Choreography recipe (per shot)

| Time (shot-local) | What happens | Helper |
|---|---|---|
| 0 – 0.45 s | header + panels enter (easeOutExpo) | `enter`, `reveal(st, 0.3, 0.5, 0)` |
| 0.3 – 3 s | the premise builds: text types in, facts highlight, rows fill | `typed`, `seg` |
| later panels | sit as **ghosts at 28%** until their moment, then reveal | `reveal(st, at)` |
| the event | the prop does the mechanism (morph over ~2.5 s, easeInOutCubic) | `seg`, `easeInOutCubic` |
| morph > 0.75 | state flips: colours to `bad`/`good`, pill text, stamp lands, footer recolours | `statusAt`, `stamp` |
| hold | ≥ 1.5 s still frame to read the result | — |
| shot change | zoom into the shared object or pan sideways, 0.8–1.0 s | `playShots` cams |

## Density targets (wide stage)

Panel frames (focus frames: one block, see above):
- 3–6 information blocks per frame (panels, prop, hero number, footer).
- Text sizes: labels 11–12, body 14–16, row values 16–24, hero numbers 32–48.
- No empty panel area larger than ~25% of the panel after the shot settles.
- Every frame should be screenshot-worthy on its own: someone who sees only
  this frame learns one true thing about the project.

## Poster

Kicker (mono) · name 64–72 px (+ status pill) · pitch one sentence · 3–4
metric tiles with a measured value and a label · stack line. Use `poster()`;
optionally add an emblem drawn from the film's hero prop (iceberg, telegram
form, topology) on the left, as the original posters do.
