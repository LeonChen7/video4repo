# Storyboard format (`<project>.storyboard.md`)

The storyboard is the only thing you author before code. It is short (a
5-act film is ~60 lines, a few hundred tokens). `video4repo.mjs check` lints it,
`video4repo.mjs table` turns it into the review table for the user, and
`video4repo.mjs scaffold` turns it into the scene file with every timing, caption
and shot already in place. Full example: `examples/telegraph-rl.storyboard.md`.

```markdown
---
project: panflow                      # real project name; used on the poster
logline: An AI agent answers "4.2%" with a green 200 OK while it silently crashed and burned 5× the tokens; panflow catches it, pins blame on the right prompt version, and turns failures into training data
kind: infra                           # product | research | infra | library | tool
worlds: panflow.worlds.json           # this project's own worlds (styles.md)
style: arctic-observatory             # the chosen world id
stage: wide                           # wide | square | tall
audience: interviewers and curious non-experts
pitch: A local-first observability lakehouse that turns agent failures into GRPO data
stack: Kafka · Iceberg · DuckDB · dbt · Spark    # optional, for the poster
status: in progress                   # optional badge
trigger: chaos drill @ 02 +1.5        # optional: <verb> @ <act> +<seconds into act>
facts: v4r-notes/panflow.md           # notes from intake
assets: ../public                     # optional: where ui: paths resolve
ui: none                              # optional: no-UI project (intake path B); no screenshot warnings
---

## 01 Above and below the waterline {len=10.5}
ask: Why should I care?
headline: Your Agent Returned 200 OK — Here's What It Hid
sub: What flat HTTP monitoring sees vs. the multi-turn failure tree unfolding underwater
status 0: HTTP 200 OK | good
status 6: 5× TOKEN BURN · MASKED | accent
see: a calm sea with a green light on top; below the water a huge iceberg cracks and a meter spins faster and faster
prop: sea cross-section; calm 200 OK above, iceberg with a trace tree below
premise: a user asks "Q3 refund rate?" and gets "4.2%" with a green 200 OK
shot 0-10.5: calm answer above the water; below, the trace tree grows, sql("refnd_rt") cracks red, retries snowball the meter
layout: full
panel: ABOVE / BELOW THE WATERLINE | sea cross-section: user bubble + green 200 OK above; iceberg with the OTel trace tree and a token ring below
takeaway 0: One user ask · 2 hidden errors → shipped to Kafka agent.traces
number: 5× tokens per failed tool call | README.md:42
number: 1,240 → 6,140 tokens | illustr.
text: GET /agent 200 OK
text: ToolSchemaValidationError · retry 1 · retry 2
> 0 | Above the waterline · HTTP 200 OK and a confident answer
> 5 | Below it · a hidden tool crash and retries burn 5× the tokens (illustrative trace)
```

`headline`, `sub`, `layout`, `panel`, `status` and `takeaway` written **after a
`shot` line belong to that shot**; written before the first shot they are the
act's defaults. That is how a two-shot act gets two different frames (see act
02 and 03 of the example). The frame grammar they fill is in `frame-anatomy.md`.

## Lines

| Line | Meaning | Rules `check` enforces |
|---|---|---|
| `## NN Title {len=s}` | one act; NN = 01, 02, …; `len` in seconds | 4–6 acts; 4–25 s each (7–18 s for content acts); total 36–65 s (warn) |
| frontmatter | `project`, `logline`, `style`, `pitch` required; `worlds` strongly expected; `kind`, `stage`, `audience`, `trigger`, `facts`, `assets`, `ui: none`, `status`, `stack`, `kicker` optional | unknown world/stage = error; a seed preset used as-is warns; short logline warns; product with no `ui:` warns |
| `ask:` | the one question a stranger asks at this point | required |
| `see:` | **what a viewer understands with captions muted** (physical words only) | required except the poster act; short ones warn — see `physical-intuition.md` |
| `prop:` | the physical object(s) that carry the idea; must read without text | required; must differ from every other act's prop; abstract props (cards, tables, diagrams, panels…) warn |
| `ui: path \| what it shows` | a real screenshot drawn in this act | file must exist (relative to the storyboard or `assets:`) |
| `premise:` | the visible cause shown before any number | required except the poster act |
| `shot a-b:` | a shot inside the act (act-relative seconds) | ≥ 1; inside the act; no overlap; act 01 may not open on a title/logo |
| `camera a-b:` | camera move / transition between shots | warn when two shots have no camera move between them (hard cut) |
| `number: value \| source` | a figure shown on screen | source = `file:line[-line]` (warn without line), `file.json#key/path`, `mean(src)` · `sum(src)` · `ratio(a, b)`, `illustr.` or `planned`; an illustrative number needs a caption in the act that says so; warn when a content act has no number. `v4r verify` checks each value against its source (see below) |
| `text:` | a key string that appears on screen | used for the reading-time check |
| `headline:` | the frame's hook claim (≤ 60 chars) | required per shot (act-level value is the default) |
| `sub:` | one line of specifics under the headline | warns if missing |
| `layout:` | `focus · full · two · three · hero+two · two+wide · wide+two · side+main · main+side · grid4` | warns if missing; panels must fit its slots. `focus` = one hero object, no pill, no footer (0–1 `panel:` line describing the object); an act whose shots are all `focus` needs no `status`/`takeaway` |
| `panel: LABEL \| content` | one panel, in slot order: its mono label and the **real content + prop** inside | content required |
| `status [t]: TEXT \| tone` | the header pill; add one line per state change (act-relative t) | tones: neutral · good · bad · accent · info · muted |
| `takeaway [t]: text \| tone` | the footer sentence; can change with state | warns if an act has none |
| `> t \| caption` | caption beat (act-relative seconds) | first at 0; increasing; ≤ 95 chars; pattern `Topic · claim`; on screen long enough to read |
| `<!-- … -->` | comment | ignored |

## Numbers: `v4r verify`

```
v4r verify v4r-notes/<id>.storyboard.md --repo <repo>[,<other-repo>] --film <film-folder | scene.ts> [--lock]
```

- Every `number:` value's numbers must appear in the cited lines (±2 lines),
  rounded to the precision shown; `52%` matches `0.523`, `−4` matches `-4`.
- A one-line JSON file matches anything; cite the key instead:
  `data.json#score/1.7B/grpo`. Computed figures cite the computation:
  `mean(data.json#runs/0/f1s)`, `ratio(a.json#x, a.json#y)` (also gives r − 1,
  for "+70%").
- With several repos, a file name in more than one of them warns; prefix the
  repo folder: `rl_tele/README.md:18`.
- `planned` marks a result that isn't measured yet. It may stay in the
  storyboard, but verify fails if the film's strings show it.
- `--film` scans the film's string literals: a number with decimals, a unit,
  `%`, `$` or thousands separators that no `number:`, `text:`, panel or caption
  line registers is a warning.
- `--lock` writes `<id>.facts.lock.json` next to the storyboard with a hash of
  every cited line; `bundle` and `export` warn when a source changed since.
  Re-run verify after any new experiment result.

Reading-time check: an act needs about `words(text)/4 + 1.5 × shots + 0.5 ×
cameras` seconds; a caption needs about `words/3.2` seconds. When it warns,
lengthen the act; don't speed it up.

## Writing the strings

On-screen text and captions follow the "say less" rules:
- One fact per string. Start with the answer; no "Here we see…".
- Use the project's own names for things, one name per thing.
- Every number has a unit and a source; illustrative values say so.
- Captions: `Topic · concrete claim with a real number`, one line.
- English on screen if the site is English, whatever language you chat in.
