/**
 * African desert background: a calm pastel Kalahari with red dunes, rocky koppies, camelthorn
 * acacias and dry grass, a meerkat family on its burrow, an agama lizard on a rock and a
 * bat-eared fox, drawn entirely with CSS (african-desert.css).
 *
 * Plain browser JavaScript, no build step. Load african-desert.css and this file, then:
 *
 *   const desert = mountAfricanDesert(document.body);              // new random layout
 *   const same = mountAfricanDesert(document.body, { seed: 42 });  // the same layout every time
 *   desert.thumbsUp();                                             // every animal gives a thumbs-up for 2 seconds
 *   desert.thumbsDown();                                           // back to the calm scene right away
 *   desert.remove();                                               // take it away again
 *
 * The scene is fixed to the viewport behind the page; put your content in a positioned element
 * with a z-index above 0. It is hidden from screen readers, and all motion stops when the visitor
 * has "reduce motion" turned on.
 */
(function () {
  "use strict";

  // ---- layout: random but tidy placement; the same seed always gives the same layout ----------
  // Animals and trees stay in the side zones so the middle of the screen (where content goes)
  // stays clear; the sky in the top-left corner, where the logo sits, stays empty.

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

  /** Side zones, in % of the width. Meerkats, fox and the lizard's rock: center. Acacias and grass: stem. */
  const ZONES = {
    meerkats: { left: [17, 20], right: [80, 83] },
    fox: { left: [10, 14], right: [86, 90] },
    rock: { left: [21, 24], right: [76, 79] },
    acacia: { left: [4, 24], right: [76, 96] },
    tuft: { left: [2, 26], right: [74, 98] },
    clouds: [55, 88],
  };

  const CROWNS = ["#b4c7a2", "#aac09b", "#bccdaa"];
  const GRASS = ["#e2d3a0", "#d9c891", "#e8dbaf"];

  /**
   * Units: koppies x %, w/h px, `far` = back row; acacias x %, h px (trunk), w px (crown), lean deg;
   * tufts x %, s = size; clouds x/y %, w px; meerkats/fox/rock side and x %; dust x/y %. `dur` is
   * seconds per loop, `d` an animation delay in s (negative = already mid-cycle).
   */
  function makeLayout(seed) {
    const rnd = mulberry32(seed);
    const between = (min, max) => Math.round((min + (max - min) * rnd()) * 10) / 10;
    const int = (min, max) => Math.floor(min + (max - min + 1) * rnd());
    const pick = (items) => items[Math.floor(rnd() * items.length)];
    const inZone = (zone) => between(zone[0], zone[1]);
    /** n positions spread across 0–100% (one per slot, jittered inside it) so they never bunch up. */
    const spread = (n) => Array.from({ length: n }, (_, i) => between(((i + 0.15) * 100) / n, ((i + 0.85) * 100) / n));

    // The meerkats take one side; the fox and the lizard's rock take the other.
    const meerkatSide = rnd() < 0.5 ? "left" : "right";
    const foxSide = meerkatSide === "left" ? "right" : "left";

    const acacia = (side) => ({
      x: inZone(ZONES.acacia[side]),
      h: int(110, 190),
      w: int(150, 230),
      lean: between(-6, 6),
      c: pick(CROWNS),
    });

    const koppieRow = (far) =>
      spread(far ? int(4, 6) : int(3, 4)).map((x) => ({
        x,
        w: far ? int(160, 300) : int(120, 220),
        h: far ? int(40, 80) : int(30, 60),
        far,
      }));

    const meerkat = (i) => {
      const look = between(9, 14);
      return { look, d: -between(0, look), duck: i === 1 }; // the middle one ducks now and then
    };

    const tufts = (side) => Array.from({ length: int(2, 3) }, () => ({ x: inZone(ZONES.tuft[side]), s: between(0.7, 1.2), c: pick(GRASS) }));

    return {
      koppies: [...koppieRow(true), ...koppieRow(false)],
      clouds: Array.from({ length: int(2, 3) }, () => ({
        x: inZone(ZONES.clouds),
        y: between(8, 24),
        w: int(120, 220),
        dur: between(60, 90),
        d: -between(0, 90),
      })),
      // One camelthorn on each side, sometimes a second, smaller one.
      acacias: [acacia("left"), acacia("right"), ...(rnd() < 0.5 ? [{ ...acacia(rnd() < 0.5 ? "left" : "right"), h: int(70, 100), w: int(100, 140) }] : [])],
      tufts: [...tufts("left"), ...tufts("right")],
      grass: { left: [pick(GRASS), pick(GRASS)], right: [pick(GRASS), pick(GRASS)] },
      dust: Array.from({ length: 10 }, () => ({ x: between(3, 97), y: between(45, 85), dur: between(14, 22), d: -between(0, 22) })),
      meerkats: { side: meerkatSide, x: inZone(ZONES.meerkats[meerkatSide]), mob: [meerkat(0), meerkat(1), meerkat(2)] },
      fox: { side: foxSide, x: inZone(ZONES.fox[foxSide]), d: -between(0, 12) },
      lizard: (() => {
        const pushups = between(14, 20);
        return { side: foxSide, x: inZone(ZONES.rock[foxSide]), pushups, d: -between(0, pushups) };
      })(),
    };
  }

  /** A fresh seed for each page view. */
  function randomSeed() {
    return Math.floor(Math.random() * 2 ** 31);
  }

  // ---- drawing: build the scene as an HTML string; african-desert.css does the rest -----------
  // Plain text, no DOM, so the same code renders in a browser and on a server.

  /** Escapes a value for use inside a double-quoted HTML attribute. */
  const attr = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  /**
   * One element: `cls` = space-separated class names without the af- prefix, `style` = CSS custom
   * properties (--x …) and plain properties (camelCase), `kids` = child elements (HTML strings).
   */
  function el(cls, style, kids) {
    const classes = cls
      .split(" ")
      .map((c) => `af-${c}`)
      .join(" ");
    const css = Object.entries(style || {})
      .map(([key, value]) => `${key.startsWith("--") ? key : key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${value}`)
      .join(";");
    return `<div class="${classes}"${css ? ` style="${attr(css)}"` : ""}>${(kids || []).join("")}</div>`;
  }

  /** A koppie: a low, rounded hill of piled boulders; the far row sits higher up and paler. */
  const koppie = (k) => el(`koppie${k.far ? " koppie-far" : ""}`, { "--x": `${k.x}%`, "--w": `${k.w}px`, "--h": `${k.h}px` });

  /** A camelthorn acacia: a leaning trunk that forks into two branches under a flat, wide crown. */
  function acacia(a) {
    return el("acacia", { "--x": `${a.x}%`, "--h": `${a.h}px`, "--w": `${a.w}px`, "--lean": `${a.lean}deg`, "--c": a.c }, [
      el("acacia-branch acacia-branch-left"),
      el("acacia-branch acacia-branch-right"),
      el("acacia-crown"),
    ]);
  }

  /** A tuft of dry grass. */
  const tuft = (t) => el("tuft", { "--x": `${t.x}%`, "--s": t.s, "--c": t.c });

  /**
   * One meerkat standing up, front-facing. It looks around now and then (the middle one also
   * ducks into the burrow); while cheering it raises its right paw, thumb up.
   */
  function meerkat(m, i) {
    const arm = (side) => el(`meerkat-arm meerkat-arm-${side}`, null, side === "right" ? [el("meerkat-fist")] : []);
    return el(`meerkat meerkat-${i}${m.duck ? " meerkat-ducks" : ""}`, { "--look": `${m.look}s`, "--d": `${m.d}s` }, [
      el("meerkat-tail"),
      el("meerkat-body", null, [el("meerkat-belly")]),
      el("meerkat-foot meerkat-foot-left"),
      el("meerkat-foot meerkat-foot-right"),
      el("meerkat-head", null, [
        el("meerkat-ear meerkat-ear-left"),
        el("meerkat-ear meerkat-ear-right"),
        el("meerkat-face", null, [el("meerkat-patch meerkat-patch-left"), el("meerkat-patch meerkat-patch-right"), el("meerkat-nose")]),
      ]),
      arm("left"),
      arm("right"),
    ]);
  }

  /** The meerkat family behind its burrow mound; the mound hides a meerkat when it ducks. */
  function meerkats(at) {
    return el(`meerkat-spot side-${at.side}`, { "--x": `${at.x}%` }, [el("burrow", null, at.mob.map(meerkat)), el("mound")]);
  }

  /**
   * A bat-eared fox sitting on the sand: huge dark-rimmed ears that twitch, a dark mask, a slow
   * blink and a swishing dark-tipped tail. While cheering it raises its right front paw beside its
   * head, thumb up.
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
   * An agama lizard (blue body, peach head) basking on a flat rock, facing the middle; now and then
   * it does a few push-ups. While cheering it lifts a front leg with a little fist, thumb up.
   */
  function lizard(at) {
    return el(`rock-spot side-${at.side}`, { "--x": `${at.x}%`, "--pushups": `${at.pushups}s`, "--d": `${at.d}s` }, [
      el("rock"),
      el("lizard-face", null, [
        el("lizard", null, [
          el("lizard-leg lizard-leg-far lizard-leg-back"),
          el("lizard-leg lizard-leg-far lizard-leg-front"),
          el("lizard-tail"),
          el("lizard-body"),
          el("lizard-head", null, [el("lizard-eye")]),
          el("lizard-leg lizard-leg-back"),
          el("lizard-leg lizard-leg-front lizard-leg-wave", null, [el("lizard-fist")]),
        ]),
      ]),
    ]);
  }

  /** Boulders and dry grass in one bottom corner (mirrored on the right). */
  function corner(side, grass) {
    return el(`corner corner-${side}`, null, [
      el("stone stone-big"),
      el("stone stone-mid"),
      el("grass grass-1", { "--c": grass[0] }),
      el("grass grass-2", { "--c": grass[1] }),
      el("stone stone-small"),
      el("grass grass-3", { "--c": grass[0] }),
    ]);
  }

  /** The whole scene, back to front. `cheer` has every animal give a thumbs-up. */
  function buildScene(layout, cheer) {
    const scene = el(cheer ? "scene cheer" : "scene", null, [
      el("sun"),
      ...layout.clouds.map((c) => el("cloud", { "--x": `${c.x}%`, "--y": `${c.y}%`, "--w": `${c.w}px`, "--dur": `${c.dur}s`, "--d": `${c.d}s` })),
      ...layout.koppies.filter((k) => k.far).map(koppie),
      el("dunes dunes-far"),
      ...layout.koppies.filter((k) => !k.far).map(koppie),
      el("haze"),
      el("dunes dunes-near"),
      ...[...layout.acacias].sort((a, b) => a.h - b.h).map(acacia), // smaller (farther) trees first
      el("ground"),
      ...layout.tufts.map(tuft),
      el("veil"),
      ...layout.dust.map((p) => el("dust", { "--x": `${p.x}%`, "--y": `${p.y}%`, "--dur": `${p.dur}s`, "--d": `${p.d}s` })),
      corner("left", layout.grass.left),
      corner("right", layout.grass.right),
      lizard(layout.lizard),
      meerkats(layout.meerkats),
      fox(layout.fox),
    ]);
    return scene.replace("<div ", '<div aria-hidden="true" ');
  }

  /**
   * The African desert as an HTML string, for rendering on a server (or anywhere without a DOM) so
   * the scene is there from the very first paint. Pass `{ seed }` to get the same layout again and
   * `{ cheer: true }` to render it already giving a thumbs-up.
   */
  function renderAfricanDesert(options = {}) {
    return buildScene(makeLayout(options.seed ?? randomSeed()), options.cheer);
  }

  /** Class on the scene root while every animal gives a thumbs-up. */
  const CHEER = "af-cheer";
  /** How long a thumbs-up lasts before everyone goes back to what they were doing (ms). */
  const CHEER_MS = 2000;

  /**
   * Adds the African desert as the first child of `container` (usually document.body) and returns
   * `{ seed, element, remove, thumbsUp, thumbsDown }`. Pass `{ seed }` to get the same layout
   * again. `thumbsUp()` has every animal raise a paw or leg in a thumbs-up for 2 seconds,
   * `thumbsDown()` puts it back early. `{ cheer: true }` mounts it mid-thumbs-up.
   */
  function mountAfricanDesert(container, options = {}) {
    if (!container || typeof container.insertAdjacentHTML !== "function") {
      throw new TypeError("mountAfricanDesert: pass the element to put the African desert in, e.g. document.body");
    }
    const seed = options.seed ?? randomSeed();
    container.insertAdjacentHTML("afterbegin", renderAfricanDesert({ seed, cheer: options.cheer }));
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

  const api = { mountAfricanDesert, renderAfricanDesert, makeLayout, mulberry32, randomSeed, ZONES };
  if (typeof module === "object" && module.exports) module.exports = api; // Node (tests, servers)
  if (typeof window === "object") Object.assign(window, { mountAfricanDesert, renderAfricanDesert }); // browsers
})();
