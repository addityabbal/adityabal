// Turns a chart into plain facts such as "in:Jupiter:4". Rules are matched against these facts, and
// each fact can say in simple words what it is ("Jupiter is in your 4th house").
import { PLANETS, SIGNS, birthChart, periodAt, type Chart, type Planet, type VargaKey } from "./chart.ts";

export type Facts = Map<string, string>;
const OWNER: Planet[] = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];
const EXALTED: Partial<Record<Planet, number>> = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
const SEVEN = PLANETS.slice(0, 7) as Planet[];
const ELEMENTS = ["fire", "earth", "air", "water"];
const from = (sign: number, reference: number) => ((sign - reference + 12) % 12) + 1;
export const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

export function dignity(p: Planet, sign: number): "strong" | "low" | null {
  if (OWNER[sign] === p || EXALTED[p] === sign) return "strong";
  return EXALTED[p] !== undefined && (EXALTED[p]! + 6) % 12 === sign ? "low" : null;
}

/** Full aspects: every planet sees the 7th; Mars also 4 and 8, Jupiter 5 and 9, Saturn 3 and 10. */
const EXTRA: Partial<Record<Planet, number[]>> = { Mars: [4, 8], Jupiter: [5, 9], Saturn: [3, 10] };
const aspects = (p: Planet, a: number, b: number) => [7, ...(EXTRA[p] ?? [])].includes(from(b, a));

