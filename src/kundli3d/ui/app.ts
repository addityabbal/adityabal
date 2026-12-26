// Ties the page together: which chart, which date, what is selected, and the words that go with it.
import { ageOn, bodiesAt, dashaOn, dateAt, daysToNinety, kundli, NAKSHATRAS, SIGNS, type Birth, type Body, type Kundli, type Planet } from "../astro/sky.ts";
import { houses, planets, signs, t } from "../content/en.ts";
import { createScene, type Mode, type Scene } from "../scene/scene.ts";
import { label, setUpForm, type Entered } from "./form.ts";
import { collect } from "./handoff.ts";
import { MESSAGES, post, renderReport, type Panels, type Report } from "../../scripts/astrology-view.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = "") => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
const SAMPLE: Birth = { utc: new Date("2023-08-23T12:34:00Z"), lat: 12.9716, lon: 77.5946, zone: "Asia/Kolkata", timeKnown: true };
/** Days that pass each second while playing. */
const PACE = 30;

const root = $("k3"), slider = $<HTMLInputElement>("k3-slider"), play = $<HTMLButtonElement>("k3-play"), start = $<HTMLButtonElement>("k3-start"), todayButton = $<HTMLButtonElement>("k3-today"), panel = $("k3-panel"), dock = $("k3-dock"), phone = matchMedia("(max-width: 47.99rem)");
let chart: Kundli, bodies: Body[], day = 0, mode: Mode = "sky", chosen: { planet?: Planet; house?: number } | null = null, sample = true, playing = false, scene: Scene | null = null;

const on = (d: Date, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) => d.toLocaleDateString("en-GB", { ...o, timeZone: chart.birth.zone });
const spot = (b: { sign: number; deg: number }) => t.position(SIGNS[b.sign]!, Math.floor(b.deg), Math.floor((b.deg % 1) * 60));
const showsRetrograde = (b: Body) => b.retrograde && b.name !== "Rahu" && b.name !== "Ketu";

// ── What the panel says ─────────────────────────────────────────────────────
function describe() {
  const body = $("k3-panel-body"), title = $("k3-panel-title"), sub = $("k3-panel-sub");
  panel.hidden = !chosen;
  root.classList.toggle("has-panel", !!chosen);
  if (chosen?.planet) {
    const b = bodies.find((x) => x.name === chosen!.planet)!, p = planets[b.name], parts: HTMLElement[] = [];
    title.textContent = b.name;
    sub.textContent = `${p.sanskrit.charAt(0).toUpperCase()}${p.sanskrit.slice(1)} · ${p.title}`;
    parts.push(el("p", [spot(b), t.star(NAKSHATRAS[b.nakshatra]!, b.pada), ...(b.house ? [t.house(b.house)] : []), ...(showsRetrograde(b) ? [t.retrograde] : [])].join(" · "), "k3-facts"));
    parts.push(el("p", p.text));
    parts.push(el("p", `${t.inSign(b.name, SIGNS[b.sign]!, signs[b.sign]!.text)}${b.house ? ` ${t.inHouse(b.house, houses[b.house - 1]!.title)}` : ""}${showsRetrograde(b) ? ` ${t.retrogradeText}` : ""}`));
    if (b.name === "Moon" && !chart.birth.timeKnown) parts.push(el("p", t.moonUnsure, "k3-quiet"));
    if (b.house) { const go = el("button", t.readHouse(b.house), "k3-link"); go.type = "button"; go.dataset.cta = "kundli3d.read_house"; const h = b.house - 1; go.addEventListener("click", () => choose({ house: h })); parts.push(go); }
    body.replaceChildren(...parts);
  } else if (chosen?.house !== undefined) {
    const h = chosen.house, sign = (chart.first + h) % 12, here = bodies.filter((b) => b.sign === sign).map((b) => b.name), s = signs[sign]!;
    if (chart.lagna) {
      title.textContent = t.house(h + 1); sub.textContent = houses[h]!.title;
      body.replaceChildren(el("p", `${SIGNS[sign]} (${s.sanskrit})`, "k3-facts"), el("p", houses[h]!.text), el("p", t.houseSign(SIGNS[sign]!, s.text)), el("p", t.houseHolds(here)));
    } else {
      title.textContent = SIGNS[sign]!; sub.textContent = s.sanskrit;
      body.replaceChildren(el("p", t.signOnly(SIGNS[sign]!, s.text)), el("p", t.signHolds(here)));
    }
  }
}
function choose(what: typeof chosen) {
  const changed = what?.planet !== chosen?.planet || what?.house !== chosen?.house;
  chosen = what; describe(); measure();
  scene?.select({ planet: what?.planet ?? null, house: what?.house ?? (what?.planet && mode === "kundli" ? (bodies.find((b) => b.name === what.planet)!.sign - chart.first + 12) % 12 : null) });
  $("k3-back").textContent = what?.planet && mode === "sky" ? t.back : t.close;
  if (changed && what) panel.scrollTop = 0;
}

