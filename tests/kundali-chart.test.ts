import test from "node:test"; import assert from "node:assert/strict";
import { NAKSHATRAS, PLANETS, SIGNS, birthChart } from "../src/lib/astrology/chart.ts";
import { MARATHI } from "../src/lib/astrology/marathi.ts";
import { meanings } from "../src/kundli3d/content/mr.ts";
import { ENGLISH, type Report } from "../src/scripts/astrology-view.ts";
import { explain, placed } from "../src/scripts/kundali-chart.ts";

const marathi = { ...MARATHI, meanings };
const planet = (name: string, sign: number, house: number | null, retrograde = false) => ({ name, sign: SIGNS[sign]!, degrees: 12, minutes: 5, star: NAKSHATRAS[3]!, quarter: 2, house, retrograde });
const chart = (rising: number | null, moonSure = true): Report["chart"] => ({ rising: rising === null ? null : planet("Rising sign", rising, 1), planets: PLANETS.map((n, i) => planet(n, (i * 5) % 12, rising === null ? null : (((i * 5) % 12) - rising + 12) % 12 + 1, i % 2 === 0)), moonSure, starSure: moonSure });

test("each planet is drawn in the box of the house the report gives it", () => {
  const c = birthChart(new Date("1990-01-01T06:30:00Z"), 19, 73), rising = c.lagna!.sign;
  const real = { rising: planet("Rising sign", rising, 1), planets: PLANETS.map((n) => planet(n, c.planets[n].sign, ((c.planets[n].sign - rising + 12) % 12) + 1)), moonSure: true, starSure: true };
  const { first, houses } = placed(real);
  assert.equal(first, rising); assert.equal(houses.flat().length, 9);
  houses.forEach((here, i) => here.forEach((p) => assert.equal(p.house, i + 1)));
});
test("without a birth time the chart counts from the Moon, or from Aries without the Moon", () => {
  assert.equal(placed(chart(null)).first, 5); assert.equal(placed(chart(null)).houses.flat().length, 9);
  const unsure = placed(chart(null, false));
  assert.equal(unsure.first, 0); assert.ok(!unsure.houses.flat().some((p) => p.name === "Moon"));
  assert.equal(explain(chart(null), 0, ENGLISH).title, "Virgo"); assert.doesNotMatch(explain(chart(null), "Mars", ENGLISH).text.join(" "), /house/);
});
test("explanations have words in both languages, and Marathi has no English left", () => {
  for (const c of [chart(4), chart(null), chart(null, false)]) for (const what of [...PLANETS, ...SIGNS.keys()]) {
    const en = explain(c, what, ENGLISH), mr = explain(c, what, marathi), all = (e: typeof en) => [e.title, e.sub, e.facts, ...e.text].join(" ");
    assert.doesNotMatch(all(en), /undefined|null|NaN/); assert.doesNotMatch(all(mr), /[A-Za-z0-9]/, all(mr)); assert.equal(en.text.length, mr.text.length);
  }
});
