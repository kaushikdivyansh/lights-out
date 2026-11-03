"""
Exports a circuit as a 3D model for the page to turn in the browser: the same
clean model render_track.py draws, with the studio's light baked into it, so it
looks like the still image from any angle without lighting it live.

    Blender -b --factory-startup --python blender/export_track_glb.py -- belgium
    Blender -b --factory-startup --python blender/export_track_glb.py -- --all

Writes, for the page:
- public/tracks/3d/<slug>.glb: the model, its colours (light included) per face
  corner, Draco-compressed; no normals or materials needed;
- public/tracks/3d/<slug>-shadow.webp: the soft shadow the model casts on the
  ground, seen from straight above, for a plane under the model;
- public/tracks/3d/<slug>.json: where each corner number and the start line sit
  on the model, where the shadow plane goes, and points along the track for the
  page to frame the camera on, as render_track.py does, all in the model's own
  (glTF, y-up) frame.
"""

import json
import os
import subprocess
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_car as B  # noqa: E402
import render_track as R  # noqa: E402

OUT = os.path.join(HERE, "..", "public", "tracks", "3d")
EXPOSURE = -1.4  # the stills' exposure, baked in so the model matches them
SHADOW_PX = 400  # a soft shadow needs little detail
SHADOW_MARGIN = 1.5  # model units around the track: the softest shadow reaches about this far
TOLERANCE = 0.0015  # how far, in model units (a third of a pixel at desktop size), a simplified edge may stray
LONGEST = 16  # steps (32 m) at most between kept cross-sections, so baked shading never stretches far


def gltf(v):
    """Blender's z-up to glTF's y-up."""
    return [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]


def simplify(o, data):
    """
    Drops the track's cross-sections that lie in line with their neighbours, keeping every
    sector boundary. The faces either side of a dropped one merge into one longer quad, so
    the ribbon stays a ribbon: merging whole flat areas into n-gons instead (a limited
    dissolve) let the triangulation span the inside of tight corners on level tracks.
    """
    n = len(data["points"])
    co = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", co)
    co = co.reshape(4, n, 3)  # build_model makes the left top edge, right top edge, then their feet
    edges = co[:2]
    s1, s2 = data["sectors"]
    sector = np.digitize(np.arange(n) * data["step"], [s1, s2])
    keep = [0]
    while keep[-1] < n:
        a = keep[-1]
        b = a + 1
        # stretch as far as the edges stay within TOLERANCE of a straight run, up to a sector change
        while b < n and b - a < LONGEST and sector[b] == sector[a]:
            c = b + 1
            end = edges[:, c % n]
            t = (np.arange(a + 1, c) - a) / (c - a)
            line = edges[:, a, None] + (end - edges[:, a])[:, None] * t[None, :, None]
            if np.abs(edges[:, a + 1 : c] - line).max() > TOLERANCE:
                break
            b = c
        keep.append(b)
    drop = sorted(set(range(n)) - {k % n for k in keep})
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    v = bm.verts
    across = []
    for i in drop:
        for a, b in ((i, n + i), (2 * n + i, i), (n + i, 3 * n + i)):
            across.append(bm.edges.get((v[a], v[b])))
    bmesh.ops.dissolve_edges(bm, edges=across, use_verts=True)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    print("SIMPLIFIED", o.name, n, "->", n - len(drop), flush=True)


def bake(objects, samples, data):
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.bake.target = "VERTEX_COLORS"
    for o in objects:
        # bake in the frame the camera sees the model in, then keep that frame in the file
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
        if o.name == "track":
            simplify(o, data)
        else:
            bm = bmesh.new()
            bm.from_mesh(o.data)
            bmesh.ops.triangulate(bm, faces=bm.faces)
            bm.to_mesh(o.data)
            bm.free()
        attr = o.data.color_attributes.new("baked", "FLOAT_COLOR", "CORNER")
        o.data.color_attributes.active_color = attr
        for x in bpy.context.view_layer.objects:
            x.select_set(False)
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type="COMBINED")
        # the stills go through the "Standard" view at EXPOSURE: apply the exposure here, and the
        # browser's sRGB output does the rest
        c = np.empty(len(attr.data) * 4, np.float32)
        attr.data.foreach_get("color", c)
        c = c.reshape(-1, 4)
        c[:, :3] = np.clip(c[:, :3] * 2**EXPOSURE, 0, 1)
        c[:, 3] = 1
        attr.data.foreach_set("color", c.ravel())


