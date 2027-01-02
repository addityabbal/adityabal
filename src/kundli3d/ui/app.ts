// Ties the page together: which chart, which date, what is selected, and the words that go with it.
import { ageOn, bodiesAt, dashaOn, dateAt, daysToNinety, kundli, NAKSHATRAS, SIGNS, type Birth, type Body, type Kundli, type Planet } from "../astro/sky.ts";
import { houses, planets, signs, t } from "../content/en.ts";
import { createScene, type Mode, type OffScreen, type Scene } from "../scene/scene.ts";
import { show12 } from "../../scripts/birth-time.ts";
import { label, setUpForm, type Entered } from "./form.ts";
import { collect } from "./handoff.ts";
import { alreadyPassed, checkHuman, forgetPass } from "./human.ts";
import { ENGLISH, MESSAGES, hasMarathi, languageButtons, post, renderReport, type Panels, type Report, type Words } from "../../scripts/astrology-view.ts";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "", cls = "") => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
/** Days that pass each second while playing. */
const PACE = 30;

const root = $("k3"), slider = $<HTMLInputElement>("k3-slider"), play = $<HTMLButtonElement>("k3-play"), start = $<HTMLButtonElement>("k3-start"), todayButton = $<HTMLButtonElement>("k3-today"), panel = $("k3-panel"), dock = $("k3-dock"), arrows = [...document.querySelectorAll<HTMLButtonElement>("#k3-arrows button")], phone = matchMedia("(max-width: 47.99rem)");
let chart: Kundli, bodies: Body[], day = 0, mode: Mode = "sky", chosen: { planet?: Planet; house?: number } | null = null, playing = false, scene: Scene | null = null;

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
  $("k3-age").textContent = day < 1 ? t.atBirth : t.age(age);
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

// ── Reports, below the kundli ────────────────────────────────────────────────
type Page = "today" | "life" | "chart";
const PAGES = ["today", "life", "chart"] as const;
const stage = $("k3-stage"), reader = $("k3-read"), pages: Panels = { today: $("k3-read-today"), life: $("k3-read-life"), chart: $("k3-read-chart") }, reportButtons = [...document.querySelectorAll<HTMLButtonElement>("#k3-reports button")];
const section = (k: Page) => document.querySelector<HTMLElement>(`[data-page="${k}"]`)!;
const gently: ScrollBehavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
let recheck: AbortController | null = null;
let reading = false, report: "none" | "loading" | "ready" = "none", asked = 0, wanted: Page | null = null;

