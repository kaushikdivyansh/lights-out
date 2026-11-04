"""
Exports the car for the interactive 3D version of /the-car (prototype at
/proto/the-car): the same model as the scroll frames, as a GLB a browser can draw.

    Blender -b --factory-startup --python blender/export_car_glb.py -- --out public/car/3d

Writes, into --out:
  car.glb      the car, one node per part and side (plus the moving flaps), with
               "part", "side", "pivot" and "axis" in each node's extras
  motion.json  the scroll story's poses, offsets and flap travel from render_frames.py
  studio.hdr   the product studio rendered as an environment map, for reflections
  shadow-*.png the ground shadow of the car together and taken apart, seen from above

Cycles-only shading doesn't survive glTF, so before export:
  - each part gets an atlas UV map, and its livery, panel lines, heat tint, tyre
    rubber and ambient occlusion are baked into it, with the rest of the car hidden
    so a part lifted out of the car isn't dark with the car's occlusion;
  - every face gets a second, real-scale UV map ("tile") for textures that repeat:
    the carbon twill (colour, tow relief and fibre direction for anisotropy), the
    clear coat's orange peel and the grain of cast metal and wrinkle paint;
  - each material is rebuilt as a plain Principled shader fed by those images, which
    the exporter writes as glTF PBR with clearcoat, anisotropy and iridescence.
"""

import argparse
import json
import math
import os
import sys
from collections import defaultdict

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_car as B  # noqa: E402
import render_frames as R  # noqa: E402

TILE_M = 16 / B.TOWS_PER_M  # one repeat of the tiling textures: 16 carbon tows, about 73 mm
TILE_PX = 512
PX_PER_M = 360  # atlas texels per metre of surface, before the size cap
ATLAS_MAX = 2048
# parts drawn as one node per side, as render_frames moves them outwards
SIDEWAYS = R.SIDEWAYS

PAINT_LIVERY = {"nose_paint", "cell_paint", "sidepod_paint", "cover_paint", "helmet_paint"}
PANEL_LINES = {"nose_paint", "cell_paint", "sidepod_paint", "cover_paint"}
PAINT_PLAIN = {"paint_white", "paint_red", "gloss_black"}
CARBON = {"carbon_gloss": True, "carbon_satin": False, "carbon_wing": False, "wheel_disc_carbon": True}
GRAIN = {"cast_aluminium", "wrinkle_black"}
BAKED_COLOUR = PAINT_LIVERY | {"exhaust_titanium", "rubber"}


# --------------------------------------------------------------------------
# tiling textures, made directly as pixels
# --------------------------------------------------------------------------


def image(name, pixels, colour):
    """A Blender image from an (h, w, 4) float array, packed so the exporter can write it."""
    h, w = pixels.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    img.pixels.foreach_set(pixels.astype(np.float32).ravel())
    img.pack()
    return img


def periodic_noise(n, octaves, seed, lo=4, hi=None):
    """Smooth noise that repeats exactly across the tile: a sum of sinusoids on whole cycles."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:n, 0:n] / n
    out = np.zeros((n, n))
    hi = hi or lo * 2 ** octaves
    for _ in range(octaves * 24):
        fx, fy = rng.integers(-hi, hi + 1, 2)
        if abs(fx) + abs(fy) < lo:
            continue
        amp = 1 / math.hypot(fx, fy)
        out += amp * np.sin(2 * math.pi * (fx * x + fy * y) + rng.uniform(0, 2 * math.pi))
    out -= out.min()
    return out / out.max()


def normal_from_height(h, strength):
    """Tangent-space normal map (OpenGL convention, as glTF) from a periodic height field."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, -dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return np.dstack([n * 0.5 + 0.5, np.ones_like(h)])


