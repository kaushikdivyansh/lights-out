#!/usr/bin/env python3
"""
Prepares a circuit for rendering: its centreline in metres, running in the
direction the cars drive and starting at the timing line, with elevation, the
two sector boundaries and the numbered corners.

    python3 blender/track_data.py belgium      # one track (a slug in tracks/config.json)
    python3 blender/track_data.py --all

Writes blender/tracks/data/<slug>.json, which render_track.py reads. Standard
library only, so it runs with any Python 3.

Sources, per track (see tracks/config.json):
- The centreline: bacinger/f1-circuits (MIT), tracks/source/f1-circuits.geojson.
  A hand-digitised line, so it's smoothed, resampled and scaled to the official
  lap length.
- Corner numbers and the timing line: the circuit data MultiViewer publishes
  (api.multiviewer.app), which is in F1's own track frame. Its outline is fitted
  onto ours (a 2D similarity: rotation, scale, shift) to carry corners across.
- Sectors: the lengths printed on the FIA circuit map where we have one;
  otherwise where a real lap's sector times fall (OpenF1 lap and location data,
  in the same F1 frame).
- Elevation: a terrain model sampled along the track through OpenTopoData,
  cleaned of trees and buildings (lowest of the centre and both edges, then a
  rolling median and a smooth).
Raw downloads are cached in blender/out/tracks/cache/<slug>/.
"""

import cmath
import datetime as dt
import json
import math
import os
import statistics
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
TRACKS = os.path.join(HERE, "tracks")
CACHE = os.path.join(HERE, "out", "tracks", "cache")
STEP = 2.0  # metres between output points
EARTH_R = 6371008.8
EDGE = 8.0  # metres either side of the centreline sampled for elevation
ELEV_STEP = 10.0  # metres between elevation stations
BRIDGE_CLEARANCE = 8.0  # metres between the two levels where a track crosses itself
BRIDGE_RAMP = 180.0  # metres either side of a crossing over which a bridge rises
UA = {"User-Agent": "lights-out track builder (non-commercial F1 explainer)"}


# ---------------------------------------------------------------- geometry


def project(ring):
    """Lon/lat to metres east/north of the circuit's middle (fine over a few km)."""
    lon0 = statistics.fmean(p[0] for p in ring)
    lat0 = statistics.fmean(p[1] for p in ring)
    k = EARTH_R * math.pi / 180
    kx = k * math.cos(math.radians(lat0))
    return [complex((lon - lon0) * kx, (lat - lat0) * k) for lon, lat in ring], (lon0, lat0, kx, k)


def unproject(z, origin):
    lon0, lat0, kx, k = origin
    return lon0 + z.real / kx, lat0 + z.imag / k


def perimeter(pts):
    return sum(abs(pts[i] - pts[i - 1]) for i in range(len(pts)))


def catmull_rom(pts, spacing=1.0):
    """A closed centripetal Catmull-Rom spline through the points: smooth, no overshoot."""
    n = len(pts)
    out = []
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        t0 = 0.0
        t1 = t0 + max(abs(p1 - p0), 1e-6) ** 0.5
        t2 = t1 + max(abs(p2 - p1), 1e-6) ** 0.5
        t3 = t2 + max(abs(p3 - p2), 1e-6) ** 0.5
        steps = max(1, int(abs(p2 - p1) / spacing))
        for j in range(steps):
            t = t1 + (t2 - t1) * j / steps
            a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
            b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
            out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    return out


def resample(pts, count):
    """count points evenly spaced along the closed line, starting at pts[0]."""
    seg = [abs(pts[(i + 1) % len(pts)] - pts[i]) for i in range(len(pts))]
    total = sum(seg)
    out, i, run = [], 0, 0.0
    for k in range(count):
        target = total * k / count
        while run + seg[i] < target:
            run += seg[i]
            i += 1
        f = (target - run) / seg[i] if seg[i] else 0
        out.append(pts[i] + (pts[(i + 1) % len(pts)] - pts[i]) * f)
    return out