export function natalFacts(chart: Chart, moonSignSure = true): Facts {
  const f: Facts = new Map();
  const sign = (p: Planet) => chart.planets[p].sign;
  const { lagna, planets } = chart;

  if (moonSignSure) f.set(`moon:${SIGNS[sign("Moon")]}`, `The Moon is in ${SIGNS[sign("Moon")]}`);
  for (const p of SEVEN) {
    if (p === "Moon" && !moonSignSure) continue;
    const d = dignity(p, sign(p));
    if (d) f.set(`dignity:${p}:${d}`, `${p} is ${d === "strong" ? "strong" : "in a testing position"} in ${SIGNS[sign(p)]}`);
  }

  // Combinations that need no birth time beyond the Moon's sign.
  const at = (n: number, base: number, skip: Planet[]) => PLANETS.filter((p) => !skip.includes(p) && from(sign(p), base) === n);
  const second = at(2, sign("Sun"), ["Sun", "Moon"]).length > 0, twelfth = at(12, sign("Sun"), ["Sun", "Moon"]).length > 0;
  const sunSides = second && twelfth ? ["ubhayachara", "on both sides of"] : second ? ["vesi", "just after"] : twelfth ? ["vosi", "just before"] : null;
  if (sunSides) f.set(`yoga:${sunSides[0]}`, `Planets sit ${sunSides[1]} the Sun`);
  if (sign("Sun") === sign("Mercury")) f.set("yoga:budhaditya", "The Sun and Mercury are together");
  const apart = from(sign("Mars"), sign("Jupiter"));
  if (apart === 1 || apart === 7) f.set("yoga:gurumangala", `Jupiter and Mars are ${apart === 1 ? "together" : "opposite each other"}`);
  if (SEVEN.every((p) => p === "Moon" && !moonSignSure ? false : true)) {
    const kinds = new Set(SEVEN.map((p) => sign(p) % 3)), distinct = new Set(SEVEN.map(sign)).size;
    if (kinds.size === 1) f.set(["yoga:rajju", "yoga:musala", "yoga:nala"][[...kinds][0]!]!, `All seven planets are in ${["movable", "fixed", "dual"][[...kinds][0]!]} signs`);
    if (distinct === 7) f.set("yoga:veena", "The seven planets are in seven different signs");
  }
  const waxing = ((planets.Moon.lon - planets.Sun.lon + 360) % 360) < 180;
  const mercuryAlone = PLANETS.filter((p) => p !== "Mercury" && sign(p) === sign("Mercury"));
  const kindly = (p: Planet): boolean => p === "Jupiter" || p === "Venus" || (p === "Moon" && waxing)
    || (p === "Mercury" && mercuryAlone.every((q) => q === "Jupiter" || q === "Venus" || (q === "Moon" && waxing)));
  if (moonSignSure) {
    const m2 = at(2, sign("Moon"), ["Sun", "Moon"]).length > 0, m12 = at(12, sign("Moon"), ["Sun", "Moon"]).length > 0;
    const moonSides = m2 && m12 ? ["duradhara", "on both sides of"] : m2 ? ["sunapha", "just after"] : m12 ? ["anapha", "just before"] : null;
    if (moonSides) f.set(`yoga:${moonSides[0]}`, `Planets sit ${moonSides[1]} the Moon`);
    if (sign("Moon") === sign("Mars")) f.set("yoga:chandramangala", "The Moon and Mars are together");
    const helper = SEVEN.some((p) => p !== "Jupiter" && kindly(p) && (sign(p) === sign("Jupiter") || aspects(p, sign(p), sign("Jupiter"))));
    const sunGap = Math.abs(((planets.Jupiter.lon - planets.Sun.lon + 540) % 360) - 180);
    if ([1, 4, 7, 10].includes(from(sign("Jupiter"), sign("Moon"))) && helper && sunGap > 11 && dignity("Jupiter", sign("Jupiter")) !== "low")
      f.set("yoga:gajakesari", "A strong Jupiter stands in a key position from the Moon");
    if (!m2 && !m12 && at(1, sign("Moon"), ["Sun", "Moon"]).length === 0 && lagna && !PLANETS.some((p) => p !== "Moon" && [1, 4, 7, 10].includes(planets[p].house!)))
      f.set("yoga:kemadruma", "The Moon stands alone");
  }
  for (const [i, p] of PLANETS.entries()) for (const q of PLANETS.slice(i + 1))
    if (sign(p) === sign(q) && (moonSignSure || (p !== "Moon" && q !== "Moon"))) f.set(`pair:${p}:${q}`, `${p} and ${q} are together in ${SIGNS[sign(p)]}`);
  if (!lagna) return f;

  // ── Everything below needs the birth time ─────────────────────────────────
  const house = (p: Planet) => planets[p].house!;
  const signOf = (h: number) => (lagna.sign + h - 1) % 12;
  const lord = (h: number) => OWNER[signOf(h)]!;
  const inHouse = (h: number) => PLANETS.filter((p) => house(p) === h);
  f.set(`lagna:${SIGNS[lagna.sign]}`, `Your rising sign is ${SIGNS[lagna.sign]}`);
  f.set(`sign10:${SIGNS[signOf(10)]}`, `Your 10th house, for work, is ${SIGNS[signOf(10)]}`);
  f.set(`fifth:${ELEMENTS[signOf(5) % 4]}`, `Your 5th house is in a ${ELEMENTS[signOf(5) % 4]} sign`);
  for (const p of PLANETS) f.set(`in:${p}:${house(p)}`, `${p} is in your ${ordinal(house(p))} house`);

  // An empty house is read from the planets that look at it.
  for (let h = 1; h <= 12; h++) if (!inHouse(h).length) for (const p of ["Mars", "Jupiter", "Saturn"] as Planet[])
    if (aspects(p, sign(p), signOf(h))) f.set(`seen:${p}:${h}`, `${p} looks at your ${ordinal(h)} house, which has no planets in it`);

  const total = chart.ashtakavarga!.total, score = (h: number) => total[signOf(h)]!;
  for (let h = 1; h <= 12; h++) {
    const n = score(h), level = n > 30 ? "strong" : n < 25 ? "weak" : "average", l = lord(h), at = house(l);
    f.set(`sav:${h}:${level}`, `Your ${ordinal(h)} house has ${n} support points (28 is average)`);
    // The 1st is both a quadrant and a trine; the 6th and 10th are also growth houses, but keep their main group.
    const group = [1, 5, 9].includes(at) ? "trine" : [4, 7, 10].includes(at) ? "quadrant" : [3, 11].includes(at) ? "gain" : [6, 8, 12].includes(at) ? "setback" : null;
    // A lord in its own house is at home, so its house group says nothing against it.
    if (group && !(group === "setback" && at === h)) f.set(`lord:${h}:${group}`, `${l}, which rules your ${ordinal(h)} house, is in your ${ordinal(at)} house`);
    const d = dignity(l, sign(l));
    if (d) f.set(`lorddignity:${h}:${d}`, `${l}, which rules your ${ordinal(h)} house, is ${d === "strong" ? "strong" : "in a testing position"} in ${SIGNS[sign(l)]}`);
  }
  f.set(`lordin:9:${house(lord(9))}`, `${lord(9)}, which rules your 9th house, is in your ${ordinal(house(lord(9))!)} house`);
  f.set(`sixth:${SIGNS[signOf(6)]}`, `Your 6th house, for health, is ${SIGNS[signOf(6)]}`);
  f.set(`lordis:10:${lord(10)}`, `${lord(10)} rules your 10th house, for work`);
  for (const p of SEVEN) {
    const n = chart.ashtakavarga!.each[p]![sign(p)]!;
    f.set(`bav:${p}:${n >= 5 ? "high" : n === 4 ? "mid" : "low"}`, `${p} has ${n} of 8 support points where it sits`);
  }
  for (const d of [9, 10, 16, 24] as VargaKey[]) for (const p of SEVEN)
    if (dignity(p, chart.vargas[d][p]!) === "strong") f.set(`varga:${d}:${p}:strong`, `${p} is strong in the finer chart for ${{ 9: "marriage", 10: "career", 16: "comforts", 24: "learning" }[d as 9]}`);

  const five: [string, Planet][] = [["ruchaka", "Mars"], ["bhadra", "Mercury"], ["sasa", "Saturn"], ["malavya", "Venus"], ["hamsa", "Jupiter"]];
  for (const [name, p] of five) if ([1, 4, 7, 10].includes(house(p)) && dignity(p, sign(p)) === "strong") f.set(`yoga:${name}`, `${p} is strong in ${SIGNS[sign(p)]} and in a key house, your ${ordinal(house(p))}`);
  const benefics = SEVEN.filter(kindly), harsh = PLANETS.filter((p) => !kindly(p));
  if ([2, 12].every((h) => inHouse(h).some(kindly) && inHouse(h).every(kindly))) f.set("kartari:1:benefic", "Helpful planets sit on both sides of your rising sign");
  if (inHouse(10).length && inHouse(10).every(kindly)) f.set("yoga:amala", "Only helpful planets are in your 10th house");
  if (new Set(benefics.map(house).filter((h) => [1, 4, 7, 10].includes(h))).size >= 3 && !harsh.some((p) => [1, 4, 7, 10].includes(house(p)))) f.set("yoga:maala", "Helpful planets fill three of your key houses");
  if (SEVEN.every((p) => house(p) % 2 === 0)) f.set("yoga:samudra", "All seven planets are in even-numbered houses");
  if (house(lord(6)) === 6) f.set("yoga:harsha", `${lord(6)} rules your 6th house and sits in it`);
  const strong = (p: Planet) => dignity(p, sign(p)) === "strong";
  if (strong(lord(1)) && lord(5) !== lord(6) && [1, 4, 7, 10].includes(from(sign(lord(6)), sign(lord(5))))) f.set("yoga:sankha", "The rulers of your 1st, 5th and 6th houses support one another");
  if (["Jupiter", "Venus", "Mercury"].every((p) => [1, 2, 4, 5, 7, 9, 10].includes(house(p as Planet)))) f.set("yoga:saraswati", "Jupiter, Venus and Mercury are all in houses that favour learning");

  const linked = (a: Planet, b: Planet) => a !== b && (sign(a) === sign(b) || (aspects(a, sign(a), sign(b)) && aspects(b, sign(b), sign(a))) || (OWNER[sign(a)] === b && OWNER[sign(b)] === a));
  const say = (a: Planet, b: Planet) => `${a} and ${b}, which rule key houses, are linked`;
  if (linked(lord(9), lord(10))) f.set("yoga:dharmakarma", say(lord(9), lord(10)));
  else for (const q of [4, 7, 10]) for (const t of [5, 9]) if (linked(lord(q), lord(t))) f.set("yoga:rajayoga", say(lord(q), lord(t)));
  if (linked(lord(5), lord(9))) f.set("yoga:prosperity59", say(lord(5), lord(9)));
  // Rulers of the money houses joined in pairs, and planets in the house where they are strong by direction.
  const money = [[1, 2], [1, 5], [1, 9], [1, 11], [2, 5], [2, 9], [2, 11], [5, 9], [5, 11], [9, 11]].find(([a, b]) => linked(lord(a!), lord(b!)));
  if (money) f.set("yoga:dhana", `${lord(money[0]!)} and ${lord(money[1]!)}, which rule your ${ordinal(money[0]!)} and ${ordinal(money[1]!)} houses, are linked`);
  const directional: [Planet, number][] = [["Jupiter", 1], ["Mercury", 4], ["Moon", 4], ["Venus", 4], ["Saturn", 7], ["Sun", 1], ["Mars", 10]];
  for (const [p, h] of directional) if (house(p) === h) f.set(`directional:${p}`, `${p} is in your ${ordinal(h)} house, where it is strong by direction`);
  for (const p of ["Moon", "Mercury", "Jupiter", "Venus"] as Planet[]) if (house(p) === 2 && EXALTED[p] === sign(p)) f.set("money:exalted2", `${p} is at its strongest in your 2nd house`);

  // House totals, grouped as the Ashtakavarga method groups them.
  const sum = (...hs: number[]) => hs.reduce((a, h) => a + score(h), 0);
  const [own, serve, feed, drain] = [sum(1, 5, 9), sum(2, 6, 10), sum(3, 7, 11), sum(4, 8, 12)];
  if (own !== serve) f.set(own > serve ? "khanda:self" : "khanda:service", `Your houses 1, 5 and 9 total ${own} points, against ${serve} for houses 2, 6 and 10`);
  if (feed > drain) f.set("khanda:nourish", `Your houses 3, 7 and 11 total ${feed} points, against ${drain} for houses 4, 8 and 12`);
  const out = sum(6, 8, 12);
  if (out !== 76) f.set(out < 76 ? "money:incomeabove" : "money:expenseabove", `Your houses 6, 8 and 12 total ${out} points (76 is the balance point)`);
  if (score(11) > score(10) && score(11) > score(12) && score(1) > score(12)) f.set("money:11>10>12", `Your 11th house, for gains, has ${score(11)} points, more than your 10th and 12th`);
  if (sum(1, 2, 4, 9, 10, 11) > 164) f.set("money:vittaya", `Your six prosperity houses total ${sum(1, 2, 4, 9, 10, 11)} points (above 164 is favourable)`);
  const touched = (h: number) => harsh.some((p) => house(p) === h || aspects(p, sign(p), signOf(h)));
  if (score(10) > 36 && !touched(10)) f.set("money:10high", `Your 10th house has ${score(10)} support points`);
  if (score(1) > 30 && inHouse(9).length && inHouse(10).length) f.set("sav1:strong+9or10", "Your 1st house is strong, with planets in your 9th and 10th");

  if (strong("Jupiter") || house("Jupiter") === 5 || (house("Jupiter") === 9 && sign(lord(5)) === sign("Jupiter") && lord(5) !== "Jupiter")) f.set("edu:jupiter", `Jupiter is well placed in your ${ordinal(house("Jupiter"))} house`);
  if (strong("Mercury") || [1, 4, 7, 10].includes(house("Mercury"))) f.set("edu:mercury", `Mercury is well placed in your ${ordinal(house("Mercury"))} house`);
  if (house(lord(5)) === 9) f.set("edu:5lordin9", `${lord(5)}, which rules your 5th house, is in your 9th house`);
  const technical = (["Mars", "Saturn", "Ketu", "Sun"] as Planet[]).filter((p) => [4, 5].some((h) => house(p) === h || (p !== "Ketu" && aspects(p, sign(p), signOf(h)))));
  if (technical.length >= 3) f.set("technical", `${technical.slice(0, -1).join(", ")} and ${technical.at(-1)} all connect with your 4th and 5th houses`);
  return f;
}

