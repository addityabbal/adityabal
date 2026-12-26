// Browser side of /astrology: place search, birth time checks, the report view and the PDF button.
import { CHART_KEY, LINES, SIGN_KEY, diamond } from "../lib/astrology/diamond";
import { resolveBirthTime, type Moment } from "../lib/astrology/time";
import { leave, type Handoff, type Town as Row } from "../kundli3d/ui/handoff";

interface Point { text: string; why: string }
interface Position { name: string; sign: string; degrees: number; minutes: number; star: string; quarter: number; house: number | null; retrograde: boolean }
export interface Report {
  ai: boolean; now: string; adult: boolean;
  chart: { rising: Position | null; planets: Position[]; moonSure: boolean; starSure: boolean };
  today: { points: Point[]; background: Point[]; moonChanges: string | null } | null;
  period: { points: Point[]; main: { planet: string; ends: string }; sub: { planet: string; ends: string } } | null;
  life: { id: string; title: string; points: Point[]; note?: string }[];
}
declare global { interface Window { turnstile?: { render(el: HTMLElement, o: Record<string, unknown>): string; getResponse(id: string): string | undefined; reset(id: string): void } } }

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, text = "", cls = "") => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
const input = { name: $<HTMLInputElement>("name"), date: $<HTMLInputElement>("date"), time: $<HTMLInputElement>("time"), place: $<HTMLInputElement>("place"), offset: $<HTMLInputElement>("offset") };
const unknown = $<HTMLInputElement>("unknown"), list = $("places"), which = $<HTMLSelectElement>("which"), go = $<HTMLButtonElement>("go"), pdf = $<HTMLButtonElement>("pdf");
const local = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
input.date.max = local;

function fail(field: string, message: string) {
  const box = $(`${field}-error`), control = document.getElementById(field);
  box.textContent = message;
  box.hidden = !message;
  if (control && control instanceof HTMLInputElement) { control.setAttribute("aria-invalid", String(!!message)); if (message) control.setAttribute("aria-describedby", box.id); }
}

// ── Birthplace. The files are plain town lists, fetched by first two letters. ─
const plain = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const label = (r: Row) => [r[6] ? `${r[0]} (${r[6]})` : r[0], r[1], r[2]].filter(Boolean).join(", ");
const files = new Map<string, Promise<Row[]>>();
let zones: string[] = [], matches: Row[] = [], active = -1, picked: Row | null = null, search = 0;
async function load(key: string): Promise<Row[]> {
  if (!files.has(key)) files.set(key, fetch(`/places/${key}.json`).then((r) => (r.ok ? r.json() : r.status === 404 ? [] : Promise.reject(new Error("places")))));
  try {
    if (!zones.length) zones = await fetch("/places/zones.json").then((r) => r.json());
    return await files.get(key)!;
  } catch (e) { files.delete(key); throw e; }
}
function closeList() { list.hidden = true; input.place.setAttribute("aria-expanded", "false"); input.place.removeAttribute("aria-activedescendant"); active = -1; }
function mark(i: number) {
  active = i;
  [...list.children].forEach((li, n) => li.setAttribute("aria-selected", String(n === i)));
  const li = list.children[i] as HTMLElement | undefined;
  if (li) { input.place.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" }); }
}
function pick(r: Row) { picked = r; input.place.value = label(r); closeList(); fail("place", ""); showZone(); }
input.place.addEventListener("input", async () => {
  picked = null; showZone();
  const turn = ++search, [town = "", ...rest] = input.place.value.split(",").map(plain), key = town.replace(/ /g, "").slice(0, 2);
  if (!/^[a-z]{2}$/.test(key)) return closeList();
  let rows: Row[];
  try { rows = await load(key); } catch { return fail("place", "The town list didn't load. Check your connection and type again."); }
  if (turn !== search) return;
  fail("place", "");
  const seen = new Set<string>(), exact: Row[] = [], starts: Row[] = [];
  for (const r of rows) {
    const n = plain(r[6] ?? r[0]);
    if (!n.startsWith(town) || !rest.every((x) => plain(`${r[1]} ${r[2]}`).includes(x))) continue;
    const id = `${r[0]}|${r[3]}|${r[4]}`;
    if (seen.has(id)) continue;
    seen.add(id); (n === town ? exact : starts).push(r);
  }
  matches = [...exact, ...starts].slice(0, 8);
  list.replaceChildren(...matches.map((r, i) => { const li = el("li", label(r)); li.id = `place-${i}`; li.setAttribute("role", "option"); return li; }));
  if (!matches.length) { closeList(); return fail("place", "No match. Check the spelling or try the nearest larger town."); }
  list.hidden = false; input.place.setAttribute("aria-expanded", "true"); mark(0);
});
input.place.addEventListener("keydown", (e) => {
  if (list.hidden) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); mark((active + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length); }
  else if (e.key === "Enter" && matches[active]) { e.preventDefault(); pick(matches[active]!); }
  else if (e.key === "Escape") closeList();
});
list.addEventListener("mousedown", (e) => { e.preventDefault(); const li = (e.target as HTMLElement).closest("li"); if (li) pick(matches[[...list.children].indexOf(li)]!); });
input.place.addEventListener("blur", closeList);

