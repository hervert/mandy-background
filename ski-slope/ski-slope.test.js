// Layout tests. Run `node --test` from the repo root (Node 20+, nothing to install).
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { makeLayout, mulberry32, renderSkiSlope, ZONES, TRICKS } = require("./ski-slope.js");

const inside = (v, [min, max]) => v >= min && v <= max;

describe("ski slope layout", () => {
  it("is the same for the same seed and differs between seeds", () => {
    assert.deepEqual(makeLayout(42), makeLayout(42));
    assert.notDeepEqual(makeLayout(42), makeLayout(43));
    assert.equal(mulberry32(7)(), mulberry32(7)());
  });

  it("puts the ski hill and the bears in opposite bottom corners, across many seeds", () => {
    const sides = new Set();
    for (let seed = 1; seed <= 300; seed++) {
      const { slope, bears, lift, farSkiers, squirrels } = makeLayout(seed);
      sides.add(slope.side);
      assert.notEqual(slope.side, bears.side);
      assert.equal(lift.side, slope.side);
      assert.equal(farSkiers.side, bears.side);
      assert.equal(squirrels.stump.side, bears.side);
      assert.equal(squirrels.hopper.side, slope.side);
      assert.ok(inside(bears.x, ZONES.bears));
      assert.ok(inside(squirrels.stump.x, ZONES.stump));
      assert.ok(inside(squirrels.hopper.x, ZONES.hopper));
      assert.ok(inside(farSkiers.x, ZONES.farSkiers));
    }
    assert.equal(sides.size, 2, "the ski hill shows up on both sides across seeds");
  });

  it("sends three skiers a third of a loop apart, each with a different trick", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { skiers } = makeLayout(seed).slope;
      assert.equal(skiers.length, 3);
      assert.equal(new Set(skiers.map((s) => s.trick)).size, 3);
      for (const s of skiers) {
        assert.ok(TRICKS.includes(s.trick));
        assert.equal(s.dur, skiers[0].dur);
        assert.ok(s.dur >= 9 && s.d <= 0);
      }
      for (let i = 1; i < 3; i++) assert.ok(Math.abs(skiers[0].d - skiers[i].d - (i * skiers[0].dur) / 3) < 0.11, `seed ${seed}`);
    }
  });

  it("keeps pines and clouds out of the calm areas and the ridges in order", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const { pines, clouds, ridges } = makeLayout(seed);
      for (const p of pines) assert.ok(p.x < ZONES.pinesClear[0] || p.x > ZONES.pinesClear[1], `seed ${seed}: pine x=${p.x}`);
      for (const c of clouds) assert.ok(c.x >= ZONES.cloud[0]);
      for (const pts of [ridges.far, ridges.near]) {
        const xs = pts.map(([x]) => x);
        for (let i = 1; i < xs.length; i++) assert.ok(xs[i] > xs[i - 1], `seed ${seed}: ${xs}`);
      }
    }
  });
});

describe("ski slope HTML", () => {
  it("renders without a DOM, the same for the same seed", () => {
    assert.equal(renderSkiSlope({ seed: 42 }), renderSkiSlope({ seed: 42 }));
    assert.notEqual(renderSkiSlope({ seed: 42 }), renderSkiSlope({ seed: 43 }));
    assert.equal(typeof renderSkiSlope(), "string");
  });

  it("is one hidden scene root with balanced, prefixed elements", () => {
    const html = renderSkiSlope({ seed: 7 });
    assert.ok(html.startsWith('<div aria-hidden="true" class="sk-scene">'));
    assert.equal(html.match(/<div /g).length, html.match(/<\/div>/g).length);
    for (const [, cls] of html.matchAll(/class="([^"]*)"/g)) {
      for (const c of cls.split(" ")) assert.ok(c.startsWith("sk-"), c);
    }
  });

  it("gives every skier, bear and squirrel an arm and fist for cheering, with no separate hand", () => {
    const plain = renderSkiSlope({ seed: 7 });
    assert.ok(!plain.includes("sk-cheer"));
    assert.ok(!plain.includes("sk-thumb"));
    // Skiers (3 on the slope, 2 far away): the arm knows its thumbs-up angles, the mitt its fist turn.
    assert.equal(plain.match(/class="sk-stick sk-upper[^"]*" style="[^"]*--cheer:-?[\d.]+deg/g).length, 5);
    assert.equal(plain.match(/class="sk-stick sk-fore[^"]*" style="[^"]*--cheer:-?[\d.]+deg/g).length, 5);
    assert.equal(plain.match(/class="sk-mitt" style="--fist:[\d.]+deg"/g).length, 5);
    // The fist sits at the end of each bear's right arm; each squirrel has its own arm.
    assert.equal(plain.match(/class="sk-bear-arm sk-bear-arm-right"><div class="sk-bear-fist">/g).length, 2);
    assert.equal(plain.match(/class="sk-sq-arm"/g).length, 2);
    const cheered = renderSkiSlope({ seed: 7, cheer: true });
    assert.ok(cheered.startsWith('<div aria-hidden="true" class="sk-scene sk-cheer">'));
    assert.equal(cheered.replace(" sk-cheer", ""), plain);
  });

  it("thumbsUp() lasts 2 seconds, starting over when called again", (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    const { mountSkiSlope } = require("./ski-slope.js");
    const classes = new Set();
    const element = { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) }, remove() {} };
    const container = { insertAdjacentHTML() {}, firstElementChild: element };
    const scene = mountSkiSlope(container, { seed: 7 });
    scene.thumbsUp();
    t.mock.timers.tick(1000);
    assert.ok(classes.has("sk-cheer"));
    scene.thumbsUp(); // again: another full 2 seconds
    t.mock.timers.tick(1999);
    assert.ok(classes.has("sk-cheer"));
    t.mock.timers.tick(1);
    assert.ok(!classes.has("sk-cheer"));
    // Mounted already cheering, it calms down after 2 seconds too.
    classes.add("sk-cheer");
    mountSkiSlope(container, { seed: 7, cheer: true });
    t.mock.timers.tick(2000);
    assert.ok(!classes.has("sk-cheer"));
  });

  it("thumbsUp() cheers the mounted scene and thumbsDown() calms it", () => {
    const { mountSkiSlope } = require("./ski-slope.js");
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
    const scene = mountSkiSlope(container, { seed: 7 });
    assert.equal(typeof scene.thumbsUp, "function");
    assert.equal(typeof scene.thumbsDown, "function");
    scene.thumbsUp();
    assert.ok(classes.has("sk-cheer"));
    scene.thumbsUp();
    assert.ok(classes.has("sk-cheer"));
    scene.thumbsDown();
    assert.ok(!classes.has("sk-cheer"));
  });

  it("draws the skiers, the chairlift, two bears and two squirrels", () => {
    const html = renderSkiSlope({ seed: 7 });
    assert.equal(html.match(/class="sk-rider /g).length, 3);
    assert.equal(html.match(/class="sk-zigzag"/g).length, 2);
    assert.equal(html.match(/class="sk-chair"/g).length, 6);
    assert.equal(html.match(/class="sk-bear /g).length, 2);
    assert.equal(html.match(/class="sk-squirrel"/g).length, 2);
    // Every skier has two skis and a pole.
    assert.equal(html.match(/class="sk-ski"/g).length, 10);
    assert.equal(html.match(/sk-pole/g).length, 5);
  });
});