def tile_textures():
    """The repeating detail: carbon twill, orange peel and fine grain, one TILE_M square each."""
    n = TILE_PX
    tows = 16
    y, x = np.mgrid[0:n, 0:n] / n * tows
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - i, y - j
    # 2x2 twill: each tow passes over two and under two, the pattern stepping one tow per row
    warp = ((i + j) % 4) < 2
    across = np.where(warp, fy, fx)  # position across the tow, 0..1
    along = np.where(warp, fx, fy)
    profile = np.sin(np.pi * np.clip(across, 0, 1)) ** 0.6  # a flattened, rounded tow
    rng = np.random.default_rng(7)
    tone = rng.uniform(0.75, 1.15, (tows, tows))[j % tows, i % tows]
    # a tow dips where it goes under the crossing one, at each end of its float
    dip = 1 - 0.35 * np.cos(np.pi * (((along + np.where(warp, i, j)) % 2) / 2)) ** 8
    height = profile * dip
    lum = (0.0045 + 0.012 * profile * tone) * (0.85 + 0.15 * dip)
    colour = np.dstack([lum, lum, lum * 1.08, np.ones_like(lum)])
    # fibre direction for anisotropy: along the tile's U for warp tows, V for weft (glTF: RG = direction, B = strength)
    aniso = np.dstack([np.where(warp, 1.0, 0.5), np.where(warp, 0.5, 1.0), 0.4 + 0.6 * profile, np.ones_like(lum)])

    peel = periodic_noise(n, 3, 11, lo=24)
    grain = 0.6 * periodic_noise(n, 3, 23, lo=60) + 0.4 * periodic_noise(n, 2, 29, lo=12)
    return {
        "carbon_colour": image("tile_carbon_colour", colour, True),
        "carbon_normal": image("tile_carbon_normal", normal_from_height(height, 2.2), False),
        "carbon_aniso": image("tile_carbon_aniso", aniso, False),
        "peel_normal": image("tile_peel_normal", normal_from_height(peel, 0.35), False),
        "grain_normal": image("tile_grain_normal", normal_from_height(grain, 0.9), False),
    }


# --------------------------------------------------------------------------
# preparing the model
# --------------------------------------------------------------------------


def side_of(o):
    corners = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return 1 if sum(c.y for c in corners) / 8 >= 0 else -1


KEPT = {"Object": "obj_co", "Generated": "gen_co"}


def keep_object_coords(me):
    """Store each vertex's object-space and generated (0..1 across its bounding box) coordinates."""
    co = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get("co", co)
    xyz = co.reshape(-1, 3)
    lo, hi = xyz.min(axis=0), xyz.max(axis=0)
    gen = (xyz - lo) / np.maximum(hi - lo, 1e-6)
    for name, values in (("obj_co", co), ("gen_co", gen.astype(np.float32).ravel())):
        me.attributes.new(name, "FLOAT_VECTOR", "POINT").data.foreach_set("vector", values)


def read_kept_object_coords():
    """Point every shader's Object and Generated texture coordinates at the kept originals instead."""
    for m in bpy.data.materials:
        if not m.node_tree:
            continue
        nt = m.node_tree
        for tc in [n for n in nt.nodes if n.type == "TEX_COORD"]:
            for socket, name in KEPT.items():
                out = tc.outputs[socket]
                if not out.links:
                    continue
                attr = nt.nodes.new("ShaderNodeAttribute")
                attr.attribute_type = "GEOMETRY"
                attr.attribute_name = name
                for link in list(out.links):
                    nt.links.new(attr.outputs["Vector"], link.to_socket)


