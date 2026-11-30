# Gurugram Property Map

A strategy-game style hex map of Gurugram. Each hexagon is a real sector or locality. Buyers can recolour the map by asking price, rent, 1-year price change, metro access and waterlogging reports, open an area card, compare up to three areas, and run a "Find My Area" match on budget and size. Every number on screen links to its source.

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

All read on 30 Nov 2026.

| Data | Source | Date of the figures |
|---|---|---|
| Asking price per sq ft, 1-year change, rent (micromarkets and localities) | Square Yards, Property Rates in Gurgaon and Central Gurgaon pages | Sep 2026 |
| Asking price per sq ft (localities) | Housing.com, Property Rates in Gurgaon, pages 1 to 4 | 2026, no exact date on the page |
| Waterlogging spots | GMDA list via The Tribune (25 and 28 Jul 2026), MCG and GMDA via The Tribune (11 Jul 2026), IANS via The Tribune (11 Aug 2024) | as dated |
| Metro stations | Wikipedia lists for Rapid Metro Gurgaon and the Yellow Line | read Nov 2026 |

Full names and links are in `data/gurugram-data.json` under `sources`, and on screen under "All sources".

## Read this before relying on a number

- **Prices are asking prices**, from listing portals, not registered sale prices. Real deals often close below them.
- **Corridor fallback.** Where a sector has no figure of its own, it shows its corridor's average (for example "Golf Course Extension") and the tile carries a dashed ring. Of 128 tiles, 75 have their own price, 48 show a corridor average and 5 have no price at all.
- **Schools and commute times are empty on purpose.** No public, sector-level source was found, so those tiles are grey rather than guessed.
- **Waterlogging is "named in a report", not a flood model.** A tile that no report names is not proven dry.
- Housing.com figures were used only for localities listed once across pages 1 to 4 whose average sat inside the listed range.
- This is a demo, not financial advice. The figures are quoted with attribution; check the portals' terms before using them commercially.
