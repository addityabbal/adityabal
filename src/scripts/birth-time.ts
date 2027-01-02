// The birth time box from src/components/BirthTime.astro, read and set as one 24-hour HH:MM time.
export type Period = "" | "am" | "pm";

/** Adds the ":" while someone types digits, because many phone number keyboards don't have one. */
export function withColon(text: string, erasing = false): string {
  const mark = text.search(/[:.]/);
  if (mark >= 0) return `${text.slice(0, mark).replace(/\D/g, "").slice(0, 2)}:${text.slice(mark).replace(/\D/g, "").slice(0, 2)}`;
  const d = text.replace(/\D/g, "").slice(0, 4);
  if (erasing || !d) return d;
  // One digit is the whole hour when a second can't follow it: 6 is 6 o'clock, and 27 is 2:7.
  // Four digits at once, as from a paste, are always HHMM, so 2575 is refused rather than cut short.
  const hour = d.length === 4 ? 2 : Number(d[0]) > 2 || Number(d.slice(0, 2)) > 23 ? 1 : 2;
  return d.length < hour ? d : `${d.slice(0, hour)}:${d.slice(hour, hour + 2)}`;
}

/** 1, 3, 0 becomes 13:0 while typing. When nothing follows, it meant 1:30. */
export function threeDigits(text: string): string {
  const m = /^(1|2)(\d):(\d)$/.exec(text);
  return m && Number(m[2]) < 6 ? `${m[1]}:${m[2]}${m[3]}` : text;
}

const parts = (text: string) => { const m = /^(\d{1,2}):([0-5]\d)$/.exec(text); return m && Number(m[1]) < 24 ? { h: Number(m[1]), m: m[2]! } : null; };

/** 18:45 as 6:45 PM. Null when the hour is already on a 12-hour clock, or the time isn't complete. */
export function to12(text: string): { text: string; period: "am" | "pm" } | null {
  const p = parts(text.trim());
  return p && (p.h > 12 || p.h === 0) ? { text: `${p.h % 12 || 12}:${p.m}`, period: p.h > 12 ? "pm" : "am" } : null;
}
/** A 24-hour HH:MM as it is shown to visitors: 6:45 PM. */
export function show12(time: string): string {
  const [h, m] = time.split(":"), hour = Number(h);
  return `${hour % 12 || 12}:${m} ${hour < 12 ? "AM" : "PM"}`;
}

/** HH:MM on a 24-hour clock, or what is missing. An hour from 1 to 12 counts only once AM or PM is chosen. */
export function readTime(text: string, period: Period): { time: string } | { missing: "time" | "period" } {
  const late = to12(text), p = parts(late?.text ?? text.trim()), half = late?.period ?? period;
  if (!p) return { missing: "time" };
  if (!half) return { missing: "period" };
  return { time: `${String((p.h % 12) + (half === "pm" ? 12 : 0)).padStart(2, "0")}:${p.m}` };
}

export function birthTime(id: string) {
  const box = document.getElementById(id) as HTMLInputElement, period = box.parentElement!.querySelector<HTMLSelectElement>("select")!;
  let last = "", added = false;

  /** The box only ever shows a 12-hour time, so a typed 18:45 becomes 6:45 PM. */
  function fit() {
    const t = to12(box.value);
    if (t) { box.value = last = t.text; period.value = t.period; added = false; }
  }
  box.addEventListener("input", () => {
    const text = box.value, half = /[ap]/i.exec(text);
    if (half) period.value = `${half[0].toLowerCase()}m`;
    if (box.selectionStart === null || box.selectionStart >= text.length) {
      const next = withColon(text, text.length < last.length);
      if (!/[:.]/.test(text)) added = next.includes(":");
      if (next !== text) box.value = next;
    }
    last = box.value;
    fit();
  });
  box.addEventListener("change", () => { if (added) box.value = last = threeDigits(box.value); fit(); });
  
  const read = () => readTime(box.value, period.value as Period);
  return {
    /** Empty until the time is complete. */
    get value() { const r = read(); return "time" in r ? r.time : ""; },
    set value(time: string) { const [text = "", half = ""] = time ? show12(time).split(" ") : []; box.value = last = text; period.value = half.toLowerCase(); added = false; },
    get missing() { const r = read(); return "missing" in r ? r.missing : null; },
    onChange(f: () => void) { box.addEventListener("change", f); period.addEventListener("change", f); },
    invalid(on: boolean) { const gap = read(), only = "missing" in gap && gap.missing === "period"; box.setAttribute("aria-invalid", String(on && !only)); period.setAttribute("aria-invalid", String(on && only)); },
    focus() { (this.missing === "period" ? period : box).focus(); },
  };
}
