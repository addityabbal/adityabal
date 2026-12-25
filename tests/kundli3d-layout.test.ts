import assert from "node:assert/strict";
import { test } from "node:test";
import { cellAt, cellCentre, signSpot, slots } from "../src/kundli3d/scene/layout.ts";

test("every house holds up to nine planets without overlaps or spilling out", () => {
  for (let house = 0; house < 12; house++) {
    assert.equal(cellAt(...cellCentre(house)), house);
    assert.equal(cellAt(...signSpot(house)), house);
    for (let n = 1; n <= 9; n++) {
      const s = slots(house, n);
      assert.equal(s.length, n, `house ${house + 1} with ${n}`);
      s.forEach((a, i) => {
        assert.equal(cellAt(a.x, a.y), house, `planet ${i + 1} of ${n} leaves house ${house + 1}`);
        for (const b of s.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.145, `overlap in house ${house + 1} with ${n}`);
      });
    }
  }
});

test("houses run anticlockwise from the top", () => {
  assert.ok(cellCentre(1)[0] < 0 && cellCentre(1)[1] > 0);
  assert.deepEqual(cellCentre(3), [-0.5, 0]);
  assert.deepEqual(cellCentre(6), [0, -0.5]);
  assert.equal(cellAt(1.2, 0), null);
});
