// The day, month and year lists from src/components/BirthDate.astro, read and set as one yyyy-mm-dd date.
const FIRST_YEAR = 1900;
/** The year shown before the visitor chooses one. Earlier and later years are all in the list. */
const DEFAULT_YEAR = 1990;

export const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const two = (n: string) => n.padStart(2, "0");

export function birthDate(id: string) {
  const box = document.getElementById(id)!, [day, month, year] = ["day", "month", "year"].map((p) => box.querySelector<HTMLSelectElement>(`[data-part="${p}"]`)!) as [HTMLSelectElement, HTMLSelectElement, HTMLSelectElement];
  for (let y = new Date().getFullYear(); y >= FIRST_YEAR; y--) year.add(new Option(String(y)));
  year.value = String(DEFAULT_YEAR);
  let yearChosen = false;

  /** Leaves out days the month doesn't have. February keeps its 29th until a year is chosen, since the default isn't a leap year. */
  function fitDays() {
    const last = month.value ? daysIn(yearChosen ? Number(year.value) : 2000, Number(month.value)) : 31;
    for (const o of day.options) o.hidden = o.disabled = Number(o.value) > last;
    if (Number(day.value) > last) day.value = "";
  }
  box.addEventListener("change", (e) => { if (e.target === year) yearChosen = true; fitDays(); });
  const complete = () => !!day.value && !!month.value, real = () => complete() && Number(day.value) <= daysIn(Number(year.value), Number(month.value));

  return {
    /** Empty until the day and month are chosen and the date exists. */
    get value() { return real() ? `${year.value}-${two(month.value)}-${two(day.value)}` : ""; },
    set value(date: string) { const [y = "", m = "", d = ""] = date.split("-"); year.value = y || String(DEFAULT_YEAR); yearChosen = !!y; month.value = String(Number(m) || ""); fitDays(); day.value = String(Number(d) || ""); },
    onChange(f: () => void) { box.addEventListener("change", f); },
    invalid(on: boolean) { for (const s of [day, month, year]) s.setAttribute("aria-invalid", String(on && (!s.value || complete()))); },
    focus() { ([day, month, year].find((s) => !s.value) ?? day).focus(); },
  };
}
