// Layout tests. Run `node --test` from the repo root (Node 20+, nothing to install).
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { makeLayout, mulberry32, renderDeepSea, ZONES } = require("./deep-sea.js");

const inside = (v, [min, max]) => v >= min && v <= max;

describe("deep sea layout", () => {
  it("is the same for the same seed and differs between seeds", () => {
    assert.deepEqual(makeLayout(42), makeLayout(42));
    assert.notDeepEqual(makeLayout(42), makeLayout(43));
    assert.equal(mulberry32(7)(), mulberry32(7)());
  });

  it("keeps the fish in the side zones and out of the logo corner, across many seeds", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { fish } = makeLayout(seed);
      assert.equal(fish.length, 3);
      assert.ok(fish.some((f) => f.side === "left") && fish.some((f) => f.side === "right"));
      for (const f of fish) {
        assert.ok(inside(f.x, ZONES.fish[f.side]), `seed ${seed}: x=${f.x}`);
        assert.ok(inside(f.dx, ZONES.fishSwim));
        // The whole swim (plus a fish length of about 5%) stays out of the middle.
        if (f.side === "left") assert.ok(f.x + f.dx + 5 < 28, `seed ${seed}: reaches ${f.x + f.dx}`);
        else assert.ok(f.x > 72 && f.x + f.dx <= 92, `seed ${seed}: x=${f.x}`);
        // Nothing swims through the top-left corner.
        if (f.side === "left") assert.ok(f.y >= 40, `seed ${seed}: y=${f.y}`);
      }
      // Two fish on the same side swim at different depths.
      const [a, b] = fish.filter((f) => f.side === fish[2].side);
      assert.ok(Math.abs(a.y - b.y) >= 6, `seed ${seed}`);
    }
  });

  it("puts a crab on each side and keeps the submarine near its edge, below the logo on the left", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { crabs, sub } = makeLayout(seed);
      assert.deepEqual(
        crabs.map((c) => c.side),
        ["left", "right"],
      );
      for (const c of crabs) assert.ok(inside(c.x, ZONES.crab[c.side]));
      assert.ok(["left", "right"].includes(sub.side));
      assert.ok(inside(sub.x, ZONES.sub));
      if (sub.side === "left") assert.ok(sub.y >= 38, `seed ${seed}: y=${sub.y}`);
      assert.ok(sub.d <= 0 && sub.d >= -sub.trip);
    }
  });

  it("grows kelp only at the sides", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const { kelp } = makeLayout(seed);
      assert.ok(kelp.length >= 6 && kelp.length <= 8);
      for (const k of kelp) assert.ok(k.x < 28 || k.x > 72, `seed ${seed}: x=${k.x}`);
    }
  });
});

describe("deep sea HTML", () => {
  it("renders without a DOM, the same for the same seed", () => {
    assert.equal(renderDeepSea({ seed: 42 }), renderDeepSea({ seed: 42 }));
    assert.notEqual(renderDeepSea({ seed: 42 }), renderDeepSea({ seed: 43 }));
    assert.equal(typeof renderDeepSea(), "string");
  });

  it("is one hidden scene root with balanced, prefixed elements", () => {
    const html = renderDeepSea({ seed: 7 });
    assert.ok(html.startsWith('<div aria-hidden="true" class="ds-scene">'));
    assert.equal(html.match(/<div /g).length, html.match(/<\/div>/g).length);
    for (const [, cls] of html.matchAll(/class="([^"]*)"/g)) {
      for (const c of cls.split(" ")) assert.ok(c.startsWith("ds-"), c);
    }
  });

  it("draws three fish, two crabs, a submarine, kelp and both reefs", () => {
    const html = renderDeepSea({ seed: 7 });
    assert.equal(html.match(/class="ds-fish"/g).length, 3);
    assert.equal(html.match(/class="ds-crab"/g).length, 2);
    assert.equal(html.match(/class="ds-sub"/g).length, 1);
    assert.equal(html.match(/class="ds-reef /g).length, 2);
    assert.ok(html.match(/class="ds-kelp"/g).length >= 6);
  });

  it("gives every character a limb with a fist to cheer with, with no separate hand", () => {
    const plain = renderDeepSea({ seed: 7 });
    assert.ok(!plain.includes("ds-cheer"));
    assert.ok(!plain.includes("ds-thumb"));
    // Each fish's fist sits on its side fin, each crab's thumb is its right claw's finger, and
    // the submarine's fist is at the end of its arm.
    assert.equal(plain.match(/class="ds-fish-fin"><div class="ds-fish-fist">/g).length, 3);
    assert.equal(plain.match(/class="ds-crab-arm ds-crab-arm-right"><div class="ds-crab-claw"><div class="ds-crab-finger">/g).length, 2);
    assert.equal(plain.match(/class="ds-sub-arm"><div class="ds-sub-forearm"><div class="ds-sub-fist">/g).length, 1);
    const cheered = renderDeepSea({ seed: 7, cheer: true });
    assert.ok(cheered.startsWith('<div aria-hidden="true" class="ds-scene ds-cheer">'));
    assert.equal(cheered.replace(" ds-cheer", ""), plain);
  });

  it("thumbsUp() lasts 2 seconds, starting over when called again", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountDeepSea } = require("./deep-sea.js");
    const classes = new Set();
    const element = { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) }, remove() {} };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountDeepSea(container, { seed: 7 });
    scene.thumbsUp();
    t.mock.timers.tick(1000);
    assert.ok(classes.has("ds-cheer"));
    scene.thumbsUp(); // again: another full 2 seconds
    t.mock.timers.tick(1999);
    assert.ok(classes.has("ds-cheer"));
    t.mock.timers.tick(1);
    assert.ok(!classes.has("ds-cheer"));
    // Mounted already cheering, it calms down after 2 seconds too.
    classes.add("ds-cheer");
    mountDeepSea(container, { seed: 7, cheer: true });
    t.mock.timers.tick(2000);
    assert.ok(!classes.has("ds-cheer"));
  });

  it("thumbsDown() ends the thumbs-up early and remove() takes the scene away", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountDeepSea } = require("./deep-sea.js");
    const classes = new Set();
    let removed = false;
    const element = {
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) },
      remove: () => (removed = true),
    };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountDeepSea(container, { seed: 7 });
    assert.equal(scene.seed, 7);
    scene.thumbsUp();
    scene.thumbsDown();
    assert.ok(!classes.has("ds-cheer"));
    scene.remove();
    assert.ok(removed);
    assert.throws(() => mountDeepSea(null), TypeError);
  });
});
