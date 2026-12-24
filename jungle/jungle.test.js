// Layout tests. Run `node --test` from the repo root (Node 20+, nothing to install).
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { makeLayout, mulberry32, renderJungle, ZONES } = require("./jungle.js");

const inside = (v, [min, max]) => v >= min && v <= max;

describe("jungle layout", () => {
  it("is the same for the same seed and differs between seeds", () => {
    assert.deepEqual(makeLayout(42), makeLayout(42));
    assert.notDeepEqual(makeLayout(42), makeLayout(43));
    assert.equal(mulberry32(7)(), mulberry32(7)());
  });

  it("keeps animals in the side zones, sloth on the right (away from the top-left logo), across many seeds", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { sloth, toucan, butterfly, tiger } = makeLayout(seed);
      assert.equal(sloth.side, "right");
      assert.equal(toucan.side, "left");
      assert.ok(inside(sloth.x, ZONES.sloth[sloth.side]));
      assert.ok(inside(toucan.x, ZONES.toucan[toucan.side]));
      // Nothing lands in the middle, where the page content sits.
      for (const x of [sloth.x, toucan.x, butterfly.x]) assert.ok(x < 28 || x > 72, `seed ${seed}: x=${x}`);
      assert.ok(inside(tiger.x, ZONES.tiger[tiger.side]));
    }
  });

  it("grows every animal's branch from a tree that is really there", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { sloth, toucan, trunks } = makeLayout(seed);
      const xs = trunks.map((t) => t.x);
      assert.ok(xs.includes(sloth.trunk));
      assert.ok(xs.includes(toucan.trunk));
      const slothReach = Math.abs(sloth.x - sloth.trunk);
      assert.ok(slothReach >= 3.9 && slothReach <= 9.1);
      // The toucan's tree is behind it, on the screen-edge side, and still on screen.
      assert.ok(toucan.side === "left" ? toucan.trunk < toucan.x : toucan.trunk > toucan.x);
      assert.ok(toucan.trunk >= 3 && toucan.trunk <= 97);
    }
  });

  it("spreads vines and trunks without bunching, within sensible counts", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const { vines, trunks } = makeLayout(seed);
      assert.ok(vines.length >= 5 && vines.length <= 7);
      assert.ok(trunks.length >= 2 && trunks.length <= 4);
      const vx = vines.map((i) => i.x);
      for (let i = 1; i < vx.length; i++) assert.ok(vx[i] - vx[i - 1] > 100 / vx.length / 3);
      const tx = trunks.map((t) => t.x);
      for (let i = 1; i < tx.length; i++) assert.ok(tx[i] - tx[i - 1] >= 8);
    }
  });
});

describe("jungle HTML", () => {
  it("renders without a DOM, the same for the same seed", () => {
    assert.equal(renderJungle({ seed: 42 }), renderJungle({ seed: 42 }));
    assert.notEqual(renderJungle({ seed: 42 }), renderJungle({ seed: 43 }));
    assert.equal(typeof renderJungle(), "string");
  });

  it("is one hidden scene root with balanced, prefixed elements", () => {
    const html = renderJungle({ seed: 7 });
    assert.ok(html.startsWith('<div aria-hidden="true" class="jb-scene">'));
    assert.equal(html.match(/<div /g).length, html.match(/<\/div>/g).length);
    for (const [, cls] of html.matchAll(/class="([^"]*)"/g)) {
      for (const c of cls.split(" ")) assert.ok(c.startsWith("jb-"), c);
    }
  });

  it("draws the animals and their branches", () => {
    const html = renderJungle({ seed: 7 });
    for (const part of ["jb-sloth", "jb-toucan", "jb-tiger", "jb-butterfly", "jb-sloth-branch", "jb-perch"]) {
      assert.ok(html.includes(`"${part}`) || html.includes(` ${part}`), part);
    }
    assert.match(html, /transform-origin:/);
  });
});
