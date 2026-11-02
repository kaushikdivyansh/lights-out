"""
Renders the scroll frames for Chapter 05 (The car): the car coming apart and
back together along the ten story steps in src/lib/car-parts.ts, plus two short
clips of the wings switching to Straight Mode.

    Blender -b --factory-startup --python blender/render_frames.py -- \
        --out public/car/frames --samples 48 --size 1200

Steps are FRAMES_PER_STEP frames apart, so step i is frame i * FRAMES_PER_STEP.
Each frame is laid over the page background of each theme and written as an
opaque WebP in two sizes: lg (desktop) and sm (phones), so frames/<theme>/<size>/.
Opaque frames are a fraction of the size of transparent ones, and lossy alpha
bands the soft shadows. The web player maps scroll position to a frame number.

Pass --only 0,10,20 to render just those frames, --clips-only for the wing clips,
--resume to pick up an interrupted run, or --hero for the wide home-page hero.
"""

import argparse
import math
import os
import subprocess
import sys

import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_car as B  # noqa: E402

FRAMES_PER_STEP = 10
CLIP_FRAMES = 8
SMALL_SIZE = 640

# The page background in each theme (globals.css --bg, converted to sRGB).
BACKGROUNDS = {"light": "f9fafb", "dark": "090a0c"}

# Where each part ends up with the car fully apart, in metres. Parts listed in
# SIDEWAYS move outwards, so their Y is flipped for the right-hand side.
OFFSETS = {
    "frontWing": (0.95, 0, 0.1),
    "nose": (0.6, 0, 0.55),
    "cell": (0, 0, 0.7),
    "powerUnit": (-0.35, 0, 1.0),
    "engineCover": (-0.3, 0, 1.75),
    "sidepods": (0, 0.55, 0.45),
    "floor": (0, 0, 0),
    "rearWing": (-1.0, 0, 0.5),
    "wheels": (0, 0.85, 0),
    "brakes": (0, 0.5, 0),
}
SIDEWAYS = {"sidepods", "wheels", "brakes"}

# Straight Mode: how far each moving flap turns about its leading edge (degrees).
FLAP_TRAVEL = {"fw_flap1": -14, "fw_flap2": -26, "rw_flap": -18}

# How see-through a part is while another is in focus.
GHOST = 0.9

# One entry per step in src/lib/car-parts.ts, in the same order. Camera and
# target are in the build frame (X forward, Y left, Z up).
STEPS = [
    dict(id="intro", explode=0, focus=[], cam=(5.7, -5.4, 1.95), target=(0.1, 0, 0.4)),
    dict(id="apart", explode=1, focus=[], cam=(6.9, -7.4, 4.3), target=(-0.2, 0, 0.95)),
    dict(id="front-wing", explode=1, focus=["frontWing", "nose"], cam=(6.0, -2.9, 1.5), target=(3.3, 0, 0.45)),
    dict(id="cell", explode=1, focus=["cell"], cam=(3.4, -3.9, 2.7), target=(0.5, 0, 1.15)),
    dict(id="power-unit", explode=1, focus=["powerUnit"], cam=(-0.5, -3.0, 2.9), target=(-1.2, 0, 1.3)),
    dict(id="sidepods", explode=1, focus=["sidepods"], cam=(1.5, -5.2, 2.3), target=(-0.5, -0.75, 0.85)),
    dict(id="floor", explode=1, focus=["floor"], cam=(3.6, -4.4, 2.2), target=(-0.3, 0, 0.1)),
    dict(id="rear-wing", explode=1, focus=["rearWing"], cam=(-5.9, -2.8, 1.9), target=(-3.25, 0, 1.0)),
    dict(id="wheels", explode=1, focus=["wheels", "brakes"], cam=(3.7, -3.9, 1.05), target=(1.45, -1.45, 0.38), brakes=1),
    dict(id="together", explode=0, focus=[], cam=(-5.6, -5.4, 1.95), target=(0.1, 0, 0.4)),
]
CLIPS = {"front-wing": 2, "rear-wing": 7}

# The home page hero: the assembled car in a wide frame (--hero).
HERO = dict(cam=(7.9, -5.6, 1.55), target=(0.05, 0, 0.45), size=(2400, 1000))