def smooth_closed(vals, half):
    """Moving average over 2*half+1 neighbours, wrapping round the lap."""
    n = len(vals)
    return [sum(vals[(i + j) % n] for j in range(-half, half + 1)) / (2 * half + 1) for i in range(n)]


def fit_similarity(src, dst):
    """Least-squares a, b with dst ≈ a·src + b (a complex: rotation and scale)."""
    sm, dm = sum(src) / len(src), sum(dst) / len(dst)
    num = sum((d - dm) * (s - sm).conjugate() for s, d in zip(src, dst))
    den = sum(abs(s - sm) ** 2 for s in src)
    a = num / den
    b = dm - a * sm
    rms = math.sqrt(sum(abs(a * s + b - d) ** 2 for s, d in zip(src, dst)) / len(src))
    return a, b, rms


def long_side_across(pts):
    """Degrees to turn the track so its longest axis runs across the picture (when F1 gives no map rotation)."""
    c = sum(pts) / len(pts)
    # principal axis from the second moment: arg of sum((p-c)^2) is twice its angle
    m = sum((p - c) ** 2 for p in pts)
    return -math.degrees(cmath.phase(m)) / 2


def detect_corners(lap, count):
    """
    The `count` tightest bends, numbered in driving order. For circuits with no
    published corner positions: curvature from the heading change over 20 m,
    peaks at least 40 m apart, the strongest kept.
    """
    n = len(lap)
    w = round(10 / STEP)
    heading = [cmath.phase(lap[(i + w) % n] - lap[i - w]) for i in range(n)]
    curv = []
    for i in range(n):
        d = heading[(i + w) % n] - heading[i - w]
        d = (d + math.pi) % (2 * math.pi) - math.pi
        curv.append(abs(d) / (4 * w * STEP))
    curv = smooth_closed(curv, w)
    peaks = [i for i in range(n) if curv[i] > 1 / 600 and curv[i] == max(curv[(i + j) % n] for j in range(-w * 2, w * 2 + 1))]
    gap = round(40 / STEP)
    kept = []
    for i in sorted(peaks, key=lambda i: -curv[i]):
        if all(min(abs(i - j), n - abs(i - j)) >= gap for j in kept):
            kept.append(i)
        if len(kept) == count:
            break
    return [{"n": k + 1, "letter": "", "s": round(i * STEP, 1)} for k, i in enumerate(sorted(kept))]


def self_crossings(lap):
    """Index pairs where the closed line crosses itself (checked on a 10 m version, then refined)."""
    step = round(10 / STEP)
    idx = list(range(0, len(lap), step))
    pts = [lap[i] for i in idx]
    m = len(pts)

    def cross(a, b, c, d):
        def orient(p, q, r):
            return ((q - p).conjugate() * (r - p)).imag
        return orient(a, b, c) * orient(a, b, d) < 0 and orient(c, d, a) * orient(c, d, b) < 0

    found = []
    for i in range(m):
        for j in range(i + 3, m):
            if j == m - 1 and i == 0:
                continue
            if cross(pts[i], pts[(i + 1) % m], pts[j], pts[(j + 1) % m]):
                found.append((idx[i], idx[j]))
    return found


def nearest(ring, p):
    return min(range(len(ring)), key=lambda i: abs(ring[i] - p))


# ---------------------------------------------------------------- data


def fetch_json(url, path):
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        data = json.load(r)
    with open(path, "w") as f:
        json.dump(data, f)
    return data


