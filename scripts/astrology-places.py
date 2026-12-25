"""Builds the birthplace search files from GeoNames data (CC BY 4.0, https://www.geonames.org).

  pip download geonamescache==3.0.2 --no-deps   # cities1000.json, countries.json
  npm pack cities.json@1.1.67                   # admin1.json (region names)
  python3 scripts/astrology-places.py cities1000.json countries.json admin1.json OUT_DIR

One small file per first two letters, so the browser fetches only what it needs and the
birthplace a visitor types is never sent to a server as text.
"""
import json, os, re, sys, unicodedata
from collections import defaultdict

cities, countries, admin1, out = sys.argv[1:5]
cities = list(json.load(open(cities)).values())
countries = {k: v["name"] for k, v in json.load(open(countries)).items()}
regions = {r["code"]: r["name"] for r in json.load(open(admin1))}

def plain(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()

def key(s):
    k = plain(s).replace(" ", "")[:2]
    return k if len(k) == 2 and k.isalpha() else None

zones, shards = [], defaultdict(list)
index = {}
for c in sorted(cities, key=lambda c: -c["population"]):
    z = index.setdefault(c["timezone"], len(index))
    row = [c["name"], regions.get(f'{c["countrycode"]}.{c["admin1code"]}', ""), countries.get(c["countrycode"], c["countrycode"]),
           round(c["latitude"], 3), round(c["longitude"], 3), z]
    k = key(c["name"])
    if k: shards[k].append(row)
    if c["population"] >= 100000:  # older and alternative names, such as Bombay for Mumbai
        seen = {plain(c["name"])}
        for a in c["alternatenames"]:
            if not re.fullmatch(r"[A-Z][a-z]{3,}(?: [A-Z][a-z]{3,})?", a) or not key(a): continue
            if any(plain(a).startswith(s) for s in seen): continue
            seen.add(plain(a)); shards[key(a)].append(row + [a])
os.makedirs(out, exist_ok=True)
for k, rows in shards.items():
    json.dump(rows, open(f"{out}/{k}.json", "w"), ensure_ascii=False, separators=(",", ":"))
json.dump(list(index), open(f"{out}/zones.json", "w"), separators=(",", ":"))
print(len(shards), "files,", sum(map(len, shards.values())), "names")
