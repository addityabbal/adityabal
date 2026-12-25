// Birth clock time to universal time, using the zone rules in force on that date.
export interface Moment { utc: Date; offsetMinutes: number }
export type Resolved = { kind: "ok"; moment: Moment } | { kind: "twice"; choices: Moment[] } | { kind: "skipped" } | { kind: "invalid"; field: "date" | "time" };

const formats = new Map<string, Intl.DateTimeFormat>();
function offsetSeconds(utcMs: number, zone: string): number {
  let f = formats.get(zone);
  if (!f) formats.set(zone, (f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })));
  const p = Object.fromEntries(f.formatToParts(utcMs).map((x) => [x.type, Number(x.value)]));
  return Math.round((Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!) - utcMs) / 1000);
}

/** date is YYYY-MM-DD and time is HH:MM on a 24-hour clock. */
export function resolveBirthTime(date: string, time: string, zone: string): Resolved {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date), t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!d) return { kind: "invalid", field: "date" };
  if (!t) return { kind: "invalid", field: "time" };
  const [y, m, day] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const wall = Date.UTC(y, m - 1, day, Number(t[1]), Number(t[2]));
  if (new Date(wall).getUTCMonth() !== m - 1 || new Date(wall).getUTCDate() !== day) return { kind: "invalid", field: "date" };
  const offsets = new Set([-86400000, 0, 86400000].map((d) => offsetSeconds(wall + d, zone)));
  const found = [...offsets].map((o) => ({ ms: wall - o * 1000, o })).filter(({ ms, o }) => offsetSeconds(ms, zone) === o)
    .sort((a, b) => a.ms - b.ms).map(({ ms, o }) => ({ utc: new Date(ms), offsetMinutes: o / 60 }));
  if (!found.length) return { kind: "skipped" };
  return found.length === 1 ? { kind: "ok", moment: found[0]! } : { kind: "twice", choices: found };
}
