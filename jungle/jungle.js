/**
 * Jungle background: a calm, slowly moving pastel jungle, drawn entirely with CSS (jungle.css).
 *
 * Plain browser JavaScript, no build step. Load jungle.css and this file, then:
 *
 *   const jungle = mountJungle(document.body);      // new random layout
 *   const same = mountJungle(document.body, { seed: 42 }); // the same layout every time
 *   jungle.thumbsUp();                              // every animal gives a thumbs-up for 2 seconds
 *   jungle.thumbsDown();                            // back to the calm scene right away
 *   jungle.remove();                                // take it away again
 *
 * The scene is fixed to the viewport behind the page; put your content in a positioned element
 * with a z-index above 0. It is hidden from screen readers, and all motion stops when the visitor
 * has "reduce motion" turned on.
 */
(function () {
  "use strict";

  // ---- layout: random but tidy placement; the same seed always gives the same layout ----------
  // Animals stay in the side zones so the middle of the screen (where content goes) stays clear.

  /** Small, fast seeded PRNG (mulberry32): returns numbers in [0, 1). */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Side zones (x as % of the width, animal center). */
  const ZONES = {
    sloth: { left: [10, 22], right: [78, 90] },
    toucan: { left: [11, 20], right: [80, 89] },
    butterfly: { left: [10, 20], right: [78, 88] },
    tiger: { left: [23, 31], right: [69, 77] }, // between the corner leaves and the middle
  };

  const LEAF_COLORS = ["#a9c7b1", "#9bbca4", "#b6d1bb", "#a3c3ab", "#bcd6c0", "#afcdb6"];
  const BASE_LEAVES = [
    { w: 260, r: -95, x: 10, y: -20 },
    { w: 300, r: -70, x: 40, y: -30 },
    { w: 240, r: -45, x: 70, y: -25 },
    { w: 200, r: -22, x: 90, y: -10 },
    { w: 180, r: -110, x: 0, y: -5 },
  ];

  /**
   * Units: vines x %, h vh; trunks x %, w px; leaves w/x/y px, r deg; motes x/y %;
   * sloth x %, y px (`trunk` = x % of the tree its branch grows from, `over` = branch length past
   * the animal, px); toucan x/y %; butterfly loop center x vw, y vh; tiger x %, `peek` = seconds per
   * hide-and-peek cycle. `d` is an animation delay in s (negative = already mid-cycle).
   */
  function makeLayout(seed) {
    const rnd = mulberry32(seed);
    const between = (min, max) => Math.round((min + (max - min) * rnd()) * 10) / 10;
    const int = (min, max) => Math.floor(min + (max - min + 1) * rnd());
    const pick = (items) => items[Math.floor(rnd() * items.length)];
    /** n positions spread across 0–100% (one per slot, jittered inside it) so they never bunch up. */
    const spread = (n) => Array.from({ length: n }, (_, i) => between(((i + 0.2) * 100) / n, ((i + 0.8) * 100) / n));
    const inZone = (zone) => between(zone[0], zone[1]);

    // The logo sits top-left, so the sloth (the biggest animal) always hangs on the right, keeping
    // that corner calm; the toucan takes the left.
    const slothSide = "right";
    const toucanSide = "left";
    // Each animal's branch grows from a real tree: the sloth's tree is a few % to either side,
    // the toucan's is behind it, toward the screen edge (it faces the middle).
    const slothX = inZone(ZONES.sloth[slothSide]);
    const slothTrunk = Math.round((slothX + (rnd() < 0.5 ? -1 : 1) * between(4, 9)) * 10) / 10;
    const toucanX = inZone(ZONES.toucan[toucanSide]);
    const toucanTrunk = Math.round((toucanX + (toucanSide === "left" ? -1 : 1) * between(4, 8)) * 10) / 10;
    const hosts = [slothTrunk, toucanTrunk];
    const extras = spread(int(1, 2)).filter((x) => hosts.every((h) => Math.abs(h - x) >= 8));
    const trunks = [...hosts, ...extras].sort((a, b) => a - b).map((x) => ({ x, w: int(18, 36) }));
    const leafSet = () =>
      BASE_LEAVES.map((l) => ({ ...l, r: l.r + between(-8, 8), c: pick(LEAF_COLORS), d: -between(0, 9) }));

    return {
      vines: spread(int(5, 7)).map((x) => ({ x, h: between(14, 38), dur: between(10, 16), d: -between(0, 16) })),
      trunks,
      leaves: { left: leafSet(), right: leafSet() },
      motes: Array.from({ length: 10 }, () => ({ x: between(3, 97), y: between(45, 88), dur: between(12, 20), d: -between(0, 20) })),
      sloth: {
        side: slothSide,
        x: slothX,
        y: int(125, 185),
        trunk: slothTrunk,
        over: int(30, 70),
        tilt: between(-4, 4),
        swing: between(12, 17),
        d: -between(0, 17),
      },
      toucan: { side: toucanSide, x: toucanX, y: between(30, 46), trunk: toucanTrunk, tilt: between(-5, 5), d: -between(0, 16) },
      butterfly: (() => {
        const side = rnd() < 0.5 ? "left" : "right";
        return { x: inZone(ZONES.butterfly[side]), y: between(55, 65), dur: between(38, 54), d: -between(0, 54) };
      })(),
      tiger: (() => {
        const side = rnd() < 0.5 ? "left" : "right";
        const peek = between(28, 40);
        return { side, x: inZone(ZONES.tiger[side]), peek, d: -between(0, peek) };
      })(),
    };
  }

  /** A fresh seed for each page view. */
  function randomSeed() {
    return Math.floor(Math.random() * 2 ** 31);
  }

  // ---- drawing: build the scene as an HTML string; jungle.css does the rest -------------------
  // Plain text, no DOM, so the same code renders in a browser and on a server.

  /** Escapes a value for use inside a double-quoted HTML attribute. */
  const attr = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  /**
   * One element: `cls` = space-separated class names without the jb- prefix, `style` = CSS custom
   * properties (--x …) and plain properties (camelCase), `kids` = child elements (HTML strings).
   */
  function el(cls, style, kids) {
    const classes = cls
      .split(" ")
      .map((c) => `jb-${c}`)
      .join(" ");
    const css = Object.entries(style || {})
      .map(([key, value]) => `${key.startsWith("--") ? key : key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${value}`)
      .join(";");
    return `<div class="${classes}"${css ? ` style="${attr(css)}"` : ""}>${(kids || []).join("")}</div>`;
  }

  const round1 = (n) => Math.round(n * 10) / 10;

  /** Class on the scene root while every animal gives a thumbs-up. */
  const CHEER = "jb-cheer";
  /** How long a thumbs-up lasts before everyone goes back to what they were doing (ms). */
  const CHEER_MS = 2000;

  /**
   * A branch growing from a tree trunk (x %) to an animal (x %), continuing `over` px past it.
   * Its tilt pivots at the animal's end, so the trunk end only slides along the upright trunk
   * and always stays attached to it. Thicker at the trunk.
   */
  function branch({ from, to, over, tilt, y, cls }) {
    const growsRight = to > from;
    const place = growsRight
      ? { left: `${from}%`, transformOrigin: `calc(100% - ${over}px) 50%` }
      : { right: `${round1(100 - from)}%`, transformOrigin: `${over}px 50%` };
    return el(`branch ${growsRight ? "grows-right" : "grows-left"} ${cls}`, {
      ...place,
      width: `calc(${round1(Math.abs(to - from))}% + ${over}px)`,
      "--y": y,
      "--tilt": `${tilt}deg`,
    });
  }

  /**
   * A sloth hanging from a branch under the canopy; it swings a little and blinks now and then.
   * While cheering it lets go with its right arm and holds it up, thumb up.
   */
  function sloth(at) {
    const patch = (side) => el(`sloth-patch sloth-patch-${side}`, null, [el("sloth-eye")]);
    return [
      branch({ from: at.trunk, to: at.x, over: at.over, tilt: at.tilt, y: `${at.y}px`, cls: "sloth-branch" }),
      el("sloth-spot", { "--x": `${at.x}%`, "--y": `${at.y}px`, "--swing": `${at.swing}s`, "--d": `${at.d}s` }, [
        el("sloth", null, [
          el("sloth-arm sloth-arm-left"),
          el("sloth-arm sloth-arm-right", null, [el("sloth-fist")]),
          el("sloth-body"),
          el("sloth-leg sloth-leg-left"),
          el("sloth-leg sloth-leg-right"),
          el("sloth-head", null, [el("sloth-mask"), patch("left"), patch("right"), el("sloth-nose"), el("sloth-smile")]),
        ]),
      ]),
    ];
  }

  /**
   * A toucan perched on a branch, facing the middle; it tilts its head once in a while. Its wing
   * stays folded out of sight behind the body until it cheers, then comes up with a thumb.
   */
  function toucan(at) {
    return [
      branch({ from: at.trunk, to: at.x, over: 24, tilt: at.tilt, y: `${at.y}%`, cls: "perch" }),
      el(`toucan-spot${at.side === "left" ? " face-right" : ""}`, { "--x": `${at.x}%`, "--y": at.y, "--d": `${at.d}s` }, [
        el("toucan", null, [
          el("toucan-tail"),
          el("toucan-wing"),
          el("toucan-body"),
          el("toucan-chest"),
          el("toucan-head", null, [el("toucan-beak"), el("toucan-eye")]),
        ]),
      ]),
    ];
  }

  /** A small butterfly drifting slowly along a loop low on one side; it cheers with a tiny arm. */
  function butterfly(at) {
    return el("flight", { "--bx": at.x, "--by": at.y, "--dur": `${at.dur}s`, "--d": `${at.d}s` }, [
      el("butterfly", null, [el("wing wing-left"), el("wing wing-right"), el("butterfly-body"), el("butterfly-arm")]),
    ]);
  }

  /**
   * A tiger that now and then slowly pops its head out of a bush near the bottom, looks around,
   * blinks and sinks back down. Every part shares one cycle (`--peek`) so the moves stay in sync.
   * While cheering it comes up and holds a paw up out of the bush, thumb up.
   */
  function tiger(at) {
    return el("tiger", { "--x": `${at.x}%`, "--peek": `${at.peek}s`, "--d": `${at.d}s` }, [
      el("tiger-head", null, [
        el("tiger-ear tiger-ear-left"),
        el("tiger-ear tiger-ear-right"),
        el("tiger-face", null, [
          el("tiger-eyes", null, [el("tiger-eye"), el("tiger-eye")]),
          el("tiger-muzzle"),
          el("tiger-nose"),
        ]),
      ]),
      el("tiger-paw"),
      el("bush"),
    ]);
  }

  function leafCluster(side, leaves) {
    return el(
      `cluster${side === "right" ? " cluster-right" : ""}`,
      null,
      leaves.map((l) => el("leaf", { "--w": `${l.w}px`, "--r": `${l.r}deg`, "--c": l.c, "--d": `${l.d}s`, "--x": `${l.x}px`, "--y": `${l.y}px` })),
    );
  }

  /** The whole scene, back to front. `cheer` has every animal give a thumbs-up. */
  function buildScene(layout, cheer) {
    const mist = (y, dur, d) => el("mist", { "--y": y, "--dur": dur, "--d": d });
    const scene = el(cheer ? "scene cheer" : "scene", null, [
      el("sun"),
      el("rays"),
      el("hills hills-far"),
      mist("44%", "95s", "-30s"),
      el("hills hills-mid"),
      ...layout.trunks.map((t) => el("trunk", { "--x": `${t.x}%`, "--w": `${t.w}px` })),
      el("hills hills-near"),
      tiger(layout.tiger),
      mist("70%", "120s", "-70s"),
      el("canopy"),
      ...layout.vines.map((v) => el("vine", { "--x": `${v.x}%`, "--h": `${v.h}vh`, "--dur": `${v.dur}s`, "--d": `${v.d}s` })),
      el("veil"),
      ...sloth(layout.sloth),
      ...toucan(layout.toucan),
      ...layout.motes.map((m) => el("mote", { "--x": `${m.x}%`, "--y": `${m.y}%`, "--dur": `${m.dur}s`, "--d": `${m.d}s` })),
      leafCluster("left", layout.leaves.left),
      leafCluster("right", layout.leaves.right),
      butterfly(layout.butterfly),
    ]);
    return scene.replace("<div ", '<div aria-hidden="true" ');
  }

  /**
   * The jungle as an HTML string, for rendering on a server (or anywhere without a DOM) so the
   * scene is there from the very first paint. Pass `{ seed }` to get the same layout again and
   * `{ cheer: true }` to render it already giving a thumbs-up.
   */
  function renderJungle(options = {}) {
    return buildScene(makeLayout(options.seed ?? randomSeed()), options.cheer);
  }

  /**
   * Adds the jungle as the first child of `container` (usually document.body) and returns
   * `{ seed, element, remove, thumbsUp, thumbsDown }`. Pass `{ seed }` to get the same layout
   * again. `thumbsUp()` has every animal raise a paw, wing or arm in a thumbs-up for 2 seconds, `thumbsDown()`
   * puts it back early. `{ cheer: true }` mounts it mid-thumbs-up.
   */
  function mountJungle(container, options = {}) {
    if (!container || typeof container.insertAdjacentHTML !== "function") {
      throw new TypeError("mountJungle: pass the element to put the jungle in, e.g. document.body");
    }
    const seed = options.seed ?? randomSeed();
    container.insertAdjacentHTML("afterbegin", renderJungle({ seed, cheer: options.cheer }));
    const element = container.firstElementChild;
    let timer;
    const thumbsDown = () => {
      clearTimeout(timer);
      element.classList.remove(CHEER);
    };
    // Calling it again while the hands are up starts the 2 seconds over.
    const thumbsUp = () => {
      clearTimeout(timer);
      element.classList.add(CHEER);
      timer = setTimeout(thumbsDown, CHEER_MS);
    };
    const remove = () => {
      clearTimeout(timer);
      element.remove();
    };
    if (options.cheer) timer = setTimeout(thumbsDown, CHEER_MS); // mounted mid-cheer: same 2 seconds
    return { seed, element, remove, thumbsUp, thumbsDown };
  }

  const api = { mountJungle, renderJungle, makeLayout, mulberry32, randomSeed, ZONES };
  if (typeof module === "object" && module.exports) module.exports = api; // Node (tests, servers)
  if (typeof window === "object") Object.assign(window, { mountJungle, renderJungle }); // browsers
})();
