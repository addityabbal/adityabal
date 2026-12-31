import test from "node:test"; import assert from "node:assert/strict";
import { PLANETS, birthChart, type Planet } from "../src/lib/astrology/chart.ts";
import { natalFacts, periodFacts, todayFacts } from "../src/lib/astrology/facts.ts";
import { choose, type Rule } from "../src/lib/astrology/report.ts";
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
test("a crowded house leaves room for other methods", () => {
  const rules: Rule[] = [1, 2, 3, 4, 5].map((n) => ({ id: `p${n}`, topic: "career", condition: [`in:x:${n}`], tone: 1, weight: 6, meaning: `p${n}` }));
  rules.push({ id: "z", topic: "career", condition: ["other"], tone: 1, weight: 1, meaning: "z" });
  const facts = new Map(rules.map((r) => [r.condition[0]!, "why"]));
  assert.deepEqual(choose(rules, "career", facts, 6).map((p) => p.id), ["p1", "p2", "p3", "z"]);
});
