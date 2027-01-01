// Browser side of /astrology: place search, birth time checks, the report view and the PDF button.
import { resolveBirthTime, type Moment } from "../lib/astrology/time";
import { leave, type Handoff, type Town as Row } from "../kundli3d/ui/handoff";
import { checkHuman, forgetPass } from "../kundli3d/ui/human";
import { birthDate } from "./birth-date";
import { birthTime } from "./birth-time";
import { ENGLISH, MESSAGES, hasMarathi, languageButtons, paint, post, renderReport, type Panels, type Report, type Words } from "./astrology-view";
import { kundaliPicture, type Pick } from "./kundali-chart";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, text = "", cls = "") => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
const input = { name: $<HTMLInputElement>("name"), date: birthDate("date"), time: birthTime("time"), place: $<HTMLInputElement>("place"), offset: $<HTMLInputElement>("offset") };
const unknown = $<HTMLInputElement>("unknown"), list = $("places"), which = $<HTMLSelectElement>("which"), go = $<HTMLButtonElement>("go"), pdf = $<HTMLButtonElement>("pdf");
const local = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function fail(field: string, message: string) {
  const box = $(`${field}-error`), control = document.getElementById(field);
  if (field === "date") input.date.invalid(!!message);
  if (field === "time") input.time.invalid(!!message);
  box.textContent = message;
  box.hidden = !message;
  if (field !== "time" && control && control instanceof HTMLInputElement) { control.setAttribute("aria-invalid", String(!!message)); if (message) control.setAttribute("aria-describedby", box.id); }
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
const clock = () => (unknown.checked ? "12:00" : input.time.value);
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
unknown.addEventListener("change", () => { input.time.disabled = unknown.checked; if (unknown.checked) { input.time.value = ""; fail("time", ""); } showZone(); });
input.date.onChange(showZone);
input.time.onChange(showZone);
input.offset.addEventListener("change", showZone);

// ── Submit ──────────────────────────────────────────────────────────────────
let words: Words = ENGLISH;
let current: { report: Report; name: string; born: (w: Words) => string; wording: Record<string, string[]>; sky: Handoff } | null = null, run = 0;

$("birth").addEventListener("submit", async (e) => {
  e.preventDefault();
  for (const f of ["name", "date", "time", "place", "offset", "form"]) fail(f, "");
  const bad: string[] = [], check = (ok: boolean, f: string, m: string) => { if (!ok) { fail(f, m); bad.push(f); } };
  const name = input.name.value.trim(), date = input.date.value;
  check(!!name, "name", "Enter a name.");
  check(!!date && date >= "1900-01-01" && date <= local, "date", "Choose the day, month and year. It must be a real date and not in the future.");
  check(!!clock(), "time", input.time.missing === "period" ? "Choose AM or PM. If you typed a 24-hour time, choose 24-hour." : "Enter the hour and minutes, such as 6:45.");
  check(!!picked, "place", "Choose your birthplace from the list.");
  let utc: Date | null = null;
  if (!bad.length) {
    const found = moments();
    if (found === "skipped") check(false, "time", "The clocks jumped forward past this time that day. Check the birth time.");
    else if (!found) check(false, "offset", "Enter the offset like +05:30, or leave it empty.");
    else { utc = (found[which.selectedIndex] && found.length > 1 ? found[which.selectedIndex]! : found[0]!).utc; check(utc.getTime() <= Date.now() || unknown.checked, "time", "This birth time is in the future."); }
  }
  if (bad.length) { if (bad[0] === "offset") ($("offset-box") as HTMLDetailsElement).open = true; (bad[0] === "date" ? input.date : bad[0] === "time" ? input.time : $(bad[0]!)).focus(); return; }
  if (utc!.getTime() > Date.now()) utc = new Date(Date.now() - 60000);

  const sky: Handoff = { utc: utc!.toISOString(), date, clock: unknown.checked ? null : clock(), zone: zones[picked![5]]!, town: picked! };
  const turn = ++run, birth = { utc: utc!.toISOString(), timeKnown: !unknown.checked, lat: picked![3], lon: picked![4] };
  const say = (text: string) => { $("human-status").textContent = text; };
  go.disabled = true;
  const problem = await checkHuman($("human"), say, new AbortController().signal);
  say("");
  if (problem) { fail("form", problem); go.disabled = false; return; }
  go.textContent = "Working out your chart…";
  try {
    const res = await post({ action: "report", ...birth });
    const data = (await res.json().catch(() => ({}))) as Report & { error?: string };
    if (data.error === "captcha_required") forgetPass();
    if (!res.ok) { fail("form", MESSAGES[data.error ?? ""] ?? "Something went wrong. Please try again."); return; }
    const at = unknown.checked ? "" : ` at ${clock()}`, town = label(picked!);
    const born = (w: Words) => w.t(`Born ${new Date(`${date}T00:00:00Z`).toLocaleDateString(w.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}${at}, ${town}`);
    current = { report: data, name, born, wording: {}, sky };
    words = ENGLISH; noted = ""; language.reset(); $("language").hidden = !hasMarathi(data);
    render(); show("today");
    $("result").hidden = false; $("result").focus({ preventScroll: true }); $("result").scrollIntoView();
    void drawSky(sky);
    if (data.ai) void improve(birth, turn);
  } catch {
    fail("form", "We couldn't reach the server. Check your connection and try again.");
  } finally { go.disabled = false; go.textContent = "Create my report"; }
});

/** Puts the visitor's own sky behind the report. Without 3D graphics the report keeps its plain dark background. */
async function drawSky({ utc, clock, zone, town }: Handoff) {
  try { (await import("../kundli3d/ui/backdrop")).showSky($("report-sky"), { utc: new Date(utc), lat: town[3], lon: town[4], zone, timeKnown: !!clock }); } catch { /* the report is complete without it */ }
}

/** Swaps in the AI wording section by section. Any section that fails its checks keeps the plain wording. */
async function improve(birth: object, turn: number) {
  note("Your reading is ready. AI is now smoothing the wording…"); pdf.disabled = true;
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
      for (const line of lines) { const { id, sentences } = JSON.parse(line); if (sentences && current) { current.wording[id] = sentences; paint(current.report, current.wording, panels, id, words); } }
    }
  } catch { /* the plain wording stays */ }
  finally { if (turn === run) { note(Object.keys(current?.wording ?? {}).length ? "AI worded parts of this reading from checked rules." : ""); pdf.disabled = false; } }
}