/** Lights up the one button that says where the visitor is. */
function markPlace() {
  let place: Page | null = null;
  if (reading) { const line = $("k3-top").getBoundingClientRect().bottom + 90; place = PAGES.filter((k) => !section(k).hidden && section(k).getBoundingClientRect().top <= line).pop() ?? "today"; }
  $("k3-sky").setAttribute("aria-pressed", String(mode === "sky"));
  $("k3-kundli").setAttribute("aria-pressed", String(mode === "kundli" && !reading));
  reportButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.read === place)));
}
/** While the visitor reads, the chart opens back out into the sky behind the text. */
function setReading(v: boolean) {
  if (v === reading) return;
  reading = v;
  root.classList.toggle("is-reading", v);
  if (v) { setPlaying(false); choose(null); }
  scene?.setMode(v ? "sky" : mode);
  measure();
}
function onScroll() {
  if (mode !== "kundli" || root.classList.contains("is-asking")) return;
  const y = scrollY;
  if (y > 8 && report === "none" && $("k3-read-retry").hidden) void loadReport();
  dock.style.opacity = String(Math.max(0, 1 - y / 140));
  setReading(y > stage.clientHeight * 0.35);
  markPlace();
}
// A visitor who moves the page while the report loads is no longer taken to the part they asked for.
for (const moved of ["wheel", "touchmove"]) addEventListener(moved, () => { wanted = null; }, { passive: true });
function goTo(page: Page) {
  if (mode !== "kundli") show("kundli");
  if (report === "none") void loadReport();
  setReading(true);
  wanted = report === "ready" ? null : page;
  if (wanted) return reader.scrollIntoView({ behavior: gently });
  section(page).focus({ preventScroll: true });
  section(page).scrollIntoView({ behavior: gently });
}
/** Birth details leave the browser here, and only because the visitor scrolled to the reports. */
async function loadReport() {
  const turn = ++asked, status = $("k3-read-status"), retry = $("k3-read-retry"), { utc, lat, lon, timeKnown } = chart.birth;
  report = "loading"; status.textContent = t.reports.working; retry.hidden = true;
  // Most visitors passed this at the form. It asks again only if they stayed longer than a pass lasts.
  recheck?.abort();
  const mine = (recheck = new AbortController());
  let problem = await checkHuman($("k3-read-human"), (text) => { if (turn === asked) status.textContent = text; }, mine.signal);
  if (turn !== asked) return;
  if (!problem) try {
    status.textContent = t.reports.working;
    const res = await post({ action: "report", utc: new Date(Math.min(utc.getTime(), Date.now() - 60000)).toISOString(), timeKnown, lat, lon });
    const data = (await res.json().catch(() => null)) as (Report & { error?: string }) | null;
    if (turn !== asked) return;
    if (data?.error === "captcha_required") forgetPass();
    if (res.ok && data) { shown = data; drawReport(ENGLISH); language.reset(); offerLanguages(hasMarathi(data)); } else problem = MESSAGES[data?.error ?? ""] ?? t.reports.failed;
  } catch { problem = t.reports.offline; }
  if (turn !== asked) return;
  report = problem ? "none" : "ready";
  status.textContent = problem; retry.hidden = !problem; $("k3-read-note").hidden = $("k3-download-end").hidden = !!problem;
  for (const k of PAGES) section(k).hidden = !!problem;
  if (!problem && wanted) { const page = wanted; wanted = null; goTo(page); }
}
let shown: Report | null = null;
const readNote = $("k3-read-note"), said = [...PAGES.map((k) => $(`k3-h-${k}`)), readNote].map((node) => ({ node, en: node.textContent!.trim() }));
let inWords: Words = ENGLISH, bornLine: (w: Words) => string = () => "";
function drawReport(w: Words) {
  if (!shown) return;
  inWords = w; $("k3-download-status").textContent = "";
  downloads.forEach((b) => { b.textContent = w.t("Download report"); b.lang = w.lang; });
  renderReport(shown, {}, pages, w);
  said.forEach(({ node, en }) => { node.textContent = w.t(en); node.lang = w.lang; });
  Object.values(pages).forEach((p: HTMLElement) => { p.lang = w.lang; });
}
const language = languageButtons(reader, drawReport);
const offerLanguages = (yes: boolean) => reader.querySelectorAll<HTMLElement>(".language").forEach((box) => { box.hidden = !yes; });
const downloads = [...document.querySelectorAll<HTMLButtonElement>(".k3-download")];
async function download() {
  if (!shown) return;
  const w = inWords, say = (text: string) => downloads.forEach((b) => { b.textContent = w.t(text); });
  downloads.forEach((b) => { b.disabled = true; }); say("Making the PDF…"); $("k3-download-status").textContent = "";
  try { await (await import("../../scripts/astrology-pdf.ts")).savePdf({ report: shown, name: "", born: bornLine(w), wording: {}, words: w }); }
  catch { $("k3-download-status").textContent = w.t("The PDF couldn't be made. Please try again."); }
  finally { downloads.forEach((b) => { b.disabled = false; b.textContent = inWords.t("Download report"); }); }
}
downloads.forEach((b) => b.addEventListener("click", () => void download()));
function clearReport() {
  asked++; shown = null; offerLanguages(false); recheck?.abort(); report = "none"; wanted = null;
  for (const k of PAGES) section(k).hidden = true;
  Object.values(pages).forEach((p: HTMLElement) => p.replaceChildren());
  $("k3-read-status").textContent = ""; $("k3-download-status").textContent = ""; $("k3-read-retry").hidden = $("k3-read-note").hidden = $("k3-download-end").hidden = true;
}

// ── Views ───────────────────────────────────────────────────────────────────
function show(m: Mode) {
  mode = m;
  scrollTo({ top: 0, behavior: "instant" });
  root.classList.toggle("is-kundli", m === "kundli");
  reader.hidden = m !== "kundli"; dock.style.opacity = "";
  if (reading) setReading(false); else scene?.setMode(m);
  markPlace();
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
  $("k3-reports").hidden = false;
  slider.setAttribute("aria-label", t.sliderLabel);
  const now = (Date.now() - birth.utc.getTime()) / 86400000;
  todayButton.disabled = now < 0 || now > daysToNinety;
  measure(); scene?.setChart(chart); drawBand(); moveTo(0, true); show("kundli");
}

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
  const box = stage.getBoundingClientRect(), at = (id: string) => $(id).getBoundingClientRect(), lower = chosen && phone.matches ? "k3-panel" : "k3-dock";
  const bottom = box.bottom - at(lower).top + 8, side = chosen && !phone.matches ? box.right - at("k3-panel").left + 8 : phone.matches ? 20 : 8;
  // Either under the heading or beside it, whichever leaves more room for the square chart.
  const under = { top: at("k3-top").bottom - box.top + 8, bottom, left: phone.matches ? 20 : 8, right: side };
  const beside = { top: 24, bottom, left: at("k3-heading").right - box.left + 16, right: Math.max(side, box.right - at("k3-reports").left + 16) };
  const room = (i: typeof under) => Math.min(box.width - i.left - i.right, box.height - i.top - i.bottom);
  scene?.setInsets(room(beside) > room(under) ? beside : under);
  const top = at("k3-top").bottom - box.top;
  if (reading) root.style.setProperty("--pin", `${top}px`);
  else { root.style.setProperty("--clear-top", `${top + 4}px`); root.style.setProperty("--clear-bottom", `${box.bottom - at("k3-dock").top}px`); }
}

