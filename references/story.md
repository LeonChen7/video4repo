# Story first

Story is decided before style, before props, before code. A beautiful film
with no story is a screensaver; a plain film with a clear story still works.

## 1. The logline (one sentence, written first)

> **who / what** faces **a pain**; **the project** makes **one move**;
> **but / then** **a twist**; so **a payoff** (with a number).

- telegraph-rl: *A frozen reader must rebuild an 89-word story from 12 words;
  RL learns to compress, then learns to cheat the word counter, and two guards
  keep the reward honest.*
- panflow: *An AI agent answers "4.2%" with a green 200 OK while it silently
  crashed and burned 5× the tokens; panflow catches that, pins blame on the
  right prompt version, and turns failures into training data.*
- reelzero: *A tap on a heart answers in 11 ms while the real work keeps
  travelling behind the glass, and a 300-request spike can't knock it over.*

If you can't write the logline, you haven't understood the project yet: go
back to intake.

## 2. Spine templates (pick by project kind)

| Kind | Acts |
|---|---|
| Finished product / app | the product in use → one tap traced behind the glass → the hard part under load / failure → the smart part (ranking, sync…) → poster |
| Research / training | the task and why it's hard → how it's scored or learned (one worked example) → failure mode / surprise → the fix or the trade-off → result + poster |
| Infra / data system | the invisible pain → the pipeline as a physical flow → the guarantee (correctness, isolation, attribution) → the measured win → poster |
| Library / algorithm | the slow or wrong way → the key idea on one example → edge case it survives → benchmark → poster |
| Tool / CLI / agent | the chore today → one command / one run, end to end → what it catches that you'd miss → time saved → poster |

The twist act (failure, surprise, trade-off) is what makes the film
memorable and what interviewers ask about. Every film has one.

## 3. Propose two angles, not one

From the same facts, write two loglines with different spines or different
heroes (e.g. *the user's experience* vs *the engineering under load*; *the
benchmark win* vs *the failure you caught*). Recommend one. The user picks in
the decision card together with style; nobody should have to start from a blank.

## 4. Audience

Default: two viewers at once, the **curious non-expert** (gets the story from
pictures) and the **expert reviewer** (interviewer, researcher, maintainer;
finds the mechanism and a real number in each caption). Change only if the
user names a different audience (investors → payoff first; users → features first).

## 5. Story checks (before any picture)

- Each act answers one question the previous act raised.
- The premise of each act is visible before its consequence.
- The first frame is already the story (no title card); the name comes last.
- One worked example (real datum from the repo) carries the mechanism.
- Cut every feature the logline doesn't need, however proud of it the README is.
