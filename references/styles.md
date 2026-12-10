# Worlds (style)

Every film gets **its own world**, made for that project. A world is a palette
(by role), type, a light/dark tone, and a family of physical props, all
coming from one physical place that the project's story naturally lives in.
The three reference films each have one: a sunlit telegraph office
(telegraph-rl), an arctic observatory with a gold-panning sluice (panflow),
the product's own dark UI with X-ray layers (reelzero). None was picked from
a menu, and a new film should not reuse theirs.

`assets/styles.json` holds **seeds**: palettes you may start from while
mixing a new world. Using a seed as-is makes `v4r check` warn.

## Deriving worlds (step 3 of the workflow)

1. List the project's nouns and verbs from the notes (telegram, budget, bill,
   compress; trace, filter, lake, drift, mine; feed, tap, fan-out, shield).
2. Find 3 physical places where those verbs are visible actions, each a
   different angle on the story (an office where messages are billed per
   word; a signal room squeezing messages into flags; a newsroom cutting copy
   to fit a column). For a product with a real UI, one of the three is always
   **the product's own UI** with "look inside" layers.
3. For each place, take colours from its **real materials** (paper, ink,
   brass; ice, navy steel, gold; newsprint, blue pencil) and assign them to
   roles: `ink muted rule paper` + `good bad accent info`. Pick type that the
   place would use (letterpress serif, ship's stencil, newsroom grotesque).
4. List the props the acts will use in that world (they must be able to act
   out the mechanisms in the storyboard: a ruler can measure, a sluice can
   filter, a lamp can blink a message).
5. Check against the other films on the same page: a different place, a
   different palette.
6. Write them to `v4r-notes/<id>.worlds.json`, render the board, look at it,
   send it, recommend one. The board only ever shows the project itself:
   - before a storyboard: `v4r styles --worlds <file>` → palette & type cards (labelled "not a scene");
   - with a storyboard: `v4r styles --storyboard <sb.md>` → act 01 scaffolded from it, in each world;
   - with a film: `v4r styles <film-folder> --worlds <file>` → a real frame in each world.
   Never preview a world with another project's scene (e.g. the pattern
   reference in `examples/`): the viewer would judge the wrong thing.

## Worlds file

```json
{
  "telegraph-office": {
    "label": "Sunlit telegraph office",
    "mood": "1900s dispatch desk at noon: cream tariff forms, sepia ink, brass keys, red rubber stamps",
    "from": "a telegram has a word budget and is billed per word",
    "tone": "light",
    "bg": { "inner": "#f7f1e3", "outer": "#eae0cb" },
    "colors": { "ink": "#1e1914", "muted": "#625341", "rule": "#cbbda4", "paper": "#fcf8ef",
                "good": "#1b6b58", "bad": "#b83726", "accent": "#a9721b", "info": "#26538d" },
    "fonts": { "head": "Georgia, serif", "body": "system-ui, sans-serif", "mono": "ui-monospace, Menlo, monospace" },
    "props": "pinned clippings, brass Morse key, 12-box tariff form, punched tape, brass ruler, VOID stamp"
  }
}
```

All keys are required except `from`. The storyboard points at it:
`worlds: <id>.worlds.json` and `style: <world id>`. A full example with
three candidate worlds: `examples/telegraph-rl.worlds.json`.

## Palette rules

- Colours are named by role; the same role keeps the same colour in every act.
- One accent carries "the thing to watch"; `bad` only for failure / guard.
- Light worlds: ink ≥ 7:1 on paper. Dark worlds: lift surfaces off pure black
  (#0b0f14–#1b2b45); signal colours ≥ 4.5:1.
- Use web-safe font stacks with a generic fallback; the film must render the
  same on a reader's machine.

## Seeds (`assets/styles.json`)

letterpress · glacier · product-dark · editorial · riso · chalk · lab · arcade.
`v4r styles --list` prints their moods. Start from one, then change it until
it belongs to the project's place.

## The reference worlds in detail

### reelzero: product's own UI + X-ray (dark)
App surfaces `#000` / `#121212`; signal colours by meaning: cyan `#3dd9eb` sync,
amber `#ffb020` async, red `#ff4d4f` guard, violet `#a78bfa` storage. Props:
real feed with a real mp4, X-ray toggle, beams through services, Kafka
conveyor, countdown ring, ripple fan-out, 429 shield, topology with one red node.

### telegraph-rl: sunlit telegraph office (light)
Paper `#f7f1e3 → #eae0cb`, ink `#1e1914`, sepia, rule, red `#b83726`, green
`#1b6b58`, brass `#a9721b`, cobalt `#26538d`; Georgia + typewriter mono.
Props: pinned clipping, Morse key, 12-box form, VOID stamp, sealed envelope,
sorting board, punched tape, brass ruler, grading ledger, graph paper.

### panflow: arctic observatory & gold panning (cool)
Ice-white `#eef3f8`, navy `#102438`, slate, ice `#0c718c`, emerald, gold
`#c97b10`, red, indigo. Props: iceberg cross-section with a trace tree,
sluice with sieve gates, ice-cube partitions, breaker gauge, prompt-diff
sheets, seismograph, wall clock with anchor and chain, gold pan, gold ingot,
laptop vs gear cluster, file drawers.
