// Layout tests. Run `node --test` from the repo root (Node 20+, nothing to install).
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { makeLayout, mulberry32, renderAfricanDesert, ZONES } = require("./african-desert.js");

const inside = (v, [min, max]) => v >= min && v <= max;

describe("african desert layout", () => {
  it("is the same for the same seed and differs between seeds", () => {
    assert.deepEqual(makeLayout(42), makeLayout(42));
    assert.notDeepEqual(makeLayout(42), makeLayout(43));
    assert.equal(mulberry32(7)(), mulberry32(7)());
  });

  it("puts the meerkats on one side and the fox and lizard on the other, in their zones", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { meerkats, fox, lizard } = makeLayout(seed);
      assert.notEqual(meerkats.side, fox.side);
      assert.equal(lizard.side, fox.side);
      assert.ok(inside(meerkats.x, ZONES.meerkats[meerkats.side]), `seed ${seed}`);
      assert.ok(inside(fox.x, ZONES.fox[fox.side]), `seed ${seed}`);
      assert.ok(inside(lizard.x, ZONES.rock[lizard.side]), `seed ${seed}`);
      // Nothing lands in the middle, where the page content sits.
      for (const x of [meerkats.x, fox.x, lizard.x]) assert.ok(x < 28 || x > 72, `seed ${seed}: x=${x}`);
      // Three meerkats, and only the middle one ducks.
      assert.deepEqual(
        meerkats.mob.map((m) => m.duck),
        [false, true, false],
      );
    }
  });

  it("keeps the trees and grass at the sides and the clouds out of the logo corner", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { acacias, tufts, clouds } = makeLayout(seed);
      assert.ok(acacias.length >= 2 && acacias.length <= 3);
      for (const a of acacias) {
        assert.ok(a.x < 28 || a.x > 72, `seed ${seed}: x=${a.x}`);
        // The crown is centered on the trunk and must not reach into the middle either
        // (half a crown is at most 115px, about 8% of a laptop screen).
        assert.ok(a.x + 8 < 34 || a.x - 8 > 66, `seed ${seed}: x=${a.x}`);
      }
      for (const t of tufts) assert.ok(t.x < 28 || t.x > 72, `seed ${seed}: x=${t.x}`);
      for (const c of clouds) assert.ok(c.x >= ZONES.clouds[0], `seed ${seed}: x=${c.x}`);
    }
  });
});

describe("african desert HTML", () => {
  it("renders without a DOM, the same for the same seed", () => {
    assert.equal(renderAfricanDesert({ seed: 42 }), renderAfricanDesert({ seed: 42 }));
    assert.notEqual(renderAfricanDesert({ seed: 42 }), renderAfricanDesert({ seed: 43 }));
    assert.equal(typeof renderAfricanDesert(), "string");
  });

  it("is one hidden scene root with balanced, prefixed elements", () => {
    const html = renderAfricanDesert({ seed: 7 });
    assert.ok(html.startsWith('<div aria-hidden="true" class="af-scene">'));
    assert.equal(html.match(/<div /g).length, html.match(/<\/div>/g).length);
    for (const [, cls] of html.matchAll(/class="([^"]*)"/g)) {
      for (const c of cls.split(" ")) assert.ok(c.startsWith("af-"), c);
    }
  });

  it("draws three meerkats, a fox, a lizard on its rock, acacias, grass and both corners", () => {
    const html = renderAfricanDesert({ seed: 7 });
    assert.equal(html.match(/class="af-meerkat af-meerkat-\d/g).length, 3);
    assert.equal(html.match(/class="af-fox"/g).length, 1);
    assert.equal(html.match(/class="af-lizard"/g).length, 1);
    assert.equal(html.match(/class="af-rock"/g).length, 1);
    assert.equal(html.match(/class="af-corner /g).length, 2);
    assert.ok(html.match(/class="af-acacia"/g).length >= 2);
    assert.ok(html.match(/class="af-tuft"/g).length >= 4);
    assert.ok(!html.includes("saguaro") && !html.includes("tumbleweed"));
  });

  it("gives every animal a limb with a fist to cheer with, with no separate hand", () => {
    const plain = renderAfricanDesert({ seed: 7 });
    assert.ok(!plain.includes("af-cheer"));
    assert.ok(!plain.includes("af-thumb"));
    assert.equal(plain.match(/class="af-meerkat-arm af-meerkat-arm-right"><div class="af-meerkat-fist">/g).length, 3);
    assert.equal(plain.match(/class="af-fox-leg af-fox-leg-right"><div class="af-fox-fist">/g).length, 1);
    assert.equal(plain.match(/class="af-lizard-leg af-lizard-leg-front af-lizard-leg-wave"><div class="af-lizard-fist">/g).length, 1);
    const cheered = renderAfricanDesert({ seed: 7, cheer: true });
    assert.ok(cheered.startsWith('<div aria-hidden="true" class="af-scene af-cheer">'));
    assert.equal(cheered.replace(" af-cheer", ""), plain);
  });

  it("thumbsUp() lasts 2 seconds, starting over when called again", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountAfricanDesert } = require("./african-desert.js");
    const classes = new Set();
    const element = { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) }, remove() {} };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountAfricanDesert(container, { seed: 7 });
    scene.thumbsUp();
    t.mock.timers.tick(1000);
    assert.ok(classes.has("af-cheer"));
    scene.thumbsUp(); // again: another full 2 seconds
    t.mock.timers.tick(1999);
    assert.ok(classes.has("af-cheer"));
    t.mock.timers.tick(1);
    assert.ok(!classes.has("af-cheer"));
    // Mounted already cheering, it calms down after 2 seconds too.
    classes.add("af-cheer");
    mountAfricanDesert(container, { seed: 7, cheer: true });
    t.mock.timers.tick(2000);
    assert.ok(!classes.has("af-cheer"));
  });

  it("thumbsDown() ends the thumbs-up early and remove() takes the scene away", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountAfricanDesert } = require("./african-desert.js");
    const classes = new Set();
    let removed = false;
    const element = {
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) },
      remove: () => (removed = true),
    };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountAfricanDesert(container, { seed: 7 });
    assert.equal(scene.seed, 7);
    scene.thumbsUp();
    scene.thumbsDown();
    assert.ok(!classes.has("af-cheer"));
    scene.remove();
    assert.ok(removed);
    assert.throws(() => mountAfricanDesert(null), TypeError);
  });
});
