// Layout tests. Run `node --test` from the repo root (Node 20+, nothing to install).
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { makeLayout, mulberry32, renderSouthwestDesert, ZONES } = require("./southwest-desert.js");

const inside = (v, [min, max]) => v >= min && v <= max;

describe("southwest desert layout", () => {
  it("is the same for the same seed and differs between seeds", () => {
    assert.deepEqual(makeLayout(42), makeLayout(42));
    assert.notDeepEqual(makeLayout(42), makeLayout(43));
    assert.equal(mulberry32(7)(), mulberry32(7)());
  });

  it("puts the prairie dogs on one side and the fox and lizard on the other, in their zones", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { prairieDogs, fox, lizard } = makeLayout(seed);
      assert.notEqual(prairieDogs.side, fox.side);
      assert.equal(lizard.side, fox.side);
      assert.ok(inside(prairieDogs.x, ZONES.prairieDogs[prairieDogs.side]), `seed ${seed}`);
      assert.ok(inside(fox.x, ZONES.fox[fox.side]), `seed ${seed}`);
      assert.ok(inside(lizard.x, ZONES.rock[lizard.side]), `seed ${seed}`);
      // Nothing lands in the middle, where the page content sits.
      for (const x of [prairieDogs.x, fox.x, lizard.x]) assert.ok(x < 28 || x > 72, `seed ${seed}: x=${x}`);
      // Three prairieDogs, and only the middle one ducks.
      assert.deepEqual(
        prairieDogs.mob.map((m) => m.duck),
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

describe("southwest desert HTML", () => {
  it("renders without a DOM, the same for the same seed", () => {
    assert.equal(renderSouthwestDesert({ seed: 42 }), renderSouthwestDesert({ seed: 42 }));
    assert.notEqual(renderSouthwestDesert({ seed: 42 }), renderSouthwestDesert({ seed: 43 }));
    assert.equal(typeof renderSouthwestDesert(), "string");
  });

  it("is one hidden scene root with balanced, prefixed elements", () => {
    const html = renderSouthwestDesert({ seed: 7 });
    assert.ok(html.startsWith('<div aria-hidden="true" class="sw-scene">'));
    assert.equal(html.match(/<div /g).length, html.match(/<\/div>/g).length);
    for (const [, cls] of html.matchAll(/class="([^"]*)"/g)) {
      for (const c of cls.split(" ")) assert.ok(c.startsWith("sw-"), c);
    }
  });

  it("draws three prairieDogs, a fox, a lizard on its rock, cacti, both corners and a tumbleweed", () => {
    const html = renderSouthwestDesert({ seed: 7 });
    assert.equal(html.match(/class="sw-pdog sw-pdog-\d/g).length, 3);
    assert.equal(html.match(/class="sw-fox"/g).length, 1);
    assert.equal(html.match(/class="sw-lizard"/g).length, 1);
    assert.equal(html.match(/class="sw-rock"/g).length, 1);
    assert.equal(html.match(/class="sw-corner /g).length, 2);
    assert.equal(html.match(/class="sw-tumbleweed"/g).length, 1);
    assert.ok(html.match(/class="sw-saguaro"/g).length >= 2);
  });

  it("gives every animal a limb with a fist to cheer with, with no separate hand", () => {
    const plain = renderSouthwestDesert({ seed: 7 });
    assert.ok(!plain.includes("sw-cheer"));
    assert.ok(!plain.includes("sw-thumb"));
    assert.equal(plain.match(/class="sw-pdog-arm sw-pdog-arm-right"><div class="sw-pdog-fist">/g).length, 3);
    assert.equal(plain.match(/class="sw-fox-leg sw-fox-leg-right"><div class="sw-fox-fist">/g).length, 1);
    assert.equal(plain.match(/class="sw-lizard-leg sw-lizard-leg-front sw-lizard-leg-wave"><div class="sw-lizard-fist">/g).length, 1);
    const cheered = renderSouthwestDesert({ seed: 7, cheer: true });
    assert.ok(cheered.startsWith('<div aria-hidden="true" class="sw-scene sw-cheer">'));
    assert.equal(cheered.replace(" sw-cheer", ""), plain);
  });

  it("thumbsUp() lasts 2 seconds, starting over when called again", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountSouthwestDesert } = require("./southwest-desert.js");
    const classes = new Set();
    const element = { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) }, remove() {} };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountSouthwestDesert(container, { seed: 7 });
    scene.thumbsUp();
    t.mock.timers.tick(1000);
    assert.ok(classes.has("sw-cheer"));
    scene.thumbsUp(); // again: another full 2 seconds
    t.mock.timers.tick(1999);
    assert.ok(classes.has("sw-cheer"));
    t.mock.timers.tick(1);
    assert.ok(!classes.has("sw-cheer"));
    // Mounted already cheering, it calms down after 2 seconds too.
    classes.add("sw-cheer");
    mountSouthwestDesert(container, { seed: 7, cheer: true });
    t.mock.timers.tick(2000);
    assert.ok(!classes.has("sw-cheer"));
  });

  it("thumbsDown() ends the thumbs-up early and remove() takes the scene away", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountSouthwestDesert } = require("./southwest-desert.js");
    const classes = new Set();
    let removed = false;
    const element = {
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) },
      remove: () => (removed = true),
    };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountSouthwestDesert(container, { seed: 7 });
    assert.equal(scene.seed, 7);
    scene.thumbsUp();
    scene.thumbsDown();
    assert.ok(!classes.has("sw-cheer"));
    scene.remove();
    assert.ok(removed);
    assert.throws(() => mountSouthwestDesert(null), TypeError);
  });
});
