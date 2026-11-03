"""
Renders a circuit for the tracks chapter: a clean model of the track, coloured
by sector, standing on walls that show its real ups and downs.

    Blender -b --factory-startup --python blender/render_track.py -- belgium
    Blender -b --factory-startup --python blender/render_track.py -- --all

Reads blender/tracks/data/<slug>.json (made by track_data.py) and writes:
- public/tracks/<theme>/<size>/<slug>.webp, one opaque image per theme and size,
  laid over each theme's card background like the tyres;
- src/lib/track-labels.json, where each corner number and sector sits in the
  picture, so the page can draw them as crisp HTML labels.

The model is to scale in plan, except the track is drawn wider than life (true
width is invisible at this size) and heights are exaggerated by HEIGHT_X, the
same for every track so they compare fairly.
"""

import argparse
import json
import math
import os
import subprocess
import sys

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_car as B  # noqa: E402

MODEL_SIZE = 6.0  # the track's longest side, in scene metres, so the car's studio lights it well
WIDTH = 0.016  # track width as a share of MODEL_SIZE
HEIGHT_X = 2.0  # vertical exaggeration
PLINTH = 0.03  # how far the lowest point of the track stands off the ground
SIZE = (1600, 1000)
SMALL = 800
ELEVATION = math.radians(52)  # camera angle above the ground: high enough that the track top reads

# --surface in globals.css as sRGB, so the renders' edges don't show on the cards.
BACKGROUNDS = {"light": "ffffff", "dark": "121315"}

# Sector colours, as on F1's timing graphics.
SECTORS = ["#e3242b", "#2b6fe0", "#f0b400"]
LIGHT_GAIN = 2.1  # how much brighter the studio makes a lit top face, measured off the renders