def smooth(t):
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def ghosting(step, part):
    return 0.0 if not step["focus"] or part in step["focus"] else 1.0


def add_ghosting_and_glow():
    """
    Every material gets a see-through mix driven by its object's "dim" property,
    so unfocused parts can fade back. The brake discs glow by their "glow".
    """
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        nt = m.node_tree
        out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
        if not out or not out.inputs["Surface"].links:
            continue
        surface = out.inputs["Surface"].links[0].from_socket
        dim = nt.nodes.new("ShaderNodeAttribute")
        dim.attribute_type = "OBJECT"
        dim.attribute_name = "dim"
        keep = nt.nodes.new("ShaderNodeMath")
        keep.operation = "MULTIPLY_ADD"
        keep.inputs[1].default_value = -GHOST
        keep.inputs[2].default_value = 1.0
        nt.links.new(dim.outputs["Fac"], keep.inputs[0])
        clear = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(keep.outputs[0], mix.inputs["Fac"])
        nt.links.new(clear.outputs[0], mix.inputs[1])
        nt.links.new(surface, mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])

    m = bpy.data.materials["brake_disc"]
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Emission Color"].default_value = (1.0, 0.32, 0.04, 1)
    glow = nt.nodes.new("ShaderNodeAttribute")
    glow.attribute_type = "OBJECT"
    glow.attribute_name = "glow"
    strength = nt.nodes.new("ShaderNodeMath")
    strength.operation = "MULTIPLY"
    strength.inputs[1].default_value = 14.0
    nt.links.new(glow.outputs["Fac"], strength.inputs[0])
    nt.links.new(strength.outputs[0], bsdf.inputs["Emission Strength"])


def collect_parts():
    """Every object with a part tag, its rest position and which side it is on."""
    bpy.context.view_layer.update()
    parts = []
    for o in bpy.context.scene.objects:
        part = o.get("part")
        if not part:
            continue
        corners = [o.matrix_world @ Vector(c) for c in o.bound_box]
        side = 1 if sum(c.y for c in corners) / 8 >= 0 else -1
        o["dim"] = 0.0
        o["glow"] = 0.0
        parts.append((o, part, o.location.copy(), side))
    return parts


def pose(parts, state):
    for o, part, rest, side in parts:
        off = Vector(OFFSETS[part]) * state["explode"]
        if part in SIDEWAYS:
            off.y *= side
        loc = rest + off
        if "pivot" in o:
            name = o.name.rsplit("_", 1)[0] if o.name.startswith("fw_") else o.name
            angle = math.radians(FLAP_TRAVEL[name] * state["aero"])
            p, axis = Vector(o["pivot"]), Vector(o["axis"])
            o.matrix_basis = Matrix.Translation(loc + p) @ Matrix.Rotation(angle, 4, axis) @ Matrix.Translation(-p)
        else:
            o.location = loc
        dim = state["dim"].get(part, 0.0)
        if o.name.startswith("drum_"):
            # see into the drums while the brakes glow
            dim = max(dim, 0.8 * state["brakes"])
        o["dim"] = dim
        # faded parts stop casting shadows, or they leave dark blots on the ground
        o.visible_shadow = dim < 0.5
        if o.name.startswith("brake_") and not o.name.startswith("brake_scoop"):
            o["glow"] = state["brakes"]
        o.update_tag()


