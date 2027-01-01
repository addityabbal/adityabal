// The North Indian kundali with pictures of the 3D planets. Tap a planet or a box to read about it, as on /astrology/3d.
// public/kundli-3d/planets/ holds the nine planets, taken from the 3D kundali itself.
import { SIGNS, SIGN_KEY } from "../lib/astrology/diamond.ts";
import { CELLS, cellCentre, signSpot, slots, type Point } from "../kundli3d/scene/layout.ts";
import { meanings as english } from "../kundli3d/content/en.ts";
import type { Report, Words } from "./astrology-view.ts";

const SIZE = 46, TAP = 39, picture = (name: string) => `/kundli-3d/planets/${name.toLowerCase()}.webp`;
type Name = keyof typeof english.planets;
type Chart = Report["chart"];
/** A planet's name, or a house from 0 to 11. */
export type Pick = string | number;

const NS = "http://www.w3.org/2000/svg";
function add(parent: Element, tag: string, attrs: Record<string, string | number>, text = "") {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  n.textContent = text; parent.append(n); return n;
}
const el = (tag: string, text = "", cls = "") => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
const at = ([x, y]: Point): Point => [200 + x * 200, 200 - y * 200];
const meaningsIn = (w: Words) => w.meanings ?? english;
const backwards = (p: { name: string; retrograde: boolean }) => p.retrograde && !/Rahu|Ketu/.test(p.name);

/** Without a birth time the chart is counted from the Moon's sign, or from Aries when that is unsure too. The unsure Moon is then left out. */
export function placed({ rising, planets, moonSure }: Chart) {
  const moon = planets.find((p) => p.name === "Moon")!;
  const first = SIGNS.indexOf(rising?.sign ?? (moonSure ? moon.sign : "Aries"));
  return { first, houses: CELLS.map((_, i) => planets.filter((p) => SIGNS.indexOf(p.sign) === (first + i) % 12 && (p.name !== "Moon" || moonSure))) };
}

/** The drawing alone. With `onPick`, every planet and box is a button. */
export function kundaliPicture(chart: Chart, w: Words, onPick?: (what: Pick) => void): SVGSVGElement {
  const { first, houses } = placed(chart), m = meaningsIn(w), svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "-2 -2 404 404"); svg.setAttribute("class", "kundali");
  const button = (node: Element, what: Pick, label: string) => {
    node.setAttribute("data-pick", String(what));
    if (!onPick) return;
    for (const [k, v] of Object.entries({ role: "button", tabindex: "0", "aria-label": label, "aria-pressed": "false", "data-cta": "astro.chart_pick" })) node.setAttribute(k, v);
    node.addEventListener("click", () => onPick(what));
    node.addEventListener("keydown", (e) => { const { key } = e as KeyboardEvent; if (key === "Enter" || key === " ") { e.preventDefault(); onPick(what); } });
  };
  if (onPick) { svg.setAttribute("role", "group"); svg.setAttribute("aria-label", w.t("Birth chart")); } else svg.setAttribute("aria-hidden", "true");
  houses.forEach((here, i) => {
    const sign = w.t(SIGNS[(first + i) % 12]!), box = add(svg, "polygon", { points: CELLS[i]!.map((c) => at(c).join()).join(" "), class: chart.rising && !i ? "box first" : "box" });
    button(box, i, chart.rising ? `${m.t.house(i + 1)}, ${sign}` : sign);
    const [sx, sy] = at(signSpot(i));
    add(svg, "text", { x: sx, y: sy, class: "sign" }, w.t(String(((first + i) % 12) + 1)));
    if (chart.rising && !i) add(svg, "text", { x: 200, y: 44, class: "rising" }, m.t.zodiacEast);
    slots(i, here.length).forEach((s, k) => {
      const p = here[k]!, [x, y] = at([s.x, s.y]), side = SIZE * s.size, tap = TAP * s.size, g = add(svg, "g", { class: "planet" });
      button(g, p.name, [w.t(p.name), ...(chart.rising ? [m.t.house(i + 1)] : [sign]), ...(backwards(p) ? [m.t.retrograde] : [])].join(", "));
      add(g, "rect", { x: x - tap / 2, y: y - tap / 2 - 1, width: tap, height: tap + 4, rx: 6 });
      add(g, "image", { href: picture(p.name), x: x - side / 2, y: y - side / 2 - 5, width: side, height: side });
      const name = add(g, "text", { x, y: y + 15 * s.size, "font-size": 13 * Math.sqrt(s.size) }, w.t(english.planets[p.name as Name].short!));
      if (backwards(p)) add(name, "tspan", { dy: -4, "font-size": 9 }, w.lang === "mr" ? m.t.retrogradeMark : "R");
    });
  });
  return svg;
}

