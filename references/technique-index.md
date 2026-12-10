# Technique index: where to copy from

The three shipped films in `examples/films/` are the quality bar. Their
contact sheets (`*-sheet.jpg`, 3 frames per act) show what "done" looks like;
look at them before writing a storyboard and again before building each act.

When an act needs one of the techniques below, **read that line range** (not
the whole file) and adapt it with the engine's helpers and your theme colours.
Line numbers refer to the files in `examples/films/`.

## Frame grammar (all three films)

| Technique | Where |
|---|---|
| Header band: chapter · headline · subhead · state pill · double rule | panflow 195–243 (`drawObservatoryHeader`), telegraph 176–218 (`drawArchivalHeader`) — engine: `headerBand` |
| Paper card with shadow, pinned paper | telegraph 137–175 — engine: `panel`, `pin` |
| Ghost preview, then reveal (0.28 → 1) | telegraph 950–1000 (`cmpAlpha`) — engine: `reveal` |
| State flip: text turns red, pill changes, footer changes at morph > 0.75 | telegraph 864–1007 |
| Two-shot zoom through a shared object | panflow 1706–1742 (zoom into the 00:00 line) — engine: `zoomThrough` / `playShots` |
| Two-shot horizontal pan | panflow 2533–2560 — engine: `panThrough` |
| Footer takeaway that changes colour with state | telegraph 990–1007 — engine: `footer` |

## Props and how they move

| Mechanism shown | Prop | Where |
|---|---|---|
| Compressing text into a budget | pinned clipping with highlighted facts → 12-box form filling, overflow slot, VOID stamp | telegraph 271–560 |
| Input travels by wire | brass Morse key pressing in time, pulses along the wire | telegraph 219–268 |
| Scoring without a reward model | sealed envelope + wire slip; ruled exam sheet graded row by row | telegraph 565–728 |
| Group-relative advantage (GRPO) | four pinned slips, brass mean line, red/green advantage bars | telegraph 729–860 |
| Reward hacking | punched teletype tape, spaces collapsing, two counter windows | telegraph 865–1008 |
| Guard / inspector | brass character ruler with a limit line, billed-cost tags | telegraph 1009–1173 |
| Metric bias | strict vs lenient grading ledger | telegraph 1191–1272 |
| A trend / drift sketch | graph paper with an animated curve | telegraph 1273–1351 |
| A decision / protocol | numbered rule cards stamping in | telegraph 1352–1391 |
| Hidden failure under a healthy surface | iceberg cross-section, waterline, trace tree inside, crack + shock ring | panflow 373–709 |
| Cost snowball | token ring gauge + odometer | panflow 610–679 |
| Healthy-looking monitor | chat bubble + calm ECG pulse | panflow 726–793 |
| Filtering a stream | sluice river, hanging sieve gates, capsules, diverter flap, two chutes | panflow 796–996 |
| Partitioned storage | beveled ice-cube partitions | panflow 244–279, 997–1042 |
| Circuit breaker | semicircle gauge with red zone + trip lever | panflow 1043–1117 |
| A config change caused it | prompt diff sheets v1 → v2 with the removed line highlighted + deploy switch | panflow 1149–1226 |
| Regression over time | 7-day seismograph with a deploy line + an oblivious green lamp | panflow 1227–1386 |
| Attribution across a boundary | split v1/v2 territory, wall clock across 00:00, session capsule, anchor + chain, WRONG stamp | panflow 1387–1705 |
| Mining good data from noise | gold pan with riffles, water swirl, sand washing over, faceted nuggets, gold ingot | panflow 1745–2225 |
| Simple vs complex engine | lone laptop vs gear-driven multi-worker cluster on one vault; drawers where only 4 slide out | panflow 2226–2532 |
| Poster (light) | emblem, name + status pill, pitch, journey line, 4 metric tiles | panflow 2563–end; telegraph 1414–1518 |
| A real app rebuilt in canvas | side nav, tabs, 9:16 video card with real `<video>`, action rail, like pulse, X-ray drawer | reelzero 252–609 |
| Video drawn with object-fit cover | reelzero 183–212 — engine: `drawCover` (images) |
| Camera macro-zoom onto a UI control + cursor | reelzero 610–683 |
| A request's journey + latency waterfall | 4-node hop chain with a comet, Gantt bars | reelzero 686–939 |
| Async queue + live ranking | Kafka partition conveyor, leaderboard where the hero overtakes | reelzero 943–1077 |
| Batching | dirty buffer → 5 s countdown ring → single flush to the DB | reelzero 1078–1202 |
| Fan-out | radial shockwave over follower dots + inbox cards receiving the item | reelzero 1203–1343 |
| Rate limiting under a spike | barrier with ricocheting 429 streaks + live histogram | reelzero 1346–1511 |
| Fault isolation | star topology, one node red, safety-switch panel | reelzero 1512–1645 |
| Ranking with weights | stacked weight bars racing, demoted candidate, phone preview, feedback rail | reelzero 1655–1923 |
| Poster (dark) | watermark topology + 4 metric cards | reelzero 1924–end |
| Logs / CLI / bench output (no-UI projects) | terminal window typing real output, status colours, beside a bar comparison | engine `terminal()` + `barRow()`; see `v4r-notes` path B sources |

## How to adapt, not copy

- Keep the **structure and choreography** (what appears when, what moves,
  what changes state); swap content, colours (`C.*`) and fonts (`F.*`) for
  your project and style.
- Replace their hard-coded colours with theme roles so `v4r styles` keeps working.
- Their content density is the target: real words, real code, real numbers
  in every panel; nothing left as an empty box.
