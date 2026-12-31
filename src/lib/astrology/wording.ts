// AI wording. The model only sees rule meanings with numbers, never a name, birth details or a place.
// Its reply is checked sentence by sentence; anything not tied to a rule is dropped.
import type { Point } from "./report.ts";

export const SYSTEM = `You rewrite numbered notes as crisp, warm, plain-English bullet points for the reader ("you").
Rules:
- Use only what the notes say. Add no new claim, reason, event, date, number or advice.
- Keep every note's meaning and its caution or balance. Keep words such as "may", "tends to" and "likely".
- Write one line per note, in the same order. Start each line with its note number in square brackets, like [2].
- Use at most ten words per line, and never more than the note needs. No filler.
- Write no heading, greeting or closing line.
- Do not mention notes, rules, planets, books or astrology.`;

export const prompt = (title: string, points: Point[]) => `Topic: ${title}\nNotes:\n${points.map((p, i) => `${i + 1}. ${p.text}`).join("\n")}`;

const BANNED = /\b(die|dies|dying|death|dead|fatal|illness|ill|sick\w*|disease\w*|cancer|tumou?r|diabet\w*|depress\w*|surg\w+|hospitali\w+|injur\w*|accident\w*|disaster\w*|traged\w*|curse\w*|doom\w*|suicid\w*|divorce\w*|bankrupt\w*|lawsuit\w*|jail|prison|invest\w*|stocks?|shares|crypto\w*|loan\w*|medicine\w*|medication\w*|doctor\w*|diagnos\w*|treatment\w*|cure\w*|guarantee\w*|definitely|certainly|https?|www)\b/i;
const COMMON = new Set("a an and are as at be but by can for from has have in into is it its may more most not of on or so some that the their them there these they this to tend tends likely up very well when while will with you your yourself who what than also often both such even over about if all any do does need needs feel feels make makes take takes life way".split(" "));
const stem = (w: string) => w.replace(/(ing|edly|ed|ly|ness|ful|es|s)$/, "").slice(0, 6);
const words = (s: string) => new Set((s.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w.length > 2 && !COMMON.has(w)).map(stem));

export interface Sentence { text: string; ids: string[] }

/** A bullet may run a little past the ten words asked for, or as long as its own note. */
const MAX_WORDS = 14;
const count = (s: string) => s.split(/\s+/).length;

/** Returns the checked bullet points, one per rule, or null if too little of the reply can be tied to the rules. */
export function checkWording(reply: string, points: Point[]): Sentence[] | null {
  const kept: Sentence[] = [], used = new Set<number>();
  for (const line of reply.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const m = /^(?:[-*]\s*)?\[([\d,\s]+)\]\s*(.+)$/.exec(line);
    if (!m) continue;
    const refs = [...new Set(m[1]!.split(",").map(Number))], text = m[2]!.trim();
    if (refs.length !== 1 || !points[refs[0]! - 1] || used.has(refs[0]!)) continue;
    const source = refs.map((n) => points[n - 1]!.text).join(" ");
    if (text.length < 15 || text.length > 320 || BANNED.test(text) || /[<>[\]{}|*#]/.test(text)) continue;
    if (/\d/.test(text) || count(text) > Math.max(MAX_WORDS, count(source))) continue;
    const mine = words(text), theirs = words(source), shared = [...mine].filter((w) => theirs.has(w)).length;
    if (shared < Math.min(2, theirs.size) || shared / mine.size < 0.35) continue;
    refs.forEach((n) => used.add(n));
    kept.push({ text, ids: refs.map((n) => points[n - 1]!.id) });
  }
  return used.size === points.length ? kept : null;
}
