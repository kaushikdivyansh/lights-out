"""
Renders the tyres for the tyres chapter (/tyres): the same wheel as on the car, in
every compound colour, plus the grooved intermediate and wet.

    Blender -b --factory-startup --python blender/render_tyres.py -- \
        --out public/tyres --samples 96

Each tyre is laid over the card background of each theme (the figures sit on
--surface, not the page) and written as an opaque WebP: tyres/<theme>/<name>.webp.
"""

import argparse
import math
import os
import subprocess
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_car as B  # noqa: E402
import spec_2026 as S  # noqa: E402

SIZE = 600  # rendered square; encoded at OUT_SIZE
OUT_SIZE = 480

# --surface in globals.css, converted to sRGB: the cards these tyres sit on.
BACKGROUNDS = {"light": "ffffff", "dark": "121315"}

# The compound chequer colours. "plain" is a compound not chosen for that weekend.
TYRES = {
    "soft": dict(chequer=(0.78, 0.03, 0.03), tread=None),
    "medium": dict(chequer=(0.85, 0.6, 0.04), tread=None),
    "hard": dict(chequer=(0.86, 0.86, 0.86), tread=None),
    "plain": dict(chequer=(0.035, 0.035, 0.038), tread=None),
    "inter": dict(chequer=(0.08, 0.55, 0.2), tread="inter"),
    "wet": dict(chequer=(0.05, 0.25, 0.82), tread="wet"),
}

# Tread grooves: chevrons that point the way the tyre rolls, cut into the rubber.
# pitch is the gap between grooves round the tyre, sweep how far they slant
# outwards, width their share of each pitch; depth is exaggerated a little so
# the difference between the two tyres reads at a glance.
TREADS = {
    "inter": dict(pitch=0.07, sweep=0.9, width=0.22, depth=0.004, rings=()),
    "wet": dict(pitch=0.055, sweep=0.55, width=0.34, depth=0.007, rings=(0.055,)),
}

CAMERA = dict(loc=(1.7, 1.55, 0.78), target=(0.0, 0.0, 0.34), lens=96)


def grooved_rubber(name, tread, w_tyre, r_tyre):
    """Tyre rubber with real grooves: shader displacement on a finely subdivided tyre."""
    t = TREADS[tread]
    m = B.rubber(name)
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links

    def op(kind, a=None, b=None):
        n = nodes.new("ShaderNodeMath")
        n.operation = kind
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                links.new(v, n.inputs[i])
        return n.outputs[0]

    tc = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tc.outputs["Object"], sep.inputs[0])
    x, y, z = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]
    across = op("ABSOLUTE", y)
    # distance round the tyre, and the chevron phase
    around = op("MULTIPLY", op("ARCTAN2", x, z), r_tyre)
    phase = op("FRACT", op("DIVIDE", op("ADD", around, op("MULTIPLY", across, t["sweep"])), t["pitch"]))
    groove = op("LESS_THAN", phase, t["width"])
    for ring in t["rings"]:  # grooves running round the tyre
        groove = op("MAXIMUM", groove, op("LESS_THAN", op("ABSOLUTE", op("SUBTRACT", across, ring)), 0.007))
    # only on the tread: inside the shoulders, at full radius
    radius = op("SQRT", op("ADD", op("MULTIPLY", x, x), op("MULTIPLY", z, z)))
    on_tread = op("MULTIPLY", op("LESS_THAN", across, w_tyre / 2 - 0.035), op("GREATER_THAN", radius, r_tyre - 0.015))
    cut = op("MULTIPLY", groove, on_tread)

    disp = nodes.new("ShaderNodeDisplacement")
    disp.inputs["Midlevel"].default_value = 0.0
    disp.inputs["Scale"].default_value = -t["depth"]
    links.new(cut, disp.inputs["Height"])
    links.new(disp.outputs["Displacement"], nodes["Material Output"].inputs["Displacement"])
    m.displacement_method = "BOTH"
    return m


