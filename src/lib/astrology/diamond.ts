// North Indian chart: houses stay in place with the 1st at the top, and they run anticlockwise.
// One 400 by 400 layout, measured from the top left, is shared by the page and the PDF.
// Listed here rather than imported, so the browser does not download the planet calculator.
export const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];

type Placed = { name: string; sign: string; retrograde: boolean };
export const LINES: [number, number, number, number][] = [
  [0, 0, 400, 400], [400, 0, 0, 400], [200, 0, 0, 200], [0, 200, 200, 400], [200, 400, 400, 200], [400, 200, 200, 0],
];
/** For houses 1 to 12: middle of the planet names, names per row, then the place of the sign number. */
const SPOTS = [
  [200, 92, 3, 200, 178], [100, 28, 4, 100, 84], [30, 100, 2, 82, 100], [92, 200, 3, 176, 200], [30, 300, 2, 82, 300], [100, 372, 4, 100, 316],
  [200, 308, 3, 200, 222], [300, 372, 4, 300, 316], [370, 300, 2, 318, 300], [308, 200, 3, 224, 200], [370, 100, 2, 318, 100], [300, 28, 4, 300, 84],
] as const;
const SHORT: Record<string, string> = { Sun: "Su", Moon: "Mo", Mars: "Ma", Mercury: "Me", Jupiter: "Ju", Venus: "Ve", Saturn: "Sa", Rahu: "Ra", Ketu: "Ke" };
const ROW = 19;

export const CHART_KEY = "Asc is the rising sign (Lagna). Su Sun, Mo Moon, Ma Mars, Me Mercury, Ju Jupiter, Ve Venus, Sa Saturn, Ra Rahu, Ke Ketu. * means retrograde.";
export const SIGN_KEY = `Numbers are signs: ${SIGNS.map((s, i) => `${i + 1} ${s}`).join(", ")}.`;

export interface Label { x: number; y: number; text: string; kind: "sign" | "planet" }

/** Every label in the chart, centred on x and y. `first` is the sign in the 1st house. */
export function diamond(first: string, planets: Placed[], rising: boolean, t = (s: string) => s): Label[] {
  const start = SIGNS.indexOf(first);
  return SPOTS.flatMap(([x, y, perRow, signX, signY], house) => {
    const sign = (start + house) % 12;
    const names = [...(rising && house === 0 ? [t("Asc")] : []), ...planets.filter((p) => p.sign === SIGNS[sign]).map((p) => t(SHORT[p.name]!) + (p.retrograde && !/Rahu|Ketu/.test(p.name) ? "*" : ""))];
    const rows: string[] = [];
    for (let i = 0; i < names.length; i += perRow) rows.push(names.slice(i, i + perRow).join(" "));
    // The outer triangles are widest at the edge, so their rows grow inwards from it.
    const top = y < 40 ? y - 8 : y > 360 ? y + 8 - (rows.length - 1) * ROW : y - ((rows.length - 1) * ROW) / 2;
    if (y > 360) rows.reverse();
    return [{ x: signX, y: signY, text: t(String(sign + 1)), kind: "sign" as const }, ...rows.map((text, i) => ({ x, y: top + i * ROW, text, kind: "planet" as const }))];
  });
}
