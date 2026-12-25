/**
 * Deep sea background: a calm pastel sea floor with fish, crabs and the occasional submarine,
 * drawn entirely with CSS (deep-sea.css).
 *
 * Plain browser JavaScript, no build step. Load deep-sea.css and this file, then:
 *
 *   const sea = mountDeepSea(document.body);              // new random layout
 *   const same = mountDeepSea(document.body, { seed: 42 }); // the same layout every time
 *   sea.thumbsUp();                                       // everyone gives a thumbs-up for 2 seconds
 *   sea.thumbsDown();                                     // back to the calm scene right away
 *   sea.remove();                                         // take it away again
 *
 * The scene is fixed to the viewport behind the page; put your content in a positioned element
 * with a z-index above 0. It is hidden from screen readers, and all motion stops when the visitor
 * has "reduce motion" turned on.
 */
(function () {
  "use strict";

  // ---- layout: random but tidy placement; the same seed always gives the same layout ----------
  // Fish, crabs and the submarine stay in the side zones so the middle of the screen (where
  // content goes) stays clear, and nothing swims through the top-left corner, where the logo sits.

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

  /**
   * Side zones, in % of the width. Fish: where the left end of the swim starts (it swims `dx` vw
   * to the right and back). Crabs: center. Submarine: its stopping point's distance from its own
   * screen edge. Kelp: stems.
   */
  const ZONES = {
    fish: { left: [3, 10], right: [73, 80] },
    fishSwim: [6, 10],
    crab: { left: [17, 23], right: [77, 83] },
    sub: [3, 9],
    kelp: { left: [1, 25], right: [75, 99] },
  };

  const FISH = [
    { body: "#e8b993", fin: "#d9a27e" }, // peach
    { body: "#d9cdea", fin: "#c2b2da" }, // lilac
    { body: "#f0dcae", fin: "#e0c58c" }, // butter
    { body: "#bcd0e2", fin: "#a2bbd2" }, // sky
    { body: "#ebc4c0", fin: "#dba8a3" }, // rose
  ];
  const KELP = ["#a9c7b4", "#9fc0ae", "#b3cfbc", "#a4c3b2"];
  const CORAL = ["#ebc4b0", "#d9cdea", "#ebc4c0", "#f0dcae"];

  /**
   * Units: fish x % (left end of the swim), dx vw, y %, s = size; crabs x %, `shuffle` = seconds per
   * scuttle cycle; submarine side, x % from its screen edge, y %, `trip` = seconds per visit;
   * kelp x %, h vh; bubbles x %; specks x/y %. `dur` is seconds per loop, `d` an animation delay in s
   * (negative = already mid-cycle).
   */
  function makeLayout(seed) {
    const rnd = mulberry32(seed);
    const between = (min, max) => Math.round((min + (max - min) * rnd()) * 10) / 10;
    const int = (min, max) => Math.floor(min + (max - min + 1) * rnd());
    const pick = (items) => items[Math.floor(rnd() * items.length)];
    const inZone = (zone) => between(zone[0], zone[1]);
    /** n different items, in random order. */
    const several = (items, n) => {
      const pool = [...items];
      return Array.from({ length: n }, () => pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    };

    // Three fish: one on each side and a third on a random side. The two on one side swim at
    // different depths. Left-side fish stay below the logo corner.
    const fishSides = ["left", "right", rnd() < 0.5 ? "left" : "right"];
    const bands = { left: [[40, 52], [58, 68]], right: [[18, 34], [44, 62]] };
    const used = { left: 0, right: 0 };
    const colors = several(FISH, 3);
    const fish = fishSides.map((side, i) => {
      const band = bands[side][used[side]++];
      const dur = between(26, 38);
      return {
        side,
        x: inZone(ZONES.fish[side]),
        dx: inZone(ZONES.fishSwim),
        y: between(band[0], band[1]),
        s: between(0.8, 1.1),
        ...colors[i],
        dur,
        d: -between(0, dur),
      };
    });

    const crab = (side) => {
      const shuffle = between(18, 26);
      return { side, x: inZone(ZONES.crab[side]), shuffle, d: -between(0, shuffle) };
    };

    // The submarine visits from the right, high up, or from the left, lower down (below the logo).
    const subSide = rnd() < 0.65 ? "right" : "left";
    const trip = between(50, 70);

    const kelp = (side) =>
      Array.from({ length: int(3, 4) }, () => ({
        x: inZone(ZONES.kelp[side]),
        h: between(18, 42),
        c: pick(KELP),
        dur: between(9, 14),
        d: -between(0, 14),
      })).sort((a, b) => b.h - a.h); // tallest (farthest) first

    return {
      kelp: [...kelp("left"), ...kelp("right")],
      coral: { left: several(CORAL, 3), right: several(CORAL, 3) },
      bubbles: Array.from({ length: 4 }, (_, i) => ({
        x: i < 2 ? between(4, 24) : between(76, 96),
        dur: between(9, 15),
        d: -between(0, 15),
      })),
      specks: Array.from({ length: 14 }, () => ({ x: between(2, 98), y: between(5, 70), dur: between(22, 34), d: -between(0, 34) })),
      fish,
      crabs: [crab("left"), crab("right")],
      sub: {
        side: subSide,
        x: inZone(ZONES.sub),
        y: subSide === "right" ? between(14, 28) : between(38, 48),
        trip,
        d: -between(0, trip),
      },
    };
  }

  /** A fresh seed for each page view. */
  function randomSeed() {
    return Math.floor(Math.random() * 2 ** 31);
  }

  // ---- drawing: build the scene as an HTML string; deep-sea.css does the rest -----------------
  // Plain text, no DOM, so the same code renders in a browser and on a server.

  /** Escapes a value for use inside a double-quoted HTML attribute. */
  const attr = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  /**
   * One element: `cls` = space-separated class names without the ds- prefix, `style` = CSS custom
   * properties (--x …) and plain properties (camelCase), `kids` = child elements (HTML strings).
   */
  function el(cls, style, kids) {
    const classes = cls
      .split(" ")
      .map((c) => `ds-${c}`)
      .join(" ");
    const css = Object.entries(style || {})
      .map(([key, value]) => `${key.startsWith("--") ? key : key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${value}`)
      .join(";");
    return `<div class="${classes}"${css ? ` style="${attr(css)}"` : ""}>${(kids || []).join("")}</div>`;
  }

  /**
   * A fish swimming back and forth along a side zone, turning at each end. Its side fin rests
   * along the body; while cheering it comes up over the back as a fist, thumb up.
   */
  function fish(f, i) {
    return el(
      `fish-swim fish-${i}`,
      { "--x": `${f.x}%`, "--y": `${f.y}%`, "--dx": `${f.dx}vw`, "--s": f.s, "--body": f.body, "--fin": f.fin, "--dur": `${f.dur}s`, "--d": `${f.d}s` },
      [
        el("fish-face", null, [
          el("fish", null, [el("fish-tail"), el("fish-dorsal"), el("fish-body", null, [el("fish-eye"), el("fish-mouth")]), el("fish-fin", null, [el("fish-fist")])]),
        ]),
      ],
    );
  }

  /**
   * A front-facing crab on the sand that now and then shuffles sideways and snaps a claw. While
   * cheering it lifts its right claw high, the claw's moving finger pointing up as the thumb.
   */
  function crab(c, i) {
    const claw = (side) => el(`crab-arm crab-arm-${side}`, null, [el("crab-claw", null, [el("crab-finger")])]);
    const legs = (side) => el(`crab-legs crab-legs-${side}`, null, [el("crab-leg"), el("crab-leg"), el("crab-leg")]);
    return el(`crab-spot crab-${i}`, { "--x": `${c.x}%`, "--shuffle": `${c.shuffle}s`, "--d": `${c.d}s` }, [
      el("crab", null, [
        legs("left"),
        legs("right"),
        claw("left"),
        claw("right"),
        el("crab-body", null, [el("crab-smile")]),
        el("crab-stalk crab-stalk-left", null, [el("crab-eye")]),
        el("crab-stalk crab-stalk-right", null, [el("crab-eye")]),
      ]),
    ]);
  }

  /**
   * The submarine: most of the time it is out of sight past its screen edge; once per trip it
   * glides in, hovers with the propeller turning and backs out again. While cheering it comes in
   * wherever it is and unfolds its arm into a thumbs-up.
   */
  function submarine(s) {
    return el(`sub-spot sub-${s.side}`, { "--x": s.x, "--y": `${s.y}%`, "--trip": `${s.trip}s`, "--d": `${s.d}s` }, [
      el("sub-visit", null, [
        el("sub-bob", null, [
          el("sub", null, [
            el("sub-periscope"),
            el("sub-tower"),
            el("sub-arm", null, [el("sub-forearm", null, [el("sub-fist")])]),
            el("sub-hull", null, [el("sub-porthole"), el("sub-porthole"), el("sub-porthole")]),
            el("sub-fin"),
            el("sub-propeller"),
          ]),
        ]),
      ]),
    ]);
  }

  /** A clump of coral and rocks in one bottom corner (mirrored on the right). */
  function reef(side, colors) {
    return el(`reef reef-${side}`, null, [
      el("rock rock-big"),
      el("coral coral-fan", { "--c": colors[0] }),
      el("coral coral-branch", { "--c": colors[1] }, [el("coral-twig"), el("coral-twig"), el("coral-twig")]),
      el("coral coral-brain", { "--c": colors[2] }),
      el("rock rock-small"),
      el("starfish"),
      el("shell"),
    ]);
  }

  /** The whole scene, back to front. `cheer` has every character give a thumbs-up. */
  function buildScene(layout, cheer) {
    const scene = el(cheer ? "scene cheer" : "scene", null, [
      el("glow"),
      el("rays"),
      el("ridge ridge-far"),
      el("ridge ridge-near"),
      submarine(layout.sub),
      ...layout.kelp.map((k) => el("kelp", { "--x": `${k.x}%`, "--h": `${k.h}vh`, "--c": k.c, "--dur": `${k.dur}s`, "--d": `${k.d}s` })),
      el("sand"),
      el("veil"),
      ...layout.specks.map((p) => el("speck", { "--x": `${p.x}%`, "--y": `${p.y}%`, "--dur": `${p.dur}s`, "--d": `${p.d}s` })),
      ...layout.bubbles.map((b) => el("bubbles", { "--x": `${b.x}%`, "--dur": `${b.dur}s`, "--d": `${b.d}s` }, [el("bubble"), el("bubble"), el("bubble")])),
      ...layout.fish.map((f, i) => fish(f, i)),
      reef("left", layout.coral.left),
      reef("right", layout.coral.right),
      ...layout.crabs.map((c, i) => crab(c, i)),
    ]);
    return scene.replace("<div ", '<div aria-hidden="true" ');
  }

  /**
   * The deep sea as an HTML string, for rendering on a server (or anywhere without a DOM) so the
   * scene is there from the very first paint. Pass `{ seed }` to get the same layout again and
   * `{ cheer: true }` to render it already giving a thumbs-up.
   */
  function renderDeepSea(options = {}) {
    return buildScene(makeLayout(options.seed ?? randomSeed()), options.cheer);
  }

  /** Class on the scene root while every character gives a thumbs-up. */
  const CHEER = "ds-cheer";
  /** How long a thumbs-up lasts before everyone goes back to what they were doing (ms). */
  const CHEER_MS = 2000;

  /**
   * Adds the deep sea as the first child of `container` (usually document.body) and returns
   * `{ seed, element, remove, thumbsUp, thumbsDown }`. Pass `{ seed }` to get the same layout
   * again. `thumbsUp()` has every fish, crab and the submarine give a thumbs-up for 2 seconds,
   * `thumbsDown()` puts them back early. `{ cheer: true }` mounts it mid-thumbs-up.
   */
  function mountDeepSea(container, options = {}) {
    if (!container || typeof container.insertAdjacentHTML !== "function") {
      throw new TypeError("mountDeepSea: pass the element to put the deep sea in, e.g. document.body");
    }
    const seed = options.seed ?? randomSeed();
    container.insertAdjacentHTML("afterbegin", renderDeepSea({ seed, cheer: options.cheer }));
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

  const api = { mountDeepSea, renderDeepSea, makeLayout, mulberry32, randomSeed, ZONES };
  if (typeof module === "object" && module.exports) module.exports = api; // Node (tests, servers)
  if (typeof window === "object") Object.assign(window, { mountDeepSea, renderDeepSea }); // browsers
})();
