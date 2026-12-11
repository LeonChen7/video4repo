# Quality bar

**Priority when rules compete: 1 story → 2 physical intuition → 3 pacing →
4 style polish.** A plain film with a clear story and objects that act out the
mechanism beats a gorgeous one that needs its captions. Details:
`story.md`, `physical-intuition.md`.

Each rule comes from a correction the user actually had to make. The bracket
says what went wrong the first time, so you can recognise the same mistake.
`[check]` = `v4r check` enforces it on the storyboard; `[frames]` = `v4r frames`
reports it. Everything else you check by looking at the contact sheet.

## Story

1. **Hook, not README.** `[check]` 4–6 acts; each act answers one question a stranger
   would ask: *why should I care → how does it work → what breaks / what's the
   twist → what did you do about it → what's the result*. Features that don't
   serve that spine are cut, even if they're in the README.
   [panflow v1 put every README section on screen as cards — "this is a hook, not a README".]

2. **Start inside the action.** `[check]` Frame 0 is the product or the problem already
   happening. No title card, no logo. Name, one-line pitch and stack appear
   once, in the final poster act.
   [reelzero opened on a title summary — moved to the end.]

3. **Premise before consequence.** `[check]` Before a number or failure appears, show the
   human-readable cause that produced it: the prompt diff before the error
   spike, the 89-word story before the 12-word budget. Every number on screen
   has a visible source or a caption saying where it comes from.
   [panflow acts 3–4: "logic is clear but the human premise and physical intuition are missing; dense info without a source".]

4. **One worked example per mechanism.** Follow one real datum from the repo
   (a passage, a request, a trace) through the act, step by step. No
   decorative or abstract modelling standing in for an explanation.
   [telegraph acts 2–3 used cubes/prisms/rings — "use examples, no inexplicable modelling".]

