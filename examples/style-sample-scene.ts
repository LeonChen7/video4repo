/**
 * Pattern reference: one content act + poster written with the composition
 * kit at the density of the original films (a rate-limit act from a product
 * film). Read it for structure; it is not used to preview other projects.
 */
import {
  type Act, type Ctx, C, F, LOGICAL_W,
  seg, clamp01, lerp, easeOutExpo, easeInOutCubic,
  fitText, stamp, tint, countUp,
  headerBand, statusAt, layout, panel, footer, reveal, playShots, poster, heroNumber, gauge, barRow, pill,
  defineFilm, setTheme,
} from "../assets/hook-engine";

// deterministic pseudo-random in [0,1)
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function act01(ctx: Ctx, t: number) {
  const enter = easeOutExpo(seg(t, 0, 0.45));
  const spike = easeInOutCubic(seg(t, 1.2, 4.2)); // the flood builds
  const shot = () => {
    headerBand(
      ctx,
      "02 · Guards — when everyone taps at once",
      "300 Requests Hit at Once. Real Users Don't Notice.",
      "A shared 100 req/s limit turns the flood away in 5 s · feeds keep scrolling at full speed",
      statusAt(t, [
        { at: 0, text: "SHIELD ARMED", tone: "good" },
        { at: 2.6, text: "DEFLECTING SPIKE · 429", tone: "bad" },
      ]),
      enter
    );
    const [gate, side] = layout("main+side");

    // --- LEFT: the physical gate --------------------------------------
    const g = panel(ctx, gate, "Live traffic gate · 200 OK vs 429 rejected", {
      alpha: reveal(t, 0.2, 0.5, 0),
      tag: spike > 0.6 ? { text: "100 req/s limit", tone: "bad" } : { text: "100 req/s limit", tone: "muted" },
    });
    const barX = g.x + g.w * 0.56;
    // barrier
    ctx.save();
    ctx.fillStyle = tint(C.bad, 0.12 + 0.25 * spike);
    ctx.fillRect(barX - 10, g.y, 20, g.h - 64);
    ctx.fillStyle = C.bad;
    ctx.fillRect(barX - 2, g.y, 4, g.h - 64);
    ctx.restore();
    // request streaks: cyan pass, red bounce back
    const n = Math.round(lerp(10, 46, spike));
    for (let i = 0; i < n; i++) {
      const lane = g.y + 12 + rnd(i) * (g.h - 92);
      const speed = 0.55 + rnd(i + 99) * 0.6;
      const ph = (t * speed + rnd(i + 7)) % 1;
      const passes = i % 4 === 0 || spike < 0.3;
      let x: number;
      if (passes) x = g.x + ph * g.w;
      else x = ph < 0.6 ? g.x + (ph / 0.6) * (barX - 14 - g.x) : barX - 14 - ((ph - 0.6) / 0.4) * (barX - g.x) * 0.8;
      ctx.strokeStyle = passes ? C.good : C.bad;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 22, lane);
      ctx.lineTo(x, lane);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (!passes && ph > 0.6 && ph < 0.75) fitText(ctx, "429", barX - 46, lane - 6, 40, { weight: 700, px: 11, family: F.mono }, C.bad);
    }
    // hero counter
    const turned = Math.round(200 * spike);
    heroNumber(ctx, String(turned), g.x, g.y + g.h - 18, turned > 0 ? "bad" : "neutral", 44);
    fitText(ctx, "excess requests turned away", g.x + 110, g.y + g.h - 26, 260, { weight: 600, px: 14, family: F.body }, C.muted);
    stamp(ctx, g.x + g.w - 130, g.y + 70, "429 · TOO MANY", C.bad, t - 4.4);

    // --- RIGHT: telemetry the interviewer reads ------------------------
    const s = panel(ctx, side, "X-ray guards telemetry", { alpha: reveal(t, 1.4) });
    ctx.save();
    ctx.globalAlpha *= reveal(t, 1.4);
    gauge(ctx, s.x + s.w / 2, s.y + 112, 92, 0.2 + 0.72 * spike, { redFrom: 0.7, label: "GATEWAY LOAD", valueText: `${countUp(20, 92, spike)}%` });
    const rows: Array<[string, string, number]> = [
      ["liking videos", "4.8 ms", 0.32],
      ["loading feeds", "14.2 ms", 0.48],
      ["notifications", "paused", 0.08],
    ];
    rows.forEach(([name, val, p], i) => {
      const y = s.y + 214 + i * 46;
      barRow(ctx, s.x, y, s.w, name, val, p * clamp01(seg(t, 2 + i * 0.4, 3 + i * 0.4)) / 0.5, i === 2 ? "bad" : "good", { labelW: 132 });
    });
    pill(ctx, s.x, s.y + s.h - 30, "users still scrolling ✓", "good", { h: 26 });
    ctx.restore();

    footer(
      ctx,
      t < 4.4
        ? "Every request counts against one shared Redis bucket — across every gateway replica."
        : "Real users keep watching at full speed — the flood never reaches the database.",
      t < 4.4 ? "neutral" : "good",
      enter
    );
  };
  playShots(ctx, t, [{ a: 0, b: 8, draw: shot }]);
}

function act02(ctx: Ctx, t: number) {
  poster(ctx, t, {
    kicker: "Go · go-zero · 4 isolated gRPC services · Next.js",
    name: "sample-app",
    pitch: "A short-video platform you can look inside — live.",
    status: "demo",
    metrics: [
      { value: "11.1 ms", label: "Instant like", sub: "Redis Lua hot path", tone: "accent" },
      { value: "41 ms", label: "Fan-out", sub: "1,284 follower feeds", tone: "good" },
      { value: "100 req/s", label: "Guards", sub: "429 shield + breakers", tone: "bad" },
      { value: "3-way", label: "Recommend", sub: "recall + QoS feedback", tone: "info" },
    ],
    stack: "Go · go-zero · gRPC · Redis · Kafka · MySQL · OpenTelemetry · Next.js",
  });
}

void LOGICAL_W;
const ACTS: Act[] = [
  { label: "01", start: 0, render: (ctx, t) => act01(ctx, t), beats: [{ at: 0, caption: "Traffic spike · 300 requests at once; 100 per second pass, the rest bounce with 429" }] },
  { label: "02", start: 8, render: (ctx, t) => act02(ctx, t), beats: [{ at: 8, caption: "sample-app · style sample for video4repo" }] },
];

export const film = defineFilm({ acts: ACTS, total: 12 });
export const { STAGE, SCRIPT, TOTAL_DURATION, TRIGGER_AT, renderFrame, captionAt, actAt, createScene, preloadAssets } = film;
export { setTheme };