// ── Time ────────────────────────────────────────────────────────────────────
function moveTo(d: number, instant = false) {
  day = Math.min(daysToNinety, Math.max(0, d));
  const when = dateAt(chart.birth, day), age = ageOn(chart.birth, when);
  bodies = day === 0 ? chart.natal : bodiesAt(when, chart.lagna?.sign ?? null);
  scene?.setBodies(bodies, instant);
  slider.value = String(Math.round(day));
  $("k3-date").textContent = on(when);
  $("k3-age").textContent = day < 1 ? (sample ? t.atLanding : t.atBirth) : sample ? (age ? t.yearsAfter(age) : "") : t.age(age);
  const d9 = dashaOn(chart, when), line = d9 ? t.dasha(d9.main.lord, d9.sub.lord) : t.dashaNeedsTime;
  $("k3-dasha").textContent = line;
  $("k3-until").textContent = d9 ? t.dashaUntil(on(d9.sub.end, { month: "short", year: "numeric" })) : "";
  slider.setAttribute("aria-valuetext", `${on(when)}. ${line}`);
  [...$("k3-band").children].forEach((s) => s.classList.toggle("is-now", !!d9 && (s as HTMLElement).dataset.start === String(d9.main.start.getTime())));
  start.disabled = day === 0;
  if (chosen) describe();
}
function drawBand() {
  const from = chart.birth.utc.getTime(), span = daysToNinety * 86400000;
  $("k3-band").replaceChildren(...(chart.dasha ?? []).filter((p) => p.end.getTime() > from && p.start.getTime() < from + span).map((p) => {
    const a = Math.max(0, (p.start.getTime() - from) / span), b = Math.min(1, (p.end.getTime() - from) / span), s = el("span", b - a > 0.05 ? planets[p.lord].short : "");
    s.style.left = `${a * 100}%`; s.style.width = `${(b - a) * 100}%`; s.dataset.start = String(p.start.getTime()); s.title = p.lord;
    return s;
  }));
}
function setPlaying(v: boolean) {
  playing = v; play.textContent = v ? t.pause : t.play; play.setAttribute("aria-pressed", String(v));
  let last = performance.now();
  const tick = (now: number) => {
    if (!playing) return;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    moveTo(day + dt * PACE);
    if (day >= daysToNinety) return setPlaying(false);
    requestAnimationFrame(tick);
  };
  if (v) { if (day >= daysToNinety) moveTo(0); requestAnimationFrame(tick); }
}

// ── Reports, read over the sky ───────────────────────────────────────────────
type Reading = "today" | "life" | "chart";
const reader = $("k3-read"), pages: Panels = { today: $("k3-read-today"), life: $("k3-read-life"), chart: $("k3-read-chart") }, reportButtons = [...document.querySelectorAll<HTMLButtonElement>("#k3-reports button")];
let reading: Reading | null = null, report: "none" | "loading" | "ready" = "none", asked = 0;