/** Which houses the current main and sub period planets point to, and the stage of life when `age` is given. */
export function periodFacts(chart: Chart, when: Date, age?: number): { facts: Facts; main: { lord: Planet; end: Date }; sub: { lord: Planet; end: Date } } | null {
  const now = periodAt(chart.dasha, when);
  if (!now) return null;
  const facts: Facts = new Map();
  if (chart.lagna) for (const [key, name, p] of [["mainhouse", "main", now.main.lord], ["subhouse", "shorter", now.sub.lord]] as const) {
    const h = chart.planets[p].house!;
    facts.set(`${key}:${h}`, `You are in the ${name} period of ${p}, which sits in your ${ordinal(h)} house`);
  }
  if (chart.lagna && age !== undefined && age >= 18) {
    const h = chart.planets.Moon.house!;
    if (age < 35) facts.set("stage:first", "You are under 35, the first stage of life in this method");
    else if (age < 70) facts.set(`stage:moon:${h}`, `You are past 35, when this method also reads the Moon, which is in your ${ordinal(h)} house`);
  }
  return { facts, main: now.main, sub: now.sub };
}

// ── Today ───────────────────────────────────────────────────────────────────
/** Good transit houses from the birth Moon, each with the house that blocks it. */
const BLOCK: Partial<Record<Planet, Record<number, number>>> = {
  Sun: { 3: 9, 6: 12, 10: 4, 11: 5 }, Moon: { 1: 5, 3: 9, 6: 12, 7: 2, 10: 4, 11: 8 }, Mars: { 3: 12, 6: 9, 11: 5 },
  Mercury: { 2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12 }, Jupiter: { 2: 12, 5: 4, 7: 3, 9: 10, 11: 8 },
  Venus: { 1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 11: 6, 12: 3 }, Saturn: { 3: 12, 6: 9, 11: 5 },
};
const FRIENDS = new Set(["Sun-Saturn", "Saturn-Sun", "Moon-Mercury", "Mercury-Moon"]);

