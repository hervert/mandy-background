// Layout tests. Run `node --test` from the repo root (Node 20+, nothing to install).
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { makeLayout, mulberry32, renderDesert, ZONES } = require("./desert.js");

const inside = (v, [min, max]) => v >= min && v <= max;

describe("desert layout", () => {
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

  it("keeps the cacti at the sides and the clouds out of the logo corner", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { saguaros, clouds, tumbleweed } = makeLayout(seed);
      assert.ok(saguaros.length >= 2 && saguaros.length <= 4);
      for (const s of saguaros) assert.ok(s.x < 28 || s.x > 72, `seed ${seed}: x=${s.x}`);
      for (const c of clouds) assert.ok(c.x >= ZONES.clouds[0], `seed ${seed}: x=${c.x}`);
      assert.ok(inside(tumbleweed.x, ZONES.tumbleweed));
      assert.ok(tumbleweed.d <= 0 && tumbleweed.d >= -tumbleweed.trip);
    }
  });
});

describe("desert HTML", () => {
  it("renders without a DOM, the same for the same seed", () => {
    assert.equal(renderDesert({ seed: 42 }), renderDesert({ seed: 42 }));
    assert.notEqual(renderDesert({ seed: 42 }), renderDesert({ seed: 43 }));
    assert.equal(typeof renderDesert(), "string");
  });

  it("is one hidden scene root with balanced, prefixed elements", () => {
    const html = renderDesert({ seed: 7 });
    assert.ok(html.startsWith('<div aria-hidden="true" class="dt-scene">'));
    assert.equal(html.match(/<div /g).length, html.match(/<\/div>/g).length);
    for (const [, cls] of html.matchAll(/class="([^"]*)"/g)) {
      for (const c of cls.split(" ")) assert.ok(c.startsWith("dt-"), c);
    }
  });

  it("draws three meerkats, a fox, a lizard on its rock, cacti, both corners and a tumbleweed", () => {
    const html = renderDesert({ seed: 7 });
    assert.equal(html.match(/class="dt-meerkat dt-meerkat-\d/g).length, 3);
    assert.equal(html.match(/class="dt-fox"/g).length, 1);
    assert.equal(html.match(/class="dt-lizard"/g).length, 1);
    assert.equal(html.match(/class="dt-rock"/g).length, 1);
    assert.equal(html.match(/class="dt-corner /g).length, 2);
    assert.equal(html.match(/class="dt-tumbleweed"/g).length, 1);
    assert.ok(html.match(/class="dt-saguaro"/g).length >= 2);
  });

  it("gives every animal a limb with a fist to cheer with, with no separate hand", () => {
    const plain = renderDesert({ seed: 7 });
    assert.ok(!plain.includes("dt-cheer"));
    assert.ok(!plain.includes("dt-thumb"));
    assert.equal(plain.match(/class="dt-meerkat-arm dt-meerkat-arm-right"><div class="dt-meerkat-fist">/g).length, 3);
    assert.equal(plain.match(/class="dt-fox-leg dt-fox-leg-right"><div class="dt-fox-fist">/g).length, 1);
    assert.equal(plain.match(/class="dt-lizard-leg dt-lizard-leg-front dt-lizard-leg-wave"><div class="dt-lizard-fist">/g).length, 1);
    const cheered = renderDesert({ seed: 7, cheer: true });
    assert.ok(cheered.startsWith('<div aria-hidden="true" class="dt-scene dt-cheer">'));
    assert.equal(cheered.replace(" dt-cheer", ""), plain);
  });

  it("thumbsUp() lasts 2 seconds, starting over when called again", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountDesert } = require("./desert.js");
    const classes = new Set();
    const element = { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) }, remove() {} };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountDesert(container, { seed: 7 });
    scene.thumbsUp();
    t.mock.timers.tick(1000);
    assert.ok(classes.has("dt-cheer"));
    scene.thumbsUp(); // again: another full 2 seconds
    t.mock.timers.tick(1999);
    assert.ok(classes.has("dt-cheer"));
    t.mock.timers.tick(1);
    assert.ok(!classes.has("dt-cheer"));
    // Mounted already cheering, it calms down after 2 seconds too.
    classes.add("dt-cheer");
    mountDesert(container, { seed: 7, cheer: true });
    t.mock.timers.tick(2000);
    assert.ok(!classes.has("dt-cheer"));
  });

  it("thumbsDown() ends the thumbs-up early and remove() takes the scene away", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountDesert } = require("./desert.js");
    const classes = new Set();
    let removed = false;
    const element = {
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) },
      remove: () => (removed = true),
    };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountDesert(container, { seed: 7 });
    assert.equal(scene.seed, 7);
    scene.thumbsUp();
    scene.thumbsDown();
    assert.ok(!classes.has("dt-cheer"));
    scene.remove();
    assert.ok(removed);
    assert.throws(() => mountDesert(null), TypeError);
  });
});
