"""Writes tests/kundli3d-reference.json from Swiss Ephemeris. A development tool only: the site
never ships or runs Swiss Ephemeris, which has its own licence.

    pip install pyswisseph && python tests/kundli3d-reference.py
"""
import json, os
from datetime import datetime, timedelta, timezone
import swisseph as swe

# Different decades, latitudes and zones. The third is two minutes before midnight and
# the second falls in India's wartime clock (+6:30).
CHARTS = [
    ("Chandrayaan-3 landing", "2023-08-23T12:34:00Z", 12.9716, 77.5946),
    ("Pune, wartime clock", "1943-11-02T00:45:00Z", 18.5196, 73.8553),
    ("Chennai, 23:58", "1968-02-29T18:28:00Z", 13.0878, 80.2785),
    ("London, summer time", "1985-06-21T03:15:00Z", 51.5085, -0.1257),
    ("Sydney", "2004-12-31T20:05:00Z", -33.8678, 151.2073),
]
BODIES = {"Sun": swe.SUN, "Moon": swe.MOON, "Mars": swe.MARS, "Mercury": swe.MERCURY, "Jupiter": swe.JUPITER,
          "Venus": swe.VENUS, "Saturn": swe.SATURN, "Rahu": swe.MEAN_NODE}
LORDS = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"]
YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17]
swe.set_sid_mode(swe.SIDM_LAHIRI)
FLAGS = swe.FLG_MOSEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED


def julian(d):
    return swe.julday(d.year, d.month, d.day, d.hour + d.minute / 60 + d.second / 3600)


def positions(d):
    out = {}
    for name, body in BODIES.items():
        p = swe.calc_ut(julian(d), body, FLAGS)[0]
        out[name] = {"lon": round(p[0], 6), "lat": round(p[1], 6) if name != "Rahu" else 0, "retrograde": p[3] < 0}
    out["Ketu"] = {"lon": round((out["Rahu"]["lon"] + 180) % 360, 6), "lat": 0, "retrograde": True}
    return out


charts = []
for name, utc, lat, lon in CHARTS:
    d = datetime.fromisoformat(utc.replace("Z", "+00:00")).astimezone(timezone.utc)
    now = positions(d)
    asc = swe.houses_ex(julian(d), lat, lon, b"W", swe.FLG_SIDEREAL)[1][0]
    pos = now["Moon"]["lon"] / (40 / 3)
    first = int(pos)
    t = d - timedelta(days=(pos - first) * YEARS[first % 9] * 365.25)
    dasha = []
    for i in range(9):
        lord = (first + i) % 9
        dasha.append({"lord": LORDS[lord], "start": t.isoformat()})
        t += timedelta(days=YEARS[lord] * 365.25)
    later = d + timedelta(days=16000)
    # The horizon check: the Sun's true height and compass direction, with no refraction.
    sun = swe.calc_ut(julian(d), swe.SUN, swe.FLG_MOSEPH)[0]
    az, alt, _ = swe.azalt(julian(d), swe.ECL2HOR, (lon, lat, 0), 0, 0, sun[:3])
    charts.append({"name": name, "utc": utc, "lat": lat, "lon": lon, "ascendant": round(asc, 6), "planets": now, "dasha": dasha,
                   "sun": {"azimuth": round((az + 180) % 360, 5), "altitude": round(alt, 5)},
                   "later": {"utc": later.isoformat(), "planets": positions(later)}})
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "kundli3d-reference.json")
json.dump({"source": f"Swiss Ephemeris {swe.version}, Lahiri, mean node", "charts": charts}, open(path, "w"), indent=1)
