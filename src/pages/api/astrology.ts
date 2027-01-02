// POST /api/astrology: birth chart, today's report and life report for /astrology.
//   { action: "check", token? }                             -> human check for both pages, no birth details
//   { action: "report", utc, timeKnown, lat, lon, token? }  -> JSON, no AI involved. Needs a passed check
//   { action: "wording", utc, timeKnown, lat, lon }         -> one JSON line per section, reworded by AI
// Birth details are used for this one answer and never stored or logged. The visitor's name is not sent.
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { clientIp, consumeDailyQuota, hasValidSession, json, logRequest, originAllowed, rateLimitOk, sessionCookie, verifyTurnstile } from "../../lib/demo-guard";
import { logServerEvent } from "../../lib/analytics";
import { NAKSHATRAS, PLANETS, SIGNS, birthChart, siderealLongitude, type Chart, type Placement } from "../../lib/astrology/chart";
import { natalFacts, nextMoonSign, periodFacts, todayFacts } from "../../lib/astrology/facts";
import { tipFor } from "../../lib/astrology/tips";
import { choose, lifeSections, type Point, type Rule, type Section } from "../../lib/astrology/report";
import { SYSTEM, checkWording, prompt } from "../../lib/astrology/wording";

export const prerender = false;

const DEMO = "astrology";
const COOKIE = "astro_session";
const DAY = 86400000;
const EARLIEST = Date.UTC(1900, 0, 1);

let cachedRules: { rules: Rule[]; until: number } | null = null;
async function loadRules(): Promise<Rule[]> {
  if (cachedRules && cachedRules.until > Date.now()) return cachedRules.rules;
  const { results } = await env.DB.prepare("SELECT id, topic, condition, tone, weight, meaning FROM astro_rules").all<Omit<Rule, "condition"> & { condition: string }>();
  // Marathi readings sit in their own table. Without it the report works as before, in English only.
  const marathi = new Map<string, string>();
  try {
    for (const r of (await env.DB.prepare("SELECT id, meaning FROM astro_rules_mr").all<{ id: string; meaning: string }>()).results) marathi.set(r.id, r.meaning);
  } catch {
    console.error("astrology: could not load the Marathi readings");
  }
  const rules = results.map((r) => ({ ...r, condition: JSON.parse(r.condition) as string[], marathi: marathi.get(r.id) }));
  if (rules.length) cachedRules = { rules, until: Date.now() + 10 * 60000 };
  return rules;
}

interface Birth { utc: Date; timeKnown: boolean; lat: number; lon: number }
function readBirth(body: Record<string, unknown>): Birth | null {
  const { utc, timeKnown, lat, lon } = body;
  if (typeof utc !== "string" || typeof timeKnown !== "boolean" || typeof lat !== "number" || typeof lon !== "number") return null;
  const when = new Date(utc), ms = when.getTime();
  // Near the poles the rising sign is not defined for part of the day.
  if (!(ms >= EARLIEST - DAY && ms <= Date.now()) || !(Math.abs(lat) <= 66) || !(Math.abs(lon) <= 180)) return null;
  return { utc: when, timeKnown, lat, lon };
}

const moonLongitude = (d: Date) => siderealLongitude("Moon", d);
const moonSign = (d: Date) => Math.floor(moonLongitude(d) / 30);

function build(birth: Birth, rules: Rule[], now: Date) {
  const chart = birthChart(birth.utc, birth.lat, birth.lon, birth.timeKnown);
  // With no birth time, `utc` is midday. The Moon can change sign or star during that day.
  const edges = birth.timeKnown ? [] : [-DAY / 2, DAY / 2 - 60000].map((d) => new Date(birth.utc.getTime() + d));
  const moonSure = edges.every((d) => moonSign(d) === chart.planets.Moon.sign);
  const starSure = edges.every((d) => Math.floor(moonLongitude(d) / (40 / 3)) === chart.planets.Moon.nakshatra);
  const eighteenth = new Date(birth.utc);
  eighteenth.setUTCFullYear(eighteenth.getUTCFullYear() + 18);
  const adult = now.getTime() >= eighteenth.getTime() + DAY;

  const life = lifeSections(rules, natalFacts(chart, moonSure), adult);
  const period = birth.timeKnown ? periodFacts(chart, now, (now.getTime() - birth.utc.getTime()) / (365.25 * DAY)) : null;
  let today: { points: Point[]; background: Point[] } | null = null;
  if (moonSure) {
    const { facts } = todayFacts(chart, now);
    if (!starSure) for (const k of [...facts.keys()]) if (k.startsWith("tara:")) facts.delete(k);
    today = { points: choose(rules, "today", facts, 4), background: choose(rules, "background", facts, 4) };
  }
  return { chart, moonSure, starSure, adult, life, period, today, periodPoints: period ? choose(rules, "period", period.facts, 3) : [] };
}

const position = (name: string, p: Placement) => ({ name, sign: SIGNS[p.sign], degrees: Math.floor(p.deg), minutes: Math.floor((p.deg % 1) * 60), star: NAKSHATRAS[p.nakshatra], quarter: p.pada, house: p.house, retrograde: p.retrograde });
function chartView(chart: Chart, moonSure: boolean, starSure: boolean) {
  const rows = PLANETS.map((name) => position(name, chart.planets[name]));
  return { rising: chart.lagna ? position("Rising sign", chart.lagna) : null, planets: rows, moonSure, starSure,
    support: chart.ashtakavarga?.total ?? null };
}
const strip = (points: Point[]) => points.map(({ text, why, marathi }) => ({ text, why, marathi }));