// ── Showing the report ──────────────────────────────────────────────────────
const panels: Panels = { today: $("panel-today"), life: $("panel-life"), chart: $("panel-chart") };
/** The page's own text inside the report keeps its English here, so it can be put back. */
const fixed = [...$("result").querySelectorAll<HTMLElement>("[data-say], #pdf")].map((node) => ({ node, en: node.textContent!.trim() }));
let noted = "";
function note(en: string) { noted = en; $("status").textContent = words.t(en); }
function render() {
  const { report, name, born, wording } = current!;
  $("result").lang = words.lang;
  $("result-title").textContent = words.t(`${name}'s report`);
  $("result-sub").textContent = born(words); note(noted);
  fixed.forEach(({ node, en }) => { node.textContent = words.t(en); });
  $("tabs").setAttribute("aria-label", words.t("Report"));
  const { open } = renderReport(report, wording, panels, words);
  showMine(report, open);
}
/** Swaps the example beside the form for the visitor's own kundali. Tapping it opens the birth chart, with the explanation of what was tapped. */
function showMine(report: Report, open: (what: Pick) => void) {
  const box = document.querySelector<HTMLElement>("#details .sky-example")!, [title, line] = box.querySelectorAll<HTMLElement>("p > *"), mine = document.createElement("button");
  mine.type = "button"; mine.className = "sky-example-kundli"; mine.dataset.cta = "astro.my_kundali"; mine.setAttribute("aria-label", words.t("Open my birth chart"));
  mine.append(kundaliPicture(report.chart, words));
  mine.addEventListener("click", (e) => {
    const what = (e.target as Element).closest("[data-pick]")?.getAttribute("data-pick");
    show("chart", true); $("result").scrollIntoView();
    if (what) open(/^\d/.test(what) ? Number(what) : what);
  });
  box.querySelector(".sky-example-kundli")!.replaceWith(mine);
  box.lang = words.lang; title!.textContent = words.t("Your kundali"); line!.textContent = current!.born(words);
  $("sky-zone").classList.add("is-mine");
}
const language = languageButtons($("language"), (w) => { words = w; if (current) render(); });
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
  pdf.disabled = true; pdf.textContent = words.t("Making the PDF…");
  try {
    const { makePdf } = await import("./astrology-pdf");
    const { bytes, nameLeftOut } = await makePdf({ ...current, words, born: current.born(words) });
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" })), a = document.createElement("a");
    a.href = url; a.download = "astrology-report.pdf"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    if (nameLeftOut) note("The PDF can't print your name in that script, so it was left out.");
  } catch { note("The PDF couldn't be made. Please try again."); }
  finally { pdf.disabled = false; pdf.textContent = words.t("Download PDF"); }
});