def fade_edges(png):
    """Fades the shadow out towards the image's edges, so the plane it lies on never shows its outline."""
    img = bpy.data.images.load(png)
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    ramp = SHADOW_PX * 0.08
    x, y = np.arange(w), np.arange(h)
    edge = np.minimum(np.minimum(x, w - 1 - x)[None, :], np.minimum(y, h - 1 - y)[:, None])
    t = np.clip(edge / ramp, 0, 1)
    px[..., 3] *= t * t * (3 - 2 * t)
    img.pixels.foreach_set(px.ravel())
    img.filepath_raw = png
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def shadow(objects, slug):
    """The shadow on the ground alone, from straight above: the model hidden from the camera but still casting."""
    xs = [v.co.x for o in objects for v in o.data.vertices]
    ys = [v.co.y for o in objects for v in o.data.vertices]
    margin = SHADOW_MARGIN
    x0, x1, y0, y1 = min(xs) - margin, max(xs) + margin, min(ys) - margin, max(ys) + margin
    for o in objects:
        o.visible_camera = False
    scene = bpy.context.scene
    cam = bpy.data.cameras.new("top")
    cam.type = "ORTHO"
    cam.ortho_scale = max(x1 - x0, y1 - y0)
    o = bpy.data.objects.new("top", cam)
    o.location = ((x0 + x1) / 2, (y0 + y1) / 2, 20)
    B.link(o)
    scene.camera = o
    # enough samples, and denoised, that the faint edges of the shadow come out smooth
    scene.cycles.samples = 256
    scene.cycles.use_denoising = True
    w, h = (SHADOW_PX, round(SHADOW_PX * (y1 - y0) / (x1 - x0))) if x1 - x0 >= y1 - y0 else (round(SHADOW_PX * (x1 - x0) / (y1 - y0)), SHADOW_PX)
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.resolution_percentage = 100
    # the ortho square covers the longer side: fit the shorter one exactly
    cam.sensor_fit = "AUTO"
    png = os.path.join(HERE, "out", "tracks", f"{slug}-shadow.png")
    scene.render.filepath = png
    bpy.ops.render.render(write_still=True)
    for ob in objects:
        ob.visible_camera = True
    fade_edges(png)
    # lossless alpha: lossy alpha bands the faint, wide shadow into flat grey patches
    subprocess.run(["cwebp", "-quiet", "-q", "60", "-alpha_q", "100", png, "-o", os.path.join(OUT, f"{slug}-shadow.webp")], check=True)
    # corners of the plane, in glTF: x across, z = -y
    return {"x": [round(x0, 4), round(x1, 4)], "z": [round(-y1, 4), round(-y0, 4)]}


def export(slug, samples):
    with open(os.path.join(HERE, "tracks", "data", f"{slug}.json")) as f:
        data = json.load(f)
    B.reset_scene()
    B.build_studio(os.path.join(HERE, "assets", "studio_small_09_2k.hdr"))
    B.configure_render(samples, 1.0)
    scene = bpy.context.scene
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    model = R.build_model(data)
    pts = R.frame_camera(model, data["mapRotationDeg"])
    objects = [bpy.data.objects[n] for n in ("track", "start_line")]
    bake(objects, samples, data)
    os.makedirs(OUT, exist_ok=True)
    plane = shadow(objects, slug)

    for x in bpy.context.view_layer.objects:
        x.select_set(x in objects)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, f"{slug}.glb"), export_format="GLB", use_selection=True, export_normals=False,
        export_texcoords=False, export_materials="NONE", export_vertex_color="ACTIVE", export_yup=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=10,
        export_draco_position_quantization=14, export_draco_color_quantization=10,
    )

    step, n = data["step"], len(pts)
    lift = Vector((0, 0, 0.01))

    def at(s):
        return gltf(pts[round(s / step) % n] + lift)

    anchors = {
        "corners": [] if data["qa"].get("cornersDetected") else [{"n": c["n"], "p": at(c["s"])} for c in data["corners"] if not c["letter"]],
        "start": at(0),
        "shadow": plane,
        # every 10 m along the track, for framing: render_track.py frames the same points
        "fit": [gltf(p) for p in pts[:: round(10 / step)]],
    }
    with open(os.path.join(OUT, f"{slug}.json"), "w") as f:
        json.dump(anchors, f, separators=(",", ":"))
    print("EXPORTED", slug, flush=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    samples = 256
    slugs = [a for a in argv if not a.startswith("--")]
    if "--all" in argv:
        slugs = sorted(f[:-5] for f in os.listdir(os.path.join(HERE, "tracks", "data")) if f.endswith(".json"))
    for slug in slugs:
        export(slug, samples)


if __name__ == "__main__":
    main()
