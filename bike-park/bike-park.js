/**
 * Bike park background: a calm pastel mountain bike park with dirt jumps and riders floating over
 * them doing tricks, drawn entirely with CSS (bike-park.css).
 *
 * Plain browser JavaScript, no build step. Load bike-park.css and this file, then:
 *
 *   const park = mountBikePark(document.body);              // new random layout
 *   const same = mountBikePark(document.body, { seed: 42 }); // the same layout every time
 *   park.thumbsUp();                                       // every rider gives a thumbs-up for 2 seconds
 *   park.thumbsDown();                                     // back to the calm scene right away
 *   park.remove();                                         // take it away again
 *
 * The scene is fixed to the viewport behind the page; put your content in a positioned element
 * with a z-index above 0. It is hidden from screen readers, and all motion stops when the visitor
 * has "reduce motion" turned on.
 */
(function () {
  "use strict";

  // ---- layout: random but tidy placement; the same seed always gives the same layout ----------
  // The two big jumps sit in the bottom corners and their riders always ride toward the middle,
  // fading out before they reach it, so the center of the screen (where content goes) stays clear.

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

  /** Placement ranges, in % of the width (jumps: distance of the jump from its screen edge). */
  const ZONES = {
    nearJump: [0, 3],
    farJump: [5, 13],
    birds: [74, 88], // right side only: the top-left corner is kept calm for the logo
    cloud: [34, 86],
    pinesClear: [33, 67], // no trees in this band, behind the page content
  };

  const TRICKS = ["backflip", "tailwhip", "three-sixty", "superman", "no-hander"];
  const JERSEYS = ["#e8b993", "#d9cdea", "#bcd0e2", "#ebc4c0", "#c9dcc0", "#f0dcae"];
  const HELMETS = ["#8f9aa5", "#e6dcf1", "#e8b993", "#f3efe2", "#b7c7d6", "#d8a397"];
  const FRAMES = ["#9fb4c7", "#d8a397", "#a8c4ae", "#c4b2d8", "#e3c28f"];
  const PANTS = ["#8f9aa5", "#a39a8c", "#9aa6a0", "#8a95a0"];
  const SKINS = ["#efd3bd", "#e0b898", "#c49a7a", "#9c7860"];
  const PINES = ["#a9c4b0", "#9fbca8", "#b3ccb8", "#a4bfae"];

  /**
   * Units: ridges = polygon points [x %, y % from the top of the range]; clouds x/y %, w u;
   * pines x/b %, h u; birds x/y %; jumps x % from their screen edge, s = size; far jump b % from the
   * bottom. `u` is the scene's size unit (about 1px on a laptop, smaller on phones). `dur` is
   * seconds per loop, `d` an animation delay in s (negative = already mid-cycle).
   */
  function makeLayout(seed) {
    const rnd = mulberry32(seed);
    const between = (min, max) => Math.round((min + (max - min) * rnd()) * 10) / 10;
    const int = (min, max) => Math.floor(min + (max - min + 1) * rnd());
    const pick = (items) => items[Math.floor(rnd() * items.length)];
    const spread = (n) => Array.from({ length: n }, (_, i) => between(((i + 0.2) * 100) / n, ((i + 0.8) * 100) / n));
    const inZone = (zone) => between(zone[0], zone[1]);
    /** Two different tricks, so the riders on one jump never repeat each other. */
    const twoTricks = () => {
      const first = pick(TRICKS);
      return [first, pick(TRICKS.filter((t) => t !== first))];
    };
    const rider = (trick, dur, d) => ({
      trick,
      jersey: pick(JERSEYS),
      helmet: pick(HELMETS),
      frame: pick(FRAMES),
      pants: pick(PANTS),
      skin: pick(SKINS),
      dur,
      d,
    });
    /** One jump with two riders half a loop apart, so one lands while the next rolls in. */
    const nearJump = (side) => {
      const dur = between(17, 22);
      const d = -between(0, dur);
      const [a, b] = twoTricks();
      return {
        side,
        x: inZone(ZONES.nearJump),
        s: between(0.85, 1),
        riders: [rider(a, dur, d), rider(b, dur, Math.round((d - dur / 2) * 10) / 10)],
      };
    };
    /** A mountain ridge: peaks spread across the width with valleys between them. */
    const ridge = (n, high, low, calmLeft) => {
      const pts = [[0, between(low[0], low[1])]];
      for (let i = 0; i < n; i++) {
        const x = between(((i + 0.25) * 100) / n, ((i + 0.75) * 100) / n);
        pts.push([x, calmLeft && x < 30 ? between(30, 50) : between(high[0], high[1])]);
        if (i < n - 1) pts.push([Math.round((((i + 1) * 100) / n + between(-2, 2)) * 10) / 10, between(low[0], low[1])]);
      }
      pts.push([100, between(low[0], low[1])]);
      return pts;
    };

    const farSide = rnd() < 0.5 ? "left" : "right";
    const farDur = between(18, 24);

    return {
      ridges: { far: ridge(6, [0, 22], [50, 72], true), near: ridge(8, [10, 35], [55, 75], false) },
      clouds: Array.from({ length: int(3, 4) }, () => ({
        x: inZone(ZONES.cloud),
        y: between(8, 26),
        w: int(150, 260),
        dur: between(50, 80),
        d: -between(0, 80),
      })),
      pines: spread(int(10, 14))
        .filter((x) => x < ZONES.pinesClear[0] || x > ZONES.pinesClear[1])
        .map((x) => ({ x, b: between(26, 31), h: int(38, 70), c: pick(PINES) }))
        .sort((p, q) => q.b - p.b), // farther (higher up) trees first
      birds: { x: inZone(ZONES.birds), y: between(12, 24), dur: between(40, 56), d: -between(0, 56) },
      jumps: {
        left: nearJump("left"),
        right: nearJump("right"),
        far: {
          side: farSide,
          x: inZone(ZONES.farJump),
          b: between(24, 27),
          riders: [rider(pick(TRICKS), farDur, -between(0, farDur))],
        },
      },
    };
  }

  /** A fresh seed for each page view. */
  function randomSeed() {
    return Math.floor(Math.random() * 2 ** 31);
  }

  // ---- drawing: build the scene as an HTML string; bike-park.css does the rest ---------------
  // Plain text, no DOM, so the same code renders in a browser and on a server.

  /** Escapes a value for use inside a double-quoted HTML attribute. */
  const attr = (value) => String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

  /**
   * One element: `cls` = space-separated class names without the bp- prefix, `style` = CSS custom
   * properties (--x …) and plain properties (camelCase), `kids` = child elements (HTML strings).
   */
  function el(cls, style, kids) {
    const classes = cls
      .split(" ")
      .map((c) => `bp-${c}`)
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

  // ---- the rider and bike, in scene units, facing right ---------------------------------------
  // (0, 0) is the ground point between the wheels; y grows downward like CSS.

  const RIG = {
    rear: [-27, -13.5],
    front: [27, -13.5],
    bb: [-3, -14],
    seat: [-11, -37],
    headTop: [16, -39],
    headBot: [19, -31],
    bar: [18, -45],
    hip: [-9, -47],
    shoulder: [9, -62],
    footNear: [4, -14],
    footFar: [-10, -14],
    head: [14, -71],
  };
  const BONES = { thigh: 19, shin: 19, upper: 11, fore: 10.5 };

  /** Joint positions and bone angles (degrees) of the riding pose. */
  const POSE = (() => {
    const leg = (foot) => {
      const knee = joint(RIG.hip, foot, BONES.thigh, BONES.shin, -1); // knee forward
      const thigh = angleOf(RIG.hip, knee);
      const shin = angleOf(knee, foot);
      return { thigh, shin, shinRel: shin - thigh };
    };
    const elbow = joint(RIG.shoulder, RIG.bar, BONES.upper, BONES.fore, 1); // elbow down
    const torso = angleOf(RIG.hip, RIG.shoulder);
    const upper = angleOf(RIG.shoulder, elbow);
    const fore = angleOf(elbow, RIG.bar);
    return { near: leg(RIG.footNear), far: leg(RIG.footFar), torso, upper, fore, foreRel: fore - upper };
  })();

  /** Extra rotation (degrees) each limb swings to at the top of the trick; 0 = it stays put. */
  function trickPose(trick) {
    if (trick === "superman") {
      const torso = 28; // body stretches out flat, legs fly back off the pedals
      return {
        torso,
        thighNear: 165 - POSE.near.thigh,
        thighFar: 160 - POSE.far.thigh,
        shinNear: -POSE.near.shinRel,
        shinFar: -POSE.far.shinRel,
        upper: 15 - POSE.upper - torso,
        fore: -POSE.foreRel,
      };
    }
    if (trick === "no-hander") {
      const torso = -8; // sits back a little, arm up and forward off the bars
      return { torso, upper: -30 - POSE.upper - torso, fore: -POSE.foreRel };
    }
    return {};
  }

  /** Absolute bone angles (degrees) of the near arm while cheering: raised, fist above the helmet. */
  const CHEER_ARM = { upper: -60, fore: -85 };

  /**
   * A rounded bar (bone or frame tube) of length `len` and thickness `t`, turned `angle` degrees.
   * At the root it is placed at a point; as a child it starts at the end of its parent. `cheer` is
   * the angle it turns to instead while the scene cheers.
   */
  function bar(cls, { len, angle, t, at, pose, cheer, kids }) {
    const place = at ? { left: U(at[0]), top: U(at[1]) } : { left: "100%", top: "50%" };
    const posed = pose ? { "--pose": `${round2(pose)}deg` } : {};
    const cheered = cheer === undefined ? {} : { "--cheer": `${round2(cheer)}deg` };
    return el(`stick ${cls}${pose ? " posed" : ""}`, { ...place, "--len": U(len), "--t": U(t), "--a": `${round2(angle)}deg`, ...posed, ...cheered }, kids);
  }

  /** A tube between two points of the rig. */
  const tube = (cls, p, q, t) => bar(cls, { len: dist(p, q), angle: angleOf(p, q), t, at: p });

  function leg(which, poses) {
    const p = POSE[which];
    const name = which === "near" ? "Near" : "Far";
    const shoe = el("shoe", { "--a": `${round2(-p.shin)}deg` });
    return bar(`thigh leg-${which}`, {
      len: BONES.thigh,
      angle: p.thigh,
      t: 6.5,
      at: RIG.hip,
      pose: poses[`thigh${name}`],
      kids: [bar("shin", { len: BONES.shin, angle: p.shinRel, t: 5.5, pose: poses[`shin${name}`], kids: [shoe] })],
    });
  }

  function bike() {
    const wheel = ([x, y]) => el("wheel", { left: U(x - 13.5), top: U(y - 13.5) });
    return el("bike", null, [
      wheel(RIG.rear),
      wheel(RIG.front),
      tube("frame", RIG.rear, RIG.seat, 2.6),
      tube("frame", RIG.rear, RIG.bb, 3),
      tube("frame", RIG.bb, RIG.seat, 3.4),
      tube("frame", RIG.seat, RIG.headTop, 3.4),
      tube("frame", RIG.bb, RIG.headBot, 3.8),
      tube("frame", RIG.headTop, RIG.headBot, 4),
      tube("fork", RIG.headBot, RIG.front, 2.8),
      tube("fork", RIG.headTop, RIG.bar, 2.6),
      tube("grip", RIG.bar, [21.5, -46], 2.6),
      tube("saddle", [-16, -38.5], [-7, -38.5], 3.2),
      tube("crank", RIG.bb, RIG.footNear, 2.2),
    ]);
  }

  /** Torso with the near arm and the head. While cheering the arm comes up into a thumbs-up. */
  function body(poses) {
    // The head hangs off the end of the torso, so its offset is turned into the torso's frame.
    const off = [RIG.head[0] - RIG.shoulder[0], RIG.head[1] - RIG.shoulder[1]];
    const r = (-POSE.torso * Math.PI) / 180;
    const hx = off[0] * Math.cos(r) - off[1] * Math.sin(r);
    const hy = off[0] * Math.sin(r) + off[1] * Math.cos(r);
    const head = el("head", {
      left: `calc(100% + ${U(hx - 7.5)})`,
      top: `calc(50% + ${U(hy - 7.5)})`,
      "--a": `${round2(-POSE.torso)}deg`,
    });
    const arm = bar("upper", {
      len: BONES.upper,
      angle: POSE.upper - POSE.torso,
      t: 5,
      pose: poses.upper,
      cheer: CHEER_ARM.upper - POSE.torso,
      kids: [
        bar("fore", {
          len: BONES.fore,
          angle: POSE.foreRel,
          t: 4.5,
          pose: poses.fore,
          cheer: CHEER_ARM.fore - CHEER_ARM.upper,
          // The fist is turned back against the forearm so it stands upright, thumb on top.
          kids: [el("glove", { "--fist": `${round2(-CHEER_ARM.fore)}deg` })],
        }),
      ],
    });
    return bar("torso", { len: dist(RIG.hip, RIG.shoulder), angle: POSE.torso, t: 10, at: RIG.hip, pose: poses.torso, kids: [arm, head] });
  }

  /** One rider and bike riding a jump on a loop: x, y and tilt are separate layers (ride, air, lean). */
  function rider(r, second) {
    const poses = trickPose(r.trick);
    return el(
      `rider${second ? " rider-b" : ""}`,
      {
        "--dur": `${r.dur}s`,
        "--d": `${r.d}s`,
        "--jersey": r.jersey,
        "--helmet": r.helmet,
        "--frame": r.frame,
        "--pants": r.pants,
        "--skin": r.skin,
      },
      [el("air", null, [el("lean", null, [el(`flip trick-${r.trick}`, null, [leg("far", poses), bike(), body(poses), leg("near", poses)])])])],
    );
  }

  /** A dirt jump (takeoff, gap, landing) with its riders; on the right it is mirrored. */
  function jump(j, kind) {
    const style = kind === "far" ? { "--x": `${j.x}%`, "--b": `${j.b}%` } : { "--x": `${j.x}%`, "--s": j.s };
    return el(`jump jump-${kind} jump-${j.side}`, style, [
      el("takeoff"),
      el("landing"),
      ...j.riders.map((r) => el("puff", { "--dur": `${r.dur}s`, "--d": `${r.d}s` })),
      ...j.riders.map((r, i) => rider(r, i > 0)),
    ]);
  }

  const polygon = (pts) => `polygon(0% 100%, ${pts.map(([x, y]) => `${x}% ${y}%`).join(", ")}, 100% 100%)`;

  /** The whole scene, back to front. `cheer` has every rider give a thumbs-up. */
  function buildScene(layout, cheer) {
    const { birds } = layout;
    const scene = el(cheer ? "scene cheer" : "scene", null, [
      el("sun"),
      ...layout.clouds.map((c) => el("cloud", { "--x": `${c.x}%`, "--y": `${c.y}%`, "--w": U(c.w), "--dur": `${c.dur}s`, "--d": `${c.d}s` })),
      el("birds", { "--x": `${birds.x}%`, "--y": `${birds.y}%`, "--dur": `${birds.dur}s`, "--d": `${birds.d}s` }, [
        el("bird"),
        el("bird bird-2"),
      ]),
      el("range range-far", { clipPath: polygon(layout.ridges.far) }),
      el("range range-near", { clipPath: polygon(layout.ridges.near) }),
      el("haze"),
      el("hills"),
      ...layout.pines.map((p) => el("pine", { "--x": `${p.x}%`, "--b": `${p.b}%`, "--h": U(p.h), "--c": p.c })),
      jump(layout.jumps.far, "far"),
      el("meadow"),
      el("trail"),
      el("veil"),
      jump(layout.jumps.left, "near"),
      jump(layout.jumps.right, "near"),
    ]);
    return scene.replace("<div ", '<div aria-hidden="true" ');
  }

  /**
   * The bike park as an HTML string, for rendering on a server (or anywhere without a DOM) so the
   * scene is there from the very first paint. Pass `{ seed }` to get the same layout again and
   * `{ cheer: true }` to render it already giving a thumbs-up.
   */
  function renderBikePark(options = {}) {
    return buildScene(makeLayout(options.seed ?? randomSeed()), options.cheer);
  }

  /** Class on the scene root while every rider gives a thumbs-up. */
  const CHEER = "bp-cheer";
  /** How long a thumbs-up lasts before everyone goes back to what they were doing (ms). */
  const CHEER_MS = 2000;

  /**
   * Adds the bike park as the first child of `container` (usually document.body) and returns
   * `{ seed, element, remove, thumbsUp, thumbsDown }`. Pass `{ seed }` to get the same layout
   * again. `thumbsUp()` has every rider raise an arm in a thumbs-up for 2 seconds, `thumbsDown()`
   * puts it back early. `{ cheer: true }` mounts it mid-thumbs-up.
   */
  function mountBikePark(container, options = {}) {
    if (!container || typeof container.insertAdjacentHTML !== "function") {
      throw new TypeError("mountBikePark: pass the element to put the bike park in, e.g. document.body");
    }
    const seed = options.seed ?? randomSeed();
    container.insertAdjacentHTML("afterbegin", renderBikePark({ seed, cheer: options.cheer }));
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

  const api = { mountBikePark, renderBikePark, makeLayout, mulberry32, randomSeed, ZONES, TRICKS };
  if (typeof module === "object" && module.exports) module.exports = api; // Node (tests, servers)
  if (typeof window === "object") Object.assign(window, { mountBikePark, renderBikePark }); // browsers
})();