function setReading(what: Reading | null) {
  if (what) { setPlaying(false); if (mode !== "sky") show("sky"); else choose(null); }
  reading = what;
  root.classList.toggle("is-reading", !!what);
  reader.hidden = !what;
  reportButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.read === what)));
  $("k3-sky").setAttribute("aria-pressed", String(!what && mode === "sky"));
  for (const k of ["today", "life", "chart"] as const) pages[k].hidden = k !== what;
  if (!what) return;
  reader.scrollTop = 0; placeReader();
  if (report === "none") void loadReport();
}
const placeReader = () => { reader.style.top = `${$("k3-top").getBoundingClientRect().bottom - root.getBoundingClientRect().top}px`; };
/** Birth details leave the browser here, and only because the visitor opened a report. */
async function loadReport() {
  const turn = ++asked, status = $("k3-read-status"), retry = $("k3-read-retry"), { utc, lat, lon, timeKnown } = chart.birth;
  report = "loading"; status.textContent = t.reports.working; retry.hidden = true;
  let problem = "";
  try {
    const res = await post({ action: "report", utc: new Date(Math.min(utc.getTime(), Date.now() - 60000)).toISOString(), timeKnown, lat, lon });
    const data = (await res.json().catch(() => null)) as (Report & { error?: string }) | null;
    if (turn !== asked) return;
    if (res.ok && data) renderReport(data, {}, pages); else problem = MESSAGES[data?.error ?? ""] ?? t.reports.failed;
  } catch { problem = t.reports.offline; }
  if (turn !== asked) return;
  report = problem ? "none" : "ready";
  status.textContent = problem; retry.hidden = !problem; $("k3-read-note").hidden = !!problem;
}
function clearReport() {
  asked++; report = "none";
  Object.values(pages).forEach((p: HTMLElement) => p.replaceChildren());
  $("k3-read-status").textContent = ""; $("k3-read-retry").hidden = $("k3-read-note").hidden = true;
}

// ── Views ───────────────────────────────────────────────────────────────────
function show(m: Mode) {
  if (reading) setReading(null);
  mode = m;
  for (const [id, k] of [["k3-sky", "sky"], ["k3-kundli", "kundli"]] as const) $(id).setAttribute("aria-pressed", String(k === m));
  scene?.setMode(m);
  choose(chosen?.planet && m === "kundli" ? chosen : null);
  hint();
}
function hint() {
  $("k3-hint").textContent = mode === "kundli" ? `${t.hintKundli}${chart.countedFrom === "moon" ? ` ${t.countedFromMoon}` : chart.countedFrom === "aries" ? ` ${t.countedFromAries}` : ""}` : chart.birth.timeKnown ? t.hintSky : t.hintSkyNoTime;
}
function open(birth: Birth, title: string, line: string) {
  setPlaying(false); clearReport();
  chart = kundli(birth); bodies = chart.natal; chosen = null;
  $("k3-title").textContent = title; $("k3-line").textContent = line;
  $("k3-tag").hidden = !sample; $("k3-reset").hidden = $("k3-reports").hidden = sample;
  $("k3-open").textContent = sample ? t.openForm : t.editForm;
  start.textContent = sample ? t.toStartSample : t.toStart;
  slider.setAttribute("aria-label", sample ? t.sliderLabelSample : t.sliderLabel);
  const now = (Date.now() - birth.utc.getTime()) / 86400000;
  todayButton.disabled = now < 0 || now > daysToNinety;
  measure(); scene?.setChart(chart); drawBand(); moveTo(0, true); show(mode);
}
const openSample = () => { sample = true; open(SAMPLE, t.sample.title, t.castFor("23 August 2023, 18:04", t.sample.place)); };

function fillTable() {
  const table = el("table", "", "k3-table"), head = el("tr"), timed = !!chart.lagna, cols = [t.table.planet, t.table.position, t.table.star, ...(timed ? [t.table.house] : [])];
  cols.forEach((c) => { const th = el("th", c); th.scope = "col"; head.append(th); });
  const row = (cells: string[]) => { const tr = el("tr"); cells.forEach((c, i) => { const n = el(i ? "td" : "th", c); if (!i) (n as HTMLTableCellElement).scope = "row"; tr.append(n); }); return tr; };
  table.append(head, ...(chart.lagna ? [row([t.table.rising, spot(chart.lagna), t.star(NAKSHATRAS[chart.lagna.nakshatra]!, chart.lagna.pada), "1"])] : []),
    ...bodies.map((b) => row([`${b.name}${showsRetrograde(b) ? ` (${t.retrograde})` : ""}`, spot(b), t.star(NAKSHATRAS[b.nakshatra]!, b.pada), ...(timed ? [String(b.house)] : [])])));
  return table;
}

/** Tells the scene how much of the picture is covered, so the chart sits in the clear part. */
function measure() {
  const box = root.getBoundingClientRect(), at = (id: string) => $(id).getBoundingClientRect(), lower = chosen && phone.matches ? "k3-panel" : "k3-dock";
  const bottom = box.bottom - at(lower).top + 8, side = chosen && !phone.matches ? box.right - at("k3-panel").left + 8 : 8;
  // Either under the heading or beside it, whichever leaves more room for the square chart.
  const under = { top: at("k3-top").bottom - box.top + 8, bottom, left: 8, right: side };
  const beside = { top: 24, bottom, left: at("k3-heading").right - box.left + 16, right: Math.max(side, box.right - at(sample ? "k3-view" : "k3-reports").left + 16) };
  const room = (i: typeof under) => Math.min(box.width - i.left - i.right, box.height - i.top - i.bottom);
  scene?.setInsets(room(beside) > room(under) ? beside : under);
  if (reading) placeReader();
}

