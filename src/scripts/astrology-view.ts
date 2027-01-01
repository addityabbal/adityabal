// Draws a report from /api/astrology: today, life report and birth chart. Shared by /astrology and /astrology/3d.
import { CHART_KEY, LINES, SIGN_KEY, diamond } from "../lib/astrology/diamond.ts";

export interface Point { text: string; why: string; marathi?: string }
interface Position { name: string; sign: string; degrees: number; minutes: number; star: string; quarter: number; house: number | null; retrograde: boolean }
export interface Report {
  ai: boolean; now: string; adult: boolean;
  chart: { rising: Position | null; planets: Position[]; moonSure: boolean; starSure: boolean };
  today: { points: Point[]; background: Point[]; moonChanges: string | null } | null;
  period: { points: Point[]; main: { planet: string; ends: string }; sub: { planet: string; ends: string } } | null;
  life: { id: string; title: string; points: Point[]; note?: string }[];
}
export interface Panels { today: HTMLElement; life: HTMLElement; chart: HTMLElement }

/** The report is drawn from English text. `t` turns each piece into the chosen language. */
export interface Words { lang: string; locale: string; t: (en: string) => string }
export const ENGLISH: Words = { lang: "en", locale: "en-GB", t: (en) => en };
const allPoints = (r: Report) => [...(r.today?.points ?? []), ...(r.today?.background ?? []), ...(r.period?.points ?? []), ...r.life.flatMap((s) => s.points)];
/** Marathi is offered only when every reading in this report has it, so the two are never mixed. */
export const hasMarathi = (r: Report) => allPoints(r).every((p) => p.marathi);
export const say = (p: Point, w: Words) => (w.lang === "mr" && p.marathi) || p.text;
export const loadWords = async (lang: string): Promise<Words> => (lang === "mr" ? (await import("../lib/astrology/marathi.ts")).MARATHI : ENGLISH);
/** Wires the English and Marathi buttons in `box`. A choice made while the words are loading is replaced by the newest one. */
export function languageButtons(box: HTMLElement, change: (w: Words) => void) {
  const buttons = [...box.querySelectorAll<HTMLButtonElement>("[data-lang]")];
  let turn = 0;
  const press = (lang: string) => buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  buttons.forEach((b) => b.addEventListener("click", async () => {
    const mine = ++turn;
    try { const w = await loadWords(b.dataset.lang!); if (mine === turn) {
      // Text above the button can change height, so the button is kept where the visitor pressed it.
      const top = b.getBoundingClientRect().top;
      press(w.lang); change(w);
      scrollBy({ top: b.getBoundingClientRect().top - top, behavior: "instant" });
    } } catch { /* the page stays in the language it was in */ }
  }));
  return { reset: () => { turn++; press("en"); } };
}