def srgb_to_linear(hex_):
    c = [int(hex_[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c)


def materials():
    # matte, with little sheen: the overhead softbox would otherwise wash the colours out to pastel
    # The studio lifts the lit top of the track about LIGHT_GAIN times, which took the yellow's green channel past
    # full and turned amber to lemon. Painted that much darker, the top shows the colour the page keys it with.
    sector = [
        B.principled(f"sector{i + 1}", tuple(c / LIGHT_GAIN for c in srgb_to_linear(h)), rough=0.9, spec=0.12)
        for i, h in enumerate(SECTORS)
    ]
    wall = B.principled("wall", srgb_to_linear("#8e9198"), rough=0.75)
    white = B.principled("line_white", (0.85, 0.85, 0.85), rough=0.5)
    black = B.principled("line_black", (0.01, 0.01, 0.012), rough=0.5)
    return sector, wall, white, black


def local_width(data, default):
    """
    The ribbon's width at each point, in metres: `default`, narrowed only where it
    would run into another part of the track (60% of the gap to any part more than
    150 m away along the lap) or fold over on the inside of a tight corner (1.6 times
    the radius), eased in and out over about 60 m. A crossover bridge doesn't count
    as a near miss.
    """
    import numpy as np

    p = np.array([q[:2] for q in data["points"]])
    n, step, length = len(p), data["step"], data["lengthM"]
    s = np.arange(n) * step
    every = 3  # check every 6 m, then carry the result back to every point
    ps, ss = p[::every], s[::every]
    d = np.hypot(ps[:, None, 0] - ps[None, :, 0], ps[:, None, 1] - ps[None, :, 1])
    along = np.abs(ss[:, None] - ss[None, :])
    along = np.minimum(along, length - along)
    near_miss = along > 150
    for c in data.get("qa", {}).get("crossings", []):
        def close_to(x):
            gap = np.abs(ss - x)
            return np.minimum(gap, length - gap) < 80

        a, b = close_to(c["overS"]), close_to(c["underS"])
        near_miss &= ~((a[:, None] & b[None, :]) | (b[:, None] & a[None, :]))
    gap = np.where(near_miss, d, np.inf).min(axis=1)
    gap = np.repeat(gap, every)[:n]
    # radius from the heading change over 20 m
    w = round(10 / step)
    v = np.roll(p, -w, 0) - np.roll(p, w, 0)
    h = np.arctan2(v[:, 1], v[:, 0])
    turn = np.abs((np.roll(h, -w) - np.roll(h, w) + np.pi) % (2 * np.pi) - np.pi) / (4 * w * step)
    radius = 1 / np.maximum(turn, 1e-6)
    width = np.minimum(default, np.minimum(0.6 * gap, 1.6 * radius))
    # ease: take the narrowest within 30 m either side, then smooth it
    span = round(30 / step)
    narrowest = np.min([np.roll(width, k) for k in range(-span, span + 1)], axis=0)
    kernel = np.ones(2 * span + 1) / (2 * span + 1)
    padded = np.concatenate([narrowest[-span:], narrowest, narrowest[:span]])
    return np.convolve(padded, kernel, mode="valid")[:n]


def build_model(data):
    pts = [Vector(p) for p in data["points"]]
    n = len(pts)
    # to model units: centre, scale the longest side to MODEL_SIZE, lift the lowest point to PLINTH
    xs, ys, zs = [p.x for p in pts], [p.y for p in pts], [p.z for p in pts]
    extent = max(max(xs) - min(xs), max(ys) - min(ys))
    k = MODEL_SIZE / extent
    cx, cy, z0 = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2, min(zs)
    model = [Vector(((p.x - cx) * k, (p.y - cy) * k, PLINTH + (p.z - z0) * k * HEIGHT_X)) for p in pts]
    halves = [w * k / 2 for w in local_width(data, WIDTH * MODEL_SIZE / k)]

    def normal(i):
        d = model[(i + 1) % n] - model[i - 1]
        return Vector((-d.y, d.x, 0)).normalized()

    left = [model[i] + normal(i) * halves[i] for i in range(n)]
    right = [model[i] - normal(i) * halves[i] for i in range(n)]

    sector_mats, wall_mat, white, black = materials()
    step = data["step"]
    s1, s2 = data["sectors"]

    def sector_of(i):
        s = i * step
        return 0 if s < s1 else 1 if s < s2 else 2

    # the top: one quad per step, in its sector's colour
    bm = bmesh.new()
    lv = [bm.verts.new(p) for p in left]
    rv = [bm.verts.new(p) for p in right]
    gl = [bm.verts.new((p.x, p.y, 0)) for p in left]
    gr = [bm.verts.new((p.x, p.y, 0)) for p in right]
    faces = []
    for i in range(n):
        j = (i + 1) % n
        top = bm.faces.new((lv[i], rv[i], rv[j], lv[j]))
        top.material_index = sector_of(i)
        # walls down to the ground on both sides, so the height reads
        wl = bm.faces.new((gl[i], lv[i], lv[j], gl[j]))
        wr = bm.faces.new((rv[i], gr[i], gr[j], rv[j]))
        wl.material_index = wr.material_index = 3
        faces += [top, wl, wr]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("track")
    bm.to_mesh(me)
    bm.free()
    for m in (*sector_mats, wall_mat):
        me.materials.append(m)
    obj = bpy.data.objects.new("track", me)
    B.link(obj)

    # the start/finish line: a chequered band across the track, just above it
    bm = bmesh.new()
    p, nrm = model[0], normal(0)
    half = halves[0]
    d = (model[1] - model[-1]).normalized()
    cols, rows, cell = 6, 3, 2 * half / 6
    for r in range(rows):
        for c in range(cols):
            a = p - nrm * half + nrm * (c * cell) + d * (r * cell) + Vector((0, 0, 0.002))
            f = bm.faces.new([bm.verts.new(a + o) for o in (Vector(), nrm * cell, nrm * cell + d * cell, d * cell)])
            f.material_index = (r + c) % 2
    me = bpy.data.meshes.new("start_line")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(white)
    me.materials.append(black)
    B.link(bpy.data.objects.new("start_line", me))

    return model


def frame_camera(model, rotation_deg):
    """An orthographic camera looking down at ELEVATION, with the track turned to F1's map orientation."""
    rot = Matrix.Rotation(math.radians(rotation_deg), 4, "Z")
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name != "ground":
            o.matrix_world = rot @ o.matrix_world
    pts = [rot @ p for p in model]
    # camera axes: looking north and down
    up = Vector((0, math.sin(ELEVATION), math.cos(ELEVATION)))
    right = Vector((1, 0, 0))
    us = [p.dot(right) for p in pts]
    vs = [p.dot(up) for p in pts]
    cu, cv = (max(us) + min(us)) / 2, (max(vs) + min(vs)) / 2
    w, h = max(us) - min(us), max(vs) - min(vs)
    aspect = SIZE[0] / SIZE[1]
    cam = bpy.data.cameras.new("camera")
    cam.type = "ORTHO"
    cam.ortho_scale = max(w, h * aspect) * 1.12
    o = bpy.data.objects.new("camera", cam)
    B.link(o)
    forward = Vector((0, math.cos(ELEVATION), -math.sin(ELEVATION)))
    o.location = right * cu + up * cv - forward * 30
    o.rotation_euler = forward.to_track_quat("-Z", "Y").to_euler()
    cam.clip_end = 100
    bpy.context.scene.camera = o
    return pts


def labels(data, pts):
    """Where each corner and sector sits in the picture, as a share of width and height from the top left."""
    # without a render, nothing has moved the camera into place yet: update first, or the
    # projection uses where it was before frame_camera set it
    bpy.context.view_layer.update()
    scene, cam = bpy.context.scene, bpy.context.scene.camera
    step, n = data["step"], len(pts)

    def at(s):
        p = pts[round(s / step) % n] + Vector((0, 0, 0.01))
        v = world_to_camera_view(scene, cam, p)
        return {"x": round(v.x, 4), "y": round(1 - v.y, 4)}

    s1, s2 = data["sectors"]
    ends = [0, s1, s2, data["lengthM"]]
    return {
        # the numbered corners only: F1's own counts leave out lettered sub-corners like 1A. None
        # where we only guessed them from the track's shape: wrong turn numbers are worse than none.
        "corners": [] if data["qa"].get("cornersDetected") else [{"n": c["n"], **at(c["s"])} for c in data["corners"] if not c["letter"]],
        "sectors": [{"n": i + 1, **at((ends[i] + ends[i + 1]) / 2)} for i in range(3)],
        "start": at(0),
        # for the page's key and facts: each sector's length, and how far the track climbs (0 if drawn level)
        "sectorM": [round(ends[i + 1] - ends[i]) for i in range(3)],
        "climbM": round(data["elevationSpanM"]),
    }


def encode(png, slug):
    out = os.path.join(HERE, "..", "public", "tracks")
    for theme, bg in BACKGROUNDS.items():
        flat = png.replace(".png", f"_{theme}.png")
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", f"color=c=0x{bg}:s={SIZE[0]}x{SIZE[1]}", "-i", png,
             "-filter_complex", "[0][1]overlay=shortest=1:format=auto,format=rgb24", "-frames:v", "1", flat],
            check=True,
        )
        for size, width in (("lg", SIZE[0]), ("sm", SMALL)):
            d = os.path.join(out, theme, size)
            os.makedirs(d, exist_ok=True)
            subprocess.run(["cwebp", "-quiet", "-m", "6", "-q", "84", "-sharp_yuv", "-resize", str(width), "0", flat, "-o", os.path.join(d, slug + ".webp")], check=True)


