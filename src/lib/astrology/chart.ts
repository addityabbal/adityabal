// Sidereal (Vedic) birth chart. Positions come from Astronomy Engine (MIT); the rest is worked out here.
import * as A from "astronomy-engine";

export const SIGNS = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"] as const;
export const NAKSHATRAS = ["Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu","Pushya","Ashlesha","Magha","Purva Phalguni","Uttara Phalguni","Hasta","Chitra","Swati","Vishakha","Anuradha","Jyeshtha","Mula","Purva Ashadha","Uttara Ashadha","Shravana","Dhanishta","Shatabhisha","Purva Bhadrapada","Uttara Bhadrapada","Revati"] as const;
export const PLANETS = ["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn","Rahu","Ketu"] as const;
export type Planet = (typeof PLANETS)[number];
export type VargaKey = 1 | 9 | 10 | 16 | 24;

export interface Settings { node: "mean" | "true" }
export const DEFAULTS: Settings = { node: "mean" };

export interface Placement {
  lon: number; sign: number; deg: number; nakshatra: number; pada: number;
  retrograde: boolean; house: number | null;
}

const RAD = Math.PI / 180;
export const norm = (x: number) => ((x % 360) + 360) % 360;
const mod = (n: number, m: number) => ((n % m) + m) % m;

/** Lahiri ayanamsa, mean equinox of date, in degrees.
 *  Anchored at 21 March 1956 (23°15'00.658" less nutation) and carried by IAU 2006 precession. */
export function lahiri(time: A.AstroTime): number {
  const pa = (T: number) => (5028.796195 * T + 1.1054348 * T * T) / 3600;
  const T = time.tt / 36525;
  const T0 = (2435553.5 - 2451545.0) / 36525;
  return 23.250182778 - 0.004658035 + pa(T) - pa(T0);
}

const nutation = (time: A.AstroTime) => A.e_tilt(time).dpsi / 3600;

/** Ecliptic longitude on the true equinox of date. */
function trueLongitude(planet: Planet, time: A.AstroTime, s: Settings): number {
  if (planet === "Rahu") return s.node === "mean" ? norm(meanNode(time) + nutation(time)) : trueNode(time);
  if (planet === "Ketu") return norm(trueLongitude("Rahu", time, s) + 180);
  const v = A.GeoVector(A.Body[planet], time, true);
  return norm(A.SphereFromVector(A.RotateVector(A.Rotation_EQJ_ECT(time), v)).lon);
}

function meanNode(time: A.AstroTime): number {
  const T = time.tt / 36525;
  return norm(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + (T * T * T) / 467441);
}

function trueNode(time: A.AstroTime): number {
  const st = A.GeoMoonState(time);
  const m = A.Rotation_EQJ_ECT(time);
  const r = A.RotateVector(m, new A.Vector(st.x, st.y, st.z, time));
  const v = A.RotateVector(m, new A.Vector(st.vx, st.vy, st.vz, time));
  const hx = r.y * v.z - r.z * v.y, hy = r.z * v.x - r.x * v.z;
  return norm(Math.atan2(hx, -hy) / RAD);
}

export function siderealLongitude(planet: Planet, date: Date, s: Settings = DEFAULTS): number {
  const t = A.MakeTime(date);
  return norm(trueLongitude(planet, t, s) - nutation(t) - lahiri(t));
}

export function ascendant(date: Date, lat: number, lon: number): number {
  const t = A.MakeTime(date);
  const ramc = (A.SiderealTime(t) * 15 + lon) * RAD;
  const e = A.e_tilt(t).tobl * RAD;
  const asc = Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(e) + Math.tan(lat * RAD) * Math.sin(e))) / RAD;
  return norm(asc - nutation(t) - lahiri(t));
}

export function place(lon: number, retrograde = false, lagnaSign: number | null = null): Placement {
  const sign = Math.floor(lon / 30);
  const quarter = Math.floor(lon / (10 / 3));
  return { lon, sign, deg: lon - sign * 30, nakshatra: Math.floor(quarter / 4), pada: (quarter % 4) + 1, retrograde,
    house: lagnaSign === null ? null : mod(sign - lagnaSign, 12) + 1 };
}

/** Sign occupied in a divisional chart (0 = Aries). */
export function varga(lon: number, d: VargaKey): number {
  const sign = Math.floor(lon / 30), part = Math.floor(((lon % 30) * d) / 30), odd = sign % 2 === 0;
  switch (d) {
    case 1: return sign;
    case 9: return mod([0, 9, 6, 3][sign % 4]! + part, 12);
    case 10: return mod(sign + (odd ? 0 : 8) + part, 12);
    case 16: return mod([0, 4, 8][sign % 3]! + part, 12);
    case 24: return mod((odd ? 4 : 3) + part, 12);
  }
}

// ── Vimsottari dasha ────────────────────────────────────────────────────────
const LORDS: Planet[] = ["Ketu","Venus","Sun","Moon","Mars","Rahu","Jupiter","Saturn","Mercury"];
const YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
const YEAR_MS = 365.25 * 86400000;
export interface Period { lord: Planet; start: Date; end: Date; sub?: Period[] }

export function vimsottari(moonLon: number, birth: Date): Period[] {
  const pos = moonLon / (40 / 3), first = Math.floor(pos) % 9;
  let t = birth.getTime() - (pos % 1) * YEARS[first]! * YEAR_MS;
  return LORDS.map((_, i) => {
    const m = (first + i) % 9, start = t;
    const sub = LORDS.map((_, j) => {
      const a = (m + j) % 9, s = t;
      t += (YEARS[m]! * YEARS[a]! / 120) * YEAR_MS;
      return { lord: LORDS[a]!, start: new Date(s), end: new Date(t) };
    });
    return { lord: LORDS[m]!, start: new Date(start), end: new Date(t), sub };
  });
}

