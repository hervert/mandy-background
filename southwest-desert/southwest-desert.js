/**
 * Southwest desert background: a calm pastel desert of the American Southwest (Sonoran saguaros and
 * prickly pear, Colorado Plateau mesas) with a prairie dog family on its burrow, a collared lizard
 * on a rock, a kit fox and the occasional tumbleweed, drawn entirely with CSS (southwest-desert.css).
 *
 * Plain browser JavaScript, no build step. Load southwest-desert.css and this file, then:
 *
 *   const desert = mountSouthwestDesert(document.body);              // new random layout
 *   const same = mountSouthwestDesert(document.body, { seed: 42 });  // the same layout every time
 *   desert.thumbsUp();                                      // every animal gives a thumbs-up for 2 seconds
 *   desert.thumbsDown();                                    // back to the calm scene right away
 *   desert.remove();                                        // take it away again
 *
 * The scene is fixed to the viewport behind the page; put your content in a positioned element
 * with a z-index above 0. It is hidden from screen readers, and all motion stops when the visitor
 * has "reduce motion" turned on.
 */
(function () {
  "use strict";

  // ---- layout: random but tidy placement; the same seed always gives the same layout ----------
  // Animals and cacti stay in the side zones so the middle of the screen (where content goes)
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

  /**
   * Side zones, in % of the width. Prairie dogs, fox and the lizard's rock: center. Saguaros: trunk.
   * Tumbleweed: where it comes to rest, as its distance from its own screen edge.
   */
  const ZONES = {
    prairieDogs: { left: [17, 20], right: [80, 83] },
    fox: { left: [10, 14], right: [86, 90] },
    rock: { left: [21, 24], right: [76, 79] },
    saguaro: { left: [3, 25], right: [75, 97] },
    tumbleweed: [14, 22],
    clouds: [55, 88],
  };

  const CACTUS = ["#a9c4a6", "#9fbc9f", "#b2cbac"];
  const FLOWERS = ["#ebc4c0", "#f0dcae", "#e6dcf1"];

  /**
   * Units: mesas x %, w/h px, `far` = back row; saguaros x %, h px, arms at a % of the height;
   * clouds x/y %, w px; prairie dogs/fox/rock side and x %; tumbleweed side, x % from its edge, `trip` =
   * seconds per visit; dust x/y %. `dur` is seconds per loop, `d` an animation delay in s (negative =
   * already mid-cycle).
   */
  function makeLayout(seed) {
    const rnd = mulberry32(seed);
    const between = (min, max) => Math.round((min + (max - min) * rnd()) * 10) / 10;
    const int = (min, max) => Math.floor(min + (max - min + 1) * rnd());
    const pick = (items) => items[Math.floor(rnd() * items.length)];
    const inZone = (zone) => between(zone[0], zone[1]);
    /** n positions spread across 0–100% (one per slot, jittered inside it) so they never bunch up. */
    const spread = (n) => Array.from({ length: n }, (_, i) => between(((i + 0.15) * 100) / n, ((i + 0.85) * 100) / n));

    // The prairie dogs take one side; the fox and the lizard's rock take the other.
    const dogSide = rnd() < 0.5 ? "left" : "right";
    const foxSide = dogSide === "left" ? "right" : "left";

    const saguaro = (side) =>
      Array.from({ length: int(1, 2) }, () => ({
        x: inZone(ZONES.saguaro[side]),
        h: int(130, 250),
        armL: rnd() < 0.85 ? int(35, 55) : 0, // % up the trunk; 0 = no arm on that side
        armR: rnd() < 0.85 ? int(40, 62) : 0,
        c: pick(CACTUS),
      }));

    const mesaRow = (far) =>
      spread(far ? int(4, 5) : int(3, 4)).map((x) => ({
        x,
        w: far ? int(180, 320) : int(140, 260),
        h: far ? int(60, 120) : int(40, 90),
        far,
      }));

    const dog = (i) => {
      const look = between(9, 14);
      return { look, d: -between(0, look), duck: i === 1 }; // the middle one ducks now and then
    };

    const trip = between(45, 60);

    return {
      mesas: [...mesaRow(true), ...mesaRow(false)],
      clouds: Array.from({ length: int(2, 3) }, () => ({
        x: inZone(ZONES.clouds),
        y: between(8, 24),
        w: int(120, 220),
        dur: between(60, 90),
        d: -between(0, 90),
      })),
      saguaros: [...saguaro("left"), ...saguaro("right")].sort((a, b) => b.h - a.h), // tallest (farthest) first
      flowers: { left: [pick(FLOWERS), pick(FLOWERS)], right: [pick(FLOWERS), pick(FLOWERS)] },
      dust: Array.from({ length: 10 }, () => ({ x: between(3, 97), y: between(45, 85), dur: between(14, 22), d: -between(0, 22) })),
      prairieDogs: { side: dogSide, x: inZone(ZONES.prairieDogs[dogSide]), mob: [dog(0), dog(1), dog(2)] },
      fox: { side: foxSide, x: inZone(ZONES.fox[foxSide]), d: -between(0, 12) },
      lizard: (() => {
        const pushups = between(14, 20);
        return { side: foxSide, x: inZone(ZONES.rock[foxSide]), pushups, d: -between(0, pushups) };
      })(),
      tumbleweed: { side: rnd() < 0.5 ? "left" : "right", x: inZone(ZONES.tumbleweed), trip, d: -between(0, trip) },
    };
  }

  /** A fresh seed for each page view. */
  function randomSeed() {
    return Math.floor(Math.random() * 2 ** 31);
  }

  // ---- drawing: build the scene as an HTML string; southwest-desert.css does the rest -------------------
  // Plain text, no DOM, so the same code renders in a browser and on a server.

  /** Escapes a value for use inside a double-quoted HTML attribute. */
  const attr = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  /**
   * One element: `cls` = space-separated class names without the sw- prefix, `style` = CSS custom
   * properties (--x …) and plain properties (camelCase), `kids` = child elements (HTML strings).
   */
  function el(cls, style, kids) {
    const classes = cls
      .split(" ")
      .map((c) => `sw-${c}`)
      .join(" ");
    const css = Object.entries(style || {})
      .map(([key, value]) => `${key.startsWith("--") ? key : key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${value}`)
      .join(";");
    return `<div class="${classes}"${css ? ` style="${attr(css)}"` : ""}>${(kids || []).join("")}</div>`;
  }

  /** A flat-topped mesa; the far row sits higher up and paler, behind the far dunes. */
  const mesa = (m) => el(`mesa${m.far ? " mesa-far" : ""}`, { "--x": `${m.x}%`, "--w": `${m.w}px`, "--h": `${m.h}px` });

  /** A saguaro: a ribbed trunk with up to two arms that bend upward. */
  function saguaro(s) {
    const arms = [];
    if (s.armL) arms.push(el("saguaro-arm saguaro-arm-left", { "--at": `${s.armL}%` }));
    if (s.armR) arms.push(el("saguaro-arm saguaro-arm-right", { "--at": `${s.armR}%` }));
    return el("saguaro", { "--x": `${s.x}%`, "--h": `${s.h}px`, "--c": s.c }, arms);
  }

  /**
   * One prairie dog standing up on its burrow, front-facing. It looks around now and then (the
   * middle one also ducks into the burrow); while cheering it raises its right paw, thumb up.
   */
  function pdog(m, i) {
    const arm = (side) => el(`pdog-arm pdog-arm-${side}`, null, side === "right" ? [el("pdog-fist")] : []);
    return el(`pdog pdog-${i}${m.duck ? " pdog-ducks" : ""}`, { "--look": `${m.look}s`, "--d": `${m.d}s` }, [
      el("pdog-tail"),
      el("pdog-body", null, [el("pdog-belly")]),
      el("pdog-foot pdog-foot-left"),
      el("pdog-foot pdog-foot-right"),
      el("pdog-head", null, [
        el("pdog-ear pdog-ear-left"),
        el("pdog-ear pdog-ear-right"),
        el("pdog-face", null, [el("pdog-eye pdog-eye-left"), el("pdog-eye pdog-eye-right"), el("pdog-nose")]),
      ]),
      arm("left"),
      arm("right"),
    ]);
  }

  /** The prairie dog family behind its burrow mound; the mound hides one when it ducks. */
  function prairieDogs(at) {
    return el(`pdog-spot side-${at.side}`, { "--x": `${at.x}%` }, [el("burrow", null, at.mob.map(pdog)), el("mound")]);
  }

  /**
   * A kit fox sitting on the sand: big ears that twitch, a slow blink and a swishing black-tipped
   * tail. While cheering it raises its right front paw beside its head, thumb up.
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
   * A collared lizard basking on a flat rock, facing the middle; now and then it does a few push-ups.
   * While cheering it lifts a front leg with a little fist, thumb up.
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

  /** A clump of prickly pear and rocks in one bottom corner (mirrored on the right). */
  function corner(side, flowers) {
    return el(`corner corner-${side}`, null, [
      el("stone stone-big"),
      el("pear pear-1"),
      el("pear pear-2", null, [el("bloom", { "--c": flowers[0] })]),
      el("pear pear-3", null, [el("bloom", { "--c": flowers[1] })]),
      el("pear pear-4"),
      el("stone stone-small"),
    ]);
  }

  /** The whole scene, back to front. `cheer` has every animal give a thumbs-up. */
  function buildScene(layout, cheer) {
    const tw = layout.tumbleweed;
    const scene = el(cheer ? "scene cheer" : "scene", null, [
      el("sun"),
      ...layout.clouds.map((c) => el("cloud", { "--x": `${c.x}%`, "--y": `${c.y}%`, "--w": `${c.w}px`, "--dur": `${c.dur}s`, "--d": `${c.d}s` })),
      ...layout.mesas.filter((m) => m.far).map(mesa),
      el("dunes dunes-far"),
      ...layout.mesas.filter((m) => !m.far).map(mesa),
      el("haze"),
      el("dunes dunes-near"),
      ...layout.saguaros.map(saguaro),
      el("ground"),
      el("veil"),
      ...layout.dust.map((p) => el("dust", { "--x": `${p.x}%`, "--y": `${p.y}%`, "--dur": `${p.dur}s`, "--d": `${p.d}s` })),
      corner("left", layout.flowers.left),
      corner("right", layout.flowers.right),
      el(`tumble-spot side-${tw.side}`, { "--x": tw.x, "--trip": `${tw.trip}s`, "--d": `${tw.d}s` }, [el("tumbleweed")]),
      lizard(layout.lizard),
      prairieDogs(layout.prairieDogs),
      fox(layout.fox),
    ]);
    return scene.replace("<div ", '<div aria-hidden="true" ');
  }

  /**
   * The desert as an HTML string, for rendering on a server (or anywhere without a DOM) so the
   * scene is there from the very first paint. Pass `{ seed }` to get the same layout again and
   * `{ cheer: true }` to render it already giving a thumbs-up.
   */
  function renderSouthwestDesert(options = {}) {
    return buildScene(makeLayout(options.seed ?? randomSeed()), options.cheer);
  }

  /** Class on the scene root while every animal gives a thumbs-up. */
  const CHEER = "sw-cheer";
  /** How long a thumbs-up lasts before everyone goes back to what they were doing (ms). */
  const CHEER_MS = 2000;

  /**
   * Adds the desert as the first child of `container` (usually document.body) and returns
   * `{ seed, element, remove, thumbsUp, thumbsDown }`. Pass `{ seed }` to get the same layout
   * again. `thumbsUp()` has every animal raise a paw or leg in a thumbs-up for 2 seconds,
   * `thumbsDown()` puts it back early. `{ cheer: true }` mounts it mid-thumbs-up.
   */
  function mountSouthwestDesert(container, options = {}) {
    if (!container || typeof container.insertAdjacentHTML !== "function") {
      throw new TypeError("mountSouthwestDesert: pass the element to put the desert in, e.g. document.body");
    }
    const seed = options.seed ?? randomSeed();
    container.insertAdjacentHTML("afterbegin", renderSouthwestDesert({ seed, cheer: options.cheer }));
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

  const api = { mountSouthwestDesert, renderSouthwestDesert, makeLayout, mulberry32, randomSeed, ZONES };
  if (typeof module === "object" && module.exports) module.exports = api; // Node (tests, servers)
  if (typeof window === "object") Object.assign(window, { mountSouthwestDesert, renderSouthwestDesert }); // browsers
})();