/** Starts the 3D view. Until this runs, the page shows only the birth form and downloads no pictures. */
function begin() {
  if (!root.classList.contains("is-asking")) return;
  root.classList.remove("is-asking");
  try {
    scene = createScene($<HTMLCanvasElement>("k3-canvas"), $("k3-labels"), {
      onPlanet: (name) => { if (reading) setReading(null); choose({ planet: name }); },
      onHouse: (house) => choose(chosen?.house === house ? null : { house }),
      onReady: () => { $("k3-loading").hidden = true; },
      labels: { planet: (n) => n, short: (n, back) => planets[n].short + (back && n !== "Rahu" && n !== "Ketu" ? t.retrogradeMark : ""), sign: (s) => SIGNS[s]!, house: (h) => t.house(h + 1), rising: t.zodiacEast, compass: t.compass },
    });
  } catch {
    root.classList.add("is-plain");
    $("k3-loading").hidden = true; $("k3-plain").hidden = false;
    const draw = () => $("k3-plain").replaceChildren(el("p", t.noWebgl), fillTable());
    slider.addEventListener("input", draw);
    new MutationObserver(draw).observe($("k3-date"), { childList: true });
  }
}

export function run() {
  slider.max = String(daysToNinety);

  slider.addEventListener("input", () => { setPlaying(false); moveTo(Number(slider.value)); });
  play.addEventListener("click", () => setPlaying(!playing));
  start.addEventListener("click", () => { setPlaying(false); moveTo(0); });
  todayButton.addEventListener("click", () => { setPlaying(false); moveTo((Date.now() - chart.birth.utc.getTime()) / 86400000); });
  $("k3-sky").addEventListener("click", () => show("sky"));
  $("k3-kundli").addEventListener("click", () => show("kundli"));
  reportButtons.forEach((b) => b.addEventListener("click", () => setReading(b.dataset.read === reading ? null : (b.dataset.read as Reading))));
  $("k3-read-retry").addEventListener("click", () => void loadReport());
  $("k3-back").addEventListener("click", () => { choose(null); $("k3-canvas").focus({ preventScroll: true }); });
  $("k3-reset").addEventListener("click", openSample);
  const dialog = (id: string) => $<HTMLDialogElement>(id);
  $("k3-open").addEventListener("click", () => dialog("k3-form").showModal());
  $("k3-about-open").addEventListener("click", () => dialog("k3-about").showModal());
  $("k3-table-open").addEventListener("click", () => { $("k3-table-date").textContent = on(dateAt(chart.birth, day)); $("k3-table-body").replaceChildren(fillTable()); dialog("k3-table").showModal(); });
  document.querySelectorAll<HTMLElement>("#k3 dialog").forEach((d) => d.addEventListener("click", (e) => { if ((e.target === d && !root.classList.contains("is-asking")) || (e.target as HTMLElement).closest("[data-close]")) (d as HTMLDialogElement).close(); }));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !document.querySelector("#k3 dialog[open]")) { if (reading) setReading(null); else if (chosen) choose(null); } });
  new ResizeObserver(measure).observe(root); new ResizeObserver(measure).observe(panel); new ResizeObserver(measure).observe(dock);

  const openOwn = ({ birth, place, clock }: Entered) => {
    begin(); sample = false;
    const date = birth.utc.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: birth.zone });
    open(birth, t.yours, t.bornIn(`${date}, ${clock ?? t.noTime}`, place));
  };
  const fill = setUpForm(openOwn), brought = collect();
  if (brought) {
    openOwn({ birth: { utc: new Date(brought.utc), lat: brought.town[3], lon: brought.town[4], zone: brought.zone, timeKnown: !!brought.clock }, place: label(brought.town), clock: brought.clock });
    void fill(brought);
  } else {
    // Not a modal, so the site menu still works around it.
    dialog("k3-form").show();
    $("k3-sample").addEventListener("click", () => { dialog("k3-form").close(); begin(); openSample(); });
  }
}
