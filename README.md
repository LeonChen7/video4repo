# video4repo

Your repo deserves a trailer, not a README. Turn your repo in to a 2d live video with vivid storyline in one-shot.

[![Three demo films](https://raw.githubusercontent.com/LeonChen7/video4repo/main/docs/og.png)](https://leonchen7.github.io/video4repo/)

**[Watch the demo films →](https://leonchen7.github.io/video4repo/)** (interactive, ~40 KB each)

An agent skill + CLI that turns any project into a 45-second interactive film:

- **Story first**: one sentence (pain → move → twist → payoff) before anything is drawn.
- **Physical intuition**: every act reads with the captions muted.
- **Real data**: every number on screen comes from your repo.

## Install

```bash
npx video4repo setup   # render deps + a `v4r` command
```

Add this folder to your agent's skills (e.g. `~/.claude/skills/video4repo`; also works with Codex, Cursor, Antigravity), then ask:

> make a video4repo film for this repo

## CLI

| Command | What it does |
|---|---|
| `v4r check <storyboard.md>` | lint the storyboard |
| `v4r styles --worlds <file>` | board of the project's own worlds |
| `v4r scaffold <storyboard.md> --out scenes/<id>` | film folder, one file per act |
| `v4r frames <film>` · `v4r check <film>` | contact sheets · motion check |
| `v4r bundle <film>` · `v4r export <film>` | HTML player · MP4 / GIF |

## License

MIT