export function todayFacts(chart: Chart, when: Date): { facts: Facts; sky: Chart } {
  const sky = birthChart(when, 0, 0, false), facts: Facts = new Map(), moon = chart.planets.Moon;
  const h = (p: Planet) => from(sky.planets[p].sign, moon.sign);
  for (const p of SEVEN) {
    facts.set(`transit:${p}:${h(p)}`, `${p} is passing through ${SIGNS[sky.planets[p].sign]}, ${h(p) === 1 ? "your Moon sign" : `the ${ordinal(h(p))} sign from your Moon`}`);
    const blockedAt = BLOCK[p]?.[h(p)];
    const blocked = blockedAt !== undefined && PLANETS.some((q) => q !== p && !FRIENDS.has(`${p}-${q}`) && h(q) === blockedAt);
    if (!blocked) facts.set(`clear:${p}`, "");
  }
  // Counted from the rising sign as well, for the planets this is read for.
  if (chart.lagna) for (const p of ["Moon", "Jupiter", "Rahu", "Ketu"] as Planet[]) {
    const n = from(sky.planets[p].sign, chart.lagna.sign);
    facts.set(`passing:${p}:${n}`, `${p} is passing through your ${ordinal(n)} house`);
  }
  const star = ((sky.planets.Moon.nakshatra - moon.nakshatra + 27) % 27) % 9 + 1;
  facts.set(`tara:${star}`, `Today's Moon star is number ${star} of 9 in the cycle from your birth star`);
  if (chart.ashtakavarga) {
    const n = chart.ashtakavarga.total[sky.planets.Moon.sign]!;
    facts.set(`moonsav:${n > 30 ? "strong" : n < 25 ? "weak" : "average"}`, `The Moon is in a sign with ${n} support points in your chart (28 is average)`);
  }
  return { facts, sky };
}

/** When the Moon next changes sign, if that is within `hours`. */
export function nextMoonSign(when: Date, hours: number, moonSign: (d: Date) => number): Date | null {
  const start = moonSign(when);
  let lo = when.getTime(), hi = lo + hours * 3600000;
  if (moonSign(new Date(hi)) === start) return null;
  while (hi - lo > 60000) { const mid = (lo + hi) / 2; if (moonSign(new Date(mid)) === start) lo = mid; else hi = mid; }
  return new Date(hi);
}
