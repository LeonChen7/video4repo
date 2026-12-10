# Physical intuition — the most important rule

A viewer should understand **what happens** in every act with the captions
muted and every label blurred. Text adds the precise mechanism and the number;
the picture carries the meaning. Every revision round on the original films
that wasn't about story was about this.

## The silent-read test (`see:` in the storyboard)

For each act write one sentence of what a viewer sees, using only physical
words: objects, motion, colour, size, sound-like events (snap, pour, bounce).

- ✓ `see: grey sand washes over the pan's lip while two heavy nuggets stay behind and glint`
- ✓ `see: a wave of marbles hits a shield; most bounce off red while the phone keeps scrolling`
- ✗ `see: the dedup stage removes duplicates` (a label, not a picture)
- ✗ `see: cards show before and after metrics` (cards are not an event)

If the sentence needs a technical term to make sense, the metaphor is not
done. `v4r check` requires `see:` and warns on short ones and on abstract props.

## Designing a metaphor

1. Take the act's **verb** (filter, wait, retry, rank, merge, guard, compress,
   attribute, drift, cache).
2. Find a physical domain where that verb is a visible action (a list is below).
3. Pick an **object that does the verb** — not an object with the verb written on it.
4. Make the **cause** visible first (the premise), then the effect.
5. Draw it **faithfully**: if it's gold panning, there is a pan with riffles,
   water swirling, light sand washing over the lip and heavy nuggets staying.
   A flat trapezoid labelled "pan" fails.
6. Keep the metaphor inside the act's style world (props listed per style in `styles.json`).

## Mechanism → object catalog (starting points, not rules)

| Mechanism | Physical picture |
|---|---|
| filter / validation / dedupe | sieve or sluice screens; magnet pulling duplicates together; a bin for rejects |
| quarantine / dead-letter | a side chute into a sealed crate |
| queue / stream / async | conveyor belt; tickets on a rail; pneumatic tubes |
| batching / flush | water filling a bucket that tips at a line; countdown ring that pours |
| cache / fast path | a pocket or tray beside the desk vs a walk to the warehouse |
| rate limit / back-pressure | turnstile; shield that bounces marbles; funnel with a fixed neck |
| circuit breaker / fault isolation | breaker lever snapping down; one room's lights go out, others stay on |
| fan-out / broadcast | ripple from a stone; mail sorter dropping a letter into many boxes |
| ranking / scoring | racing bars; scale pans; leaderboard where an item overtakes |
| retries / hidden cost | snowball growing as it rolls; meter spinning |
| silent failure | iceberg below a calm waterline; green light on a cracked pipe |
| drift / regression | seismograph spike; a scale slowly tipping |
| attribution / versioning | anchor and chain pinning a session to where it started; stamped tags |
| compression / budget | a long scroll folded into a small form with fixed boxes; a suitcase that won't close |
| reward / scoring a model | an exam sheet graded line by line; slips sorted around a mean line |
| reward hacking | spaces collapsing so words glue together to fool a counter; a ruler that measures them |
| metric bias | two pens grading the same correct answer differently |
| gradient descent / optimization | a ball rolling down a valley; a hiker in fog taking steps downhill |
| overfitting | a key cut so exactly it opens only one lock |
| embedding / retrieval | a library where similar books sit on the same shelf; a magnet finding the closest |
| attention | spotlights on the words that matter for the current one |
| sharding / partitions | a filing cabinet with labelled drawers; only some drawers slide out (pruning) |
| replication / consensus | several clerks copying the same ledger; a vote with raised hands |
| simple vs complex architecture | one laptop vs gear-driven multi-worker machinery |
| local vs distributed engine | a hand tool vs a factory line fed from the same vault |

## Camera serves intuition

- Push in on the object where the event happens; don't keep everything tiny.
- Keep the shared object across shots (the 00:00 tick on a chart becomes the
  midnight line on a clock) so the eye follows causality.
- An act can be premise shot → camera move → consequence shot; give each its time.

## Anti-patterns (each one was rejected on the original films)

- README on canvas: cards, bullet lists, tables of features.
- Two look-alike cards meant to show "simple vs complex".
- A slow 3D camera drifting over a modelled computer.
- An animation that only describes (text says "fans out to 1,284 feeds"; nothing fans out).
- A real but confusing example that looks like a bug (`31km` scored 0.00).
- Information without a source or premise ("+18%" appearing before we know what changed).