def wheel_materials(chequer_rgb, tread, w_tyre, r_tyre, key):
    return {
        "rubber": grooved_rubber(f"rubber_{key}", tread, w_tyre, r_tyre) if tread else B.rubber(f"rubber_{key}"),
        "stripe": B.chequer(f"chequer_{key}", chequer_rgb),
        "sidewall": B.principled(f"sidewall_{key}", (0.75, 0.75, 0.75), rough=0.6, spec=0.3),
        "rim_lip": B.principled(f"rim_lip_{key}", (0.42, 0.42, 0.44), rough=0.22, metal=1.0),
        "rim": B.principled(f"rim_{key}", (0.05, 0.05, 0.055), rough=0.32, metal=0.9),
        "spoke": B.principled(f"spoke_{key}", (0.07, 0.07, 0.075), rough=0.3, metal=0.9),
        "disc_cover": B.carbon(f"disc_{key}"),
        "nut": B.principled(f"nut_{key}", (0.12, 0.12, 0.13), rough=0.3, metal=1.0),
        "axle": B.principled(f"axle_{key}", (0.62, 0.6, 0.58), rough=0.22, metal=1.0),
        "nut_ring": B.principled(f"nut_ring_{key}", (0.6, 0.02, 0.03), rough=0.28, metal=0.7),
    }


def build_tyre(key, spec):
    """One front wheel standing on the ground, outer face towards +Y."""
    w, r = S.TYRE_W_FRONT, S.TYRE_R_FRONT
    M = wheel_materials(spec["chequer"], spec["tread"], w, r, key)
    before = set(bpy.data.objects)
    B.wheel_assembly(key, (0.0, 0.0, r), 1, w, r, M, part="tyre")
    # a dark drum face behind the spokes, so the open centre isn't see-through
    face = w / 2 - 0.012
    B.lathe(f"drum_{key}", [(0.0, face - 0.08), (0.2, face - 0.08), (0.2, -w / 2)], steps=64, part="tyre", material=B.carbon(f"drum_{key}")).location = (0, 0, r)
    if spec["tread"]:
        # enough mesh for the grooves: a finer lathe isn't needed, subdivision does it
        tyre = bpy.data.objects[f"tyre_{key}"]
        sub = tyre.modifiers["subsurf"]
        sub.levels = sub.render_levels = 4
    return [o for o in bpy.data.objects if o not in before]


def make_camera():
    cam = bpy.data.cameras.new("tyre_camera")
    cam.lens = CAMERA["lens"]
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = 8
    o = bpy.data.objects.new("tyre_camera", cam)
    bpy.context.scene.collection.objects.link(o)
    loc, target = Vector(CAMERA["loc"]), Vector(CAMERA["target"])
    o.location = loc
    o.rotation_euler = (target - loc).to_track_quat("-Z", "Y").to_euler()
    cam.dof.focus_distance = (target - loc).length
    bpy.context.scene.camera = o


def encode(png, out_dir, name):
    for theme, bg in BACKGROUNDS.items():
        flat = png.replace(".png", f"_{theme}.png")
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", f"color=c=0x{bg}:s={SIZE}x{SIZE}", "-i", png,
             "-filter_complex", "[0][1]overlay=shortest=1:format=auto,format=rgb24", "-frames:v", "1", flat],
            check=True,
        )
        d = os.path.join(out_dir, theme)
        os.makedirs(d, exist_ok=True)
        subprocess.run(["cwebp", "-quiet", "-m", "6", "-q", "82", "-sharp_yuv", "-resize", str(OUT_SIZE), "0", flat, "-o", os.path.join(d, name + ".webp")], check=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(HERE, "..", "public", "tyres"))
    ap.add_argument("--work", default=os.path.join(HERE, "out", "tyres"))
    ap.add_argument("--samples", type=int, default=96)
    ap.add_argument("--only", default="")
    args = ap.parse_args(argv)

    B.reset_scene()
    B.build_studio(os.path.join(HERE, "assets", "studio_small_09_2k.hdr"))
    B.configure_render(args.samples, 1.0)
    scene = bpy.context.scene
    scene.render.resolution_x = scene.render.resolution_y = SIZE
    # a touch darker than the car renders, so the rubber reads black, not grey, at small sizes
    scene.view_settings.exposure = -0.45
    make_camera()
    os.makedirs(args.work, exist_ok=True)

    names = [n for n in args.only.split(",") if n] or list(TYRES)
    for key in names:
        objs = build_tyre(key, TYRES[key])
        png = os.path.join(args.work, f"{key}.png")
        scene.render.filepath = png
        bpy.ops.render.render(write_still=True)
        encode(png, os.path.abspath(args.out), key)
        for o in objs:
            bpy.data.objects.remove(o, do_unlink=True)
        print("TYRE", key, flush=True)
    print("DONE", flush=True)


main()