def to_meshes():
    """Every part object as a plain mesh with its modifiers applied and its transform baked in."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    olds = [o for o in bpy.context.scene.objects if o.get("part") and o.type in ("MESH", "CURVE", "FONT") and not o.hide_render]
    made = []
    for o in olds:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        if o.type == "CURVE":
            # a tube swept along a curve can come out inside-out (the oval sections do); Cycles
            # renders either way, but the AO bake would look into the tube and go black
            bm = bmesh.new()
            bm.from_mesh(me)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.to_mesh(me)
            bm.free()
        # the shaders place stripes, panel lines and grain in object space; that space moves
        # once the transform is baked in and parts are joined, so keep each vertex's original
        keep_object_coords(me)
        basis = o.matrix_basis.copy()
        me.transform(basis)
        n = bpy.data.objects.new(o.name + "~", me)
        bpy.context.scene.collection.objects.link(n)
        n.parent = o.parent
        n.matrix_parent_inverse = o.matrix_parent_inverse.copy()
        for k in o.keys():
            n[k] = o[k]
        if "pivot" in o:
            # the flap turns about the same line, now that its offset is in the mesh
            n["pivot"] = list(basis @ Vector(o["pivot"]))
            n["axis"] = list((basis.to_3x3() @ Vector(o["axis"])).normalized())
        n["side"] = side_of(o)
        made.append((o, n))
    for o, n in made:
        name = o.name
        bpy.data.objects.remove(o)
        n.name = name
    return [n for _, n in made]


def chequer_geometry(objs, M):
    """
    The tyre chequer is a ring whose shader shows only some blocks; glTF can't do that,
    so draw just those blocks, with the same arithmetic as build_car.chequer().
    """
    inner, cell, blocks = 0.2825, 0.0085, 216
    plain = B.principled("tyre_chequer_plain", (0.85, 0.6, 0.04), rough=0.55)
    for o in objs:
        if not o.name.startswith("chequer_"):
            continue
        me = o.data
        # the ring is flat in a plane of constant Y about the wheel's axle (local X, Z)
        y = sum(v.co.y for v in me.vertices) / len(me.vertices)
        cx = sum(v.co.x for v in me.vertices) / len(me.vertices)
        cz = sum(v.co.z for v in me.vertices) / len(me.vertices)
        bm = bmesh.new()
        for col in range(blocks):
            a0, a1 = col * 2 * math.pi / blocks, (col + 1) * 2 * math.pi / blocks
            if abs(math.sin((a0 + a1) / 2)) <= 0.5:
                continue
            for row in range(2):
                if (col + row) % 2 != 1:
                    continue
                r0, r1 = inner + row * cell, inner + (row + 1) * cell
                quad = [bm.verts.new((cx + r * math.sin(a), y, cz + r * math.cos(a))) for r, a in ((r0, a0), (r1, a0), (r1, a1), (r0, a1))]
                bm.faces.new(quad)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        side = 1 if y > 0 else -1
        for f in bm.faces:
            if f.normal.y * side < 0:
                f.normal_flip()
        bm.to_mesh(me)
        bm.free()
        me.materials.clear()
        me.materials.append(plain)


def group_key(o):
    part = o["part"]
    if "pivot" in o:
        return o.name
    if o.name.startswith("engine_bay_deck"):
        return o.name
    if o.name.startswith("drum_"):
        return f"{part}:drum:{o['side']}"
    side = o["side"] if part in SIDEWAYS else 0
    return f"{part}:{side}"


def join_groups(objs):
    """One node per part and side, so the browser draws a few dozen meshes, not four hundred."""
    groups = defaultdict(list)
    for o in objs:
        groups[group_key(o)].append(o)
    nodes = []
    for key, members in groups.items():
        head = members[0]
        if len(members) > 1:
            with bpy.context.temp_override(active_object=head, selected_editable_objects=members, selected_objects=members):
                bpy.ops.object.join()
        head.name = key.replace(":", "_")
        nodes.append(head)
    return nodes


def tile_uvs(o):
    """A real-scale box projection: each face takes the two axes it faces least along."""
    # the only UV maps are ours, in a fixed order: tile (TEXCOORD_0), then atlas (TEXCOORD_1)
    while o.data.uv_layers:
        o.data.uv_layers.remove(o.data.uv_layers[0])
    bm = bmesh.new()
    bm.from_mesh(o.data)
    uv = bm.loops.layers.uv.new("tile")
    for f in bm.faces:
        n = f.normal
        ax = max(range(3), key=lambda k: abs(n[k]))
        a, b = [(1, 2), (0, 2), (0, 1)][ax]
        for loop in f.loops:
            co = loop.vert.co
            loop[uv].uv = (co[a] / TILE_M, co[b] / TILE_M)
    bm.to_mesh(o.data)
    bm.free()


def surface_area(objs):
    return sum(p.area for o in objs for p in o.data.polygons)


def atlas_uvs(objs):
    """Unwrap a part's meshes together into one 0..1 atlas."""
    for o in objs:
        o.data.uv_layers.new(name="atlas")
        o.data.uv_layers.active = o.data.uv_layers["atlas"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=0.004, rotate=True, shape_method="CONCAVE")
    bpy.ops.object.mode_set(mode="OBJECT")