// ── Birth time ──────────────────────────────────────────────────────────────
const offsetText = (min: number) => { const a = Math.abs(Math.round(min)); return `UTC${min < 0 ? "-" : "+"}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`; };
const clock = () => (unknown.checked ? "12:00" : input.time.value.trim());
function moments(): Moment[] | "skipped" | null {
  if (!picked) return null;
  const typed = input.offset.value.trim();
  if (typed) {
    const m = /^([+-])(\d{1,2}):([0-5]\d)$/.exec(typed), r = resolveBirthTime(input.date.value, clock(), "UTC");
    if (!m || r.kind !== "ok") return null;
    const min = (Number(m[2]) * 60 + Number(m[3])) * (m[1] === "-" ? -1 : 1);
    return Math.abs(min) > 900 ? null : [{ utc: new Date(r.moment.utc.getTime() - min * 60000), offsetMinutes: min }];
  }
  const r = resolveBirthTime(input.date.value, clock(), zones[picked[5]]!);
  return r.kind === "ok" ? [r.moment] : r.kind === "twice" ? (unknown.checked ? [r.choices[0]!] : r.choices) : r.kind === "skipped" ? "skipped" : null;
}
function showZone() {
  const info = $("place-info"), found = moments();
  $("offset-box").hidden = !picked;
  $("twice").hidden = !(Array.isArray(found) && found.length > 1);
  if (!picked) { info.textContent = "If your town isn't listed, choose the nearest one."; return; }
  const [, , , lat, lon] = picked;
  const at = `Latitude ${Math.abs(lat).toFixed(2)}° ${lat < 0 ? "S" : "N"}, longitude ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? "W" : "E"}.`;
  info.textContent = Array.isArray(found) ? `${at} Clocks there were set to ${found.map((m) => offsetText(m.offsetMinutes)).join(" or ")} on that date.` : at;
  if (Array.isArray(found) && found.length > 1) { const keep = which.selectedIndex; which.replaceChildren(...found.map((m, i) => el("option", `${i ? "Second" : "First"} time (${offsetText(m.offsetMinutes)})`))); which.selectedIndex = Math.max(0, keep); }
}
input.time.addEventListener("input", () => { const d = input.time.value.replace(/\D/g, "").slice(0, 4); if (!input.time.value.includes(":") && d.length >= 3) input.time.value = `${d.slice(0, 2)}:${d.slice(2)}`; });
unknown.addEventListener("change", () => { input.time.disabled = unknown.checked; if (unknown.checked) { input.time.value = ""; fail("time", ""); } showZone(); });
for (const i of [input.date, input.time, input.offset]) i.addEventListener("change", showZone);

// ── Human check. It only unlocks AI wording, so a failure never blocks the reading. ─
let widget: string | null = null;
const box = $("human");
function mountCheck(tries = 0) {
  if (widget !== null || !box.dataset.sitekey) return;
  if (window.turnstile) { try { widget = window.turnstile.render(box, { sitekey: box.dataset.sitekey, action: "astrology", appearance: "interaction-only" }); } catch { /* the plain reading still works */ } }
  else if (tries < 40) setTimeout(() => mountCheck(tries + 1), 250);
}
mountCheck();