/** The words for one planet or box. */
export function explain(chart: Chart, what: Pick, w: Words): { title: string; sub: string; facts: string; text: string[]; house: number | null } {
  const m = meaningsIn(w), { first, houses } = placed(chart);
  if (typeof what === "string") {
    const p = chart.planets.find((x) => x.name === what)!, about = m.planets[what as Name], sign = SIGNS.indexOf(p.sign), vague = what === "Moon" && !chart.starSure;
    return {
      title: w.t(what), sub: `${about.sanskrit.charAt(0).toUpperCase()}${about.sanskrit.slice(1)} · ${about.title}`, house: p.house,
      facts: [vague ? w.t(p.sign) : m.t.position(w.t(p.sign), p.degrees, p.minutes), ...(vague ? [] : [m.t.star(w.t(p.star), p.quarter)]), ...(p.house ? [m.t.house(p.house)] : []), ...(backwards(p) ? [m.t.retrograde] : [])].join(" · "),
      text: [about.text, [m.t.inSign(w.t(what), w.t(p.sign), m.signs[sign]!.text), ...(p.house ? [m.t.inHouse(p.house, m.houses[p.house - 1]!.title)] : []), ...(backwards(p) ? [m.t.retrogradeText] : [])].join(" "), ...(vague ? [m.t.moonUnsure] : [])],
    };
  }
  const i = (first + what) % 12, sign = w.t(SIGNS[i]!), s = m.signs[i]!, names = houses[what]!.map((p) => w.t(p.name));
  return chart.rising
    ? { title: m.t.house(what + 1), sub: m.houses[what]!.title, facts: s.sanskrit === sign ? sign : `${sign} (${s.sanskrit})`, text: [m.houses[what]!.text, m.t.houseSign(sign, s.text), m.t.houseHolds(names)], house: null }
    : { title: sign, sub: s.sanskrit === sign ? "" : s.sanskrit, facts: "", text: [m.t.signOnly(sign, s.text), m.t.signHolds(names)], house: null };
}

/** The chart, its explanation and its key. Also returns a way to open one explanation from outside. */
export function kundaliReader(chart: Chart, w: Words) {
  const m = meaningsIn(w), panel = el("div", "", "about-pick"), hint = el("p", m.t.hintKundli, "hint pick-hint");
  const box = el("div", "", "kundali-reader"); panel.hidden = true; panel.setAttribute("aria-live", "polite");
  let now: Pick | null = null;
  const choose = (what: Pick | null) => {
    now = what; panel.hidden = what === null; hint.hidden = what !== null;
    if (what === null) delete box.dataset.open; else box.dataset.open = String(what);
    svg.querySelectorAll("[data-pick]").forEach((n) => n.setAttribute("aria-pressed", String(n.getAttribute("data-pick") === String(what))));
    if (what === null) return;
    const { title, sub, facts, text, house } = explain(chart, what, w), head = el("div", "", "pick-head"), words = el("div"), shut = el("button", m.t.close, "pick-link") as HTMLButtonElement;
    if (typeof what === "string") { const face = el("img", "", "pick-face") as HTMLImageElement; face.src = picture(what); face.alt = ""; head.append(face); }
    words.append(el("h3", title)); if (sub) words.append(el("p", sub, "hint"));
    shut.type = "button"; shut.dataset.cta = "astro.chart_close";
    shut.addEventListener("click", () => { const last = now; choose(null); svg.querySelector<SVGElement>(`[data-pick="${last}"]`)?.focus({ preventScroll: true }); });
    head.append(words, shut);
    panel.replaceChildren(head, ...(facts ? [el("p", facts, "pick-facts")] : []), ...text.map((x) => el("p", x)));
    if (house) { const go = el("button", m.t.readHouse(house), "pick-link") as HTMLButtonElement; go.type = "button"; go.dataset.cta = "astro.chart_house"; go.addEventListener("click", () => choose(house - 1)); panel.append(go); }
    if (panel.isConnected) panel.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const svg = kundaliPicture(chart, w, (what) => choose(what === now ? null : what));
  const counted = chart.rising ? "" : `${chart.moonSure ? m.t.countedFromMoon : m.t.countedFromAries} `;
  box.append(svg, hint, panel, el("p", `${counted}${w.t(SIGN_KEY)}`, "hint key"));
  return { box, choose };
}
