# Intake: facts and real UI, gathered before anything is proposed

Read the project once, record each fact with the line that proves it, collect
the real UI, and afterwards work from your notes. **Never edit the project.**

## 1. Facts (stop each step at its bar)

1. **What it is.** README, SPEC/DESIGN docs, blog post. Bar: one-sentence
   pitch + kind (product / research / infra / library / tool).
2. **The pain.** What fails or costs without it. Bar: a scene a layperson can picture.
3. **The mechanism.** Follow one real input through the main path. Bar: each hop has `path:line`.
4. **The twist.** Failure modes, guards, trade-offs, ablations, limits. Bar: at least one, with `path:line`.
5. **The proof.** Benchmarks, evals, tests, measured latency. Bar: 4–8 numbers with unit and `path:line`.
6. **Demo data.** Sample inputs in the repo (fixtures, seed data, demo passages). Bar: one datum you can follow through a whole act.

On a big repo, hand each module to a subagent with this list and the
evidence rule; merge the reports.

## 2. Visual material: decide the path first (≤ 2 minutes)

Look at the repo once and classify it. **Do not try to start anything until
this says you should.**

| The project is… | Path | Visual sources |
|---|---|---|
| an app / site / dashboard with a UI | **A · UI** | real screens (below) + the sources of path B for the "behind the glass" acts |
| an algorithm, library, CLI, backend service, training / data pipeline, research code | **B · no UI** | logs and CLI output, benchmark and eval tables, test output, traces, configs and diffs, the architecture / data-flow topology, plots the repo already makes |

Path B never launches the project, never installs its dependencies, never
opens a browser. Everything comes from files already in the repo:
- **Logs / CLI output**: README usage blocks, `examples/`, `docs/`, CI logs,
  test fixtures, sample outputs → redraw with `terminal()` (typed in, with
  status colours), not as screenshots.
- **Numbers**: benchmark tables, eval JSON/CSV, result sections of the README
  or paper → `barRow`, `ring`, `gauge`, hero numbers, poster tiles.
- **Topology**: module layout, service list, docker-compose, pipeline DAGs,
  call paths → physical props (river, conveyor, star of services, gears), not
  box-and-arrow diagrams.
- **Before/after**: diffs, configs, prompts → paper sheets with the changed
  line highlighted (as panflow's prompt diff).

Set `ui: none` in the storyboard frontmatter for path B; the linter then
stops asking for screenshots.

### Path A · capturing the real UI (do it yourself, before asking)

1. **Search the repo** for images and recordings:
   `git ls-files | grep -iE '\.(png|jpe?g|gif|webp|svg|mp4|mov|webm)$'`, plus
   image links in README/docs. Note which ones show real screens.
2. **Run it only if it's cheap.** If the app has a live URL, or starts with
   one documented command and no external services/secrets, open it with a
   browser tool (Claude in Chrome, the built-in browser, Playwright) and
   capture the key screens at the film's aspect (390×844 phone, 1440×900
   desktop). Give this one attempt with a 5-minute cap: if install or start
   fails, stop and go to step 3 — don't debug the environment.
3. **Ask only with a shot list**, e.g. *"3 screenshots: the home feed, the
   like animation, the X-ray panel open — phone size; or a 10 s recording of
   tapping like."* Meanwhile build the non-UI acts from path B sources.

Save captures under the site's public folder (e.g. `public/v4r/<id>/feed.png`)
and reference them with `ui: /v4r/<id>/feed.png | what it shows`. Scenes draw
them with `asset()` + `drawCover()`; `frames`, `bundle --inline-assets` and
`export` load them automatically.

## 3. Notes file (`v4r-notes/<project>.md`)

```markdown
# <project>
pitch: …
kind: product | research | infra | library | tool
pain: … (scene a layperson can picture)

## numbers
- 11.1 ms like round-trip · README.md:58
- 1,284 followers fan-out in 41 ms · docs/bench.md:12-14

## demo data
- data/demo/passages.jsonl:1 (Varnholm lighthouse, 89 words, 5 questions)

## visuals (path A or B)
- path A: public/v4r/reelzero/feed.png — vertical feed, Following tab (captured from localhost:3000); missing: X-ray panel (asked user)
- path B: README.md:120-131 bench output (duckdb vs spark), tests/test_reward.py:40 glue_guard cases, docker-compose.yml services → topology

## outsider traps
- 31km vs "31 kilometres" scores 0.00 under SQuAD F1 → looks like a bug; not a scoring example
```

Rules:
- A number you can't point to a line for is not a fact: leave it out, or mark
  it `illustr.` and say so on screen.
- **Outsider traps**: anything correct that would look like a bug to someone
  who hasn't read the code. The storyboard must not use them as plain examples.
- If a trap is a real flaw, stop and discuss it with the user (analysis only).
  A well-understood flaw plus the chosen trade-off can become the twist act.