// ── Submit ──────────────────────────────────────────────────────────────────
const MESSAGES: Record<string, string> = {
  rate_limited: "That was a lot of reports in one minute. Please wait a minute and try again.",
  bad_birth_details: "Those details can't be used. Check the date, and note that birthplaces near the poles aren't supported.",
  unavailable: "The report service isn't available right now. Please try again later.",
};
const post = (body: object) => fetch("/api/astrology", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
let current: { report: Report; name: string; born: string; wording: Record<string, string[]>; sky: Handoff } | null = null, run = 0;

$("birth").addEventListener("submit", async (e) => {
  e.preventDefault();
  for (const f of ["name", "date", "time", "place", "offset", "form"]) fail(f, "");
  const bad: string[] = [], check = (ok: boolean, f: string, m: string) => { if (!ok) { fail(f, m); bad.push(f); } };
  const name = input.name.value.trim(), date = input.date.value;
  check(!!name, "name", "Enter a name.");
  check(!!date && date >= "1900-01-01" && date <= local, "date", "Enter a date from 1900 to today.");
  check(/^([01]\d|2[0-3]):[0-5]\d$/.test(clock()), "time", "Enter the time as HH:MM on a 24-hour clock, such as 18:45.");
  check(!!picked, "place", "Choose your birthplace from the list.");
  let utc: Date | null = null;
  if (!bad.length) {
    const found = moments();
    if (found === "skipped") check(false, "time", "The clocks jumped forward past this time that day. Check the birth time.");
    else if (!found) check(false, "offset", "Enter the offset like +05:30, or leave it empty.");
    else { utc = (found[which.selectedIndex] && found.length > 1 ? found[which.selectedIndex]! : found[0]!).utc; check(utc.getTime() <= Date.now() || unknown.checked, "time", "This birth time is in the future."); }
  }
  if (bad.length) { if (bad[0] === "offset") ($("offset-box") as HTMLDetailsElement).open = true; $(bad[0]!).focus(); return; }
  if (utc!.getTime() > Date.now()) utc = new Date(Date.now() - 60000);

  const sky: Handoff = { utc: utc!.toISOString(), date, clock: unknown.checked ? null : clock(), zone: zones[picked![5]]!, town: picked! };
  const turn = ++run, birth = { utc: utc!.toISOString(), timeKnown: !unknown.checked, lat: picked![3], lon: picked![4] };
  go.disabled = true; go.textContent = "Working out your chart…";
  try {
    const token = widget !== null ? window.turnstile?.getResponse(widget) : undefined;
    const res = await post({ action: "report", ...birth, ...(token ? { token } : {}) });
    if (widget !== null) window.turnstile?.reset(widget);
    const data = (await res.json().catch(() => ({}))) as Report & { error?: string };
    if (!res.ok) { fail("form", MESSAGES[data.error ?? ""] ?? "Something went wrong. Please try again."); return; }
    const shown = new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    current = { report: data, name, born: `Born ${shown}${unknown.checked ? "" : ` at ${clock()}`}, ${label(picked!)}`, wording: {}, sky };
    render(); show("today");
    $("result").hidden = false; $("result").focus({ preventScroll: true }); $("result").scrollIntoView();
    if (data.ai) void improve(birth, turn);
  } catch {
    fail("form", "We couldn't reach the server. Check your connection and try again.");
  } finally { go.disabled = false; go.textContent = "Create my report"; }
});

/** Swaps in the AI wording section by section. Any section that fails its checks keeps the plain wording. */
async function improve(birth: object, turn: number) {
  const status = $("status");
  status.textContent = "Your reading is ready. AI is now smoothing the wording…"; pdf.disabled = true;
  try {
    const res = await post({ action: "wording", ...birth });
    if (!res.ok || !res.body) return;
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done || turn !== run) break;
      buffer += value;
      const lines = buffer.split("\n"); buffer = lines.pop()!;
      for (const line of lines) { const { id, sentences } = JSON.parse(line); if (sentences && current) { current.wording[id] = sentences; paint(id); } }
    }
  } catch { /* the plain wording stays */ }
  finally { if (turn === run) { status.textContent = Object.keys(current?.wording ?? {}).length ? "AI worded parts of this reading from checked rules." : ""; pdf.disabled = false; } }
}