def elevations(points, dataset, cache_path):
    """Elevation at each (lon, lat), 100 per request and one request a second (OpenTopoData's limits)."""
    if os.path.exists(cache_path):
        with open(cache_path) as f:
            cached = json.load(f)
        if cached.get("points") == [[round(a, 6), round(b, 6)] for a, b in points]:
            return cached["elevations"]
    out = []
    for i in range(0, len(points), 100):
        locs = "|".join(f"{lat:.6f},{lon:.6f}" for lon, lat in points[i : i + 100])
        req = urllib.request.Request(f"https://api.opentopodata.org/v1/{dataset}?locations={locs}", headers=UA)
        for attempt in range(5):
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    res = json.load(r)
                break
            except Exception as e:  # rate limit or a hiccup: wait and try again
                print("  elevation retry", attempt + 1, e, flush=True)
                time.sleep(3 * (attempt + 1))
        else:
            raise RuntimeError("OpenTopoData kept failing")
        out += [r["elevation"] for r in res["results"]]
        time.sleep(1.1)
    with open(cache_path, "w") as f:
        json.dump({"dataset": dataset, "points": [[round(a, 6), round(b, 6)] for a, b in points], "elevations": out}, f)
    return out


def parse_time(s):
    return dt.datetime.fromisoformat(s.replace("Z", "+00:00"))


def position_at(locations, when):
    """F1-frame position (metres) at a moment, interpolated between location samples."""
    times = [parse_time(p["date"]) for p in locations]
    for i in range(1, len(times)):
        if times[i] >= when:
            f = (when - times[i - 1]) / (times[i] - times[i - 1])
            a, b = locations[i - 1], locations[i]
            return complex(a["x"] + (b["x"] - a["x"]) * f, a["y"] + (b["y"] - a["y"]) * f) * 0.1
    raise ValueError("time outside the location data")


# ---------------------------------------------------------------- build


