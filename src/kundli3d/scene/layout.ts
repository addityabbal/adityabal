// The flat North Indian kundli in its own units: x and y run from -1 to 1, with y up.
// House 1 is the top middle diamond and the houses run anticlockwise.
export type Point = [number, number];

/** Corners of each house. Triangles repeat their inner corner, so every house can be folded from a four-sided strip. */
export const CELLS: [Point, Point, Point, Point][] = [
  [[0, 1], [-0.5, 0.5], [0, 0], [0.5, 0.5]],
  [[0, 1], [-1, 1], [-0.5, 0.5], [-0.5, 0.5]],
  [[-1, 1], [-1, 0], [-0.5, 0.5], [-0.5, 0.5]],
  [[-0.5, 0.5], [-1, 0], [-0.5, -0.5], [0, 0]],
  [[-1, 0], [-1, -1], [-0.5, -0.5], [-0.5, -0.5]],
  [[-1, -1], [0, -1], [-0.5, -0.5], [-0.5, -0.5]],
  [[0, 0], [-0.5, -0.5], [0, -1], [0.5, -0.5]],
  [[0, -1], [1, -1], [0.5, -0.5], [0.5, -0.5]],
  [[1, -1], [1, 0], [0.5, -0.5], [0.5, -0.5]],
  [[0.5, 0.5], [0, 0], [0.5, -0.5], [1, 0]],
  [[1, 0], [1, 1], [0.5, 0.5], [0.5, 0.5]],
  [[1, 1], [0, 1], [0.5, 0.5], [0.5, 0.5]],
];
const isDiamond = (i: number) => i % 3 === 0;
/** Which way is "in" for each triangle, as the outward normal of its long side. */
const OUT: Record<number, Point> = { 1: [0, 1], 2: [-1, 0], 4: [-1, 0], 5: [0, -1], 7: [0, -1], 8: [1, 0], 10: [1, 0], 11: [0, 1] };

export const cellCentre = (i: number): Point => {
  const [a, b, c, d] = CELLS[i]!;
  return isDiamond(i) ? [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4] : [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
};

/** Where the sign number goes: the corner nearest the middle of the chart. */
export function signSpot(i: number): Point {
  if (isDiamond(i)) { const [x, y] = cellCentre(i); return [x * 0.2, y * 0.2]; }
  const inner = CELLS[i]![2], [ox, oy] = OUT[i]!;
  return [inner[0] + ox * 0.1, inner[1] + oy * 0.1];
}

export interface Slot { x: number; y: number; size: number }

/** Places n planets inside a house without overlaps. size is 1 for a full-size planet. */
export function slots(i: number, n: number): Slot[] {
  const p = n > 6 ? 0.15 : n > 4 ? 0.175 : 0.2, size = p / 0.2, out: Slot[] = [];
  const row = (count: number, place: (offset: number) => Point) => { for (let k = 0; k < count; k++) { const [x, y] = place((k - (count - 1) / 2) * p); out.push({ x, y, size }); } };
  if (isDiamond(i)) {
    const [cx, cy] = cellCentre(i);
    if (n <= 3) row(n, (o) => [cx + o, cy]);
    else { const top = Math.ceil(n / 2); row(top, (o) => [cx + o, cy + p * 0.55]); row(n - top, (o) => [cx + o, cy - p * 0.55]); }
    return out;
  }
  const [ox, oy] = OUT[i]!, corner = CELLS[i]![2], along: Point = [oy ? 1 : 0, ox ? 1 : 0];
  // Rows run beside the long side, which is widest, and step inwards.
  const depths = n <= 2 ? [0.17] : n <= 4 ? [0.12, 0.12 + p] : [0.6 * p, 1.6 * p, 2.6 * p];
  let left = n;
  for (const d of depths) {
    if (!left) break;
    const count = Math.min(left, Math.max(1, Math.floor((1 - 2 * d) / p)));
    left -= count;
    row(count, (o) => [corner[0] + ox * (0.5 - d) + along[0] * o, corner[1] + oy * (0.5 - d) - along[1] * o]);
  }
  return out;
}

/** The house under a point, or null outside the chart. */
export function cellAt(x: number, y: number): number | null {
  if (Math.abs(x) > 1 || Math.abs(y) > 1) return null;
  const inside = (i: number) => {
    const c = CELLS[i]!;
    let pos = false, neg = false;
    for (let k = 0; k < 4; k++) { const a = c[k]!, b = c[(k + 1) % 4]!, s = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (s > 1e-9) pos = true; if (s < -1e-9) neg = true; }
    return !(pos && neg);
  };
  const i = CELLS.findIndex((_, k) => inside(k));
  return i < 0 ? null : i;
}