5. **Examples must be obviously right for the point they make.** If an outsider
   could read the example as a bug in your project, swap it.
   [`31km` vs `31 kilometres` scored 0.00 looked like a broken scorer; replaced by a fact that truly didn't fit → `unknown → 0.00`.]
   If the example exposes a *real* flaw, stop and analyze with the user (no code
   changes to the project); it can become its own act with the trade-off made.

6. **Match the project kind.**
   - Finished product → product film: real UI (captured in intake §2), real screens/video, features and
     front-end experience lead; architecture shows up as "look inside" (X-ray),
     never as a tutorial or bug-hunt.
     [reelzero was first ported as a teaching/bug-fix narrative.]
   - Research/training → the task, the reward/metric, the failure modes, the fix, the benchmark.
   - Infra/data system → the invisible pain, the pipeline as a physical flow, the guarantee, the measured win.

7. **Two audiences in every act.** The picture alone tells the layperson what
   happened; the caption carries the interviewer's mechanism + number
   (`Topic · claim with a real number`).

## Visual

10. **Physical intuition (most important).** `[check: see:, abstract props]` Each claim is carried by a physical metaphor that
    still reads with all text removed. The metaphor must be drawn faithfully:
    - gold panning = a pan with riffles, water swirling, grey sand washing over
      the lip, heavy nuggets staying and glinting;
    - complex vs simple = a lone laptop vs gear-driven multi-worker cluster;
    - pruning = most drawers stay shut, 4 slide out and get scanned;
    - pinning attribution = an anchor + chain dragging the session back.
    [panflow "gold panning" was a flat trapezoid nobody read as panning; "complex vs simple architecture" was two similar cards.]

8. **2D canvas by default.** Flat, crisp, Retina. Use 3D only when spatial
   structure *is* the point. A slow camera drifting over a modelled computer is
   not a story.
   [reelzero/telegraph 3D versions: "beyond act 1 it's just slow motion — fully flat is fine".]

9. **One visual world per project, made for it** `[check: props differ, seed-as-is warns]`, derived from its theme (`styles.md`), never a preset or another film's world reused, clearly different
   from the other films on the same page, with its own palette, type and props.
   Within a film, each act gets its **own prop**; don't reuse one card/table
   template across acts.
   [telegraph v2 was a terminal look too similar to reelzero, dim, and "lazily uniform".]

11. **Show the mechanism, don't describe it.** If the caption says X happens,
    X visibly happens on screen, in causal order (packet leaves A, arrives B,
    B changes).
    [panflow acts 3–4: "described well, but the animation didn't show it".]

12. **Camera transitions are not optional.** `[check]` Connect dense shots
    with a `withCamera`/`camAt` push-in or pan, or a `crossfade`, never a hard
    cut. An act may be shot A (premise) → camera move → shot B (conflict/payoff).
    **Continuity:** the object the camera moves toward exists in both shots
    and keeps its name, colour and shape, so it glides into place instead of
    reappearing (e.g. the 00:00 line on the seismograph becomes the midnight
    boundary of the clock shot).

13. **Layout.** `[frames]` Everything inside `SAFE` (48 px). Every variable label uses
    `fitText`/`wrapText`. ≥ 24 px between groups; not cramped, nothing
    overflows the frame. Captions ≤ 95 chars, one line on the page.
    [reelzero layout "too tight" then "overflowing"; a caption that wrapped "makes me uncomfortable".]

14. **Legible small.** Embeds are often ~468 px wide (scale ≈ 0.37); a tall
    film in a feed ~270 px. The act's headline and key number must read there
    (≥ ~40 logical px on a wide stage) — check the `--inline` column. Fine
    detail may need fullscreen.

15. **Tone.** Light worlds are welcome and read better on a white page; set the
    frame tone accordingly. Brand names are the project's real name — no
    invented labels.
    [telegraph had a made-up "STOP." brand — "don't use stop as a name".]

## Frame grammar and density

19a. **The bar is the three original films.** Their sheets are in
    `examples/films/*-sheet.jpg`. Put your contact sheet next to one of them;
    if yours looks emptier, flatter or more generic, it is not done.
19b. **Grammar fits the embed width.** `[frames --inline]` Inline embeds (site
    cards, README GIFs, ≤ ~600 px) use focus frames: one headline, one sub,
    one hero object, text ≥ 14 logical px. Full-width players may use panel
    frames: header band, status pill that changes, 1–4 labelled panels,
    footer. `frame-anatomy.md`. `v4r frames --inline` prints the share of text
    under 14 px per act and warns above 40%.
    [The panel-grammar films read as a wall of 5 px labels in the 468 px site
    card; the v2 rewrites with one focal action per beat fixed it.]
19c. **Real content, sized for its width.** Everything on screen is the
    project's actual words, code, prompts, rows and numbers, with one prop
    doing the mechanism. No empty boxes, no lorem, no placeholder labels after
    the shot settles. Panel frames: 3–6 information blocks. Focus frames: one
    block; a second idea gets its own shot.
19f. **Numbers are checked, not trusted.** `[verify]` `v4r verify <sb.md>
    --film <film>` finds every on-screen number in the line it cites, flags
    numbers in the film's strings that no `number:` line registers, and fails
    when a `planned` (not yet measured) result is on screen. `--lock` records
    the cited lines; `bundle`/`export` warn when they change after that.
    [Two of the three previews showed numbers from before the experiments had
    finished; the blog had the real ones.]
19d. **State changes are visible everywhere at once:** the prop, the pill,
    the panel tone, the footer colour.
19e. **Ghost what's coming.** Later panels sit at ~28% before they reveal,
    so the viewer sees the structure and isn't surprised by layout jumps.

## Pacing

16. **Reading time.** `[check]` ≈ 1 s per 4 words of on-screen text plus ~1.5 s settle
    after each reveal. Acts 7–18 s; whole film 36–65 s. When an act can't be
    read in time, lengthen it — never speed up or cram.
    [reelzero 30 s version: "later acts too fast — must be friendly to interviewers and beginners".]

16b. **Something always moves.** `[check: scene]` In a content act no stretch
    of ≥ 2 s may be pixel-still (a static slide), and no frame may be empty
    after the act's fade-in. Holds for reading are fine up to ~2 s; keep a
    counter ticking, a stream flowing or a slow camera drift during longer
    reads. `v4r check <film-folder>` measures it; the poster act is exempt.
17. **No twitchy state.** Within an act UI state changes are eased and
    monotonic; nothing flips back and forth. Check every state across the act's
    full window.
    [reelzero act 1: after tapping Following it "twitched back" to Recommended.]

18. **Loop cleanly.** Looping, `setAct`, `replay` and `trigger` reset every
    one-shot state (trigger ages, video position).

## Interaction & site

19. Controls: act buttons `01…0N`, play/pause, replay, fullscreen/expand.
    One accent trigger, verb-named and tied to the story, shown only during its act.
20. `prefers-reduced-motion` → paused on frame 0. Lazy-load the scene module on
    expand/unfold. Don't add heavy deps to a minimal site; keep the page's own
    minimal style around the frame (fold toggle `[+] preview`, mono caption line).
21. A real video (act 1 of a product) is a small local mp4 in `public/videos/`,
    drawn with object-fit-cover maths, muted, paused when not on screen, with a
    graceful fallback while loading.

## Pre-hand-over checklist

Run against the contact sheets (`--per-act 3 --inline`, `--trigger`):

- [ ] The logline is visible in the film: pain → move → twist → payoff.
- [ ] **Mute test:** cover the captions and labels; each act's `see:` sentence is still what you see.
- [ ] Each metaphor is drawn faithfully (the object really does the verb), not labelled.
- [ ] Real UI is shown wherever the project has one.
- [ ] Side by side with an original sheet, the density and finish are comparable.
- [ ] `v4r frames` reports no panel still a `sketch()`.
- [ ] Every frame has the header band, a changing status pill, labelled panels with real content, a footer.
- [ ] Frame 0 is the action, not a title. Poster only in the last act.
- [ ] Each act: one prop, one worked example, premise visible before its number.
- [ ] Every number traces to the fact sheet (`file:line`). No invented figures; illustrative values are labelled as such.
- [ ] No example could be mistaken for a bug in the project.
- [ ] No two acts share the same card/table layout.
- [ ] Nothing overflows; no caption > 95 chars; headline + key number readable at 468 px.
- [ ] Each act holds long enough to read its text (rule 16).
- [ ] `v4r check <film-folder>`: no static stretch ≥ 2 s, no empty frames.
- [ ] No state flicker; loop/replay/setAct/trigger reset correctly.
- [ ] Distinct from the other films on the page (palette, props, type).
- [ ] `v4r bundle` HTML opens and plays; site typecheck/build pass (if embedded). No commit made.
