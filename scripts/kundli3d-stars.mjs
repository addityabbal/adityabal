// Writes public/kundli-3d/stars.json: [zodiac longitude, latitude, magnitude, colour index] for each star
// brighter than magnitude 5.6. Source: stars.6.json from the d3-celestial package (BSD 3-Clause).
//   node scripts/kundli3d-stars.mjs path/to/stars.6.json
import { readFileSync, writeFileSync } from "node:fs";
import { starFrame } from "../src/kundli3d/astro/sky.ts";

const turn = starFrame(), out = [];
for (const { properties: p, geometry: { coordinates: [ra, dec] } } of JSON.parse(readFileSync(process.argv[2], "utf8")).features) {
  if (p.mag > 5.6) continue;
  const { lon, lat } = turn(ra, dec);
  out.push([+lon.toFixed(2), +lat.toFixed(2), +p.mag.toFixed(1), +(Number(p.bv) || 0).toFixed(1)]);
}
writeFileSync(new URL("../public/kundli-3d/stars.json", import.meta.url), JSON.stringify(out.sort((a, b) => a[2] - b[2])));
console.log(`${out.length} stars`);