def build(slug, cfg):
    cache = os.path.join(CACHE, slug)
    os.makedirs(cache, exist_ok=True)
    with open(os.path.join(TRACKS, "source", "f1-circuits.geojson")) as f:
        feature = next(x for x in json.load(f)["features"] if x["properties"]["id"] == cfg["outline"])
    ring = feature["geometry"]["coordinates"]
    if ring[0] == ring[-1]:
        ring = ring[:-1]
    raw, origin = project(ring)

    # smooth through the digitised points, then scale to the official length
    dense = catmull_rom(raw, 1.0)
    scale = cfg["lengthM"] / perimeter(dense)
    centre = sum(dense) / len(dense)
    dense = [centre + (p - centre) * scale for p in dense]

    # a real qualifying lap, in F1's frame: places the sectors, and stands in for MultiViewer where it has no data
    lapinfo = locs = None
    if os.path.exists(os.path.join(cache, "openf1_lap.json")):
        with open(os.path.join(cache, "openf1_lap.json")) as f:
            lapinfo = json.load(f)
        with open(os.path.join(cache, "openf1_location.json")) as f:
            locs = json.load(f)
        t0 = parse_time(lapinfo["date_start"])
        t_end = t0 + dt.timedelta(seconds=lapinfo["lap_duration"])

    # fit F1's outline of the track (MultiViewer's, or else the lap's own path) onto ours, trying both
    # directions and every starting point
    mv = None
    if cfg.get("multiviewer"):
        mv = fetch_json(f"https://api.multiviewer.app/api/v1/circuits/{cfg['multiviewer']['key']}/{cfg['multiviewer']['year']}", os.path.join(cache, "multiviewer.json"))
        ref_pts = [complex(x, y) * 0.1 for x, y in zip(mv["x"], mv["y"])]
    else:
        ref_pts = [complex(p["x"], p["y"]) * 0.1 for p in locs if t0 <= parse_time(p["date"]) <= t_end]
    N = 400
    ours_n, ref_n = resample(dense, N), resample(ref_pts, N)
    best = None
    for direction in (1, -1):
        cand = ours_n if direction == 1 else ours_n[::-1]
        for k in range(N):
            a, b, rms = fit_similarity(ref_n, cand[k:] + cand[:k])
            if best is None or rms < best[2]:
                best = (a, b, rms, direction)
    a, b, fit_rms, direction = best
    to_ours = lambda p: a * p + b  # noqa: E731
    if direction == -1:
        dense = dense[::-1]  # run the way the cars drive

    # 2 m spacing, then find the timing line: from the corners' distances along the lap where we
    # have them, otherwise where the qualifying lap began
    lap = resample(dense, round(cfg["lengthM"] / STEP))
    n = len(lap)
    qa = {"fitRmsM": round(fit_rms, 1), "fitScale": round(abs(a), 4)}
    if mv:
        k_len = cfg["lengthM"] / perimeter(ref_pts)
        corner_idx = [nearest(lap, to_ours(complex(c["trackPosition"]["x"], c["trackPosition"]["y"]) * 0.1)) for c in mv["corners"]]
        starts = [((i * STEP - c["length"] * 0.1 * k_len) % cfg["lengthM"]) for i, c in zip(corner_idx, mv["corners"])]
        # circular median: unwrap around the first estimate
        ref = starts[0]
        unwrapped = sorted(((s - ref + cfg["lengthM"] / 2) % cfg["lengthM"]) - cfg["lengthM"] / 2 for s in starts)
        s0 = (ref + statistics.median(unwrapped)) % cfg["lengthM"]
        qa["startSpreadM"] = round(max(unwrapped) - min(unwrapped), 1)
    else:
        s0 = nearest(lap, to_ours(position_at(locs, t0))) * STEP
    i0 = round(s0 / STEP) % n
    lap = lap[i0:] + lap[:i0]
    s_of = lambda p: nearest(lap, p) * STEP  # noqa: E731

    if mv:
        corners = [{"n": c["number"], "letter": c.get("letter") or "", "s": round(s_of(to_ours(complex(c["trackPosition"]["x"], c["trackPosition"]["y"]) * 0.1)), 1)} for c in mv["corners"]]
    else:
        corners = detect_corners(lap, cfg["corners"])
        qa["cornersDetected"] = True

    # sectors
    if cfg["sectors"] == "timing":
        t1 = t0 + dt.timedelta(seconds=lapinfo["duration_sector_1"])
        t2 = t1 + dt.timedelta(seconds=lapinfo["duration_sector_2"])
        sectors = [round(s_of(to_ours(position_at(locs, t))), 1) for t in (t1, t2)]
        start_check = s_of(to_ours(position_at(locs, t0)))
        qa["lapStartOffsetM"] = round(start_check if start_check < cfg["lengthM"] / 2 else start_check - cfg["lengthM"], 1)
        sector_source = f"a {cfg['timing']['year']} qualifying lap's sector times (OpenF1)"
    else:
        s1, s2, s3 = cfg["sectors"]
        k = cfg["lengthM"] / (s1 + s2 + s3)
        sectors = [round(s1 * k, 1), round((s1 + s2) * k, 1)]
        sector_source = "the FIA circuit map"

    # Where a real lap was (s along our line) and the height F1 measured there. Only ever a private
    # check on our terrain profile, and to tell which way round a crossover goes; never drawn.
    pairs = [(s_of(to_ours(complex(p["x"], p["y"]) * 0.1)), p["z"] * 0.1) for p in locs] if locs else []

    if cfg["elevation"] == "flat":
        # level to within a few metres (checked against the lap above), so drawn level rather than
        # with the terrain model's trees and buildings as hills
        z2 = [0.0] * n
    else:
        # lowest of the centre and both edges every 10 m, then cleaned
        stations = resample(lap, round(cfg["lengthM"] / ELEV_STEP))
        pts = []
        for i, p in enumerate(stations):
            d = stations[(i + 1) % len(stations)] - stations[i - 1]
            nrm = (d / abs(d)) * 1j
            for off in (0, EDGE, -EDGE):
                pts.append(unproject(p + nrm * off, origin))
        elev = elevations(pts, cfg["elevation"], os.path.join(cache, f"elevation_{cfg['elevation']}.json"))
        m = len(stations)
        raw_z = []
        for i in range(m):
            trio = [e for e in elev[3 * i : 3 * i + 3] if e is not None]
            raw_z.append(min(trio) if trio else None)
        for i in range(m):  # fill any gaps from the nearest station with a value
            if raw_z[i] is None:
                raw_z[i] = next(raw_z[(i + j) % m] for j in range(1, m) if raw_z[(i + j) % m] is not None)
        med = [statistics.median(raw_z[(i + j) % m] for j in range(-4, 5)) for i in range(m)]
        z = smooth_closed(smooth_closed(med, 3), 3)
        # carry the 10 m profile onto the 2 m points
        z2 = []
        for i in range(n):
            f = i * STEP / ELEV_STEP
            j = int(f) % m
            z2.append(z[j] + (z[(j + 1) % m] - z[j]) * (f - int(f)))

    # Where the track crosses itself (Suzuka's figure of eight), a terrain model puts both levels at
    # ground height. Lift the bridge, the pass F1's lap shows higher, so they clear by BRIDGE_CLEARANCE.
    crossings = []
    for i, j in self_crossings(lap):
        def f1_height(k):
            near = [h for s, h in pairs if abs(((s - k * STEP + cfg["lengthM"] / 2) % cfg["lengthM"]) - cfg["lengthM"] / 2) < 30]
            return statistics.fmean(near) if near else z2[k]

        over, under = (i, j) if f1_height(i) > f1_height(j) else (j, i)
        lift = max(0.0, BRIDGE_CLEARANCE - (z2[over] - z2[under]))
        span = round(BRIDGE_RAMP / STEP)
        for k in range(-span, span + 1):
            z2[(over + k) % n] += lift * 0.5 * (1 + math.cos(math.pi * k / span))
        crossings.append({"overS": over * STEP, "underS": under * STEP, "liftM": round(lift, 1)})
    if crossings:
        qa["crossings"] = crossings

    # check the profile against the height F1 measures on a real lap, where we have one
    if pairs:
        ours = [z2[round(s / STEP) % n] for s, _ in pairs]
        off = statistics.fmean(f1 - o for (_, f1), o in zip(pairs, ours))
        qa["zRmsVsF1M"] = round(math.sqrt(statistics.fmean((f1 - o - off) ** 2 for (_, f1), o in zip(pairs, ours))), 1)
        qa["zSpanF1M"] = round(max(f1 for _, f1 in pairs) - min(f1 for _, f1 in pairs), 1)

    out = {
        "slug": slug,
        "lengthM": cfg["lengthM"],
        "step": STEP,
        "points": [[round(p.real, 2), round(p.imag, 2), round(h, 2)] for p, h in zip(lap, z2)],
        "sectors": sectors,
        "corners": corners,
        "elevationSpanM": round(max(z2) - min(z2), 1),
        # turn the track by this to face the way F1's own maps show it (MultiViewer's map
        # rotation, less the turn between F1's frame and ours)
        "mapRotationDeg": round(((mv.get("rotation") or 0) - math.degrees(cmath.phase(a))) if mv else long_side_across(lap), 2),
        "sources": {
            "centreline": f"bacinger/f1-circuits ({cfg['outline']}), MIT",
            "corners": f"MultiViewer circuit data ({mv.get('year')})" if mv else "the tightest bends, numbered in order (no official positions published)",
            "sectors": sector_source,
            "elevation": f"OpenTopoData {cfg['elevation']}",
        },
        "qa": qa,
    }
    with open(os.path.join(TRACKS, "data", f"{slug}.json"), "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(slug, json.dumps({k: out[k] for k in ("sectors", "elevationSpanM", "qa")}), "corners", [(c["n"], c["s"]) for c in corners], flush=True)


def main():
    with open(os.path.join(TRACKS, "config.json")) as f:
        config = {k: v for k, v in json.load(f).items() if not k.startswith("_")}
    slugs = list(config) if sys.argv[1:] == ["--all"] else sys.argv[1:]
    for slug in slugs:
        build(slug, config[slug])


if __name__ == "__main__":
    main()
