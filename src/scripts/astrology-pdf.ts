// Builds the PDF in the visitor's own browser. Nothing is uploaded.
import { CHART_KEY, LINES, SIGN_KEY, diamond } from "../lib/astrology/diamond.ts";
import { ENGLISH, periodLine, say, tipLine, type Point, type Report, type Words } from "./astrology-view.ts";
import { H, W, drawn, typed } from "./pdf-paper.ts";

export async function makePdf({ report, name, born, wording, words = ENGLISH }: { report: Report; name: string; born: string; wording: Record<string, string[]>; words?: Words }) {
  const { t } = words, marathi = words.lang === "mr", paper = marathi ? drawn() : await typed();
  // Devanagari has marks above and below the line, so its lines stand a little further apart.
  const M = 56, LEAD = marathi ? 1.65 : 1.45;
  let y = M;
  const room = (h: number) => { if (y + h > H - M - 14) { paper.addPage(); y = M; } };
  const text = (s: string, size = 10.5, bold = false, shade: "ink" | "grey" = "ink", gap = 6, bullet = false) => {
    const x = bullet ? M + 12 : M;
    let line = "", first = bullet;
    const flush = () => { room(size * LEAD); y += size * LEAD; if (first) paper.dot(M + 3, y - size * 0.32, shade); first = false; paper.text(line, x, y, size, bold, shade); line = ""; };
    for (const w of paper.clean(s).split(/\s+/)) { const next = line ? `${line} ${w}` : w; if (line && paper.width(next, size, bold) > W - M - x) flush(), (line = w); else line = next; }
    if (line) flush();
    y += gap;
  };
  const head = (s: string, size = 14) => { room(size * LEAD + (size > 14 ? 90 : 46)); y += 10; text(s, size, true, "ink", 4); };
  const part = (id: string, title: string, points: Point[], notes: string[] = []) => {
    head(title);
    if (points.length) ((!marathi && wording[id]) || points.map((p) => say(p, words))).forEach((s) => text(s, 10.5, false, "ink", 2, true)); else text(t("This part needs a birth time."));
    notes.forEach((n) => text(n, 9, false, "grey"));
  };
  const nameOk = !!name && paper.clean(name) === name, title = t(nameOk ? `${name}'s astrology report` : "Your astrology report");
  text(title, 22, true);
  text(born, 10.5, false, "grey");
  text(t("For guidance and entertainment. This is not medical, legal or financial advice."), 9, false, "grey");

  const { chart, today, period, life } = report;
  head(t("Birth chart"), 16);
  const first = chart.rising?.sign ?? (chart.moonSure ? chart.planets.find((p) => p.name === "Moon")!.sign : null);
  if (first) {
    const size = 270, k = size / 400, left = (W - size) / 2;
    room(size + 10); y += 6;
    const top = y;
    paper.box(left, top, size);
    LINES.forEach(([x1, y1, x2, y2]) => paper.line(left + x1 * k, top + y1 * k, left + x2 * k, top + y2 * k));
    for (const l of diamond(first, chart.planets, !!chart.rising, t)) {
      const sign = l.kind === "sign", s = sign ? 8.5 : 10.5;
      paper.text(l.text, left + l.x * k - paper.width(l.text, s, !sign) / 2, top + l.y * k + s * 0.35, s, !sign, sign ? "grey" : "ink");
    }
    y += size + 4;
    text(`${chart.rising ? "" : `${t("Counted from your Moon sign, because there is no birth time.")} `}${t(CHART_KEY)} ${t(SIGN_KEY)}`, 8.5, false, "grey");
  }
  const cols = [M, M + 100, M + 190, M + 260, M + 420];
  const row = (cells: string[], bold: boolean) => { room(17); y += 15; cells.forEach((c, i) => paper.text(paper.clean(c), cols[i]!, y, 9.5, bold, "ink")); };
  row(["", t("Sign"), t("Position"), t("Birth star"), t("House")], true);
  for (const p of [...(chart.rising ? [chart.rising] : []), ...chart.planets]) {
    const vague = p.name === "Moon" && !chart.starSure;
    row([t(p.name) + (p.retrograde ? ` ${t("(R)")}` : ""), t(vague && !chart.moonSure ? "Needs a time" : p.sign), vague ? "–" : t(`${p.degrees}° ${String(p.minutes).padStart(2, "0")}′`), vague ? "–" : `${t(p.star)}, ${t(`quarter ${p.quarter}`)}`, p.house ? t(String(p.house)) : "–"], false);
  }
  y += 8; text(`${chart.rising ? "" : `${t("Without a birth time, positions are for midday and houses are left out.")} `}${t("Sidereal zodiac, Lahiri ayanamsa, whole-sign houses. (R) means retrograde.")}`, 9, false, "grey");
  if (today) {
    head(t(`Report for ${new Date(report.now).toLocaleDateString(words.locale, { day: "numeric", month: "long", year: "numeric" })}`), 16);
    part("today", t("Today"), today.points, tipLine(today.tip, words));
    if (today.background.length) part("background", t("In the background"), today.background);
  }
  if (period) part("period", t("Your current life phase"), period.points, [periodLine(period, words)]);
  head(t("Life report"), 16);
  life.forEach((s) => part(s.id, t(s.title), s.points, [...tipLine(s.tip, words), ...(s.note ? [t(s.note)] : [])]));
  paper.feet((n, of) => `adityabal.com/astrology    ${t(`Page ${n} of ${of}`)}`, M);
  return { bytes: await paper.save("Astrology report", words.lang), nameLeftOut: !!name && !nameOk };
}

/** Makes the PDF and hands it to the browser as a download. Returns whether the name had to be left out. */
export async function savePdf(input: Parameters<typeof makePdf>[0]) {
  const { bytes, nameLeftOut } = await makePdf(input);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" })), a = document.createElement("a");
  a.href = url; a.download = "astrology-report.pdf"; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return nameLeftOut;
}
