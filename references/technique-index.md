# Technique index: where to copy from

`examples/films/` holds the three shipped films (**v2**) and their contact
sheets (`*-sheet.jpg`, 3 frames per act). They are the quality bar: look at
the sheets before writing a storyboard and again before building each act.
`examples/films/v1/` keeps the first versions: denser dashboard frames with a
bigger prop library. Copy props from either, but take v2's pacing (one
focal action per beat, big shapes, real data only).

When an act needs one of the techniques below, **read that line range** (not
the whole file) and adapt it with the engine's helpers and your theme colours.

## v2: one focal action per beat (`examples/films/*.ts`)

What changed from v1, and why: v1 frames read as dashboards (header band,
4 panels, footer) and only worked at full screen. In a ~460 px inline
preview, v2 keeps one moving object per beat, text ≥ 15 px at 1280 wide,
and a recurring "product" object the viewer can follow from act to act
(the phone with real video; an imagined app window when there is no UI).
In a storyboard this is `layout: focus` (engine: `focusHeader`, `appWindow`).

| Mechanism shown | Prop | Where |
|---|---|---|
| Imagined product window for a project with no UI | window chrome + title bar, light or dark | telegraph 183–213 (`tgWindow`), panflow 381–405 (`pfWindow`) |
| Recurring hero object across acts | phone with real video, scrim, heart rail | reelzero 220–289 (`drawGuardPhone`) |
| Hard budget, one word over pays zero | passage with highlighted answers, word-by-word typing, slots + overflow, a gate drops, payout meter fills then drains to 0 | telegraph 319–470 (gate + meter 420–470) |
| Judged by a frozen model | telegram + sealed envelope, quiz rows graded one by one, reward bar | telegraph 475–561 |
| Risk near a cliff (length distribution vs a limit) | per-method histogram on a ledge; bars past the edge fall off | telegraph 562–649 |
| Training curve with a lurch | real per-step data drawn as a growing line, danger zone, comparison line | telegraph 657–727 |
| The worse answer gets paid | two cards side by side, "worth" vs "paid" stamps | telegraph 728–776 |
| Too cautious vs never moves | unspent word slots blinking; a gauge needle that stays put | telegraph 777–857 |
| Scoreboard | grouped bars with a badge popping in | telegraph 862–933 |
| Where failures go | stacked 100% bar, two note cards, the reader's wrong guess popping | telegraph 934–1003 |
| Hidden failure under a healthy surface | iceberg: chat + 200 OK above the waterline, trace tree below, token meter, sonar pings that find each error | panflow 459–689 (sonar 634–689) |
| Filtering a stream | pipe with three gates, flowing chips, a duplicate fusing, a late chip merging, table counter | panflow 692–795 |
| Chaos drill + circuit breaker | poison chips fall through a trapdoor into quarantine, breaker lever flips, sparks, result cards | panflow 796–907 |
| A config change caused it | prompt diff, 7-day error line vs flat HTTP line, deploy marker, alert badge | panflow 913–1015 |
| Attribution across a boundary | timeline across 00:00, session bar, naive vs SCD2 join verdicts, 10 sessions locking | panflow 1016–1127 |
| Mining good data from noise | gold pan: gravel washes over the rim, nuggets stay, one lifts out and opens into a pair | panflow 1130–1294 |
| Same answer, two engines | time-scaled race (startup vs query segments), result table, $0.00 stamp | panflow 1301–1393 |
| A request's journey in slow motion | stations on a rail, comet with trail, counter flip, stopwatch, off-path DB | reelzero 809–1001 |
| Async queue + live ranking | Kafka pipe with heart tokens, leaderboard where the hero climbs | reelzero 1038–1147 |
| Batching | Redis bucket with chips, countdown ring, chips flying into one DB write | reelzero 1148–1282 |
| Fan-out | 1,284-tile mosaic revealing the video in a radial wave | reelzero 1283–1396 |
| Rate limiting under a spike | 300 particles, shield arc, exact counters, everyday traffic still passing | reelzero 1410–1594 |
| Fault isolation | rows with physical breaker switches, one trips, the phone still likes | reelzero 1595–1769 |
| A real app rebuilt in canvas | side nav, tabs, 9:16 video card, action rail, X-ray drawer | reelzero 333–690 |
| Camera macro-zoom onto a UI control + cursor | reelzero 693–764 |
| Ranking with weights · poster (dark) | reelzero 1779–2047 · 2048–2116 |
| Poster (light) | panflow 1396–1568; telegraph 1007–1108 |
| Camera: slow drift across each act + sideways pan between shots (no still slide, no hard cut) | telegraph 1110–1178 · panflow 1570–1646 · reelzero 2118–2197 (`SHOT_CUTS`, `paintFrame`) |
| The v4r film contract on a hand-written scene (pure `paintFrame` + `export const film`) | end of each file |

Pacing notes from v2:
- An act's ending should not reuse another film's beat. Three films ending act 01
  with the same stamp-slam-and-shake felt like a template; v2 ends them with a
  payout draining (telegraph), sonar pings counting errors (panflow), and a
  heart turning red (reelzero).
- Every number on screen is read from a file (`facts:`); a demo example may be
  illustrative, but say so in the notes.

## v1 prop library (`examples/films/v1/*.ts`)

Line numbers below refer to the files in `examples/films/v1/`.

### Frame grammar (v1)

| Technique | Where |
|---|---|
| Header band: chapter · headline · subhead · state pill · double rule | panflow 195–243 (`drawObservatoryHeader`), telegraph 176–218 (`drawArchivalHeader`) — engine: `headerBand` |
| Paper card with shadow, pinned paper | telegraph 137–175 — engine: `panel`, `pin` |
| Ghost preview, then reveal (0.28 → 1) | telegraph 950–1000 (`cmpAlpha`) — engine: `reveal` |
| State flip: text turns red, pill changes, footer changes at morph > 0.75 | telegraph 864–1007 |
| Two-shot zoom through a shared object | panflow 1706–1742 (zoom into the 00:00 line) — engine: `zoomThrough` / `playShots` |
| Two-shot horizontal pan | panflow 2533–2560 — engine: `panThrough` |
| Footer takeaway that changes colour with state | telegraph 990–1007 — engine: `footer` |

### Props and how they move (v1)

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
