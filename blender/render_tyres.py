"""
Renders the tyres for the tyres chapter (/tyres): the same wheel as on the car, in
every compound colour, plus the grooved intermediate and wet.

    Blender -b --factory-startup --python blender/render_tyres.py -- \
        --out public/tyres --samples 96

Each tyre is written once, as a WebP with a transparent background and its soft
ground shadow kept in the alpha: tyres/<name>.webp. It sits on any card in either
theme, so there is no square of a different colour behind it.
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
OUT_SIZE = 320  # shown at most 144px wide, so 2x screens still get enough

# How far the tyre sinks into the ground under its own weight, so it sits on a flat patch, not a point.
SQUASH = 0.007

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

CAMERA = dict(loc=(1.7, 1.55, 0.78), target=(0.0, 0.0, 0.32), lens=86)


def _math(nodes, links, kind, a=None, b=None):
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


def tyre_rubber(name, w_tyre, r_tyre):
    """
    Rubber as it looks on a tyre: the tread matte and scuffed in fine streaks running round the
    tyre, the sidewall a smoother satin black, both with the soft sheen that makes rubber read as
    rubber rather than plastic. Kept faint: the studio's big softbox turns any more into a grey haze.
    """
    m = B.principled(name, (0.01, 0.01, 0.011), rough=0.6, spec=0.35)
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links
    op = lambda kind, a=None, b=None: _math(nodes, links, kind, a, b)  # noqa: E731
    b = nodes["Principled BSDF"]
    b.inputs["Sheen Weight"].default_value = 0.06
    b.inputs["Sheen Roughness"].default_value = 0.55
    b.inputs["Sheen Tint"].default_value = (0.35, 0.35, 0.37, 1)

    tc = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tc.outputs["Object"], sep.inputs[0])
    x, y, z = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]
    radius = op("SQRT", op("ADD", op("MULTIPLY", x, x), op("MULTIPLY", z, z)))
    around = op("MULTIPLY", op("ARCTAN2", x, z), r_tyre)
    # 1 on the tread, 0 on the sidewalls, with a soft step over the shoulder
    tread = nodes.new("ShaderNodeMapRange")
    tread.inputs["From Min"].default_value = r_tyre - 0.03
    tread.inputs["From Max"].default_value = r_tyre - 0.008
    links.new(radius, tread.inputs["Value"])
    tread = tread.outputs["Result"]

    # scuffs: noise stretched round the tyre, long and fine
    streak = nodes.new("ShaderNodeCombineXYZ")
    links.new(op("MULTIPLY", around, 9), streak.inputs["X"])
    links.new(op("MULTIPLY", y, 420), streak.inputs["Y"])
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.0
    noise.inputs["Detail"].default_value = 6
    links.new(streak.outputs[0], noise.inputs["Vector"])
    fine = nodes.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 420
    links.new(tc.outputs["Object"], fine.inputs["Vector"])

    # roughness: sidewall 0.5 to 0.62, tread 0.72 to 0.95 along the scuffs
    side_r = nodes.new("ShaderNodeMapRange")
    side_r.inputs["To Min"].default_value = 0.4
    side_r.inputs["To Max"].default_value = 0.5
    links.new(fine.outputs["Fac"], side_r.inputs["Value"])
    tread_r = nodes.new("ShaderNodeMapRange")
    tread_r.inputs["To Min"].default_value = 0.72
    tread_r.inputs["To Max"].default_value = 0.95
    links.new(noise.outputs["Fac"], tread_r.inputs["Value"])
    rough = nodes.new("ShaderNodeMix")
    links.new(tread, rough.inputs["Factor"])
    links.new(side_r.outputs["Result"], rough.inputs["A"])
    links.new(tread_r.outputs["Result"], rough.inputs["B"])
    links.new(rough.outputs["Result"], b.inputs["Roughness"])

    # the tread a shade lighter and dustier where it has been scuffed
    col = nodes.new("ShaderNodeMix")
    col.data_type = "RGBA"
    col.inputs["A"].default_value = (0.009, 0.009, 0.01, 1)
    col.inputs["B"].default_value = (0.022, 0.021, 0.02, 1)
    links.new(op("MULTIPLY", tread, op("POWER", noise.outputs["Fac"], 2.0)), col.inputs["Factor"])
    links.new(col.outputs["Result"], b.inputs["Base Color"])

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    links.new(op("ADD", op("MULTIPLY", noise.outputs["Fac"], tread), op("MULTIPLY", fine.outputs["Fac"], 0.3)), bump.inputs["Height"])
    links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def grooved_rubber(name, tread, w_tyre, r_tyre):
    """Tyre rubber with real grooves: shader displacement on a finely subdivided tyre."""
    t = TREADS[tread]
    m = tyre_rubber(name, w_tyre, r_tyre)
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
        "rubber": grooved_rubber(f"rubber_{key}", tread, w_tyre, r_tyre) if tread else tyre_rubber(f"rubber_{key}", w_tyre, r_tyre),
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
    # moulded rings on the outer sidewall, by the rim and by the shoulder, a little glossier than the rubber
    ring = B.principled(f"mould_{key}", (0.016, 0.016, 0.017), rough=0.38, spec=0.4)
    side_y = w / 2 + 0.0072
    for k, (r0, r1) in enumerate(((0.2415, 0.2445), (0.3045, 0.3075))):
        B.lathe(f"mould_{key}_{k}", [(r0, side_y), (r1, side_y)], steps=144, part="tyre", material=ring).location = (0, 0, r)
    if spec["tread"]:
        # enough mesh for the grooves: a finer lathe isn't needed, subdivision does it
        tyre = bpy.data.objects[f"tyre_{key}"]
        sub = tyre.modifiers["subsurf"]
        sub.levels = sub.render_levels = 4
    objs = [o for o in bpy.data.objects if o not in before]
    # settle into the ground: the shadow catcher hides what sinks below it, leaving a flat contact patch
    for o in objs:
        o.location.z -= SQUASH
    return objs


def light_for_tyres():
    """
    Product-shot light for a black tyre. The car's studio lights it evenly from above, both sides
    and all round (the HDRI), and black rubber reflects a little of all of it, so it read as flat
    grey. Here the surroundings are dimmed, the overhead box and the strips turned down, a key
    comes in from the camera's left, high, and a rim light from behind picks out the shoulder: the
    rubber stays black, with highlights only where a light reflects.
    """
    bpy.context.scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.25
    # the floor only catches the shadow: it isn't seen in reflections or bounced light, where it showed as a
    # light-grey surface that the sidewall mirrored, washing the rubber out
    ground = bpy.data.objects["ground"]
    ground.visible_glossy = False
    ground.visible_diffuse = False
    lights = {o.name: o for o in bpy.data.objects if o.type == "LIGHT"}
    lights["softbox"].data.energy = 520
    lights["strip_left"].data.energy = 120
    lights["strip_right"].data.energy = 90
    lights["kicker"].data.energy = 60

    def area(name, loc, size, size_y, power):
        d = bpy.data.lights.new(name, "AREA")
        d.shape = "RECTANGLE"
        d.size, d.size_y, d.energy = size, size_y, power
        o = bpy.data.objects.new(name, d)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 0.3)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        bpy.context.scene.collection.objects.link(o)

    area("key", (0.9, 2.2, 2.8), 1.6, 1.0, 950)
    area("rim", (-2.0, -1.4, 2.0), 2.4, 0.35, 700)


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


# the soft shadow reaches the edges of the frame: fade it out over this much of the frame's width, so on a
# transparent background it never ends in a hard line
FADE = 0.09


def encode(png, out_dir, name):
    faded = png.replace(".png", "_faded.png")
    f = SIZE * FADE
    t = f"clip(min(min(X,W-1-X),min(Y,H-1-Y))/{f},0,1)"
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-i", png, "-vf",
         f"format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='alpha(X,Y)*{t}*{t}*(3-2*{t})'", "-frames:v", "1", faded],
        check=True,
    )
    # lossy colour, lossless alpha: a lossy alpha bands the soft shadow
    os.makedirs(out_dir, exist_ok=True)
    subprocess.run(
        ["cwebp", "-quiet", "-m", "6", "-q", "84", "-alpha_q", "100", "-sharp_yuv", "-resize", str(OUT_SIZE), "0", faded, "-o", os.path.join(out_dir, name + ".webp")],
        check=True,
    )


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
    scene.view_settings.exposure = -0.35
    # AgX pulls saturated colours toward pastel; Punchy keeps the compound colours and the blacks
    scene.view_settings.look = "AgX - Punchy"
    make_camera()
    light_for_tyres()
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
