// The birth form. Everything here runs in the browser; the only requests are for lists of towns.
import type { Birth } from "../astro/sky.ts";
import { t } from "../content/en.ts";
import { resolveBirthTime, type Moment } from "../../lib/astrology/time.ts";
import { birthDate } from "../../scripts/birth-date.ts";
import { checkHuman } from "./human.ts";
import type { Handoff, Town as Row } from "./handoff.ts";

export interface Entered { birth: Birth; place: string; clock: string | null }

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const plain = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const label = (r: Row) => [r[6] ? `${r[0]} (${r[6]})` : r[0], r[1], r[2]].filter(Boolean).join(", ");
const offsetText = (min: number) => { const a = Math.abs(Math.round(min)); return `UTC${min < 0 ? "-" : "+"}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`; };

export function setUpForm(done: (e: Entered) => void) {
  const dialog = $<HTMLDialogElement>("k3-form"), form = $<HTMLFormElement>("k3-birth"), date = birthDate("k3-date-input"), time = $<HTMLInputElement>("k3-time"), unknown = $<HTMLInputElement>("k3-unknown"), place = $<HTMLInputElement>("k3-place"), list = $("k3-places"), which = $<HTMLSelectElement>("k3-which"), info = $("k3-place-info");
  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const files = new Map<string, Promise<Row[]>>();
  let zones: string[] = [], matches: Row[] = [], active = -1, picked: Row | null = null, search = 0;

  function fail(field: "date" | "time" | "place", message: string) {
    const box = $(`k3-${field}-error`), bad = !!message;
    box.textContent = message; box.hidden = !bad;
    if (field === "date") date.invalid(bad); else $(`k3-${field}`).setAttribute("aria-invalid", String(bad));
  }
  async function load(key: string): Promise<Row[]> {
    if (!files.has(key)) files.set(key, fetch(`/places/${key}.json`).then((r) => (r.ok ? r.json() : r.status === 404 ? [] : Promise.reject(new Error("places")))));
    try {
      if (!zones.length) zones = await fetch("/places/zones.json").then((r) => r.json());
      return await files.get(key)!;
    } catch (e) { files.delete(key); throw e; }
  }
  const close = () => { list.hidden = true; place.setAttribute("aria-expanded", "false"); place.removeAttribute("aria-activedescendant"); active = -1; };
  function mark(i: number) {
    active = i;
    [...list.children].forEach((li, n) => li.setAttribute("aria-selected", String(n === i)));
    const li = list.children[i];
    if (li) { place.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" }); }
  }
  function pick(r: Row) { picked = r; place.value = label(r); close(); fail("place", ""); showZone(); }

  place.addEventListener("input", async () => {
    picked = null; showZone();
    const turn = ++search, [town = "", ...rest] = place.value.split(",").map(plain), key = town.replace(/ /g, "").slice(0, 2);
    if (!/^[a-z]{2}$/.test(key)) return close();
    let rows: Row[];
    try { rows = await load(key); } catch { return fail("place", t.form.errors.townList); }
    if (turn !== search) return;
    fail("place", "");
    const seen = new Set<string>(), exact: Row[] = [], starts: Row[] = [];
    for (const r of rows) {
      const n = plain(r[6] ?? r[0]), id = `${r[0]}|${r[3]}|${r[4]}`;
      if (!n.startsWith(town) || seen.has(id) || !rest.every((x) => plain(`${r[1]} ${r[2]}`).includes(x))) continue;
      seen.add(id); (n === town ? exact : starts).push(r);
    }
    matches = [...exact, ...starts].slice(0, 8);
    list.replaceChildren(...matches.map((r, i) => { const li = document.createElement("li"); li.textContent = label(r); li.id = `k3-place-${i}`; li.setAttribute("role", "option"); return li; }));
    if (!matches.length) { close(); return fail("place", t.form.errors.noMatch); }
    list.hidden = false; place.setAttribute("aria-expanded", "true"); mark(0);
  });
  place.addEventListener("keydown", (e) => {
    if (list.hidden) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); mark((active + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length); }
    else if (e.key === "Enter" && matches[active]) { e.preventDefault(); pick(matches[active]!); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
  });
  list.addEventListener("pointerdown", (e) => { e.preventDefault(); });
  list.addEventListener("click", (e) => { const li = (e.target as HTMLElement).closest("li"); if (li) pick(matches[[...list.children].indexOf(li)]!); });
  place.addEventListener("blur", close);

  const clock = () => (unknown.checked ? "12:00" : time.value.trim());
  function moments(): Moment[] | "skipped" | null {
    if (!picked) return null;
    const r = resolveBirthTime(date.value, clock(), zones[picked[5]]!);
    return r.kind === "ok" ? [r.moment] : r.kind === "twice" ? (unknown.checked ? [r.choices[0]!] : r.choices) : r.kind === "skipped" ? "skipped" : null;
  }
  function showZone() {
    const found = moments(), twice = Array.isArray(found) && found.length > 1;
    $("k3-twice").hidden = !twice;
    if (!picked) { info.textContent = t.form.placeHint; return; }
    const [, , , lat, lon] = picked, at = `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? "W" : "E"}.`;
    info.textContent = Array.isArray(found) ? t.form.zone(at, found.map((m) => offsetText(m.offsetMinutes)).join(" / ")) : at;
    if (twice) { const keep = which.selectedIndex; which.replaceChildren(...found.map((m, i) => new Option(`${i ? t.form.second : t.form.first} (${offsetText(m.offsetMinutes)})`))); which.selectedIndex = Math.max(0, keep); }
  }
  time.addEventListener("input", () => { const d = time.value.replace(/\D/g, "").slice(0, 4); if (!time.value.includes(":") && d.length >= 3) time.value = `${d.slice(0, 2)}:${d.slice(2)}`; });
  unknown.addEventListener("change", () => { time.disabled = unknown.checked; if (unknown.checked) { time.value = ""; fail("time", ""); } showZone(); });
  date.onChange(showZone); time.addEventListener("change", showZone);

  /** The details as entered, or null with the problems marked. */
  function read(): Entered | null {
    for (const f of ["date", "time", "place"] as const) fail(f, "");
    const bad: string[] = [], check = (ok: boolean, f: "date" | "time" | "place", m: string) => { if (!ok) { fail(f, m); bad.push(f); } };
    check(!!date.value && date.value >= "1900-01-01" && date.value <= today(), "date", t.form.errors.date);
    check(/^([01]\d|2[0-3]):[0-5]\d$/.test(clock()), "time", t.form.errors.time);
    check(!!picked, "place", t.form.errors.place);
    if (picked) check(Math.abs(picked[3]) <= 66, "place", t.form.errors.polar);
    let utc: Date | null = null;
    if (!bad.length) {
      const found = moments();
      if (found === "skipped" || !found) check(false, "time", t.form.errors.skipped);
      else { utc = found[Math.max(0, found.length > 1 ? which.selectedIndex : 0)]!.utc; check(unknown.checked || utc.getTime() <= Date.now(), "time", t.form.errors.future); }
    }
    if (bad.length) { (bad[0] === "date" ? date : $(`k3-${bad[0]}`)).focus(); return null; }
    return { birth: { utc: utc!, lat: picked![3], lon: picked![4], zone: zones[picked![5]]!, timeKnown: !unknown.checked }, place: label(picked!), clock: unknown.checked ? null : clock() };
  }

  const submit = $<HTMLButtonElement>("k3-submit"), status = $("k3-human-status");
  let check: AbortController | null = null;
  const say = (text: string, problem = false) => { status.textContent = text; status.classList.toggle("k3-error", problem); };
  dialog.addEventListener("close", () => { check?.abort(); say(""); });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (check || !read()) return;
    const mine = (check = new AbortController());
    submit.disabled = true;
    const problem = await checkHuman($("k3-human"), say, mine.signal);
    check = null; submit.disabled = false;
    if (mine.signal.aborted) return;
    say(problem, true);
    // Read again, because the details can be changed while the check runs.
    const entered = problem ? null : read();
    if (entered) { dialog.close(); done(entered); }
  });

  /** Fills the form with details typed on the report page, so they can be changed here. */
  return async (h: Handoff) => {
    date.value = h.date; time.value = h.clock ?? ""; unknown.checked = time.disabled = !h.clock;
    picked = h.town; place.value = label(h.town);
    try { if (!zones.length) zones = await fetch("/places/zones.json").then((r) => r.json()); showZone(); } catch { if (picked === h.town) { picked = null; place.value = ""; } }
  };
}