/** Starts the 3D view. Until this runs, the page shows only the birth form and downloads no pictures. */
function begin() {
  if (!root.classList.contains("is-asking")) return;
  root.classList.remove("is-asking");
  try {
    scene = createScene($<HTMLCanvasElement>("k3-canvas"), $("k3-labels"), {
      onPlanet: (name) => { if (!reading) choose({ planet: name }); },
      onHouse: (house) => { if (!reading) choose(chosen?.house === house ? null : { house }); },
      onOffScreen: (out) => arrows.forEach((b) => {
        const names = out[b.dataset.look as keyof typeof out];
        b.querySelector("span")!.textContent = names.length ? `${names[0]}${names.length > 1 ? ` +${names.length - 1}` : ""}` : "";
        b.setAttribute("aria-label", `${t.look[b.dataset.look as keyof typeof out]}${names.length ? `: ${names.join(", ")}` : ""}`);
      }),
      onReady: () => { $("k3-loading").hidden = true; },
      labels: { planet: (n) => n, short: (n, back) => planets[n].short + (back && n !== "Rahu" && n !== "Ketu" ? t.retrogradeMark : ""), sign: (s) => SIGNS[s]!, house: (h) => t.house(h + 1), rising: t.zodiacEast, risingShort: t.zodiacEastShort, compass: t.compass },
    });
  } catch {
    root.classList.add("is-plain");
    $("k3-loading").hidden = true; $("k3-plain").hidden = false;
    const draw = () => $("k3-plain").replaceChildren(el("p", t.noWebgl), fillTable());
    slider.addEventListener("input", draw);
    new MutationObserver(draw).observe($("k3-date"), { childList: true });
  }
}

export async function run() {
  slider.max = String(daysToNinety);

  slider.addEventListener("input", () => { setPlaying(false); moveTo(Number(slider.value)); });
  play.addEventListener("click", () => setPlaying(!playing));
  start.addEventListener("click", () => { setPlaying(false); moveTo(0); });
  todayButton.addEventListener("click", () => { setPlaying(false); moveTo((Date.now() - chart.birth.utc.getTime()) / 86400000); });
  $("k3-sky").addEventListener("click", () => show("sky"));
  $("k3-kundli").addEventListener("click", () => { if (reading) scrollTo({ top: 0, behavior: gently }); else show("kundli"); });
  reportButtons.forEach((b) => b.addEventListener("click", () => goTo(b.dataset.read as Page)));
  $("k3-peek").addEventListener("click", () => goTo("today"));
  addEventListener("scroll", onScroll, { passive: true });
  arrows.forEach((b) => b.addEventListener("click", () => scene?.turn(b.dataset.look as keyof OffScreen)));
  $("k3-read-retry").addEventListener("click", () => void loadReport());
  $("k3-back").addEventListener("click", () => { choose(null); $("k3-canvas").focus({ preventScroll: true }); });
  const dialog = (id: string) => $<HTMLDialogElement>(id);
  $("k3-open").addEventListener("click", () => dialog("k3-form").showModal());
  $("k3-about-open").addEventListener("click", () => dialog("k3-about").showModal());
  $("k3-table-open").addEventListener("click", () => { $("k3-table-date").textContent = on(dateAt(chart.birth, day)); $("k3-table-body").replaceChildren(fillTable()); dialog("k3-table").showModal(); });
  document.querySelectorAll<HTMLElement>("#k3 dialog").forEach((d) => d.addEventListener("click", (e) => { if ((e.target === d && !root.classList.contains("is-asking")) || (e.target as HTMLElement).closest("[data-close]")) (d as HTMLDialogElement).close(); }));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !document.querySelector("#k3 dialog[open]")) { if (reading) scrollTo({ top: 0, behavior: gently }); else if (chosen) choose(null); } });
  new ResizeObserver(measure).observe(stage); new ResizeObserver(measure).observe(panel); new ResizeObserver(measure).observe(dock);

  const openOwn = ({ birth, place, clock }: Entered) => {
    begin();
    bornLine = (w) => w.t(`Born ${birth.utc.toLocaleDateString(w.locale, { day: "numeric", month: "long", year: "numeric", timeZone: birth.zone })}${clock ? ` at ${show12(clock)}` : ""}, ${place}`);
    const date = birth.utc.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: birth.zone });
    open(birth, t.yours, t.bornIn(`${date}, ${clock ? show12(clock) : t.noTime}`, place));
  };
  const fill = setUpForm(openOwn), brought = collect();
  if (brought && (await alreadyPassed())) {
    openOwn({ birth: { utc: new Date(brought.utc), lat: brought.town[3], lon: brought.town[4], zone: brought.zone, timeKnown: !!brought.clock }, place: label(brought.town), clock: brought.clock });
    void fill(brought);
  } else {
    // Not a modal, so the site menu still works around it.
    $("k3-example").hidden = false;
    dialog("k3-form").show();
    if (brought) { await fill(brought); $<HTMLFormElement>("k3-birth").requestSubmit(); }
  }
}
