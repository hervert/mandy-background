// Layout tests. Run `node --test` from the repo root (Node 20+, nothing to install).
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { makeLayout, mulberry32, renderBikePark, ZONES, TRICKS } = require("./bike-park.js");

const inside = (v, [min, max]) => v >= min && v <= max;

describe("bike park layout", () => {
  it("is the same for the same seed and differs between seeds", () => {
    assert.deepEqual(makeLayout(42), makeLayout(42));
    assert.notDeepEqual(makeLayout(42), makeLayout(43));
    assert.equal(mulberry32(7)(), mulberry32(7)());
  });

  it("puts one big jump in each bottom corner and the far jump on a side, across many seeds", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { jumps, birds, clouds } = makeLayout(seed);
      assert.equal(jumps.left.side, "left");
      assert.equal(jumps.right.side, "right");
      assert.ok(inside(jumps.left.x, ZONES.nearJump));
      assert.ok(inside(jumps.right.x, ZONES.nearJump));
      assert.ok(inside(jumps.left.s, [0.85, 1]));
      assert.ok(["left", "right"].includes(jumps.far.side));
      assert.ok(inside(jumps.far.x, ZONES.farJump));
      // Birds stay on the right, away from the top-left logo; clouds don't start in that corner.
      assert.ok(inside(birds.x, ZONES.birds));
      for (const c of clouds) assert.ok(c.x >= ZONES.cloud[0], `seed ${seed}: cloud x=${c.x}`);
    }
  });

  it("gives the two riders on a jump different tricks, half a loop apart", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { jumps } = makeLayout(seed);
      for (const j of [jumps.left, jumps.right]) {
        const [a, b] = j.riders;
        assert.ok(TRICKS.includes(a.trick) && TRICKS.includes(b.trick));
        assert.notEqual(a.trick, b.trick);
        assert.equal(a.dur, b.dur);
        assert.ok(Math.abs(a.d - b.d - a.dur / 2) < 0.11, `seed ${seed}`);
        assert.ok(a.dur >= 9 && a.d <= 0);
      }
      assert.equal(jumps.far.riders.length, 1);
    }
  });

  it("keeps pines out of the middle and the ridges in order", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const { pines, ridges } = makeLayout(seed);
      for (const p of pines) assert.ok(p.x < ZONES.pinesClear[0] || p.x > ZONES.pinesClear[1], `seed ${seed}: pine x=${p.x}`);
      for (const pts of [ridges.far, ridges.near]) {
        const xs = pts.map(([x]) => x);
        assert.equal(xs[0], 0);
        assert.equal(xs.at(-1), 100);
        for (let i = 1; i < xs.length; i++) assert.ok(xs[i] > xs[i - 1], `seed ${seed}: ${xs}`);
      }
    }
  });
});

describe("bike park HTML", () => {
  it("renders without a DOM, the same for the same seed", () => {
    assert.equal(renderBikePark({ seed: 42 }), renderBikePark({ seed: 42 }));
    assert.notEqual(renderBikePark({ seed: 42 }), renderBikePark({ seed: 43 }));
    assert.equal(typeof renderBikePark(), "string");
  });

  it("is one hidden scene root with balanced, prefixed elements", () => {
    const html = renderBikePark({ seed: 7 });
    assert.ok(html.startsWith('<div aria-hidden="true" class="bp-scene">'));
    assert.equal(html.match(/<div /g).length, html.match(/<\/div>/g).length);
    for (const [, cls] of html.matchAll(/class="([^"]*)"/g)) {
      for (const c of cls.split(" ")) assert.ok(c.startsWith("bp-"), c);
    }
  });

  it("gives every rider an arm pose and a fist for cheering, with no separate hand", () => {
    const plain = renderBikePark({ seed: 7 });
    assert.ok(!plain.includes("bp-cheer"));
    assert.ok(!plain.includes("bp-thumb"));
    // Each rider's upper arm and forearm know their thumbs-up angle, and the glove its fist turn.
    assert.equal(plain.match(/class="bp-stick bp-upper[^"]*" style="[^"]*--cheer:-?[\d.]+deg/g).length, 5);
    assert.equal(plain.match(/class="bp-stick bp-fore[^"]*" style="[^"]*--cheer:-?[\d.]+deg/g).length, 5);
    assert.equal(plain.match(/class="bp-glove" style="--fist:[\d.]+deg"/g).length, 5);
    const cheered = renderBikePark({ seed: 7, cheer: true });
    assert.ok(cheered.startsWith('<div aria-hidden="true" class="bp-scene bp-cheer">'));
    assert.equal(cheered.replace(" bp-cheer", ""), plain);
  });

  it("thumbsUp() lasts 2 seconds, starting over when called again", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountBikePark } = require("./bike-park.js");
    const classes = new Set();
    const element = { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) }, remove() {} };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountBikePark(container, { seed: 7 });
    scene.thumbsUp();
    t.mock.timers.tick(1000);
    assert.ok(classes.has("bp-cheer"));
    scene.thumbsUp(); // again: another full 2 seconds
    t.mock.timers.tick(1999);
    assert.ok(classes.has("bp-cheer"));
    t.mock.timers.tick(1);
    assert.ok(!classes.has("bp-cheer"));
    // Mounted already cheering, it calms down after 2 seconds too.
    classes.add("bp-cheer");
    mountBikePark(container, { seed: 7, cheer: true });
    t.mock.timers.tick(2000);
    assert.ok(!classes.has("bp-cheer"));
  });

  it("thumbsUp() cheers the mounted scene and thumbsDown() calms it", () => {
    const { mountBikePark } = require("./bike-park.js");
    const classes = new Set();
    const element = {
      classList: {
        add: (c) => classes.add(c),
        remove: (c) => classes.delete(c),
        contains: (c) => classes.has(c),
      },
    };
    const container = {
      html: "",
      insertAdjacentHTML(_pos, html) {
        this.html = html;
      },
      firstElementChild: element,
    };
    const scene = mountBikePark(container, { seed: 7 });
    assert.equal(typeof scene.thumbsUp, "function");
    assert.equal(typeof scene.thumbsDown, "function");
    scene.thumbsUp();
    assert.ok(classes.has("bp-cheer"));
    scene.thumbsUp();
    assert.ok(classes.has("bp-cheer"));
    scene.thumbsDown();
    assert.ok(!classes.has("bp-cheer"));
  });

  it("draws three jumps and five riders, each with a bike and a trick", () => {
    const html = renderBikePark({ seed: 7 });
    assert.equal(html.match(/"bp-jump /g).length, 3);
    assert.equal(html.match(/class="bp-rider[ "]/g).length, 5);
    assert.equal(html.match(/class="bp-bike"/g).length, 5);
    assert.equal(html.match(/bp-trick-/g).length, 5);
    assert.equal(html.match(/bp-wheel/g).length, 10);
  });

  it("swings limbs only for the posing tricks", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const { jumps } = makeLayout(seed);
      const riders = [...jumps.left.riders, ...jumps.right.riders, ...jumps.far.riders];
      const posing = riders.filter((r) => r.trick === "superman" || r.trick === "no-hander").length;
      const html = renderBikePark({ seed });
      const riderChunks = html.split('class="bp-rider').slice(1);
      assert.equal(riderChunks.filter((c) => c.includes("bp-posed")).length, posing, `seed ${seed}`);
    }
  });
});
