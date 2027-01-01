import test from "node:test"; import assert from "node:assert/strict";
import { NAKSHATRAS, PLANETS, SIGNS, birthChart } from "../src/lib/astrology/chart.ts";
import { natalFacts, periodFacts, todayFacts } from "../src/lib/astrology/facts.ts";
import { CHART_KEY, SIGN_KEY, diamond } from "../src/lib/astrology/diamond.ts";
import { LIFE_SECTIONS, choose, lifeSections } from "../src/lib/astrology/report.ts";
import { TIPS, TIP_LABEL, tipFor } from "../src/lib/astrology/tips.ts";
import { MARATHI, find } from "../src/lib/astrology/marathi.ts";
import { hasMarathi, periodLine, say, type Report } from "../src/scripts/astrology-view.ts";

const ok = (en: string) => { const mr = find(en); assert.ok(mr, `no Marathi for: ${en}`); assert.ok(!/[A-Za-z0-9{}]|undefined/.test(mr), `${en} -> ${mr}`); return mr; };
test("every Why? note has Marathi, over many charts", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 1500; i++) {
    const born = new Date(Date.UTC(1930, 0, 1) + ((i * 7919) % 33000) * 86400000 + ((i * 977) % 1440) * 60000), now = new Date(Date.UTC(2027, 0, 1) + i * 86400000 * 3);
    const c = birthChart(born, ((i * 13) % 120) - 60, ((i * 29) % 360) - 180, i % 5 > 0);
    for (const f of [natalFacts(c), todayFacts(c, now).facts, periodFacts(c, now, 20 + (i % 60))?.facts ?? new Map<string, string>()]) for (const v of f.values()) if (v) v.split(". ").forEach((s) => seen.add(s));
  }
  assert.ok(seen.size > 2000);
  seen.forEach(ok);
});
test("names, headings and chart labels have Marathi", () => {
  [...PLANETS, ...SIGNS, ...NAKSHATRAS, ...LIFE_SECTIONS.map(([, title]) => title), CHART_KEY, SIGN_KEY, "Rising sign", "quarter 3", "12° 05′", "(R)", "Page 2 of 5"].forEach(ok);
  [TIP_LABEL, ...Object.values(TIPS).map(([en]) => en)].forEach(ok);
  lifeSections([], new Map(), true).forEach((s) => s.note && ok(s.note));
  const c = birthChart(new Date("1990-01-01T06:30:00Z"), 19, 73), labels = diamond(SIGNS[c.lagna!.sign]!, PLANETS.map((name) => ({ name, sign: SIGNS[c.planets[name].sign]!, retrograde: true })), true, MARATHI.t);
  labels.forEach((l) => assert.ok(!/[A-Za-z0-9]/.test(l.text), l.text));
});
test("house numbers take the right Marathi form", () => {
  assert.equal(find("Jupiter is in your 4th house"), "गुरू तुमच्या चौथ्या स्थानात आहे");
  assert.equal(find("Mars, which rules your 1st house, is in your 11th house"), "तुमच्या पहिल्या स्थानाचा स्वामी मंगळ अकराव्या स्थानात आहे");
  assert.equal(find("Sun is passing through Leo, the 2nd sign from your Moon"), "रवी सिंह राशीतून जात आहे, जी तुमच्या चंद्रापासून दुसरी रास आहे");
  assert.equal(find("Sun and Moon, which rule your 1st and 9th houses, are linked"), "तुमच्या पहिल्या आणि नवव्या स्थानांचे स्वामी रवी आणि चंद्र एकमेकांशी जोडलेले आहेत");
});
test("a general tip answers the first caution, and every section has one", () => {
  const p = (about: string, tone = -1) => ({ about, tone });
  for (const [id] of LIFE_SECTIONS) { assert.ok(tipFor(id, [p("x", 1)]), id); assert.equal(tipFor(id, []), null); }
  assert.equal(tipFor("finance", [p("lord:11:gain", 1), p("sav:2:weak")]), TIPS["finance:2"]![0]);
  assert.equal(tipFor("health", [p("in:Moon:6")]), TIPS["health:digestion"]![0]);
  assert.equal(tipFor("love", [p("in:Mars:7")]), TIPS["love:care"]![0]);
});
test("Marathi is offered only when the whole report has it", () => {
  const rule = { id: "a", topic: "today", condition: [], tone: 1, weight: 1, meaning: "Quiet gardens suit you." };
  const [with_] = choose([{ ...rule, marathi: "शांत बागा आवडतात." }], "today", new Map(), 4), [without] = choose([rule], "today", new Map(), 4);
  const report = (p: object) => ({ today: { points: [p], background: [], moonChanges: null }, period: null, life: [] }) as unknown as Report;
  assert.equal(hasMarathi(report(with_!)), true); assert.equal(hasMarathi(report(without!)), false);
  assert.equal(say(with_!, MARATHI), "शांत बागा आवडतात.");
  assert.match(periodLine({ points: [], main: { planet: "Venus", ends: "2030-03-10T00:00:00Z" }, sub: { planet: "Rahu", ends: "2027-05-10T00:00:00Z" } }, MARATHI), /^महादशा: शुक्र, .+ २०३० पर्यंत\. अंतर्दशा: राहू, .+ पर्यंत\.$/);
});
