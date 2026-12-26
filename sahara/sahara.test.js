// Layout tests. Run `node --test` from the repo root (Node 20+, nothing to install).
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { makeLayout, mulberry32, renderSahara, ZONES } = require("./sahara.js");

const inside = (v, [min, max]) => v >= min && v <= max;

describe("sahara layout", () => {
  it("is the same for the same seed and differs between seeds", () => {
    assert.deepEqual(makeLayout(42), makeLayout(42));
    assert.notDeepEqual(makeLayout(42), makeLayout(43));
    assert.equal(mulberry32(7)(), mulberry32(7)());
  });

  it("puts the camel on one side and the fox and jerboas on the other, in their zones", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { camel, fox, jerboas } = makeLayout(seed);
      assert.notEqual(camel.side, fox.side);
      assert.equal(jerboas.side, fox.side);
      assert.ok(inside(camel.x, ZONES.camel[camel.side]), `seed ${seed}`);
      assert.ok(inside(fox.x, ZONES.fox[fox.side]), `seed ${seed}`);
      assert.ok(inside(jerboas.x, ZONES.jerboas[jerboas.side]), `seed ${seed}`);
      // Nothing lands in the middle, where the page content sits.
      for (const x of [camel.x, fox.x, jerboas.x]) assert.ok(x < 28 || x > 72, `seed ${seed}: x=${x}`);
      assert.equal(jerboas.hops.length, 2);
    }
  });

  it("grows two or three palms in the oasis and keeps the clouds out of the logo corner", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { palms, clouds, dunes } = makeLayout(seed);
      assert.ok(palms.length >= 2 && palms.length <= 3);
      for (const p of palms) assert.ok(p.x >= 0 && p.x <= 150, `seed ${seed}: x=${p.x}`);
      for (const c of clouds) assert.ok(c.x >= ZONES.clouds[0], `seed ${seed}: x=${c.x}`);
      for (const d of dunes) assert.ok(inside(d.crest, [38, 62]));
    }
  });
});

describe("sahara HTML", () => {
  it("renders without a DOM, the same for the same seed", () => {
    assert.equal(renderSahara({ seed: 42 }), renderSahara({ seed: 42 }));
    assert.notEqual(renderSahara({ seed: 42 }), renderSahara({ seed: 43 }));
    assert.equal(typeof renderSahara(), "string");
  });

  it("is one hidden scene root with balanced, prefixed elements", () => {
    const html = renderSahara({ seed: 7 });
    assert.ok(html.startsWith('<div aria-hidden="true" class="sa-scene">'));
    assert.equal(html.match(/<div /g).length, html.match(/<\/div>/g).length);
    for (const [, cls] of html.matchAll(/class="([^"]*)"/g)) {
      for (const c of cls.split(" ")) assert.ok(c.startsWith("sa-"), c);
    }
  });

  it("draws a camel, a fox, two jerboas, dunes, the oasis on the camel's side and rocks on the other", () => {
    const html = renderSahara({ seed: 7 });
    const { camel } = makeLayout(7);
    assert.equal(html.match(/class="sa-camel"/g).length, 1);
    assert.equal(html.match(/class="sa-fox"/g).length, 1);
    assert.equal(html.match(/class="sa-jerboa sa-jerboa-\d"/g).length, 2);
    assert.ok(html.match(/class="sa-dune/g).length >= 7);
    assert.equal(html.match(/class="sa-pool"/g).length, 1);
    assert.ok(html.includes(`class="sa-corner sa-corner-${camel.side}"><div class="sa-palm"`));
    assert.ok(html.match(/class="sa-sandstone /g).length >= 3);
  });

  it("gives every animal a limb with a fist to cheer with, with no separate hand", () => {
    const plain = renderSahara({ seed: 7 });
    assert.ok(!plain.includes("sa-cheer"));
    assert.ok(!plain.includes("sa-thumb"));
    assert.equal(plain.match(/class="sa-camel-leg sa-camel-leg-front sa-camel-leg-wave"><div class="sa-camel-fist">/g).length, 1);
    assert.equal(plain.match(/class="sa-fox-leg sa-fox-leg-right"><div class="sa-fox-fist">/g).length, 1);
    assert.equal(plain.match(/class="sa-jerboa-arm"><div class="sa-jerboa-fist">/g).length, 2);
    const cheered = renderSahara({ seed: 7, cheer: true });
    assert.ok(cheered.startsWith('<div aria-hidden="true" class="sa-scene sa-cheer">'));
    assert.equal(cheered.replace(" sa-cheer", ""), plain);
  });

  it("thumbsUp() lasts 2 seconds, starting over when called again", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountSahara } = require("./sahara.js");
    const classes = new Set();
    const element = { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) }, remove() {} };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountSahara(container, { seed: 7 });
    scene.thumbsUp();
    t.mock.timers.tick(1000);
    assert.ok(classes.has("sa-cheer"));
    scene.thumbsUp(); // again: another full 2 seconds
    t.mock.timers.tick(1999);
    assert.ok(classes.has("sa-cheer"));
    t.mock.timers.tick(1);
    assert.ok(!classes.has("sa-cheer"));
    // Mounted already cheering, it calms down after 2 seconds too.
    classes.add("sa-cheer");
    mountSahara(container, { seed: 7, cheer: true });
    t.mock.timers.tick(2000);
    assert.ok(!classes.has("sa-cheer"));
  });

  it("thumbsDown() ends the thumbs-up early and remove() takes the scene away", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountSahara } = require("./sahara.js");
    const classes = new Set();
    let removed = false;
    const element = {
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) },
      remove: () => (removed = true),
    };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountSahara(container, { seed: 7 });
    assert.equal(scene.seed, 7);
    scene.thumbsUp();
    scene.thumbsDown();
    assert.ok(!classes.has("sa-cheer"));
    scene.remove();
    assert.ok(removed);
    assert.throws(() => mountSahara(null), TypeError);
  });
});
