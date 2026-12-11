# video4repo

Your repo deserves a trailer, not a README. Turn your repo into a 2D live video with vivid storyline in one-shot.

> If `video4repo` helped your repo get a trailer, leave a ⭐ so others can find it.

[![Six demo films](https://raw.githubusercontent.com/LeonChen7/video4repo/main/docs/og.png?v=2)](https://leonchen7.github.io/video4repo/)

**[Watch the demo films →](https://leonchen7.github.io/video4repo/)** 
- 3 reference films made by Claude Code and Gemini (`reelzero`, `telegraph-rl`, `panflow`)
- 3 made by codex in one-shot from a repo URL ([uv](https://leonchen7.github.io/video4repo/cases/uv.html), [faiss](https://leonchen7.github.io/video4repo/cases/faiss.html), [duckdb](https://leonchen7.github.io/video4repo/cases/duckdb.html)).

An agent skill + CLI that turns any project into a 45-second interactive film:

- **Story first**: one sentence (pain → move → twist → payoff) before anything is drawn.
- **Physical intuition**: every act reads with the captions muted.
- **Real data**: every number on screen comes from your repo.

## Install

```bash
npm i -g video4repo          # installs `v4r` + render deps (or: npx video4repo setup)
```

Link the skill to your agent (e.g. `~/.claude/skills/video4repo`; also works with Codex, Cursor, Antigravity):

```bash
ln -s "$(npm root -g)/video4repo" ~/.claude/skills/video4repo
```

Then ask:

> make a video4repo film for this repo

## CLI

| Command | What it does |
|---|---|
| `v4r check <storyboard.md>` | lint the storyboard |
| `v4r styles --worlds <file>` | board of the project's own worlds |
| `v4r scaffold <storyboard.md> --out scenes/<id>` | film folder, one file per act |
| `v4r freeze <film> 01,02` | lock accepted acts |
| `v4r frames <film>` · `v4r check <film>` | contact sheets · motion check |
| `v4r bundle <film>` · `v4r export <film>` | HTML player · MP4 / GIF |

## TODO

- [ ] **Voiceover / TTS component** — add narration and audio sync support for generated films


## License

MIT