export function periodAt(periods: Period[], when: Date): { main: Period; sub: Period } | null {
  const inside = (p: Period) => p.start <= when && when < p.end;
  const main = periods.find(inside), sub = main?.sub?.find(inside);
  return main && sub ? { main, sub } : null;
}

// ── Ashtakavarga: benefic houses for each planet, counted from each reference ─
const BAV: Record<string, Record<string, number[]>> = {
  Sun: { Sun:[1,2,4,7,8,9,10,11], Moon:[3,6,10,11], Mars:[1,2,4,7,8,9,10,11], Mercury:[3,5,6,9,10,11,12], Jupiter:[5,6,9,11], Venus:[6,7,12], Saturn:[1,2,4,7,8,9,10,11], Lagna:[3,4,6,10,11,12] },
  Moon: { Sun:[3,6,7,8,10,11], Moon:[1,3,6,7,10,11], Mars:[2,3,5,6,9,10,11], Mercury:[1,3,4,5,7,8,10,11], Jupiter:[1,4,7,8,10,11,12], Venus:[3,4,5,7,9,10,11], Saturn:[3,5,6,11], Lagna:[3,6,10,11] },
  Mars: { Sun:[3,5,6,10,11], Moon:[3,6,11], Mars:[1,2,4,7,8,10,11], Mercury:[3,5,6,11], Jupiter:[6,10,11,12], Venus:[6,8,11,12], Saturn:[1,4,7,8,9,10,11], Lagna:[1,3,6,10,11] },
  Mercury: { Sun:[5,6,9,11,12], Moon:[2,4,6,8,10,11], Mars:[1,2,4,7,8,9,10,11], Mercury:[1,3,5,6,9,10,11,12], Jupiter:[6,8,11,12], Venus:[1,2,3,4,5,8,9,11], Saturn:[1,2,4,7,8,9,10,11], Lagna:[1,2,4,6,8,10,11] },
  Jupiter: { Sun:[1,2,3,4,7,8,9,10,11], Moon:[2,5,7,9,11], Mars:[1,2,4,7,8,10,11], Mercury:[1,2,4,5,6,9,10,11], Jupiter:[1,2,3,4,7,8,10,11], Venus:[2,5,6,9,10,11], Saturn:[3,5,6,12], Lagna:[1,2,4,5,6,7,9,10,11] },
  Venus: { Sun:[8,11,12], Moon:[1,2,3,4,5,8,9,11,12], Mars:[3,5,6,9,11,12], Mercury:[3,5,6,9,11], Jupiter:[5,8,9,10,11], Venus:[1,2,3,4,5,8,9,10,11], Saturn:[3,4,5,8,9,10,11], Lagna:[1,2,3,4,5,8,9,11] },
  Saturn: { Sun:[1,2,4,7,8,10,11], Moon:[3,6,11], Mars:[3,5,6,10,11,12], Mercury:[6,8,9,10,11,12], Jupiter:[5,6,11,12], Venus:[6,11,12], Saturn:[3,5,6,11], Lagna:[1,3,4,6,10,11] },
};

export function ashtakavarga(signs: Record<string, number>): { each: Record<string, number[]>; total: number[] } {
  const each: Record<string, number[]> = {}, total = Array<number>(12).fill(0);
  for (const [planet, table] of Object.entries(BAV)) {
    const row = Array<number>(12).fill(0);
    for (const [ref, houses] of Object.entries(table)) for (const h of houses) { const s = mod(signs[ref]! + h - 1, 12); row[s]!++; total[s]!++; }
    each[planet] = row;
  }
  return { each, total };
}

// ── Whole chart ─────────────────────────────────────────────────────────────
export interface Chart {
  utc: Date; ayanamsa: number; lagna: Placement | null; planets: Record<Planet, Placement>;
  vargas: Record<VargaKey, Record<string, number>>; dasha: Period[];
  ashtakavarga: ReturnType<typeof ashtakavarga> | null;
}

export function birthChart(utc: Date, lat: number, lon: number, timeKnown = true, s: Settings = DEFAULTS): Chart {
  const lagnaLon = timeKnown ? ascendant(utc, lat, lon) : null;
  const lagna = lagnaLon === null ? null : place(lagnaLon, false, Math.floor(lagnaLon / 30));
  const planets = {} as Record<Planet, Placement>;
  for (const p of PLANETS) {
    const l = siderealLongitude(p, utc, s), next = siderealLongitude(p, new Date(utc.getTime() + 3600000), s);
    planets[p] = place(l, norm(next - l) > 180, lagna?.sign ?? null);
  }
  const points: Record<string, number> = Object.fromEntries(PLANETS.map((p) => [p, planets[p].lon]));
  if (lagna) points.Lagna = lagna.lon;
  const vargas = Object.fromEntries(([1, 9, 10, 16, 24] as VargaKey[]).map((d) =>
    [d, Object.fromEntries(Object.entries(points).map(([k, l]) => [k, varga(l, d)]))])) as Chart["vargas"];
  return { utc, ayanamsa: lahiri(A.MakeTime(utc)), lagna, planets, vargas, dasha: vimsottari(planets.Moon.lon, utc),
    ashtakavarga: lagna ? ashtakavarga(vargas[1]) : null };
}
