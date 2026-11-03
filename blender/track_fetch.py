#!/usr/bin/env python3
"""
Fetches what track_data.py needs for each circuit on the calendar and writes
blender/tracks/config.json.

    python3 blender/track_fetch.py            # every track
    python3 blender/track_fetch.py monaco     # just these

For each track it saves to blender/out/tracks/cache/<slug>/:
- multiviewer.json: corner numbers and positions (api.multiviewer.app), in F1's
  own track frame;
- openf1_lap.json and openf1_location.json: the fastest qualifying lap (with all
  three sector times) and where the car was during it (api.openf1.org). Used to
  place the two sector boundaries, and privately to check the elevation.
Rounds already run use this season's qualifying; the rest use last season's.
"""

import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, "out", "tracks", "cache")
CONFIG = os.path.join(HERE, "tracks", "config.json")
AS_OF = "2026-11-02"
UA = {"User-Agent": "lights-out track builder (non-commercial F1 explainer)"}

# slug: (F1 circuit key, outline id in f1-circuits.geojson, official length m, race date, terrain dataset)
# Terrain: EU-DEM in Europe, USGS NED (bare earth, 10 m) in the US, ASTER for circuits built after
# SRTM's 2000 survey, SRTM elsewhere.
TRACKS = {
    "australia": (10, "au-1953", 5278, "2026-03-08", "srtm30m"),
    "china": (49, "cn-2004", 5451, "2026-03-15", "aster30m"),
    "japan": (46, "jp-1962", 5807, "2026-03-29", "srtm30m"),
    "miami": (151, "us-2022", 5412, "2026-05-03", "ned10m"),
    "canada": (23, "ca-1978", 4361, "2026-05-24", "srtm30m"),
    "monaco": (22, "mc-1929", 3337, "2026-06-07", "eudem25m"),
    "barcelona": (15, "es-1991", 4657, "2026-06-14", "eudem25m"),
    "austria": (19, "at-1969", 4326, "2026-06-28", "eudem25m"),
    "great-britain": (2, "gb-1948", 5891, "2026-07-05", "eudem25m"),
    "belgium": (7, "be-1925", 7004, "2026-07-19", "eudem25m"),
    "hungary": (4, "hu-1986", 4381, "2026-07-26", "eudem25m"),
    "netherlands": (55, "nl-1948", 4259, "2026-08-23", "eudem25m"),
    "italy": (39, "it-1922", 5793, "2026-09-06", "eudem25m"),
    "spain": (153, "es-2026", 5414, "2026-09-13", "eudem25m"),
    "azerbaijan": (144, "az-2016", 6003, "2026-09-26", "srtm30m"),
    "malaysia": (12, "my-1999", 5543, "2026-10-04", "srtm30m"),
    "singapore": (61, "sg-2008", 4927, "2026-10-11", "srtm30m"),
    "united-states": (9, "us-2012", 5513, "2026-10-25", "ned10m"),
    "mexico": (65, "mx-1962", 4304, "2026-11-01", "srtm30m"),
    "brazil": (14, "br-1940", 4309, "2026-11-08", "srtm30m"),
    "las-vegas": (152, "us-2023", 6201, "2026-11-21", "ned10m"),
    "qatar": (150, "qa-2004", 5419, "2026-11-29", "aster30m"),
    "abu-dhabi": (70, "ae-2009", 5281, "2026-12-06", "aster30m"),
}


def get(url):
    req = urllib.request.Request(url, headers=UA)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code == 429 or e.code >= 500:
                time.sleep(2 * (attempt + 1))
                continue
            raise
        except Exception:
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"failed: {url}")


def openf1(path, **params):
    q = "&".join(f"{k}={urllib.parse.quote(str(v))}" if not k.endswith((">", "<")) else f"{urllib.parse.quote(k[:-1])}{k[-1]}{urllib.parse.quote(str(v))}" for k, v in params.items())
    time.sleep(0.4)  # stay well inside OpenF1's free rate limit
    return get(f"https://api.openf1.org/v1/{path}?{q}")


def fetch(slug):
    key, outline, length, date, dataset = TRACKS[slug]
    cache = os.path.join(CACHE, slug)
    os.makedirs(cache, exist_ok=True)
    year = 2026 if date <= AS_OF else 2025
    entry = {"outline": outline, "lengthM": length, "sectors": "timing", "elevation": dataset}

    # corners: this year's data, or the latest year MultiViewer has
    for y in (year, year - 1, year - 2, 2023):
        mv = get(f"https://api.multiviewer.app/api/v1/circuits/{key}/{y}")
        if mv and mv.get("corners"):
            with open(os.path.join(cache, "multiviewer.json"), "w") as f:
                json.dump(mv, f)
            entry["multiviewer"] = {"key": key, "year": y}
            break
    else:
        print(f"  {slug}: no MultiViewer corners", flush=True)

    # the fastest qualifying lap with all three sector times
    sessions = openf1("sessions", circuit_key=key, year=year, session_name="Qualifying") or []
    if not sessions:
        print(f"  {slug}: no {year} qualifying on OpenF1", flush=True)
        return entry
    s = sessions[-1]["session_key"]
    laps = [l for l in (openf1("laps", session_key=s) or []) if l.get("lap_duration") and all(l.get(f"duration_sector_{i}") for i in (1, 2, 3)) and not l.get("is_pit_out_lap")]
    lap = min(laps, key=lambda l: l["lap_duration"])
    with open(os.path.join(cache, "openf1_lap.json"), "w") as f:
        json.dump(lap, f)
    # a few seconds either side of the lap, in UTC (OpenF1's times are UTC)
    start = dt.datetime.fromisoformat(lap["date_start"].replace("Z", "+00:00"))
    begin_ts = (start - dt.timedelta(seconds=3)).strftime("%Y-%m-%dT%H:%M:%S")
    end_ts = (start + dt.timedelta(seconds=lap["lap_duration"] + 3)).strftime("%Y-%m-%dT%H:%M:%S")
    loc = openf1("location", session_key=s, driver_number=lap["driver_number"], **{"date>": begin_ts, "date<": end_ts}) or []
    with open(os.path.join(cache, "openf1_location.json"), "w") as f:
        json.dump(loc, f)
    entry["timing"] = {"year": year, "session": s, "driver": lap["driver_number"], "lap": round(lap["lap_duration"], 3), "samples": len(loc)}
    print(f"  {slug}: {year} qualifying, car {lap['driver_number']}, {lap['lap_duration']:.3f} s, {len(loc)} position samples, corners {entry.get('multiviewer', {}).get('year')}", flush=True)
    return entry


def main():
    config = {}
    if os.path.exists(CONFIG):
        with open(CONFIG) as f:
            config = json.load(f)
    for slug in sys.argv[1:] or list(TRACKS):
        config[slug] = fetch(slug)
        with open(CONFIG, "w") as f:
            json.dump({"_comment": config.get("_comment", "")} | {k: config[k] for k in TRACKS if k in config}, f, indent=2)
            f.write("\n")


if __name__ == "__main__":
    main()
