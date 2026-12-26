// Carries a chart from the report page to the 3D page, inside one browser tab.
// It is written only when the visitor follows the link, and deleted as soon as the 3D page reads it.
export type Town = [name: string, region: string, country: string, lat: number, lon: number, zone: number, alias?: string];
export interface Handoff { utc: string; date: string; clock: string | null; zone: string; town: Town }

const KEY = "kundli3d";

export function leave(h: Handoff, store: Storage = sessionStorage) {
  try { store.setItem(KEY, JSON.stringify(h)); } catch { /* storage is off, so the 3D page shows its form instead */ }
}
export function collect(store?: Storage): Handoff | null {
  try {
    const s = store ?? sessionStorage, text = s.getItem(KEY);
    s.removeItem(KEY);
    const h = JSON.parse(text ?? "null") as Handoff | null;
    if (!h || Number.isNaN(Date.parse(h.utc)) || !Number.isFinite(h.town[3]) || !Number.isFinite(h.town[4])) return null;
    new Intl.DateTimeFormat("en-GB", { timeZone: h.zone });
    return h;
  } catch { return null; }
}
