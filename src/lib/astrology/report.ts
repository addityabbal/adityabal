// Matches rules to facts and picks what to show in each section.
import type { Facts } from "./facts.ts";
import { tipFor } from "./tips.ts";

export interface Rule { id: string; topic: string; condition: string[]; tone: number; weight: number; meaning: string; marathi?: string }
export interface Point { id: string; text: string; marathi?: string; why: string; tone: number; about: string }

export const LIFE_SECTIONS = [
  ["character", "Character"], ["happiness", "Happiness and fulfilment"], ["lifestyle", "Lifestyle"], ["career", "Career"], ["occupation", "Occupation"],
  ["health", "Health"], ["love", "Love"], ["finance", "Finance"], ["education", "Education"], ["luck", "Luck"],
] as const;
export type SectionId = (typeof LIFE_SECTIONS)[number][0];

const NOTES: Partial<Record<SectionId, string>> = {
  health: "These are traditional body links and tendencies, not a diagnosis or a prediction. For any pain or symptom, see a doctor.",
  finance: "This covers general tendencies only. It is not financial advice.",
};

/** At most `max` points, strongest rules first, with no more than two cautions so each section stays balanced. */
export function choose(rules: Rule[], topic: string, facts: Facts, max: number, cautions = 2): Point[] {
  const seenText = new Set<string>(), points: Point[] = [];
  const hits = rules.filter((r) => r.topic === topic && r.condition.every((c) => facts.has(c))).sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id));
  const perHouse = new Map<string, number>();
  let low = 0;
  for (const r of hits) {
    if (points.length === max) break;
    if (seenText.has(r.meaning) || (r.tone < 0 && low === cautions)) continue;
    // No more than two points about the same house, so a section doesn't repeat itself.
    const house = /^(?:sav|lord|lorddignity):(\d+)/.exec(r.condition[0]!)?.[1];
    if (house) {
      if ((perHouse.get(house) ?? 0) === 2) continue;
      perHouse.set(house, (perHouse.get(house) ?? 0) + 1);
    }
    seenText.add(r.meaning);
    if (r.tone < 0) low++;
    points.push({ id: r.id, text: r.meaning, ...(r.marathi ? { marathi: r.marathi } : {}), tone: r.tone, about: r.condition[0] ?? "", why: r.condition.map((c) => facts.get(c)!).filter(Boolean).join(". ") });
  }
  return points;
}

export interface Section { id: string; title: string; points: Point[]; note?: string; tip?: string | null }
export function lifeSections(rules: Rule[], facts: Facts, adult: boolean): Section[] {
  return LIFE_SECTIONS.filter(([id]) => adult || id !== "love")
    .map(([id, title]) => {
      const points = choose(rules, id, facts, 6);
      return { id, title, points, tip: tipFor(id, points), ...(NOTES[id] ? { note: NOTES[id] } : {}) };
    });
}
