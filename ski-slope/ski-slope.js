/**
 * Ski slope background: a calm pastel winter mountain with skiers jumping a kicker, a chairlift,
 * a bear family and two squirrels, drawn entirely with CSS (ski-slope.css).
 *
 * Plain browser JavaScript, no build step. Load ski-slope.css and this file, then:
 *
 *   const slope = mountSkiSlope(document.body);              // new random layout
 *   const same = mountSkiSlope(document.body, { seed: 42 }); // the same layout every time
 *   slope.thumbsUp();                                       // everyone gives a thumbs-up for 2 seconds
 *   slope.thumbsDown();                                     // back to the calm scene right away
 *   slope.remove();                                         // take it away again
 *
 * The scene is fixed to the viewport behind the page; put your content in a positioned element
 * with a z-index above 0. It is hidden from screen readers, and all motion stops when the visitor
 * has "reduce motion" turned on.
 */
(function () {
  "use strict";

  // ---- layout: random but tidy placement; the same seed always gives the same layout ----------
  // One bottom corner holds the ski hill (skiers ride toward the middle and fade out before it),
  // the other the bears. Everything with a face stays out of the middle of the screen.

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

  /** Placement ranges, in % of the width measured from the element's own screen edge. */
  const ZONES = {
    bears: [3, 8],
    stump: [17, 21],
    hopper: [3, 7],
    farSkiers: [6, 14], // a zigzag spans about 7% more toward the middle
    cloud: [34, 86],
    pinesClear: [30, 70],
  };

  const TRICKS = ["backflip", "three-sixty", "daffy", "grab"];
  const JACKETS = ["#e8b993", "#d9cdea", "#bcd0e2", "#ebc4c0", "#c9dcc0", "#f0dcae", "#d8a397"];
  const HATS = ["#d8a397", "#e6dcf1", "#e8b993", "#b7c7d6", "#c9dcc0", "#ebc4c0"];
  const PANTS = ["#8f9aa5", "#9aa6a0", "#8a95a0", "#a39a8c", "#9d90ae"];
  const SKIS = ["#e8b993", "#9fb4c7", "#d8a397", "#a8c4ae", "#c4b2d8"];
  const SKINS = ["#efd3bd", "#e0b898", "#c49a7a", "#9c7860"];
  const PINES = ["#a9c4b0", "#9fbca8", "#b3ccb8", "#a4bfae"];
  const SCARVES = ["#d8a397", "#bcd0e2", "#e6dcf1", "#e8b993"];

  /**
   * Units: ridges = polygon points [x %, y % from the top of the range]; clouds x/y %, w u;
   * flakes x %, s px; pines x/b %, h u; side = "left" | "right"; other x values are % from that
   * side's screen edge. `u` is the scene's size unit (about 1px on a laptop, smaller on phones).
   * `dur` is seconds per loop, `d` an animation delay in s (negative = already mid-cycle).
   */
  function makeLayout(seed) {
    const rnd = mulberry32(seed);
    const between = (min, max) => Math.round((min + (max - min) * rnd()) * 10) / 10;
    const int = (min, max) => Math.floor(min + (max - min + 1) * rnd());
    const pick = (items) => items[Math.floor(rnd() * items.length)];
    const spread = (n) => Array.from({ length: n }, (_, i) => between(((i + 0.2) * 100) / n, ((i + 0.8) * 100) / n));
    const inZone = (zone) => between(zone[0], zone[1]);
    const round1 = (n) => Math.round(n * 10) / 10;
    const skier = (trick, dur, d) => ({
      trick,
      jacket: pick(JACKETS),
      hat: pick(HATS),
      pants: pick(PANTS),
      skis: pick(SKIS),
      skin: pick(SKINS),
      dur,
      d,
    });
    const ridge = (n, high, low, calmLeft) => {
      const pts = [[0, between(low[0], low[1])]];
      for (let i = 0; i < n; i++) {
        const x = between(((i + 0.25) * 100) / n, ((i + 0.75) * 100) / n);
        pts.push([x, calmLeft && x < 30 ? between(30, 50) : between(high[0], high[1])]);
        if (i < n - 1) pts.push([round1(((i + 1) * 100) / n + between(-2, 2)), between(low[0], low[1])]);
      }
      pts.push([100, between(low[0], low[1])]);
      return pts;
    };

    const skiSide = rnd() < 0.5 ? "left" : "right";
    const bearSide = skiSide === "left" ? "right" : "left";
    // Three skiers a third of a loop apart, each with a different trick.
    const slopeDur = between(20, 26);
    const slopeD = -between(0, slopeDur);
    const tricks = TRICKS.slice();
    const takeTrick = () => tricks.splice(Math.floor(rnd() * tricks.length), 1)[0];
    const farDur = between(26, 34);
    const farD = -between(0, farDur);
    const hopDur = between(26, 34);

    return {
      ridges: { far: ridge(6, [0, 22], [50, 72], true), near: ridge(8, [10, 35], [55, 75], false) },
      clouds: Array.from({ length: int(2, 3) }, () => ({
        x: inZone(ZONES.cloud),
        y: between(8, 24),
        w: int(150, 240),
        dur: between(50, 80),
        d: -between(0, 80),
      })),
      flakes: Array.from({ length: 22 }, () => ({ x: between(2, 98), s: between(3, 6), dur: between(18, 32), d: -between(0, 32) })),
      pines: spread(int(10, 14))
        .filter((x) => x < ZONES.pinesClear[0] || x > ZONES.pinesClear[1])
        .map((x) => ({ x, b: between(27, 32), h: int(40, 74), c: pick(PINES) }))
        .sort((p, q) => q.b - p.b),
      slope: {
        side: skiSide,
        s: between(0.9, 1),
        skiers: [0, 1, 2].map((i) => skier(takeTrick(), slopeDur, round1(slopeD - (i * slopeDur) / 3))),
      },
      lift: { side: skiSide, dur: between(60, 80), d: -between(0, 80) },
      farSkiers: {
        side: bearSide,
        x: inZone(ZONES.farSkiers),
        skiers: [0, 1].map((i) => skier("none", farDur, round1(farD - (i * farDur) / 2))),
      },
      bears: { side: bearSide, x: inZone(ZONES.bears), scarf: pick(SCARVES), hat: pick(HATS), d: -between(0, 16) },
      squirrels: {
        stump: { side: bearSide, x: inZone(ZONES.stump), d: -between(0, 12) },
        hopper: { side: skiSide, x: inZone(ZONES.hopper), dur: hopDur, d: -between(0, hopDur) },
      },
    };
  }

  /** A fresh seed for each page view. */
  function randomSeed() {
    return Math.floor(Math.random() * 2 ** 31);
  }

  // ---- drawing: build the scene as an HTML string; ski-slope.css does the rest ---------------
  // Plain text, no DOM, so the same code renders in a browser and on a server.

  /** Escapes a value for use inside a double-quoted HTML attribute. */
  const attr = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  /**
   * One element: `cls` = space-separated class names without the sk- prefix, `style` = CSS custom
   * properties (--x …) and plain properties (camelCase), `kids` = child elements (HTML strings).
   */
  function el(cls, style, kids) {
    const classes = cls
      .split(" ")
      .map((c) => `sk-${c}`)
      .join(" ");
    const css = Object.entries(style || {})
      .map(([key, value]) => `${key.startsWith("--") ? key : key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${value}`)
      .join(";");
    return `<div class="${classes}"${css ? ` style="${attr(css)}"` : ""}>${(kids || []).join("")}</div>`;
  }

  const round2 = (n) => Math.round(n * 100) / 100;
  /** A length in scene units. */
  const U = (n) => `calc(var(--u) * ${round2(n)})`;
  const angleOf = ([ax, ay], [bx, by]) => (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
  const dist = ([ax, ay], [bx, by]) => Math.hypot(bx - ax, by - ay);

  /** Two-bone IK: where the middle joint (knee, elbow) goes; bend -1 or 1 picks the side. */
  function joint(a, c, l1, l2, bend) {
    const d = Math.min(dist(a, c), l1 + l2 - 0.01);
    const base = Math.atan2(c[1] - a[1], c[0] - a[0]);
    const alpha = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
    const t = base + bend * alpha;
    return [a[0] + l1 * Math.cos(t), a[1] + l1 * Math.sin(t)];
  }

  // ---- the skier, in scene units, facing right, in a low tuck ----------------------------------
  // (0, 0) is where the skis touch the snow; y grows downward like CSS.

  const RIG = {
    hip: [-4, -27],
    shoulder: [5, -46],
    hand: [16, -33],
    poleTip: [-14, -12],
    footNear: [2, -3.5],
    footFar: [-2, -3.5],
    head: [9, -55],
  };
  const BONES = { thigh: 14, shin: 14, upper: 10, fore: 9.5 };

  /** Bone angles (degrees) of the tuck. */
  const POSE = (() => {
    const leg = (foot) => {
      const knee = joint(RIG.hip, foot, BONES.thigh, BONES.shin, -1); // knee forward
      const thigh = angleOf(RIG.hip, knee);
      const shin = angleOf(knee, foot);
      return { thigh, shin, shinRel: shin - thigh };
    };
    const elbow = joint(RIG.shoulder, RIG.hand, BONES.upper, BONES.fore, 1); // elbow down
    const upper = angleOf(RIG.shoulder, elbow);
    const fore = angleOf(elbow, RIG.hand);
    return {
      near: leg(RIG.footNear),
      far: leg(RIG.footFar),
      torso: angleOf(RIG.hip, RIG.shoulder),
      upper,
      fore,
      foreRel: fore - upper,
      poleRel: angleOf(RIG.hand, RIG.poleTip) - fore,
    };
  })();

  /** Extra rotation (degrees) each limb swings to at the top of the trick; 0 = it stays put. */
  function trickPose(trick) {
    if (trick === "daffy") {
      // One leg kicked forward, one back, arm up.
      return {
        thighNear: -60,
        thighFar: 50,
        shinNear: -POSE.near.shinRel,
        shinFar: -POSE.far.shinRel,
        upper: -40 - POSE.upper,
        fore: -POSE.foreRel,
      };
    }
    if (trick === "grab") {
      // Knees pulled up, leaning in, hand reaching down to the skis.
      const torso = 22;
      return { torso, thighNear: -30, thighFar: -30, shinNear: 25, shinFar: 25, upper: 95 - POSE.upper - torso, fore: -POSE.foreRel };
    }
    return {};
  }

  /** Absolute bone angles (degrees) of the near arm while cheering: raised, fist above the hat. */
  const CHEER_ARM = { upper: -55, fore: -80 };

  /**
   * A rounded bar (bone or pole) of length `len` and thickness `t`, turned `angle` degrees.
   * At the root it is placed at a point; as a child it starts at the end of its parent. `cheer` is
   * the angle it turns to instead while the scene cheers.
   */
  function bar(cls, { len, angle, t, at, pose, cheer, kids }) {
    const place = at ? { left: U(at[0]), top: U(at[1]) } : { left: "100%", top: "50%" };
    const posed = pose ? { "--pose": `${round2(pose)}deg` } : {};
    const cheered = cheer === undefined ? {} : { "--cheer": `${round2(cheer)}deg` };
    return el(`stick ${cls}${pose ? " posed" : ""}`, { ...place, "--len": U(len), "--t": U(t), "--a": `${round2(angle)}deg`, ...posed, ...cheered }, kids);
  }

  function leg(which, poses) {
    const p = POSE[which];
    const name = which === "near" ? "Near" : "Far";
    // The ski hangs off the foot, turned back to level, so it follows the leg in a trick.
    const ski = el("ski", { "--a": `${round2(-p.shin)}deg` }, [el("ski-board"), el("boot")]);
    return bar(`thigh leg-${which}`, {
      len: BONES.thigh,
      angle: p.thigh,
      t: 6.5,
      at: RIG.hip,
      pose: poses[`thigh${name}`],
      kids: [bar("shin", { len: BONES.shin, angle: p.shinRel, t: 5.8, pose: poses[`shin${name}`], kids: [ski] })],
    });
  }

  /** Torso with the near arm, its pole and the head. While cheering the arm comes up into a thumbs-up. */
  function body(poses) {
    const off = [RIG.head[0] - RIG.shoulder[0], RIG.head[1] - RIG.shoulder[1]];
    const r = (-POSE.torso * Math.PI) / 180;
    const hx = off[0] * Math.cos(r) - off[1] * Math.sin(r);
    const hy = off[0] * Math.sin(r) + off[1] * Math.cos(r);
    const head = el("head", { left: `calc(100% + ${U(hx - 7)})`, top: `calc(50% + ${U(hy - 7)})`, "--a": `${round2(-POSE.torso)}deg` }, [
      el("goggles"),
      el("pompom"),
    ]);
    const pole = bar("pole", { len: dist(RIG.hand, RIG.poleTip), angle: POSE.poleRel, t: 1.6 });
    const arm = bar("upper", {
      len: BONES.upper,
      angle: POSE.upper - POSE.torso,
      t: 5.5,
      pose: poses.upper,
      cheer: CHEER_ARM.upper - POSE.torso,
      kids: [
        bar("fore", {
          len: BONES.fore,
          angle: POSE.foreRel,
          t: 5,
          pose: poses.fore,
          cheer: CHEER_ARM.fore - CHEER_ARM.upper,
          // The fist is turned back against the forearm so it stands upright, thumb on top.
          kids: [pole, el("mitt", { "--fist": `${round2(-CHEER_ARM.fore)}deg` })],
        }),
      ],
    });
    return bar("torso", { len: dist(RIG.hip, RIG.shoulder), angle: POSE.torso, t: 11, at: RIG.hip, pose: poses.torso, kids: [arm, head] });
  }

  /** A skier's figure; `trick` adds the class that animates it in the air. */
  function figure(s) {
    const poses = trickPose(s.trick);
    return el(`flip trick-${s.trick}`, null, [leg("far", poses), body(poses), leg("near", poses)]);
  }

  const skierVars = (s) => ({
    "--dur": `${s.dur}s`,
    "--d": `${s.d}s`,
    "--jacket": s.jacket,
    "--hat": s.hat,
    "--pants": s.pants,
    "--skis": s.skis,
    "--skin": s.skin,
  });

  /** One skier riding the hill on a loop: x, y and tilt are separate layers (ride, air, lean). */
  function rider(s, i) {
    return el(`rider rider-${i}`, skierVars(s), [el("air", null, [el("lean", null, [figure(s)])])]);
  }

  /** The ski hill in one bottom corner (mirrored on the right) with its kicker and skiers. */
  function slope(at) {
    return el(`slope side-${at.side}`, { "--s": at.s }, [
      el("hill-rim"),
      el("hill"),
      ...at.skiers.map((s) => el("spray", { "--dur": `${s.dur}s`, "--d": `${s.d}s` })),
      ...at.skiers.map((s, i) => rider(s, i)),
    ]);
  }

  /** Tiny skiers zigzagging down the far hills. */
  function farSkiers(at) {
    return el(
      `far-skiers side-${at.side}`,
      { "--x": `${at.x}%` },
      at.skiers.map((s) => el("zigzag", skierVars(s), [el("turn", null, [figure(s)])])),
    );
  }

  /** A chairlift running up the far mountain on the ski side. */
  function lift(at) {
    const chairs = Array.from({ length: 6 }, (_, i) => el("chair-track", { "--d": `${round2(at.d - (i * at.dur) / 6)}s` }, [el("chair")]));
    return el(`lift side-${at.side}`, { "--dur": `${at.dur}s` }, [
      el("cable", null, [el("tower tower-1"), el("tower tower-2"), el("tower tower-3"), ...chairs]),
    ]);
  }

  /**
   * Front-facing sitting bear; the big one waves now and then, the cub wears a hat. While cheering
   * both raise their right paw, thumb up.
   */
  function bear(kind, at) {
    const extra = kind === "cub" ? [el("beanie")] : [];
    return el(`bear bear-${kind}`, null, [
      el("bear-arm bear-arm-left"),
      el("bear-arm bear-arm-right", null, [el("bear-fist")]),
      el("bear-body", null, [el("bear-belly")]),
      el("bear-foot bear-foot-left"),
      el("bear-foot bear-foot-right"),
      el("bear-scarf"),
      el("bear-head", null, [
        el("bear-ear bear-ear-left"),
        el("bear-ear bear-ear-right"),
        el("bear-face", null, [el("bear-eyes", null, [el("bear-eye"), el("bear-eye")]), el("bear-muzzle"), el("bear-nose")]),
        ...extra,
      ]),
    ]);
  }

  function bears(at) {
    return el(`bears side-${at.side}`, { "--x": `${at.x}%`, "--d": `${at.d}s`, "--scarf": at.scarf, "--hat": at.hat }, [
      el("big-pine"),
      el("drift"),
      bear("mama", at),
      bear("cub", at),
    ]);
  }

  /**
   * Side-view squirrel facing right (mirrored on the right side to face the middle). Its paw is
   * hidden behind the acorn until it cheers, then comes up with the thumb out.
   */
  function squirrel() {
    return el("squirrel", null, [
      el("tail"),
      el("sq-body", null, [el("sq-belly")]),
      el("sq-head", null, [el("sq-ear"), el("sq-eye"), el("sq-nose")]),
      el("acorn"),
      el("sq-foot"),
      el("sq-arm"),
    ]);
  }

  /** The whole scene, back to front. `cheer` has every character give a thumbs-up. */
  function buildScene(layout, cheer) {
    const polygon = (pts) => `polygon(0% 100%, ${pts.map(([x, y]) => `${x}% ${y}%`).join(", ")}, 100% 100%)`;
    const { stump, hopper } = layout.squirrels;
    const scene = el(cheer ? "scene cheer" : "scene", null, [
      el("sun"),
      ...layout.clouds.map((c) => el("cloud", { "--x": `${c.x}%`, "--y": `${c.y}%`, "--w": U(c.w), "--dur": `${c.dur}s`, "--d": `${c.d}s` })),
      el("range range-far", { clipPath: polygon(layout.ridges.far) }),
      lift(layout.lift),
      el("range range-near", { clipPath: polygon(layout.ridges.near) }),
      el("haze"),
      el("hills"),
      ...layout.pines.map((p) => el("pine", { "--x": `${p.x}%`, "--b": `${p.b}%`, "--h": U(p.h), "--c": p.c })),
      farSkiers(layout.farSkiers),
      el("field"),
      el("veil"),
      bears(layout.bears),
      el(`stump side-${stump.side}`, { "--x": `${stump.x}%`, "--d": `${stump.d}s` }, [el("stump-wood"), el("stump-snow"), squirrel()]),
      slope(layout.slope),
      el(`hopper side-${hopper.side}`, { "--x": `${hopper.x}%`, "--dur": `${hopper.dur}s`, "--d": `${hopper.d}s` }, [
        el("hop", null, [el("hop-face", null, [squirrel()])]),
      ]),
      ...layout.flakes.map((f) => el("flake", { "--x": `${f.x}%`, "--s": `${f.s}px`, "--dur": `${f.dur}s`, "--d": `${f.d}s` })),
    ]);
    return scene.replace("<div ", '<div aria-hidden="true" ');
  }

  /**
   * The ski slope as an HTML string, for rendering on a server (or anywhere without a DOM) so the
   * scene is there from the very first paint. Pass `{ seed }` to get the same layout again and
   * `{ cheer: true }` to render it already giving a thumbs-up.
   */
  function renderSkiSlope(options = {}) {
    return buildScene(makeLayout(options.seed ?? randomSeed()), options.cheer);
  }

  /** Class on the scene root while every character gives a thumbs-up. */
  const CHEER = "sk-cheer";
  /** How long a thumbs-up lasts before everyone goes back to what they were doing (ms). */
  const CHEER_MS = 2000;

  /**
   * Adds the ski slope as the first child of `container` (usually document.body) and returns
   * `{ seed, element, remove, thumbsUp, thumbsDown }`. Pass `{ seed }` to get the same layout
   * again. `thumbsUp()` has every character raise an arm in a thumbs-up for 2 seconds, `thumbsDown()`
   * puts it back early. `{ cheer: true }` mounts it mid-thumbs-up.
   */
  function mountSkiSlope(container, options = {}) {
    if (!container || typeof container.insertAdjacentHTML !== "function") {
      throw new TypeError("mountSkiSlope: pass the element to put the ski slope in, e.g. document.body");
    }
    const seed = options.seed ?? randomSeed();
    container.insertAdjacentHTML("afterbegin", renderSkiSlope({ seed, cheer: options.cheer }));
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

  const api = { mountSkiSlope, renderSkiSlope, makeLayout, mulberry32, randomSeed, ZONES, TRICKS };
  if (typeof module === "object" && module.exports) module.exports = api; // Node (tests, servers)
  if (typeof window === "object") Object.assign(window, { mountSkiSlope, renderSkiSlope }); // browsers
})();