export const MESSAGES: Record<string, string> = {
  rate_limited: "That was a lot of reports in one minute. Please wait a minute and try again.",
  bad_birth_details: "Those details can't be used. Check the date, and note that birthplaces near the poles aren't supported.",
  captcha_required: "The human check has run out. Please try again.",
  unavailable: "The report service isn't available right now. Please try again later.",
};
export const post = (body: object) => fetch("/api/astrology", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

const el = (tag: string, text = "", cls = "") => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
const NEEDS_TIME = "This part needs a birth time.";
const when = (w: Words, iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString(w.locale, o);
const month = (w: Words, iso: string) => when(w, iso, { month: "long", year: "numeric" });
export const periodLine = (p: NonNullable<Report["period"]>, w: Words) => w.t(`Main period: ${p.main.planet}, until ${month(w, p.main.ends)}. Shorter period: ${p.sub.planet}, until ${month(w, p.sub.ends)}.`);
/** One "Why?" note can hold several facts, each its own sentence. */
const because = (why: string, { t }: Words) => why.split(". ").map(t).join(". ");
function part(w: Words, id: string, title: string, points: Point[], extra: string[] = []) {
  const s = el("section", "", "part"); s.dataset.part = id;
  s.append(el("h3", title), el("div", "", "plain"));
  extra.forEach((t) => s.append(el("p", t, "hint")));
  if (points.length) { const d = el("details"), ul = el("ul", "", "why"), sum = el("summary", w.t("Why?")); sum.dataset.cta = "astro.why"; new Set(points.map((p) => p.why)).forEach((why) => ul.append(el("li", because(why, w)))); d.append(sum, ul); s.append(d); }
  return s;
}
/** Puts one section's text in place: the AI wording where there is some, the plain wording otherwise. */
export function paint(report: Report, wording: Record<string, string[]>, panels: Panels, id: string, w = ENGLISH) {
  const target = [panels.today, panels.life].map((p) => p.querySelector(`[data-part="${id}"] .plain`)).find(Boolean);
  const points = id === "today" ? report.today?.points : id === "background" ? report.today?.background : id === "period" ? report.period?.points : report.life.find((s) => s.id === id)?.points;
  if (!target || !points) return;
  const text = w.lang === "en" ? wording[id] : undefined; // AI words the English report only
  const list = el("ul", "", "points");
  list.append(...(text ?? points.map((p) => say(p, w))).map((t) => el("li", t)));
  target.replaceChildren(points.length ? list : el("p", w.t(NEEDS_TIME)));
}
/** Without a birth time there is no rising sign, so the chart is counted from the Moon, or left out if its sign is unsure. */
function northChart({ rising, planets, moonSure }: Report["chart"], { t }: Words): Element[] | null {
  const first = rising?.sign ?? (moonSure ? planets.find((p) => p.name === "Moon")!.sign : null);
  if (!first) return null;
  const NS = "http://www.w3.org/2000/svg";
  const add = (parent: Element, tag: string, attrs: Record<string, string | number>, text = "") => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); n.textContent = text; parent.append(n); return n; };
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "-1 -1 402 402"); svg.setAttribute("class", "north"); svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", t(`North Indian birth chart with ${first} in the 1st house. The table below lists every position.`));
  add(svg, "rect", { x: 0, y: 0, width: 400, height: 400 });
  for (const [x1, y1, x2, y2] of LINES) add(svg, "line", { x1, y1, x2, y2 });
  for (const l of diamond(first, planets, !!rising, t)) add(svg, "text", { x: l.x, y: l.y, class: l.kind }, l.text);
  return [svg, el("p", `${rising ? "" : `${t("Counted from your Moon sign, because there is no birth time.")} `}${t(CHART_KEY)} ${t(SIGN_KEY)}`, "hint key")];
}
export function renderReport(report: Report, wording: Record<string, string[]>, panels: Panels, w = ENGLISH) {
  const { today, period, life, chart } = report, { t: tr } = w;
  const day = when(w, report.now, { weekday: "long", day: "numeric", month: "long", year: "numeric" }), t = panels.today;
  t.replaceChildren();
  if (today) {
    t.append(part(w, "today", day, today.points, today.moonChanges ? [tr(`The Moon changes sign at ${when(w, today.moonChanges, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "long" })} your time, so the day's mood may shift then.`)] : []));
    if (today.background.length) t.append(part(w, "background", tr("In the background"), today.background));
  } else t.append(el("p", tr("The Moon changed sign on your birth date, so today's report needs a birth time.")));
  if (period) t.append(part(w, "period", tr("Your current life phase"), period.points, [periodLine(period, w)]));
  panels.life.replaceChildren(...life.map((s) => part(w, s.id, tr(s.title), s.points, s.note ? [tr(s.note)] : [])), ...(report.adult ? [] : [el("p", tr("The love section is shown only to adults."), "hint")]));
  ["today", "background", "period", ...life.map((s) => s.id)].forEach((id) => paint(report, wording, panels, id, w));

  // Two drawings of the same chart: North Indian first, South Indian as the other choice.
  const north = northChart(chart, w);
  // South Indian chart: signs stay in place and the rising sign is marked.
  const grid = el("div", "", "grid"), at: Record<string, string[]> = {}, c = panels.chart;
  chart.planets.forEach((p) => { if (p.name !== "Moon" || chart.moonSure) (at[p.sign] ??= []).push(tr(p.name) + (p.retrograde && !/Rahu|Ketu/.test(p.name) ? ` ${tr("(R)")}` : "")); });
  const cell = (s: string) => { const d = el("div", "", chart.rising?.sign === s ? "rise" : ""); d.append(el("b", tr(s))); if (chart.rising?.sign === s) d.append(el("div", tr("Rising"))); (at[s] ?? []).forEach((p) => d.append(el("div", p))); return d; };
  const order = ["Pisces", "Aries", "Taurus", "Gemini", "Aquarius", "", "Cancer", "Capricorn", "Leo", "Sagittarius", "Scorpio", "Libra", "Virgo"];
  order.forEach((s) => grid.append(s ? cell(s) : el("div", tr("Birth chart"), "mid")));
  const table = el("table", "", "positions"), head = el("tr"), wrap = el("div", "", "scroll");
  ["", "Sign", "Position", "Birth star", "House"].forEach((h) => { const th = el("th", h && tr(h)); th.setAttribute("scope", "col"); head.append(th); });
  table.append(head, ...[...(chart.rising ? [chart.rising] : []), ...chart.planets].map((p) => {
    const line = el("tr"), th = el("th", tr(p.name) + (p.retrograde ? ` ${tr("(R)")}` : "")), vague = p.name === "Moon" && !chart.starSure; th.setAttribute("scope", "row");
    line.append(th, ...[tr(vague && !chart.moonSure ? "Needs a time" : p.sign), vague ? "–" : tr(`${p.degrees}° ${String(p.minutes).padStart(2, "0")}′`), vague ? "–" : `${tr(p.star)}, ${tr(`quarter ${p.quarter}`)}`, p.house ? tr(String(p.house)) : "–"].map((x) => el("td", x)));
    return line;
  }));
  wrap.append(table);
  const pick = el("div", "", "styles"), view = el("div");
  const draw = (style: string) => {
    view.replaceChildren(...(style === "North Indian" && north ? north : [grid]));
    pick.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.style === style)));
  };
  if (north) for (const style of ["North Indian", "South Indian"]) { const b = el("button", tr(style)); b.type = "button"; b.dataset.style = style; b.addEventListener("click", () => draw(style)); pick.append(b); }
  draw("North Indian");
  c.replaceChildren(...(north ? [pick] : []), view, wrap, el("p", `${chart.rising ? "" : `${tr("Without a birth time, positions are for midday and houses are left out.")} `}${tr("Sidereal zodiac, Lahiri ayanamsa, whole-sign houses. (R) means retrograde.")}`, "hint end"));
}
