// The birth time box from src/components/BirthTime.astro, read and set as one 24-hour HH:MM time.
export type Period = "" | "am" | "pm" | "24";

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
/** Hours that can only be on a 24-hour clock. */
const only24 = (text: string) => { const m = /^(\d{1,2}):/.exec(text); return !!m && (Number(m[1]) > 12 || (Number(m[1]) === 0 && m[1]!.length === 2)); };

/** HH:MM on a 24-hour clock, or what is missing. An hour from 1 to 12 counts only once AM, PM or 24-hour is chosen. */
export function readTime(text: string, period: Period): { time: string } | { missing: "time" | "period" } {
  const p = parts(text.trim());
  if (!p) return { missing: "time" };
  const early = p.h >= 1 && p.h <= 12;
  if (early && !period) return { missing: "period" };
  const h = early && period !== "24" ? (p.h % 12) + (period === "pm" ? 12 : 0) : p.h;
  return { time: `${String(h).padStart(2, "0")}:${p.m}` };
}

export function birthTime(id: string) {
  const box = document.getElementById(id) as HTMLInputElement, period = box.parentElement!.querySelector<HTMLSelectElement>("select")!;
  let last = "", added = false, before: Period | null = null;

  /** Chooses 24-hour for hours such as 18, and goes back if the hour is changed. */
  function fitPeriod() {
    if (only24(box.value)) { if (period.value !== "24") { before = period.value as Period; period.value = "24"; } }
    else if (before !== null && parts(box.value)) { period.value = before; before = null; }
  }
  box.addEventListener("input", () => {
    const text = box.value, half = /[ap]/i.exec(text);
    if (half) { period.value = `${half[0].toLowerCase()}m`; before = null; }
    if (box.selectionStart === null || box.selectionStart >= text.length) {
      const next = withColon(text, text.length < last.length);
      if (!/[:.]/.test(text)) added = next.includes(":");
      if (next !== text) box.value = next;
    }
    last = box.value;
    fitPeriod();
  });
  box.addEventListener("change", () => { if (added) box.value = last = threeDigits(box.value); fitPeriod(); });
  period.addEventListener("change", () => { before = null; fitPeriod(); });

  const read = () => readTime(box.value, period.value as Period);
  return {
    /** Empty until the time is complete. */
    get value() { const r = read(); return "time" in r ? r.time : ""; },
    set value(time: string) { box.value = last = time; period.value = time ? "24" : ""; before = null; added = false; },
    get missing() { const r = read(); return "missing" in r ? r.missing : null; },
    set disabled(off: boolean) { box.disabled = period.disabled = off; },
    onChange(f: () => void) { box.addEventListener("change", f); period.addEventListener("change", f); },
    invalid(on: boolean) { const gap = read(), only = "missing" in gap && gap.missing === "period"; box.setAttribute("aria-invalid", String(on && !only)); period.setAttribute("aria-invalid", String(on && only)); },
    focus() { (this.missing === "period" ? period : box).focus(); },
  };
}