def state_at(frame):
    i = min(frame // FRAMES_PER_STEP, len(STEPS) - 1)
    t = smooth((frame % FRAMES_PER_STEP) / FRAMES_PER_STEP) if i < len(STEPS) - 1 else 0.0
    a, b = STEPS[i], STEPS[min(i + 1, len(STEPS) - 1)]
    return dict(
        explode=lerp(a["explode"], b["explode"], t),
        aero=0.0,
        brakes=lerp(a.get("brakes", 0), b.get("brakes", 0), t),
        dim={p: lerp(ghosting(a, p), ghosting(b, p), t) for p in OFFSETS},
        cam=Vector(a["cam"]).lerp(Vector(b["cam"]), t),
        target=Vector(a["target"]).lerp(Vector(b["target"]), t),
    )


def make_camera():
    cam = bpy.data.cameras.new("frames_camera")
    cam.lens = 50
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = 8
    o = bpy.data.objects.new("frames_camera", cam)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o


def aim(cam, loc, target):
    cam.location = loc
    d = target - loc
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    cam.data.dof.focus_distance = d.length


def render(path_png):
    bpy.context.scene.render.filepath = path_png
    bpy.ops.render.render(write_still=True)


def encode(png, out_dir, name, small_width=SMALL_SIZE):
    r = bpy.context.scene.render
    for theme, bg in BACKGROUNDS.items():
        flat = png.replace(".png", f"_{theme}.png")
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", f"color=c=0x{bg}:s={r.resolution_x}x{r.resolution_y}", "-i", png,
             "-filter_complex", "[0][1]overlay=shortest=1:format=auto,format=rgb24", "-frames:v", "1", flat],
            check=True,
        )
        for label, q, resize in (("lg", 80, None), ("sm", 74, small_width)):
            d = os.path.join(out_dir, theme, label)
            os.makedirs(d, exist_ok=True)
            args = ["cwebp", "-quiet", "-m", "6", "-q", str(q), "-sharp_yuv"]
            if resize:
                args += ["-resize", str(resize), "0"]
            subprocess.run(args + [flat, "-o", os.path.join(d, name + ".webp")], check=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(HERE, "..", "public", "car", "frames"))
    ap.add_argument("--work", default=os.path.join(HERE, "out", "frames"))
    ap.add_argument("--samples", type=int, default=48)
    ap.add_argument("--size", type=int, default=1200)
    ap.add_argument("--only", default="")
    ap.add_argument("--clips-only", action="store_true")
    ap.add_argument("--no-clips", action="store_true")
    ap.add_argument("--resume", action="store_true", help="skip frames already written in every set")
    ap.add_argument("--hero", action="store_true", help="render only the wide home-page hero")
    ap.add_argument("--hero-out", default=os.path.join(HERE, "..", "public", "car", "hero"))
    args = ap.parse_args(argv)

    B.reset_scene()
    B.build_car()
    B.build_studio(os.path.join(HERE, "assets", "studio_small_09_2k.hdr"))
    B.configure_render(args.samples, 1.0)
    scene = bpy.context.scene
    scene.render.resolution_x = scene.render.resolution_y = args.size
    add_ghosting_and_glow()
    parts = collect_parts()
    cam = make_camera()
    os.makedirs(args.work, exist_ok=True)
    out = os.path.abspath(args.out)

    if args.hero:
        scene.render.resolution_x, scene.render.resolution_y = HERO["size"]
        pose(parts, state_at(0))
        aim(cam, Vector(HERO["cam"]), Vector(HERO["target"]))
        png = os.path.join(args.work, "hero.png")
        render(png)
        encode(png, os.path.abspath(args.hero_out), "hero", small_width=HERO["size"][0] // 2)
        print("DONE hero", flush=True)
        return

    total = (len(STEPS) - 1) * FRAMES_PER_STEP + 1

    def done(name):
        return args.resume and all(os.path.exists(os.path.join(out, t, size, name + ".webp")) for t in BACKGROUNDS for size in ("lg", "sm"))

    frames = [int(f) for f in args.only.split(",") if f] or list(range(total))
    if not args.clips_only:
        for f in frames:
            if done(f"f{f:03d}"):
                continue
            st = state_at(f)
            pose(parts, st)
            aim(cam, st["cam"], st["target"])
            png = os.path.join(args.work, f"f{f:03d}.png")
            render(png)
            encode(png, out, f"f{f:03d}")
            print("FRAME", f, "of", total, flush=True)

    if not args.no_clips and not args.only:
        for clip, step in CLIPS.items():
            for k in range(CLIP_FRAMES):
                if done(f"{clip}-{k}"):
                    continue
                st = state_at(step * FRAMES_PER_STEP)
                st["aero"] = smooth(k / (CLIP_FRAMES - 1))
                pose(parts, st)
                aim(cam, st["cam"], st["target"])
                png = os.path.join(args.work, f"{clip}-{k}.png")
                render(png)
                encode(png, out, f"{clip}-{k}")
                print("CLIP", clip, k, flush=True)
    print("DONE", out)


main()
