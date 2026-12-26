/**
 * Sahara background: a calm pastel Sahara with tall sharp-crested dunes, a palm oasis, sandstone
 * rocks, a dromedary camel, a fennec fox and two jerboas, drawn entirely with CSS (sahara.css).
 *
 * Plain browser JavaScript, no build step. Load sahara.css and this file, then:
 *
 *   const sahara = mountSahara(document.body);              // new random layout
 *   const same = mountSahara(document.body, { seed: 42 });  // the same layout every time
 *   sahara.thumbsUp();                                      // every animal gives a thumbs-up for 2 seconds
 *   sahara.thumbsDown();                                    // back to the calm scene right away
 *   sahara.remove();                                        // take it away again
 *
 * The scene is fixed to the viewport behind the page; put your content in a positioned element
 * with a z-index above 0. It is hidden from screen readers, and all motion stops when the visitor
 * has "reduce motion" turned on.
 */
(function () {
  "use strict";

  // ---- layout: random but tidy placement; the same seed always gives the same layout ----------
  // Animals, palms and rocks stay in the side zones so the middle of the screen (where content
  // goes) stays clear; the sky in the top-left corner, where the logo sits, stays empty.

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

  /** Side zones, in % of the width (centers). The oasis fills the corner on the camel's side. */
  const ZONES = {
    camel: { left: [14, 18], right: [82, 86] },
    fox: { left: [8, 12], right: [88, 92] },
    jerboas: { left: [21, 24], right: [76, 79] },
    clouds: [55, 88],
  };

  /**
   * Units: dunes x %, w/h px, crest = % across where the peak is, `far` = back row; palms x px
   * from the corner's edge, h px, lean deg; clouds x/y %, w px; camel/fox/jerboas side and x %;
   * dust x/y %. `dur` is seconds per loop, `d` an animation delay in s (negative = already
   * mid-cycle).
   */
  function makeLayout(seed) {
    const rnd = mulberry32(seed);
    const between = (min, max) => Math.round((min + (max - min) * rnd()) * 10) / 10;
    const int = (min, max) => Math.floor(min + (max - min + 1) * rnd());
    const inZone = (zone) => between(zone[0], zone[1]);
    /** n positions spread across 0–100% (one per slot, jittered inside it) so they never bunch up. */
    const spread = (n) => Array.from({ length: n }, (_, i) => between(((i + 0.1) * 100) / n, ((i + 0.9) * 100) / n));

    // The camel stands by the oasis on one side; the fox and the jerboas take the other.
    const camelSide = rnd() < 0.5 ? "left" : "right";
    const foxSide = camelSide === "left" ? "right" : "left";

    const duneRow = (far) =>
      spread(far ? int(4, 5) : int(3, 4)).map((x) => ({
        x,
        w: far ? int(420, 620) : int(380, 560),
        h: far ? int(90, 150) : int(70, 120),
        crest: int(38, 62),
        far,
      }));

    const hops = () => {
      const dur = between(7, 11);
      return { dur, d: -between(0, dur) };
    };

    return {
      dunes: [...duneRow(true), ...duneRow(false)],
      clouds: Array.from({ length: int(1, 2) }, () => ({
        x: inZone(ZONES.clouds),
        y: between(8, 22),
        w: int(140, 220),
        dur: between(60, 90),
        d: -between(0, 90),
      })),
      palms: [
        { x: int(40, 60), h: int(210, 260), lean: between(4, 9) },
        { x: int(110, 140), h: int(160, 200), lean: between(-3, 4) },
        ...(rnd() < 0.6 ? [{ x: int(10, 25), h: int(130, 160), lean: between(9, 14) }] : []),
      ].map((p) => ({ ...p, d: -between(0, 10) })),
      dust: Array.from({ length: 10 }, () => ({ x: between(3, 97), y: between(45, 85), dur: between(14, 22), d: -between(0, 22) })),
      camel: { side: camelSide, x: inZone(ZONES.camel[camelSide]), d: -between(0, 12) },
      fox: { side: foxSide, x: inZone(ZONES.fox[foxSide]), d: -between(0, 12) },
      jerboas: { side: foxSide, x: inZone(ZONES.jerboas[foxSide]), hops: [hops(), hops()] },
    };
  }

  /** A fresh seed for each page view. */
  function randomSeed() {
    return Math.floor(Math.random() * 2 ** 31);
  }

  // ---- drawing: build the scene as an HTML string; sahara.css does the rest -------------------
  // Plain text, no DOM, so the same code renders in a browser and on a server.

  /** Escapes a value for use inside a double-quoted HTML attribute. */
  const attr = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  /**
   * One element: `cls` = space-separated class names without the sa- prefix, `style` = CSS custom
   * properties (--x …) and plain properties (camelCase), `kids` = child elements (HTML strings).
   */
  function el(cls, style, kids) {
    const classes = cls
      .split(" ")
      .map((c) => `sa-${c}`)
      .join(" ");
    const css = Object.entries(style || {})
      .map(([key, value]) => `${key.startsWith("--") ? key : key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${value}`)
      .join(";");
    return `<div class="${classes}"${css ? ` style="${attr(css)}"` : ""}>${(kids || []).join("")}</div>`;
  }

  /**
   * A dune with a sharp crest at `crest` % across: the slope facing the sun (right) is lit, the
   * other one shaded, split exactly at the crest.
   */
  function dune(d) {
    const c = d.crest;
    const pts = [
      [0, 100],
      [c * 0.45, 58],
      [c - 7, 12],
      [c, 0],
      [c + 6, 14],
      [c + (100 - c) * 0.55, 60],
      [100, 100],
    ];
    const clip = `polygon(${pts.map(([x, y]) => `${Math.round(x * 10) / 10}% ${y}%`).join(", ")})`;
    return el(`dune${d.far ? " dune-far" : ""}`, { "--x": `${d.x}%`, "--w": `${d.w}px`, "--h": `${d.h}px`, "--crest": `${c}%`, clipPath: clip });
  }

  /** A date palm: a ringed, leaning trunk with a crown of drooping fronds and a cluster of dates. */
  function palm(p) {
    const fronds = Array.from({ length: 7 }, (_, i) => el(`frond frond-${i}`));
    return el("palm", { "--x": `${p.x}px`, "--h": `${p.h}px`, "--lean": `${p.lean}deg`, "--d": `${p.d}s` }, [
      el("palm-crown", null, [...fronds, el("dates")]),
    ]);
  }

  /** The oasis in the camel's corner: a pool with grass around it and date palms (mirrored on the right). */
  function oasis(side, palms) {
    return el(`corner corner-${side}`, null, [
      ...palms.map(palm),
      el("pool"),
      el("reeds reeds-1"),
      el("reeds reeds-2"),
      el("reeds reeds-3"),
    ]);
  }

  /** Sandstone rocks and a dry shrub in the other corner (mirrored on the right). */
  function rocks(side) {
    return el(`corner corner-${side}`, null, [el("sandstone sandstone-big"), el("shrub"), el("sandstone sandstone-mid"), el("sandstone sandstone-small")]);
  }

  /**
   * A dromedary standing by the oasis, side view, facing the middle: it chews, nods a little,
   * swishes its tail and blinks under heavy lids. While cheering it lifts a front leg straight
   * out and its hoof closes into a fist, thumb up.
   */
  function camel(at) {
    const leg = (cls, kids) => el(`camel-leg ${cls}`, null, kids);
    return el(`camel-spot side-${at.side}`, { "--x": `${at.x}%`, "--d": `${at.d}s` }, [
      el("camel", null, [
        leg("camel-leg-far camel-leg-back"),
        leg("camel-leg-far camel-leg-front"),
        el("camel-tail"),
        el("camel-hump"),
        el("camel-body"),
        el("camel-neck", null, [el("camel-head", null, [el("camel-ear"), el("camel-eye"), el("camel-jaw")])]),
        leg("camel-leg-back"),
        leg("camel-leg-front camel-leg-wave", [el("camel-fist")]),
      ]),
    ]);
  }

  /**
   * A fennec fox sitting on the sand: huge ears that twitch, a slow blink and a swishing tail.
   * While cheering it raises its right front paw beside its head, thumb up.
   */
  function fox(at) {
    return el(`fox-spot side-${at.side}`, { "--x": `${at.x}%`, "--d": `${at.d}s` }, [
      el("fox", null, [
        el("fox-tail"),
        el("fox-body", null, [el("fox-chest")]),
        el("fox-leg fox-leg-left"),
        el("fox-leg fox-leg-right", null, [el("fox-fist")]),
        el("fox-head", null, [
          el("fox-ear fox-ear-left"),
          el("fox-ear fox-ear-right"),
          el("fox-face", null, [el("fox-eyes", null, [el("fox-eye"), el("fox-eye")]), el("fox-muzzle"), el("fox-nose")]),
        ]),
      ]),
    ]);
  }

  /**
   * A jerboa, side view, facing the middle: big ears, huge hind feet and a long tufted tail. It
   * hops on the spot now and then; while cheering it raises a tiny arm, thumb up.
   */
  function jerboa(h, i) {
    return el(`jerboa jerboa-${i}`, { "--dur": `${h.dur}s`, "--d": `${h.d}s` }, [
      el("jerboa-tail"),
      el("jerboa-ear jerboa-ear-far"),
      el("jerboa-foot"),
      el("jerboa-body"),
      el("jerboa-head", null, [el("jerboa-eye")]),
      el("jerboa-ear"),
      el("jerboa-arm", null, [el("jerboa-fist")]),
    ]);
  }

  /** The whole scene, back to front. `cheer` has every animal give a thumbs-up. */
  function buildScene(layout, cheer) {
    const { camel: c, fox: f, jerboas: j } = layout;
    const scene = el(cheer ? "scene cheer" : "scene", null, [
      el("sun"),
      ...layout.clouds.map((cl) => el("cloud", { "--x": `${cl.x}%`, "--y": `${cl.y}%`, "--w": `${cl.w}px`, "--dur": `${cl.dur}s`, "--d": `${cl.d}s` })),
      ...layout.dunes.filter((d) => d.far).map(dune),
      el("haze"),
      ...layout.dunes.filter((d) => !d.far).map(dune),
      el("ground"),
      el("veil"),
      ...layout.dust.map((p) => el("dust", { "--x": `${p.x}%`, "--y": `${p.y}%`, "--dur": `${p.dur}s`, "--d": `${p.d}s` })),
      oasis(c.side, layout.palms),
      rocks(f.side),
      el(`jerboa-spot side-${j.side}`, { "--x": `${j.x}%` }, j.hops.map(jerboa)),
      camel(c),
      fox(f),
    ]);
    return scene.replace("<div ", '<div aria-hidden="true" ');
  }

  /**
   * The Sahara as an HTML string, for rendering on a server (or anywhere without a DOM) so the
   * scene is there from the very first paint. Pass `{ seed }` to get the same layout again and
   * `{ cheer: true }` to render it already giving a thumbs-up.
   */
  function renderSahara(options = {}) {
    return buildScene(makeLayout(options.seed ?? randomSeed()), options.cheer);
  }

  /** Class on the scene root while every animal gives a thumbs-up. */
  const CHEER = "sa-cheer";
  /** How long a thumbs-up lasts before everyone goes back to what they were doing (ms). */
  const CHEER_MS = 2000;

  /**
   * Adds the Sahara as the first child of `container` (usually document.body) and returns
   * `{ seed, element, remove, thumbsUp, thumbsDown }`. Pass `{ seed }` to get the same layout
   * again. `thumbsUp()` has every animal raise a paw, leg or arm in a thumbs-up for 2 seconds,
   * `thumbsDown()` puts it back early. `{ cheer: true }` mounts it mid-thumbs-up.
   */
  function mountSahara(container, options = {}) {
    if (!container || typeof container.insertAdjacentHTML !== "function") {
      throw new TypeError("mountSahara: pass the element to put the Sahara in, e.g. document.body");
    }
    const seed = options.seed ?? randomSeed();
    container.insertAdjacentHTML("afterbegin", renderSahara({ seed, cheer: options.cheer }));
    const element = container.firstElementChild;
    let timer;
    const thumbsDown = () => {
      clearTimeout(timer);
      element.classList.remove(CHEER);
    };
    // Calling it again while the paws are up starts the 2 seconds over.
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

  const api = { mountSahara, renderSahara, makeLayout, mulberry32, randomSeed, ZONES };
  if (typeof module === "object" && module.exports) module.exports = api; // Node (tests, servers)
  if (typeof window === "object") Object.assign(window, { mountSahara, renderSahara }); // browsers
})();