# --------------------------------------------------------------------------
# baking
# --------------------------------------------------------------------------


def dielectric(mats):
    """Set every Principled BSDF's metallic to 0 (unlinking it if driven); returns the undo steps."""
    undo = []
    for m in mats:
        nt = m.node_tree
        for b in (n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"):
            sock = b.inputs["Metallic"]
            old = sock.default_value
            undo.append(lambda s=sock, v=old: setattr(s, "default_value", v))
            for link in list(sock.links):
                src = link.from_socket
                nt.links.remove(link)
                undo.append(lambda nt=nt, a=src, s=sock: nt.links.new(a, s))
            sock.default_value = 0.0
    return undo


def bake_part(part, objs, others, size, ao_samples, ground, out):
    """
    Bake a part's occlusion, colour, normal and roughness into its atlas, with the rest of the car
    hidden, so it holds up once the car is taken apart. Then its occlusion once more with the whole
    car in place and the ground under it, written beside the GLB as ao/<part>.webp: the shadows the
    parts cast on each other while the car is together, which the viewer blends in by how assembled
    the car is. (glTF has one occlusion slot, so the second can't ride in the file.)
    """
    for o in others:
        o.hide_render = True
    for o in objs:
        o.hide_render = False
    # each material on this part becomes this part's own copy, so it can carry this part's atlas
    for o in objs:
        for slot in o.material_slots:
            if slot.material and not slot.material.name.endswith(f"@{part}"):
                base = slot.material.name.split("@")[0]
                own = bpy.data.materials.get(f"{base}@{part}") or slot.material.copy()
                own.name = f"{base}@{part}"
                slot.material = own
    mats = {s.material for o in objs for s in o.material_slots if s.material}
    targets = {}
    for kind, colour in (("ao", False), ("colour", True), ("normal", False), ("rough", False)):
        img = bpy.data.images.new(f"{part}_{kind}", size, size, alpha=False, float_buffer=False)
        img.colorspace_settings.name = "sRGB" if colour else "Non-Color"
        targets[kind] = img
    holders = {}
    for m in mats:
        node = m.node_tree.nodes.new("ShaderNodeTexImage")
        node.name = "bake_target"
        m.node_tree.nodes.active = node
        holders[m] = node

    scene = bpy.context.scene
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    passes = [
        ("ao", "AO", ao_samples, {}),
        ("colour", "DIFFUSE", 1, {"pass_filter": {"COLOR"}}),
        ("normal", "NORMAL", 1, {"normal_space": "TANGENT"}),
    ]
    if part == "wheels":
        passes.append(("rough", "ROUGHNESS", 1, {}))  # the tyres: grippy tread, smoother sidewall
    for kind, bake_type, samples, extra in passes:
        for node in holders.values():
            node.image = targets[kind]
        scene.cycles.samples = samples
        # Cycles' diffuse colour is base colour × (1 − metallic), so a metal bakes black; the
        # colour pass wants the base colour itself (the heat-tinted titanium), so bake metals as dielectrics
        undo = dielectric(mats) if kind == "colour" else []
        bpy.ops.object.bake(type=bake_type, margin=6, use_clear=True, **extra)
        for restore in undo:
            restore()
        targets[kind].pack()
        print("BAKED", part, kind, size, flush=True)
    # occlusion with the car assembled: every other part and the ground cast onto this one
    for o in others:
        o.hide_render = False
    ground.hide_render = False
    reach = scene.world.light_settings.distance
    scene.world.light_settings.distance = TOGETHER_REACH
    half = max(256, size // 2)  # occlusion between parts is soft; half the atlas is plenty
    together = bpy.data.images.new(f"{part}_ao_together", half, half, alpha=False, float_buffer=False)
    together.colorspace_settings.name = "Non-Color"
    for node in holders.values():
        node.image = together
    scene.cycles.samples = ao_samples
    bpy.ops.object.bake(type="AO", margin=6, use_clear=True)
    os.makedirs(os.path.join(out, "ao"), exist_ok=True)
    together.filepath_raw = os.path.join(out, "ao", f"{part}.webp")
    together.file_format = "WEBP"
    together.save(quality=85)
    bpy.data.images.remove(together)
    scene.world.light_settings.distance = reach
    ground.hide_render = True
    for o in others:
        o.hide_render = True
    TOGETHER_PARTS.add(part)
    print("BAKED", part, "ao together", half, flush=True)

    for m, node in holders.items():
        m.node_tree.nodes.remove(node)
    return targets


# --------------------------------------------------------------------------
# glTF materials
# --------------------------------------------------------------------------


def gltf_output_group():
    """The node group the glTF exporter reads occlusion and the iridescence factor from (its own, as its UI makes it)."""
    from io_scene_gltf2.blender.com.material_helpers import create_settings_group, get_gltf_node_name

    return bpy.data.node_groups.get(get_gltf_node_name()) or create_settings_group(get_gltf_node_name())


def principled_values(m):
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    keys = ("Base Color", "Metallic", "Roughness", "Specular IOR Level", "Coat Weight", "Coat Roughness", "Anisotropic",
            "Emission Color", "Emission Strength", "Thin Film Thickness", "Thin Film IOR", "IOR")
    out = {}
    for k in keys:
        v = b.inputs[k].default_value
        out[k] = tuple(v) if hasattr(v, "__len__") else v
    return out


def rebuild(m, part, atlas, tiles):
    """Replace a baked material's node tree with one the glTF exporter understands."""
    base = m.name.split("@")[0]
    v = principled_values(m)
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(b.outputs[0], out.inputs["Surface"])
    for k, val in v.items():
        b.inputs[k].default_value = val

    def tex(img, uv, colour=True):
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = img
        u = nt.nodes.new("ShaderNodeUVMap")
        u.uv_map = uv
        nt.links.new(u.outputs[0], t.inputs["Vector"])
        return t

    def normal(img, uv, strength=1.0):
        t = tex(img, uv, colour=False)
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.uv_map = uv
        nm.inputs["Strength"].default_value = strength
        nt.links.new(t.outputs["Color"], nm.inputs["Color"])
        return nm.outputs["Normal"]

    if base in BAKED_COLOUR:
        nt.links.new(tex(atlas["colour"], "atlas").outputs["Color"], b.inputs["Base Color"])
    if base in PANEL_LINES or base == "rubber":
        nt.links.new(normal(atlas["normal"], "atlas"), b.inputs["Normal"])
    if base == "rubber":
        sep = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(tex(atlas["rough"], "atlas", colour=False).outputs["Color"], sep.inputs[0])
        nt.links.new(sep.outputs["Red"], b.inputs["Roughness"])
    if base in PAINT_LIVERY or base in PAINT_PLAIN:
        b.inputs["Coat Weight"].default_value = 1.0
        nt.links.new(normal(tiles["peel_normal"], "tile"), b.inputs["Coat Normal"])
    if base in CARBON:
        nt.links.new(tex(tiles["carbon_colour"], "tile").outputs["Color"], b.inputs["Base Color"])
        nt.links.new(normal(tiles["carbon_normal"], "tile"), b.inputs["Normal"])
        anisotropy_texture(nt, b, tex(tiles["carbon_aniso"], "tile", colour=False), v["Anisotropic"], "tile")
        if CARBON[base]:
            nt.links.new(normal(tiles["peel_normal"], "tile"), b.inputs["Coat Normal"])
    if base in GRAIN:
        nt.links.new(normal(tiles["grain_normal"], "tile"), b.inputs["Normal"])

    # occlusion from this part's atlas, through the exporter's glTF output group
    g = nt.nodes.new("ShaderNodeGroup")
    g.node_tree = gltf_output_group()
    if v["Thin Film Thickness"] > 0:
        g.inputs["Iridescence Factor"].default_value = 1.0  # the visor's iridium coating
        g.inputs["Iridescence Thickness Minimum"].default_value = v["Thin Film Thickness"] * 0.6
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(tex(atlas["ao"], "atlas", colour=False).outputs["Color"], sep.inputs[0])
    nt.links.new(sep.outputs["Red"], g.inputs["Occlusion"])


def anisotropy_texture(nt, b, t, strength, uv):
    """
    Fibre direction from a texture, wired as the glTF importer wires KHR_materials_anisotropy
    (direction in RG, strength in B), which is the pattern the exporter recognises.
    """
    tangent = nt.nodes.new("ShaderNodeTangent")
    tangent.direction_type = "UV_MAP"
    tangent.uv_map = uv
    nt.links.new(tangent.outputs["Tangent"], b.inputs["Tangent"])
    remap = nt.nodes.new("ShaderNodeVectorMath")
    remap.operation = "MULTIPLY_ADD"
    remap.inputs[1].default_value = (2.0, 2.0, 1.0)
    remap.inputs[2].default_value = (-1.0, -1.0, 0.0)
    nt.links.new(t.outputs["Color"], remap.inputs[0])
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(remap.outputs[0], sep.inputs[0])
    amount = nt.nodes.new("ShaderNodeMath")
    amount.operation = "MULTIPLY"
    nt.links.new(sep.outputs["Z"], amount.inputs[0])
    amount.inputs[1].default_value = strength
    nt.links.new(amount.outputs[0], b.inputs["Anisotropic"])
    angle = nt.nodes.new("ShaderNodeMath")
    angle.operation = "ARCTAN2"
    nt.links.new(sep.outputs["Y"], angle.inputs[0])
    nt.links.new(sep.outputs["X"], angle.inputs[1])
    turn = nt.nodes.new("ShaderNodeMath")
    turn.operation = "ADD"
    nt.links.new(angle.outputs[0], turn.inputs[0])
    turn.inputs[1].default_value = 0.0
    to_blender = nt.nodes.new("ShaderNodeMath")
    to_blender.operation = "DIVIDE"
    nt.links.new(turn.outputs[0], to_blender.inputs[0])
    to_blender.inputs[1].default_value = 2 * math.pi
    nt.links.new(to_blender.outputs[0], b.inputs["Anisotropic Rotation"])


# --------------------------------------------------------------------------
# environment, shadows and motion
# --------------------------------------------------------------------------


def render_environment(path, size):
    """The product studio as seen from the car: HDRI, softbox, strips and the key and rim lights."""
    B.reset_scene()
    B.build_studio(os.path.join(HERE, "assets", "studio_small_09_2k.hdr"))
    B.configure_render(64, 1.0)
    B.product_light()
    scene = bpy.context.scene
    for o in scene.objects:
        if o.name == "ground":
            o.hide_render = True
        # the strips are only visible to glossy rays in the frames; here they are what reflects
        for flag in ("visible_camera", "visible_diffuse", "visible_glossy"):
            if hasattr(o, flag):
                setattr(o, flag, True)
    cam = bpy.data.cameras.new("env")
    cam.type = "PANO"
    cam.panorama_type = "EQUIRECTANGULAR"
    o = bpy.data.objects.new("env", cam)
    scene.collection.objects.link(o)
    o.location = (0, 0, 0.45)
    o.rotation_euler = (math.pi / 2, 0, -math.pi / 2)
    scene.camera = o
    scene.render.resolution_x, scene.render.resolution_y = size, size // 2
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.render.image_settings.file_format = "HDR"
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def feather(path, out_path, band=0.14):
    """
    Keep only a shadow render's alpha, faded to nothing at its edges so its plane has no visible
    border, and write it as an opaque grey WEBP (the shadow's strength in every channel).
    """
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    y, x = np.mgrid[0:h, 0:w]
    edge = np.minimum(np.minimum(x, w - 1 - x) / (w * band), np.minimum(y, h - 1 - y) / (h * band))
    fade = np.clip(edge, 0, 1)
    a = px[..., 3] * fade * fade * (3 - 2 * fade)
    bpy.data.images.remove(img)
    grey = bpy.data.images.new("shadow_grey", w, h, alpha=False, float_buffer=False)
    grey.colorspace_settings.name = "Non-Color"
    grey.pixels.foreach_set(np.dstack([a, a, a, np.ones_like(a)]).astype(np.float32).ravel())
    grey.filepath_raw = out_path
    grey.file_format = "WEBP"
    bpy.context.scene.render.image_settings.quality = 90
    grey.save(quality=90)
    bpy.data.images.remove(grey)
    os.remove(path)


def render_shadows(out, size):
    """
    The car's shadow on the ground from straight above, once per step, posed as the frames pose
    it: a faded part casts no shadow there, so each step's shadow has only its focused parts.
    """
    B.reset_scene()
    B.build_car()
    B.build_studio(os.path.join(HERE, "assets", "studio_small_09_2k.hdr"))
    B.configure_render(96, 1.0)
    B.product_light()
    scene = bpy.context.scene
    parts = R.collect_parts()
    for o in scene.objects:
        if o.get("part"):
            # only the shadow: the car itself drops out of the picture
            o.visible_camera = False
    cam = bpy.data.cameras.new("shadow")
    cam.type = "ORTHO"
    extent = {"x": (-3.4, 3.8), "y": (-2.6, 2.6)}
    cam.ortho_scale = max(extent["x"][1] - extent["x"][0], extent["y"][1] - extent["y"][0])
    o = bpy.data.objects.new("shadow", cam)
    scene.collection.objects.link(o)
    o.location = (sum(extent["x"]) / 2, sum(extent["y"]) / 2, 8)
    o.rotation_euler = (0, 0, 0)
    scene.camera = o
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    for k in range(len(R.STEPS)):
        R.pose(parts, R.state_at(k * R.FRAMES_PER_STEP))
        scene.render.filepath = os.path.join(out, f"shadow-{k}.png")
        bpy.ops.render.render(write_still=True)
        feather(scene.render.filepath, os.path.join(out, f"shadow-{k}.webp"))
        print("SHADOW", k, flush=True)
    side = cam.ortho_scale
    cx, cy = o.location.x, o.location.y
    return {"x": [cx - side / 2, cx + side / 2], "y": [cy - side / 2, cy + side / 2]}


def motion(shadow_extent):
    return {
        "framesPerStep": R.FRAMES_PER_STEP,
        "clipFrames": R.CLIP_FRAMES,
        "steps": R.STEPS,
        "clips": R.CLIPS,
        "offsets": R.OFFSETS,
        "sideways": sorted(R.SIDEWAYS),
        "ghost": R.GHOST,
        "flapTravel": R.FLAP_TRAVEL,
        # the frames' camera: a 50 mm lens on a 36 mm sensor, square frames
        "lens": 50,
        "sensor": 36,
        "shadow": shadow_extent,
        # ao/<part>.webp, the occlusion with the car assembled (see bake_part), on each part's atlas UVs
        "aoTogether": sorted(TOGETHER_PARTS),
        "note": "Blender coordinates: X forward, Y left, Z up. glTF is Y up: (x, y, z) -> (x, z, -y).",
    }


TOGETHER_REACH = 0.6  # metres: far enough for the bodywork to shade the floor beneath it
TOGETHER_PARTS = set()


def write_motion(out, extent):
    with open(os.path.join(out, "motion.json"), "w") as f:
        json.dump(motion(extent), f, indent=1)
        f.write("\n")


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(HERE, "..", "public", "car", "3d"))
    ap.add_argument("--env-size", type=int, default=2048)
    ap.add_argument("--shadow-size", type=int, default=1024)
    ap.add_argument("--skip-env", action="store_true")
    ap.add_argument("--skip-shadows", action="store_true")
    ap.add_argument("--skip-model", action="store_true", help="only the environment and shadows")
    ap.add_argument("--atlas-max", type=int, default=ATLAS_MAX)
    ap.add_argument("--ao-samples", type=int, default=128)
    args = ap.parse_args(argv)
    out = os.path.abspath(args.out)
    os.makedirs(out, exist_ok=True)

    extent = None
    if not args.skip_env:
        render_environment(os.path.join(out, "studio.hdr"), args.env_size)
        print("DONE env", flush=True)
    if not args.skip_shadows:
        extent = render_shadows(out, args.shadow_size)
        print("DONE shadows", flush=True)
    if extent is None and os.path.exists(os.path.join(out, "motion.json")):
        extent = json.load(open(os.path.join(out, "motion.json"))).get("shadow")
    if args.skip_model:
        write_motion(out, extent)
        return

    B.reset_scene()
    B.build_car()
    B.configure_render(1, 1.0)
    scene = bpy.context.scene
    M = {m.name: m for m in bpy.data.materials}
    objs = to_meshes()
    read_kept_object_coords()
    chequer_geometry(objs, M)
    nodes = join_groups(objs)
    # whatever isn't part of the car (the visor's cutter, empties) stays out of the file
    keep = set(nodes) | {o.parent for o in nodes}
    for o in list(scene.objects):
        if o not in keep:
            bpy.data.objects.remove(o)
    for o in nodes:
        tile_uvs(o)
    by_part = defaultdict(list)
    for o in nodes:
        by_part[o["part"]].append(o)
    tiles = tile_textures()
    scene.world = scene.world or bpy.data.worlds.new("bake")
    scene.world.light_settings.distance = 0.3  # occlusion reach: creases and contact, not the whole car
    # the ground the car stands on, for the assembled occlusion only (it isn't exported)
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0.4, 0, 0))
    ground = bpy.context.active_object
    ground.name = "bake_ground"
    ground.hide_render = True
    for part, members in sorted(by_part.items()):
        area = surface_area(members)
        size = int(min(args.atlas_max, max(256, 2 ** math.ceil(math.log2(math.sqrt(area) * PX_PER_M)))))
        atlas_uvs(members)
        atlas = bake_part(part, members, [o for o in nodes if o not in members], size, args.ao_samples, ground, out)
        for m in {s.material for o in members for s in o.material_slots if s.material}:
            rebuild(m, part, atlas, tiles)
    bpy.data.objects.remove(ground)
    for o in nodes:
        o.hide_render = False

    bpy.ops.export_scene.gltf(
        filepath=os.path.join(out, "car.glb"),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_extras=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=88,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    write_motion(out, extent)
    print("DONE", out, round(os.path.getsize(os.path.join(out, "car.glb")) / 1e6, 2), "MB", flush=True)


if __name__ == "__main__":
    main()
