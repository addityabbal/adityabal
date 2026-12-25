// Run with: npm test. The reference numbers come from Swiss Ephemeris (tests/kundli3d-reference.py).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ageOn, bodiesAt, dateAt, dashaOn, daysToNinety, horizonFrame, kundli, SIGNS, starFrame, type Birth, type Planet, type Vec3 } from "../src/kundli3d/astro/sky.ts";
import { resolveBirthTime } from "../src/lib/astrology/time.ts";

interface Spot { lon: number; lat: number; retrograde: boolean }
interface Ref { name: string; utc: string; lat: number; lon: number; ascendant: number; planets: Record<Planet, Spot>; dasha: { lord: string; start: string }[]; sun: { azimuth: number; altitude: number }; later: { utc: string; planets: Record<Planet, Spot> } }
const { charts } = JSON.parse(readFileSync(new URL("./kundli3d-reference.json", import.meta.url), "utf8")) as { charts: Ref[] };
const ARCMIN = 1 / 60, gap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
const birth = (c: Ref): Birth => ({ utc: new Date(c.utc), lat: c.lat, lon: c.lon, zone: "UTC", timeKnown: true });
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

for (const c of charts) {
  test(`${c.name}: positions within 1 arcminute, dasha dates within 1 day`, () => {
    const k = kundli(birth(c));
    let worst = 0, who = "";
    const check = (label: string, a: number, b: number) => { const d = gap(a, b); if (d > worst) { worst = d; who = label; } assert.ok(d < ARCMIN, `${label} is ${(d * 3600).toFixed(1)}" off`); };
    check("ascendant", k.lagna!.lon, c.ascendant);
    assert.equal(k.lagna!.sign, Math.floor(c.ascendant / 30));
    for (const [when, bodies, ref] of [["birth", k.natal, c.planets], ["later", bodiesAt(new Date(c.later.utc), k.first), c.later.planets]] as const)
      for (const b of bodies) {
        check(`${b.name} at ${when}`, b.lon, ref[b.name].lon);
        check(`${b.name} latitude at ${when}`, b.lat, ref[b.name].lat);
        assert.equal(b.sign, Math.floor(ref[b.name].lon / 30));
        assert.equal(b.retrograde, ref[b.name].retrograde, `${b.name} retrograde at ${when}`);
      }
    let days = 0;
    k.dasha!.forEach((p, i) => { assert.equal(p.lord, c.dasha[i]!.lord); days = Math.max(days, Math.abs(p.start.getTime() - Date.parse(c.dasha[i]!.start)) / 86400000); });
    assert.ok(days < 1, `dasha is ${days.toFixed(2)} days off`);
    console.log(`  ${c.name}: largest gap ${(worst * 3600).toFixed(1)}" (${who}), dasha ${days.toFixed(2)} days`);
  });

  test(`${c.name}: the horizon is where it should be`, () => {
    const f = horizonFrame(birth(c)), at = (lon: number): Vec3 => { const r = (lon * Math.PI) / 180; return [0, 1, 2].map((i) => f[0][i]! * Math.cos(r) + f[1][i]! * Math.sin(r)) as Vec3; };
    const rising = at(c.ascendant);
    assert.ok(Math.abs(rising[1]) < 0.0004, "the rising point is on the horizon");
    assert.ok(rising[0] > 0, "the rising point is in the east");
    const sun = at(c.planets.Sun.lon), altitude = (Math.asin(sun[1]) * 180) / Math.PI, azimuth = (Math.atan2(sun[0], -sun[2]) * 180) / Math.PI;
    assert.ok(Math.abs(altitude - c.sun.altitude) < 0.03, `altitude ${altitude} against ${c.sun.altitude}`);
    assert.ok(gap(azimuth, c.sun.azimuth) < 0.05, `azimuth ${azimuth} against ${c.sun.azimuth}`);
    assert.ok(Math.abs(dot(f[0], f[1])) < 1e-9 && Math.abs(dot(f[1], f[2])) < 1e-9);
  });
}

test("the opening chart: Bengaluru clock time, Capricorn rising", () => {
  const r = resolveBirthTime("2023-08-23", "18:04", "Asia/Kolkata");
  assert.ok(r.kind === "ok" && r.moment.utc.toISOString() === "2023-08-23T12:34:00.000Z");
  assert.equal(SIGNS[kundli(birth(charts[0]!)).first], "Capricorn");
});

test("India's wartime clock is an hour ahead", () => {
  const r = resolveBirthTime("1943-11-02", "07:15", "Asia/Kolkata");
  assert.ok(r.kind === "ok" && r.moment.utc.toISOString() === charts[1]!.utc.replace("Z", ".000Z"));
});

test("without a birth time there are no houses, rising sign or dasha", () => {
  const k = kundli({ ...birth(charts[4]!), timeKnown: false });
  assert.equal(k.lagna, null); assert.equal(k.dasha, null); assert.equal(k.frame, null);
  assert.ok(k.natal.every((b) => b.house === null));
  assert.equal(k.countedFrom, "moon"); assert.equal(k.first, k.natal[1]!.sign);
  // The Moon changed sign around the first chart's day, so it can't be the starting point.
  assert.equal(kundli({ ...birth(charts[0]!), timeKnown: false }).countedFrom, "aries");
});

test("the slider covers 90 years with a dasha on every day", () => {
  for (const c of charts) {
    const k = kundli(birth(c));
    for (let d = 0; d <= daysToNinety; d += 97) assert.ok(dashaOn(k, dateAt(k.birth, d)));
    assert.equal(ageOn(k.birth, dateAt(k.birth, daysToNinety)), 90);
  }
});

test("a known star lands in its nakshatra", () => {
  const { lon, lat } = starFrame()(201.298, -11.161); // Spica, which marks Chitra at 180°
  assert.ok(gap(lon, 180) < 0.1, `Spica at ${lon}`); assert.ok(Math.abs(lat + 2.05) < 0.05);
});