async function reword(title: string, points: Point[]): Promise<string[] | null> {
  if (points.length < 2) return null;
  const out = (await env.AI.run((env.YOGA_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast") as keyof AiModels, {
    max_tokens: 400,
    temperature: 0.4,
    messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt(title, points) }],
  } as never)) as { response?: unknown; choices?: { message?: { content?: string } }[] };
  const text = typeof out.response === "string" ? out.response : (out.choices?.[0]?.message?.content ?? "");
  return checkWording(text, points)?.map((s) => s.text) ?? null;
}

export const POST: APIRoute = async ({ request }) => {
  const ip = clientIp(request), started = Date.now();
  const track = (detail: string) => logServerEvent(request, { event: "demo_result", target: DEMO, detail, value: Date.now() - started });

  if (!originAllowed(request)) return json(403, { error: "forbidden" });
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return json(415, { error: "unsupported_media_type" });
  const raw = await request.text();
  if (raw.length > 4096) return json(413, { error: "too_large" });
  let body: Record<string, unknown> | null = null;
  try {
    body = JSON.parse(raw);
  } catch {
    /* handled below */
  }

  if (body && typeof body === "object" && body.action === "check") {
    if (await hasValidSession(request, COOKIE)) return json(200, { ok: true });
    if (typeof body.token !== "string") return json(403, { error: "captcha_required" });
    // Counted apart from reports, so the check never uses up a visitor's report allowance.
    if (!(await rateLimitOk(`${DEMO}-check:${ip}`))) return json(429, { error: "rate_limited" }, { "retry-after": "60" });
    let human = false;
    try {
      human = await verifyTurnstile(body.token, ip, DEMO);
    } catch {
      console.error("astrology: could not reach the human check");
      return json(503, { error: "unavailable" });
    }
    await logRequest(DEMO, ip, human ? "ok" : "captcha_failed", "check");
    if (!human) { track("turnstile_failed"); return json(403, { error: "captcha_required" }); }
    return json(200, { ok: true }, { "set-cookie": await sessionCookie(COOKIE, "/api/astrology") });
  }

  const birth = body && typeof body === "object" ? readBirth(body) : null;
  if (!body || !birth) return json(400, { error: "bad_birth_details" });

  if (!(await rateLimitOk(`${DEMO}:${ip}`))) {
    await logRequest(DEMO, ip, "rate_limited");
    track("rate_limited");
    return json(429, { error: "rate_limited" }, { "retry-after": "60" });
  }

  // No report without a passed human check, whether or not AI is involved.
  const headers: Record<string, string> = {};
  if (!(await hasValidSession(request, COOKIE))) {
    if (body.action !== "report" || typeof body.token !== "string") return json(403, { error: "captcha_required" });
    if (!(await verifyTurnstile(body.token, ip, DEMO))) {
      await logRequest(DEMO, ip, "captcha_failed", "report");
      track("turnstile_failed");
      return json(403, { error: "captcha_required" });
    }
    headers["set-cookie"] = await sessionCookie(COOKIE, "/api/astrology");
  }

  let rules: Rule[] = [];
  try {
    rules = await loadRules();
  } catch {
    console.error("astrology: could not load rules");
  }
  if (!rules.length) return json(503, { error: "unavailable" });

  const now = new Date();
  const report = build(birth, rules, now);

  if (body.action === "report") {
    const change = report.today ? nextMoonSign(now, 24, moonSign) : null;
    await logRequest(DEMO, ip, "ok", "report");
    track("ok");
    return json(200, {
      ai: true,
      now: now.toISOString(),
      chart: chartView(report.chart, report.moonSure, report.starSure),
      adult: report.adult,
      today: report.today && { points: strip(report.today.points), background: strip(report.today.background), moonChanges: change?.toISOString() ?? null, tip: tipFor("today", report.today.points) },
      period: report.period && { points: strip(report.periodPoints), main: { planet: report.period.main.lord, ends: report.period.main.end }, sub: { planet: report.period.sub.lord, ends: report.period.sub.end } },
      life: report.life.map((s) => ({ ...s, points: strip(s.points) })),
    }, headers);
  }

  if (body.action !== "wording") return json(400, { error: "bad_action" });
  const quota = await consumeDailyQuota(DEMO);
  if (quota !== "ok") {
    await logRequest(DEMO, ip, quota, "wording");
    track(quota);
    return json(503, { error: quota });
  }
  await logRequest(DEMO, ip, "ok", "wording");

  const jobs: Section[] = [...report.life, ...(report.today ? [{ id: "today", title: "Today", points: report.today.points }] : [])];
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let kept = 0;
      await Promise.all(jobs.map(async (section) => {
        let sentences: string[] | null = null;
        try {
          sentences = await reword(section.title, section.points);
        } catch {
          // Includes running out of the free daily allowance. The page keeps its plain wording.
          console.error("astrology: AI wording failed for one section");
        }
        if (sentences) kept++;
        controller.enqueue(encoder.encode(`${JSON.stringify({ id: section.id, sentences })}\n`));
      }));
      track(kept ? "wording_ok" : "wording_none");
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
};
