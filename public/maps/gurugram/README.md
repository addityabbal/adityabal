# Gurugram Property Map

A strategy-game style hex map of Gurugram. Each hexagon is a real sector or locality. Buyers can recolour the map by asking price, rent, 1-year price change, the gap to the government circle rate, metro access and waterlogging reports, open an area card, compare up to three areas, and run a "Find My Area" match on budget and size. Every number on screen links to its source.

It is a white-label demo: an agent can set their name, phone and colour from the settings button, and every area card gets a Book a Call button.

## Run it

The page loads its data with `fetch`, so it needs to be served, not opened as a file.

```bash
cd site            # this folder
python3 -m http.server 8000
# open http://localhost:8000
```

Any static host works (Cloudflare Pages, GitHub Pages, Netlify). There is no build step and no backend.

## Files

| File | What it is |
|---|---|
| `index.html` | Page markup and a small loader that fetches the data, then starts the app |
| `styles.css` | All styles, light and dark |
| `app.js` | The map, lenses, area card, compare, Find My Area and branding |
| `data/gurugram-data.json` | 128 tiles plus the source list. The only file a data refresh touches |
| `scripts/build_data.py` | Rebuilds the JSON from the figures typed into it. Python 3, standard library only |

To refresh the numbers, edit the tables at the top of `scripts/build_data.py` and run `python3 scripts/build_data.py`. It overwrites `data/gurugram-data.json`.

## Data sources

Square Yards pages re-read on 7 Dec 2026; the rest read on 30 Nov 2026 unless the row says otherwise.

| Data | Source | Date of the figures |
|---|---|---|
| Asking price per sq ft, 1-year change, rent (micromarkets and localities) | Square Yards, Property Rates in Gurgaon page and the Central Gurgaon, Golf Course Road, Golf Course Extension, Sohna Road, Dwarka Expressway and New Gurgaon pages | Sep 2026 quarter, the latest Square Yards had published on 7 Dec 2026 (the Central Gurgaon page's trend table ends at Jun 2026) |
| Asking price per sq ft (localities) | Housing.com, Property Rates in Gurgaon, pages 1 to 4, read 30 Nov 2026 | 2026, no exact date on the page; used only where Square Yards has no figure for that locality |
| Waterlogging spots | GMDA list via The Tribune (25 and 28 Jul 2026), MCG and GMDA via The Tribune (11 Jul 2026), IANS via The Tribune (11 Aug 2024) | as dated |
| Metro stations | Wikipedia lists for Rapid Metro Gurgaon and the Yellow Line | read Nov 2026 |
| Circle (collector) rates | District Gurugram collector rate lists, one PDF per tehsil (Gurugram, Badshahpur, Wazirabad, Sohna, Manesar, Kadipur, Harsaru), on gurugram.gov.in | FY 2026-27, in force from 1 Apr 2026; read 7 Dec 2026 |

Full names and links are in `data/gurugram-data.json` under `sources`, and on screen under "All sources".

## Read this before relying on a number

- **Prices are asking prices**, from listing portals, not registered sale prices. Real deals often close below them.
- **Corridor fallback.** Where a sector has no figure of its own, it shows its corridor's average (for example "Golf Course Extension") and the tile carries a dashed ring. Of 128 tiles, 95 have their own price, 29 show a corridor average and 4 have no price at all. 23 have their own rent and 57 their own 1-year change; the rest show the corridor figure.
- **Circle rate comparison.** The "vs Circle Rate" lens compares the asking price per sq ft with the collector rate for group housing flats (₹ per sq ft) in that sector's tehsil row. Where a sector sits in more than one row, the card lists every value and the premium uses the highest. Tehsil-wide catch-all rows are not used (Sohna town is the one exception), so 30 tiles show no flat circle rate. 75 tiles have both their own asking price and a flat circle rate. Residential plot rates (₹ per sq yd) appear on the card as context only. The circle rate is the floor for stamp duty, not a valuation, and the lists do not say whether flat rates are on carpet or super area.
- **Schools and commute times are empty on purpose.** No public, sector-level source was found, so those tiles are grey rather than guessed.
- **Waterlogging is "named in a report", not a flood model.** A tile that no report names is not proven dry.
- Housing.com figures were used only for localities listed once across pages 1 to 4 whose average sat inside the listed range.
- This is a demo, not financial advice. The figures are quoted with attribution; check the portals' terms before using them commercially.
