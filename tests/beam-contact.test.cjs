const { test } = require("node:test");
const assert = require("node:assert/strict");
require("../app/rules.js");
const { judge, beamLeft, config } = globalThis.SteelRules;

test("both edges retain exactly the shared pixel columns at every playable width", () => {
  const supportLeft = -83;
  for (let width = 1; width <= config.maxWidth; width++) {
    const top = { x: supportLeft + width / 2, width };
    for (let offset = -width - 1; offset <= width + 1; offset++) {
      const result = judge(top, top.x + offset);
      const expectedWidth = Math.max(0, width - Math.abs(offset));
      assert.equal(result.width, expectedWidth);
      if (expectedWidth === 0) {
        assert.equal(result.kind, "miss");
        continue;
      }
      assert.equal(beamLeft(result.x, result.width), supportLeft + Math.max(0, offset));
      assert.equal(result.kind, offset === 0 ? "perfect" : Math.abs(offset) === 1 ? "good" : "cut");
      if (offset) assert.equal(result.width + result.clip.width, width);
    }
  }
});

test("an odd-width beam moving across a half-pixel uses the same snap as the sprite", () => {
  const top = { x: -3.5, width: 5 }; // Occupies columns -6 through -2.
  for (const [x, expectedLeft, shared] of [
    [-8.001, -11, 0], [-8, -10, 1], [0.999, -2, 1], [1, -1, 0]
  ]) {
    assert.equal(beamLeft(x, top.width), expectedLeft);
    assert.equal(judge(top, x).width, shared);
  }
});

test("a one-pixel cut can support the next floor on either edge", () => {
  const foundation = { x: 0, width: config.maxWidth };
  for (const side of [-1, 1]) {
    const cut = judge(foundation, side * (foundation.width - 1));
    assert.equal(cut.kind, "cut");
    assert.equal(cut.width, 1);
    assert.deepEqual(judge(cut, cut.x), { kind: "perfect", x: cut.x, width: 1 });
    assert.equal(judge(cut, cut.x + side).kind, "miss");
  }
});
