import test from "node:test"; import assert from "node:assert/strict";
import { PLANETS, SIGNS, birthChart, type Planet } from "../src/lib/astrology/chart.ts";
import { checkWording } from "../src/lib/astrology/wording.ts";
import { natalFacts, periodFacts, todayFacts } from "../src/lib/astrology/facts.ts";
const born = new Date("1990-01-01T06:30:00Z"), chart = birthChart(born, 19.07, 72.88), house = (p: Planet) => chart.planets[p].house!;
test("aspects are only given for empty houses, and count right", () => {
  const f = natalFacts(chart), seen = [...f.keys()].filter((k) => k.startsWith("seen:"));
  assert.ok(seen.length);
  const steps: Record<string, number[]> = { Mars: [4, 7, 8], Jupiter: [5, 7, 9], Saturn: [3, 7, 10] };
  for (const p of Object.keys(steps) as Planet[]) for (let h = 1; h <= 12; h++) {
    const empty = !PLANETS.some((q) => house(q) === h), looks = steps[p]!.some((n) => (house(p) + n - 2) % 12 + 1 === h);
    assert.equal(f.has(`seen:${p}:${h}`), empty && looks, `${p} ${h}`);
  }
});
test("pairs are planets in one sign", () => {
  const f = natalFacts(chart);
  PLANETS.forEach((p, i) => PLANETS.slice(i + 1).forEach((q) => assert.equal(f.has(`pair:${p}:${q}`), chart.planets[p].sign === chart.planets[q].sign)));
  assert.ok(![...natalFacts(birthChart(born, 0, 0, false), false).keys()].some((k) => k.startsWith("pair:Moon") || k.startsWith("pair:Sun:Moon")));
});
test("stage of life follows age and needs a birth time", () => {
  const now = new Date("2026-12-31T00:00:00Z"), keys = (age?: number) => [...periodFacts(chart, now, age)!.facts.keys()].filter((k) => k.startsWith("stage:"));
  assert.deepEqual(keys(20), ["stage:first"]); assert.deepEqual(keys(37), [`stage:moon:${house("Moon")}`]);
  for (const a of [undefined, 12, 75]) assert.deepEqual(keys(a), []);
});
test("passing planets count from the rising sign", () => {
  const { facts, sky } = todayFacts(chart, new Date("2026-12-31T12:00:00Z"));
  for (const p of ["Moon", "Jupiter", "Rahu", "Ketu"] as Planet[]) assert.ok(facts.has(`passing:${p}:${((sky.planets[p].sign - chart.lagna!.sign + 12) % 12) + 1}`));
  assert.ok(![...todayFacts(birthChart(born, 0, 0, false), born).facts.keys()].some((k) => k.startsWith("passing:")));
});
test("luck and health facts name the right houses", () => {
  const f = natalFacts(chart), lagna = chart.lagna!.sign, sign = (n: number) => SIGNS[(lagna + n - 1) % 12]!;
  assert.ok(f.has(`sixth:${sign(6)}`));
  assert.equal([...f.keys()].filter((k) => k.startsWith("lordin:9:")).length, 1);
  const ruler = f.get([...f.keys()].find((k) => k.startsWith("lordin:9:"))!)!;
  const p = ruler.split(",")[0] as Planet;
  assert.ok(f.has(`lordin:9:${house(p)}`));
});
test("strength by direction follows the houses chosen for this app", () => {
  const f = natalFacts(chart), at: Partial<Record<Planet, number>> = { Jupiter: 1, Sun: 1, Mercury: 4, Moon: 4, Venus: 4, Saturn: 7, Mars: 10 };
  for (const [p, h] of Object.entries(at) as [Planet, number][]) assert.equal(f.has(`directional:${p}`), house(p) === h, p);
});
test("AI wording comes back as one crisp bullet per rule", () => {
  const pts = [{ id: "a", text: "Quiet gardens suit you.", why: "", tone: 1, about: "" }, { id: "b", text: "Trains may be late; patience pays.", why: "", tone: -1, about: "" }, { id: "c", text: "Boats favoured.", why: "", tone: 1, about: "" }];
  const good = "[1] Quiet gardens suit you.\n[2] Trains may run late, so patience pays.\n[3] Boats are favoured.";
  assert.equal(checkWording(good, pts)?.length, 3);
  const long = "Quiet gardens suit you very well indeed whenever you happen to be near quiet gardens with other quiet gardens around.";
  for (const bad of [good.replace("Quiet gardens suit you.", long), "[1,2] Quiet gardens suit you, and trains may be late.\n[3] Boats are favoured.", good.replace("[3] Boats are favoured.", "")]) assert.equal(checkWording(bad, pts), null, bad);
});
