// Builds the PDF in the visitor's own browser. Nothing is uploaded.
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { CHART_KEY, LINES, SIGN_KEY, diamond } from "../lib/astrology/diamond.ts";
import type { Report } from "./astrology-view";

export async function makePdf({ report, name, born, wording }: { report: Report; name: string; born: string; wording: Record<string, string[]> }) {
  const doc = await PDFDocument.create(), body = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 56, ink = rgb(0.11, 0.11, 0.12), grey = rgb(0.38, 0.38, 0.4);
  const fits = (s: string) => { try { body.encodeText(s); return true; } catch { return false; } };
  const clean = (s: string) => [...s.replace(/′/g, "'")].map((c) => (fits(c) ? c : c.normalize("NFKD").replace(/[\u0300-\u036f]/g, ""))).filter((c) => c && fits(c)).join("");
  let page = doc.addPage([W, H]), y = H - M;
  const room = (h: number) => { if (y - h < M + 14) { page = doc.addPage([W, H]); y = H - M; } };
  const text = (s: string, size = 10.5, font: PDFFont = body, color = ink, gap = 6, bullet = false) => {
    const x = bullet ? M + 12 : M;
    let line = "", first = bullet;
    const flush = () => { room(size * 1.45); y -= size * 1.45; if (first) page.drawCircle({ x: M + 3, y: y + size * 0.32, size: 1.5, color }); first = false; page.drawText(line, { x, y, size, font, color }); line = ""; };
    for (const w of clean(s).split(/\s+/)) { const next = line ? `${line} ${w}` : w; if (line && font.widthOfTextAtSize(next, size) > W - M - x) flush(), (line = w); else line = next; }
    if (line) flush();
    y -= gap;
  };
  const head = (s: string, size = 14) => { room(size * 1.45 + (size > 14 ? 90 : 46)); y -= 10; text(s, size, bold, ink, 4); };
  const part = (id: string, title: string, points: { text: string }[], note?: string) => {
    head(title);
    if (points.length) (wording[id] ?? points.map((p) => p.text)).forEach((t) => text(t, 10.5, body, ink, 2, true)); else text("This part needs a birth time.");
    if (note) text(note, 9, body, grey);
  };
  const date = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleDateString("en-GB", o), nameOk = fits(name);
  doc.setTitle("Astrology report"); doc.setLanguage("en");
  text(nameOk ? `${name}'s astrology report` : "Your astrology report", 22, bold);
  text(born, 10.5, body, grey);
  text("For guidance and entertainment. This is not medical, legal or financial advice.", 9, body, grey);

  const { chart, today, period, life } = report;
  head("Birth chart", 16);
  const first = chart.rising?.sign ?? (chart.moonSure ? chart.planets.find((p) => p.name === "Moon")!.sign : null);
  if (first) {
    const size = 270, k = size / 400, left = (W - size) / 2;
    room(size + 10); y -= 6;
    const top = y, line = (x1: number, y1: number, x2: number, y2: number) => page.drawLine({ start: { x: left + x1 * k, y: top - y1 * k }, end: { x: left + x2 * k, y: top - y2 * k }, thickness: 0.8, color: grey });
    page.drawRectangle({ x: left, y: top - size, width: size, height: size, borderWidth: 1, borderColor: ink });
    LINES.forEach((l) => line(...l));
    for (const l of diamond(first, chart.planets, !!chart.rising)) {
      const font = l.kind === "sign" ? body : bold, s = l.kind === "sign" ? 8.5 : 10.5;
      page.drawText(l.text, { x: left + l.x * k - font.widthOfTextAtSize(l.text, s) / 2, y: top - l.y * k - s * 0.35, size: s, font, color: l.kind === "sign" ? grey : ink });
    }
    y -= size + 4;
    text(`${chart.rising ? "" : "Counted from your Moon sign, because there is no birth time. "}${CHART_KEY} ${SIGN_KEY}`, 8.5, body, grey);
  }
  const cols = [M, M + 100, M + 190, M + 260, M + 420];
  const row = (cells: string[], font: PDFFont) => { room(17); y -= 15; cells.forEach((c, i) => page.drawText(clean(c), { x: cols[i]!, y, size: 9.5, font, color: ink })); };
  row(["", "Sign", "Position", "Birth star", "House"], bold);
  for (const p of [...(chart.rising ? [chart.rising] : []), ...chart.planets]) {
    const vague = p.name === "Moon" && !chart.starSure;
    row([p.name + (p.retrograde ? " (R)" : ""), vague && !chart.moonSure ? "Needs a time" : p.sign, vague ? "-" : `${p.degrees}° ${String(p.minutes).padStart(2, "0")}'`, vague ? "-" : `${p.star}, quarter ${p.quarter}`, p.house ? String(p.house) : "-"], body);
  }
  y -= 8; text(`${chart.rising ? "" : "No birth time: positions are for midday. "}Sidereal zodiac, Lahiri ayanamsa, whole-sign houses. (R) means retrograde.`, 9, body, grey);
  if (today) {
    head(`Report for ${date(report.now, { day: "numeric", month: "long", year: "numeric" })}`, 16);
    part("today", "Today", today.points);
    if (today.background.length) part("background", "In the background", today.background);
  }
  if (period) { const m = (iso: string) => date(iso, { month: "long", year: "numeric" }); part("period", "Your current life phase", period.points, `Main period: ${period.main.planet}, until ${m(period.main.ends)}. Shorter period: ${period.sub.planet}, until ${m(period.sub.ends)}.`); }
  head("Life report", 16);
  life.forEach((s) => part(s.id, s.title, s.points, s.note));
  const pages = doc.getPages();
  pages.forEach((p, i) => p.drawText(`adityabal.com/astrology    Page ${i + 1} of ${pages.length}`, { x: M, y: 30, size: 8, font: body, color: grey }));
  return { bytes: await doc.save(), nameLeftOut: !nameOk };
}