// ── Showing the report ──────────────────────────────────────────────────────
const NEEDS_TIME = "This part needs a birth time.";
const when = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-GB", o);
export const month = (iso: string) => when(iso, { month: "long", year: "numeric" });
function part(id: string, title: string, points: Point[], extra: string[] = []) {
  const s = el("section", "", "part"); s.dataset.part = id;
  s.append(el("h3", title), el("div", "", "plain"));
  extra.forEach((t) => s.append(el("p", t, "hint")));
  if (points.length) { const d = el("details"), w = el("ul", "", "why"), sum = el("summary", "Why?"); sum.dataset.cta = "astro.why"; new Set(points.map((p) => p.why)).forEach((t) => w.append(el("li", t))); d.append(sum, w); s.append(d); }
  return s;
}
function paint(id: string) {
  if (!current) return;
  const target = document.querySelector(`[data-part="${id}"] .plain`), { report, wording } = current;
  const points = id === "today" ? report.today?.points : id === "background" ? report.today?.background : id === "period" ? report.period?.points : report.life.find((s) => s.id === id)?.points;
  if (!target || !points) return;
  const text = wording[id];
  target.replaceChildren(...(text ? [el("p", text.join(" "))] : points.length ? points.map((p) => el("p", p.text)) : [el("p", NEEDS_TIME)]));
}
/** Without a birth time there is no rising sign, so the chart is counted from the Moon, or left out if its sign is unsure. */
function northChart({ rising, planets, moonSure }: Report["chart"]): Element[] | null {
  const first = rising?.sign ?? (moonSure ? planets.find((p) => p.name === "Moon")!.sign : null);
  if (!first) return null;
  const NS = "http://www.w3.org/2000/svg";
  const add = (parent: Element, tag: string, attrs: Record<string, string | number>, text = "") => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); n.textContent = text; parent.append(n); return n; };
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "-1 -1 402 402"); svg.setAttribute("class", "north"); svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `North Indian birth chart with ${first} in the 1st house. The table below lists every position.`);
  add(svg, "rect", { x: 0, y: 0, width: 400, height: 400 });
  for (const [x1, y1, x2, y2] of LINES) add(svg, "line", { x1, y1, x2, y2 });
  for (const l of diamond(first, planets, !!rising)) add(svg, "text", { x: l.x, y: l.y, class: l.kind }, l.text);
  return [svg, el("p", `${rising ? "" : "Counted from your Moon sign, because there is no birth time. "}${CHART_KEY} ${SIGN_KEY}`, "hint key")];
}
function render() {
  const { report, name, born } = current!, { today, period, life, chart } = report;
  $("result-title").textContent = `${name}'s report`;
  $("result-sub").textContent = born; $("status").textContent = "";
  const day = when(report.now, { weekday: "long", day: "numeric", month: "long", year: "numeric" }), t = $("panel-today");
  t.replaceChildren();
  if (today) {
    t.append(part("today", day, today.points, today.moonChanges ? [`The Moon changes sign at ${when(today.moonChanges, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "long" })} your time, so the day's mood may shift then.`] : []));
    if (today.background.length) t.append(part("background", "In the background", today.background));
  } else t.append(el("p", "The Moon changed sign on your birth date, so today's report needs a birth time."));
  if (period) t.append(part("period", "Your current life phase", period.points, [`Main period: ${period.main.planet}, until ${month(period.main.ends)}. Shorter period: ${period.sub.planet}, until ${month(period.sub.ends)}.`]));
  $("panel-life").replaceChildren(...life.map((s) => part(s.id, s.title, s.points, s.note ? [s.note] : [])), ...(report.adult ? [] : [el("p", "The love section is shown only to adults.", "hint")]));
  ["today", "background", "period", ...life.map((s) => s.id)].forEach(paint);

  // Two drawings of the same chart: North Indian first, South Indian as the other choice.
  const north = northChart(chart);
  // South Indian chart: signs stay in place and the rising sign is marked.
  const grid = el("div", "", "grid"), at: Record<string, string[]> = {}, c = $("panel-chart");
  chart.planets.forEach((p) => { if (p.name !== "Moon" || chart.moonSure) (at[p.sign] ??= []).push(p.name + (p.retrograde && !/Rahu|Ketu/.test(p.name) ? " (R)" : "")); });
  const cell = (s: string) => { const d = el("div", "", chart.rising?.sign === s ? "rise" : ""); d.append(el("b", s)); if (chart.rising?.sign === s) d.append(el("div", "Rising")); (at[s] ?? []).forEach((p) => d.append(el("div", p))); return d; };
  const order = ["Pisces", "Aries", "Taurus", "Gemini", "Aquarius", "", "Cancer", "Capricorn", "Leo", "Sagittarius", "Scorpio", "Libra", "Virgo"];
  order.forEach((s) => grid.append(s ? cell(s) : el("div", "Birth chart", "mid")));
  const table = el("table", "", "positions"), head = el("tr"), wrap = el("div", "", "scroll");
  ["", "Sign", "Position", "Birth star", "House"].forEach((h) => { const th = el("th", h); th.setAttribute("scope", "col"); head.append(th); });
  table.append(head, ...[...(chart.rising ? [chart.rising] : []), ...chart.planets].map((p) => {
    const tr = el("tr"), th = el("th", p.name + (p.retrograde ? " (R)" : "")), vague = p.name === "Moon" && !chart.starSure; th.setAttribute("scope", "row");
    tr.append(th, ...[vague && !chart.moonSure ? "Needs a time" : p.sign, vague ? "–" : `${p.degrees}° ${String(p.minutes).padStart(2, "0")}′`, vague ? "–" : `${p.star}, quarter ${p.quarter}`, p.house ? String(p.house) : "–"].map((x) => el("td", x)));
    return tr;
  }));
  wrap.append(table);
  const pick = el("div", "", "styles"), view = el("div");
  const draw = (style: string) => {
    view.replaceChildren(...(style === "North Indian" && north ? north : [grid]));
    pick.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === style)));
  };
  if (north) for (const style of ["North Indian", "South Indian"]) { const b = el("button", style); b.type = "button"; b.addEventListener("click", () => draw(style)); pick.append(b); }
  draw("North Indian");
  c.replaceChildren(...(north ? [pick] : []), view, wrap, el("p", `${chart.rising ? "" : "Without a birth time, positions are for midday and houses are left out. "}Sidereal zodiac, Lahiri ayanamsa, whole-sign houses. (R) means retrograde.`, "hint end"));
}
const tabs = ["today", "life", "chart"];
function show(name: string, focus = false) {
  for (const t of tabs) { const b = $(`tab-${t}`), on = t === name; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; $(`panel-${t}`).hidden = !on; if (on && focus) b.focus(); }
}
tabs.forEach((t, i) => {
  $(`tab-${t}`).addEventListener("click", () => show(t));
  $(`tab-${t}`).addEventListener("keydown", (e) => { const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? 2 : 0; if (step) { e.preventDefault(); show(tabs[(i + step) % 3]!, true); } });
});

// Once there is a report, the links to the 3D page open this chart instead of the sample.
document.querySelectorAll('a[href="/astrology/3d"]').forEach((a) => a.addEventListener("click", () => { if (current) leave(current.sky); }));

pdf.addEventListener("click", async () => {
  if (!current) return;
  pdf.disabled = true; pdf.textContent = "Making the PDF…";
  try {
    const { makePdf } = await import("./astrology-pdf");
    const { bytes, nameLeftOut } = await makePdf(current);
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" })), a = document.createElement("a");
    a.href = url; a.download = "astrology-report.pdf"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    if (nameLeftOut) $("status").textContent = "The PDF can't print your name in that script, so it was left out.";
  } catch { $("status").textContent = "The PDF couldn't be made. Please try again."; }
  finally { pdf.disabled = false; pdf.textContent = "Download PDF"; }
});