def render(slug, samples, labels_only=False):
    with open(os.path.join(HERE, "tracks", "data", f"{slug}.json")) as f:
        data = json.load(f)
    B.reset_scene()
    B.build_studio(os.path.join(HERE, "assets", "studio_small_09_2k.hdr"))
    B.configure_render(samples, 1.0)
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = SIZE
    # "Standard" keeps the sector colours as true as F1's graphics; AgX, right for the
    # photoreal car, pulls strong red and yellow towards salmon and tan. The studio is lit
    # for the car, so the exposure comes down to keep the colours from clipping.
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = -1.4
    model = build_model(data)
    pts = frame_camera(model, data["mapRotationDeg"])
    work = os.path.join(HERE, "out", "tracks")
    os.makedirs(work, exist_ok=True)
    if not labels_only:
        png = os.path.join(work, f"{slug}.png")
        scene.render.filepath = png
        bpy.ops.render.render(write_still=True)
        encode(png, slug)
    return labels(data, pts)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("slugs", nargs="*")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--samples", type=int, default=96)
    ap.add_argument("--labels-only", action="store_true", help="only rewrite src/lib/track-labels.json (no rendering)")
    args = ap.parse_args(argv)
    data_dir = os.path.join(HERE, "tracks", "data")
    slugs = sorted(f[:-5] for f in os.listdir(data_dir) if f.endswith(".json")) if args.all else args.slugs

    labels_path = os.path.join(HERE, "..", "src", "lib", "track-labels.json")
    all_labels = {}
    if os.path.exists(labels_path):
        with open(labels_path) as f:
            all_labels = json.load(f)
    for slug in slugs:
        all_labels[slug] = render(slug, args.samples, args.labels_only)
        with open(labels_path, "w") as f:
            json.dump(dict(sorted(all_labels.items())), f, indent=1)
            f.write("\n")
        print("TRACK", slug, flush=True)
    print("DONE", flush=True)


if __name__ == "__main__":  # run by Blender; export_track_glb.py imports the pieces
    main()
