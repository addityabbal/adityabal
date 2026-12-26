// The day, month and year lists from src/components/BirthDate.astro, read and set as one yyyy-mm-dd date.
const FIRST_YEAR = 1900;
/** Where the year list opens, so most visitors only scroll a little. Earlier and later years are all there. */
const OPENS_AT = 1990;

export const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const two = (n: string) => n.padStart(2, "0");

export function birthDate(id: string) {
  const box = document.getElementById(id)!, [day, month, year] = ["day", "month", "year"].map((p) => box.querySelector<HTMLSelectElement>(`[data-part="${p}"]`)!) as [HTMLSelectElement, HTMLSelectElement, HTMLSelectElement];
  for (let y = new Date().getFullYear(); y >= FIRST_YEAR; y--) year.add(new Option(String(y)));

  /** Leaves out days the month doesn't have. Without a year, February keeps its 29th. */
  function fitDays() {
    const last = month.value ? daysIn(Number(year.value || 2000), Number(month.value)) : 31;
    for (const o of day.options) o.hidden = o.disabled = Number(o.value) > last;
    if (Number(day.value) > last) day.value = "";
  }
  // The list opens at whatever is selected, so an empty year is set just before it opens.
  year.addEventListener("pointerdown", () => { if (!year.value) { year.value = String(OPENS_AT); year.dispatchEvent(new Event("change", { bubbles: true })); } });
  box.addEventListener("change", fitDays);

  return {
    /** Empty until all three parts are chosen. */
    get value() { return day.value && month.value && year.value ? `${year.value}-${two(month.value)}-${two(day.value)}` : ""; },
    set value(date: string) { const [y = "", m = "", d = ""] = date.split("-"); year.value = y; month.value = String(Number(m) || ""); fitDays(); day.value = String(Number(d) || ""); },
    onChange(f: () => void) { box.addEventListener("change", f); },
    invalid(on: boolean) { for (const s of [day, month, year]) s.setAttribute("aria-invalid", String(on && (!s.value || !!(day.value && month.value && year.value)))); },
    focus() { ([day, month, year].find((s) => !s.value) ?? day).focus(); },
  };
}
