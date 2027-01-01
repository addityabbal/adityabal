// What the PDF is drawn on. Measured in points from the top left, so the report's layout is the same on both kinds.
//   typed: real PDF text in Helvetica, for English.
//   drawn: each page is painted by the browser and stored as a picture, for Marathi. PDF fonts can't join
//          Devanagari letters on their own, and the browser can, with the fonts already on the device.
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export const W = 595.28, H = 841.89;
type Shade = "ink" | "grey";
export interface Paper {
  /** Text as this paper can print it. */
  clean(s: string): string;
  width(s: string, size: number, bold: boolean): number;
  text(s: string, x: number, y: number, size: number, bold: boolean, shade: Shade): void;
  line(x1: number, y1: number, x2: number, y2: number): void;
  box(x: number, y: number, size: number): void;
  dot(x: number, y: number, shade: Shade): void;
  addPage(): void;
  /** Draws the foot of every page, once their number is known. */
  feet(text: (page: number, pages: number) => string, x: number): void;
  save(title: string, lang: string): Promise<Uint8Array>;
}

export async function typed(): Promise<Paper> {
  const doc = await PDFDocument.create(), plain = await doc.embedFont(StandardFonts.Helvetica), heavy = await doc.embedFont(StandardFonts.HelveticaBold);
  const color = { ink: rgb(0.11, 0.11, 0.12), grey: rgb(0.38, 0.38, 0.4) };
  const fits = (s: string) => { try { plain.encodeText(s); return true; } catch { return false; } };
  let page = doc.addPage([W, H]);
  return {
    clean: (s) => [...s.replace(/′/g, "'").replace(/–/g, "-")].map((c) => (fits(c) ? c : c.normalize("NFKD").replace(/[\u0300-\u036f]/g, ""))).filter((c) => c && fits(c)).join(""),
    width: (s, size, bold) => (bold ? heavy : plain).widthOfTextAtSize(s, size),
    text: (s, x, y, size, bold, shade) => page.drawText(s, { x, y: H - y, size, font: bold ? heavy : plain, color: color[shade] }),
    line: (x1, y1, x2, y2) => page.drawLine({ start: { x: x1, y: H - y1 }, end: { x: x2, y: H - y2 }, thickness: 0.8, color: color.grey }),
    box: (x, y, size) => page.drawRectangle({ x, y: H - y - size, width: size, height: size, borderWidth: 1, borderColor: color.ink }),
    dot: (x, y, shade) => page.drawCircle({ x, y: H - y, size: 1.5, color: color[shade] }),
    addPage: () => { page = doc.addPage([W, H]); },
    feet: (text, x) => { const pages = doc.getPages(); pages.forEach((p, i) => p.drawText(text(i + 1, pages.length), { x, y: 30, size: 8, font: plain, color: color.grey })); },
    save: (title, lang) => { doc.setTitle(title); doc.setLanguage(lang); return doc.save(); },
  };
}

export function drawn(): Paper {
  const SCALE = 2.5, color = { ink: "#1c1c1f", grey: "#616166" }, pages: CanvasRenderingContext2D[] = [];
  let c: CanvasRenderingContext2D;
  const font = (size: number, bold: boolean) => `${bold ? 600 : 400} ${size}px "Noto Sans Devanagari", "Nirmala UI", "Kohinoor Devanagari", Mangal, system-ui, sans-serif`;
  const write = (on: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, bold: boolean, shade: Shade) => { on.font = font(size, bold); on.fillStyle = color[shade]; on.fillText(s, x, y); };
  const addPage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(W * SCALE); canvas.height = Math.round(H * SCALE);
    const next = canvas.getContext("2d");
    if (!next) throw new Error("canvas");
    c = next; c.fillStyle = "#fff"; c.fillRect(0, 0, canvas.width, canvas.height); c.scale(SCALE, SCALE); c.lineWidth = 0.8; c.strokeStyle = color.grey; pages.push(c);
  };
  addPage();
  return {
    clean: (s) => s,
    width: (s, size, bold) => { c.font = font(size, bold); return c.measureText(s).width; },
    text: (s, x, y, size, bold, shade) => write(c, s, x, y, size, bold, shade),
    line: (x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); },
    box: (x, y, size) => c.strokeRect(x, y, size, size),
    dot: (x, y, shade) => { c.fillStyle = color[shade]; c.beginPath(); c.arc(x, y, 1.5, 0, 7); c.fill(); },
    addPage,
    feet: (text, x) => pages.forEach((p, i) => write(p, text(i + 1, pages.length), x, H - 30, 8, false, "grey")),
    save: async (title, lang) => {
      const doc = await PDFDocument.create();
      doc.setTitle(title); doc.setLanguage(lang);
      for (const p of pages) {
        const blob = await new Promise<Blob | null>((done) => p.canvas.toBlob(done, "image/jpeg", 0.9));
        if (!blob) throw new Error("page");
        doc.addPage([W, H]).drawImage(await doc.embedJpg(await blob.arrayBuffer()), { x: 0, y: 0, width: W, height: H });
        p.canvas.width = 0; // frees the memory on phones
      }
      return doc.save();
    },
  };
}
