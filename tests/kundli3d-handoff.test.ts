import assert from "node:assert/strict";
import { test } from "node:test";
import { collect, leave, type Handoff } from "../src/kundli3d/ui/handoff.ts";

function box() {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage & { m: Map<string, string> };
}
const chart: Handoff = { utc: "1990-07-14T00:45:00.000Z", date: "1990-07-14", clock: "06:15", zone: "Asia/Kolkata", town: ["Mumbai", "Maharashtra", "India", 19.07, 72.88, 0] };

test("a chart is handed over once and then gone", () => {
  const s = box();
  leave(chart, s);
  assert.deepEqual(collect(s), chart);
  assert.equal(s.m.size, 0);
  assert.equal(collect(s), null);
});
test("damaged details are ignored and removed", () => {
  for (const bad of ["{", "7", JSON.stringify({ ...chart, utc: "x" }), JSON.stringify({ ...chart, zone: "Nowhere/Land" }), JSON.stringify({ ...chart, town: undefined })]) {
    const s = box(); s.setItem("kundli3d", bad);
    assert.equal(collect(s), null, bad);
    assert.equal(s.m.size, 0);
  }
});
