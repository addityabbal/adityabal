// The sky around a birthplace, and where the planets stand on any later date.
// Longitudes come from the same engine as /astrology. This file adds what a 3D view needs:
// ecliptic latitude, the tilt of the zodiac against the horizon, and the stars' frame.
import * as A from "astronomy-engine";
import { ascendant, lahiri, NAKSHATRAS, norm, periodAt, place, PLANETS, siderealLongitude, SIGNS, vimsottari, type Period, type Placement, type Planet } from "../../lib/astrology/chart.ts";

export { NAKSHATRAS, PLANETS, SIGNS };
export type { Period, Placement, Planet };

export interface Birth { utc: Date; lat: number; lon: number; zone: string; timeKnown: boolean }
export interface Body extends Placement { name: Planet; lat: number }
export type Vec3 = [number, number, number];
/** Columns: where the zodiac's 0° point, its 90° point and its north pole sit, with x east, y up and z south. */
export type Frame = [Vec3, Vec3, Vec3];

const DAY = 86400000;
const RAD = Math.PI / 180;

/** Angle north or south of the zodiac's middle line. The Moon's nodes lie on the line by definition. */
export function eclipticLatitude(planet: Planet, date: Date): number {
  if (planet === "Rahu" || planet === "Ketu") return 0;
  const t = A.MakeTime(date);
  return A.SphereFromVector(A.RotateVector(A.Rotation_EQJ_ECT(t), A.GeoVector(A.Body[planet], t, true))).lat;
}

export function bodiesAt(date: Date, lagnaSign: number | null): Body[] {
  const later = new Date(date.getTime() + 3600000);
  return PLANETS.map((name) => {
    const lon = siderealLongitude(name, date), retrograde = norm(siderealLongitude(name, later) - lon) > 180;
    return { name, lat: eclipticLatitude(name, date), ...place(lon, retrograde, lagnaSign) };
  });
}

/** How the sidereal zodiac sat against the horizon at birth. */
export function horizonFrame({ utc, lat, lon }: Pick<Birth, "utc" | "lat" | "lon">): Frame {
  const t = A.MakeTime(utc), turn = A.CombineRotation(A.Rotation_ECT_EQD(t), A.Rotation_EQD_HOR(t, new A.Observer(lat, lon, 0)));
  // The engine's longitudes leave nutation out, so it goes back in with the ayanamsa here.
  const zero = (lahiri(t) + A.e_tilt(t).dpsi / 3600) * RAD;
  const map = (x: number, y: number, z: number): Vec3 => {
    const h = A.RotateVector(turn, new A.Vector(x, y, z, t)); // north, west, up
    return [-h.y, h.z, -h.x];
  };
  return [map(Math.cos(zero), Math.sin(zero), 0), map(-Math.sin(zero), Math.cos(zero), 0), map(0, 0, 1)];
}

/** Turns J2000 equatorial directions, as star lists give them, into the sidereal zodiac's frame. */
export function starFrame(): (raDeg: number, decDeg: number) => { lon: number; lat: number } {
  const t = A.MakeTime(new Date("2000-01-01T12:00:00Z")), m = A.Rotation_EQJ_ECL(), shift = lahiri(t);
  return (ra, dec) => {
    const s = A.SphereFromVector(A.RotateVector(m, A.VectorFromSphere(new A.Spherical(dec, ra, 1), t)));
    return { lon: norm(s.lon - shift), lat: s.lat };
  };
}

export interface Kundli {
  birth: Birth; lagna: Placement | null; natal: Body[]; dasha: Period[] | null;
  /** Sign in the first box: the rising sign, else the Moon's sign, else Aries if the Moon changed sign that day. */
  first: number; countedFrom: "lagna" | "moon" | "aries";
  /** Null without a birth time, because the zodiac's tilt changes through the day. */
  frame: Frame | null;
}

export function kundli(birth: Birth): Kundli {
  const lagnaLon = birth.timeKnown ? ascendant(birth.utc, birth.lat, birth.lon) : null;
  const lagna = lagnaLon === null ? null : place(lagnaLon, false, Math.floor(lagnaLon / 30));
  const natal = bodiesAt(birth.utc, lagna?.sign ?? null), moon = natal[1]!;
  const signAt = (ms: number) => Math.floor(siderealLongitude("Moon", new Date(ms)) / 30);
  const noon = birth.utc.getTime(), moonSure = birth.timeKnown || signAt(noon - DAY / 2) === signAt(noon + DAY / 2);
  return {
    birth, lagna, natal, dasha: birth.timeKnown ? vimsottari(moon.lon, birth.utc) : null,
    first: lagna?.sign ?? (moonSure ? moon.sign : 0), countedFrom: lagna ? "lagna" : moonSure ? "moon" : "aries",
    frame: birth.timeKnown ? horizonFrame(birth) : null,
  };
}

export const YEARS = 90;
/** The end of the slider: the 90th birthday, to the nearest day. */
export const daysToNinety = Math.round(YEARS * 365.25);
export const dateAt = (birth: Birth, day: number) => new Date(birth.utc.getTime() + day * DAY);

/** Whole years lived on a date, counted on the clock of the birthplace. */
export function ageOn(birth: Birth, when: Date): number {
  const parts = (d: Date) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: birth.zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(d).map((x) => [x.type, Number(x.value)])); return [p.year!, p.month! * 100 + p.day!] as const; };
  const [y0, d0] = parts(birth.utc), [y1, d1] = parts(when);
  return y1 - y0 - (d1 < d0 ? 1 : 0);
}

export const dashaOn = (k: Kundli, when: Date) => (k.dasha ? periodAt(k.dasha, when) : null);
