# Frame anatomy

Every content frame of the original films follows the same grammar. The
scaffold already lays it out; your job is to fill it to the same density.
Numbers are logical px on the wide stage (1280 × 760).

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
