"""
Builds a 2026-spec F1 car in Blender and renders it.

    Blender -b --factory-startup --python blender/build_car.py -- \
        --out blender/out/hero --samples 96 --scale 0.5 --shot hero

Units are metres. +X points forward, +Y to the car's left, +Z up. Dimensions
come from spec_2026.py, which cites the FIA 2026 Technical Regulations article
for each value.

Every major part is its own object tagged with a "part" property, so the
exploded-view animation can move them independently later.
"""

import argparse
import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))

sys.path.insert(0, HERE)
import spec_2026 as S  # noqa: E402  (dimensions from the FIA 2026 technical regulations)


# --------------------------------------------------------------------------
# scene and object helpers
# --------------------------------------------------------------------------


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def link(obj, part=None):
    bpy.context.scene.collection.objects.link(obj)
    if part:
        obj["part"] = part
    return obj


def mesh_object(name, bm, part=None, smooth=True, subsurf=0, bevel=0.0, material=None):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    link(obj, part)
    if bevel:
        m = obj.modifiers.new("bevel", "BEVEL")
        m.width = bevel
        m.segments = 3
        m.limit_method = "ANGLE"
    if subsurf:
        m = obj.modifiers.new("subsurf", "SUBSURF")
        m.levels = subsurf
        m.render_levels = subsurf
    if smooth and not subsurf:
        # Keep hard creases crisp on non-subdivided parts.
        obj.modifiers.new("weld", "WELD")
        try:
            me.set_sharp_from_angle(angle=math.radians(35))
        except AttributeError:
            pass
    if material:
        assign(obj, material)
    return obj


def assign(obj, *materials):
    obj.data.materials.clear()
    for m in materials:
        obj.data.materials.append(m)


def mirrored(obj):
    """Mirror an object across the car's centreline (Y)."""
    m = obj.modifiers.new("mirror", "MIRROR")
    m.use_axis[0] = False
    m.use_axis[1] = True
    m.use_bisect_axis[1] = False
    # Mirror modifiers must sit before subdivision to blend correctly.
    bpy.context.view_layer.objects.active = obj
    while obj.modifiers[0].name != "mirror":
        bpy.ops.object.modifier_move_up(modifier="mirror")
    return obj


# --------------------------------------------------------------------------
# geometry builders
# --------------------------------------------------------------------------


def loft(name, sections, ring=32, part=None, material=None, subsurf=2, cap=True):
    """
    Skin a smooth body through cross-sections taken along X.

    Each section: x, z (centre height), w (half width), top / bot (height above
    and below the centre), optional y (centre offset), wb (half width at the
    bottom, for undercuts) and n (superellipse power: 2 = ellipse, higher = squarer),
    and sx (sweep: moves each point along X by sx times its offset from the centre).
    """
    bm = bmesh.new()
    rings = []
    for s in sections:
        n = s.get("n", 2.6)
        e = 2 / n
        verts = []
        for k in range(ring):
            t = 2 * math.pi * k / ring
            c, sn = math.cos(t), math.sin(t)
            wb = s.get("wb", s["w"])
            w = s["w"] + (wb - s["w"]) * (-sn if sn < 0 else 0)
            y = s.get("y", 0) + w * math.copysign(abs(c) ** e, c)
            h = s["top"] if sn >= 0 else s["bot"]
            z = s["z"] + h * math.copysign(abs(sn) ** e, sn)
            verts.append(bm.verts.new((s["x"] + s.get("sx", 0) * (y - s.get("y", 0)), y, z)))
        rings.append(verts)
    for a, b in zip(rings, rings[1:]):
        for k in range(ring):
            bm.faces.new((a[k], a[(k + 1) % ring], b[(k + 1) % ring], b[k]))
    if cap:
        bm.faces.new(rings[0])
        bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_object(name, bm, part, subsurf=subsurf, material=material)


def airfoil_points(chord, thickness, camber, n=28):
    """A NACA-style section, leading edge at u=0. Returns (u, z) around the outline."""
    pts_upper, pts_lower = [], []
    for i in range(n + 1):
        u = (1 - math.cos(math.pi * i / n)) / 2  # cluster points at the edges
        yt = 5 * thickness * (0.2969 * math.sqrt(u) - 0.126 * u - 0.3516 * u**2 + 0.2843 * u**3 - 0.1036 * u**4)
        zc = camber * 4 * u * (1 - u)
        pts_upper.append((u * chord, zc + yt * chord))
        pts_lower.append((u * chord, zc - yt * chord))
    return pts_upper[::-1] + pts_lower[1:-1]


def plate(name, pts_xz, y, thickness, part=None, material=None, bevel=0.004):
    """A flat plate in the X-Z plane at a given Y (endplates, fins), with softened edges."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y - thickness / 2, z)) for x, z in pts_xz]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    moved = [v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, thickness, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_object(name, bm, part, smooth=False, bevel=bevel, material=material)


def slab(name, pts_xy, z0, z1, part=None, material=None, bevel=0.006):
    """A top-view outline extruded vertically (floor, plank)."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in pts_xy]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    moved = [v for v in ext["geom"] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, 0, z1 - z0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_object(name, bm, part, smooth=False, bevel=bevel, material=material)


def lathe(name, profile_ry, steps=96, part=None, material=None, subsurf=0):
    """Spin an (radius, y) profile around the Y axis: tyres, rims, discs."""
    bm = bmesh.new()
    verts = [bm.verts.new((0, y, r)) for r, y in profile_ry]
    edges = [bm.edges.new((a, b)) for a, b in zip(verts, verts[1:])]
    bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 1, 0), steps=steps, angle=2 * math.pi)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_object(name, bm, part, subsurf=subsurf, material=material)


def rod(name, a, b, r=0.014, flat=1.0, part=None, material=None):
    """A suspension-style member from a to b; `flat` < 1 gives an aerofoil-ish oval."""
    a, b = Vector(a), Vector(b)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=r, radius2=r, depth=(b - a).length)
    for v in bm.verts:
        v.co.x *= 1.0
        v.co.y *= flat
    obj = mesh_object(name, bm, part, material=material)
    d = (b - a).normalized()
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = d.to_track_quat("Z", "Y")
    obj.location = (a + b) / 2
    return obj


def skin(name, rings, part=None, material=None, subsurf=2, cap_start=True, cap_end=True):
    """Skin rings of (x, y, z) points with matching counts. Leave an end open where
    it meets another part, so both share the same edge with no pinch."""
    bm = bmesh.new()
    rows = [[bm.verts.new(p) for p in ring] for ring in rings]
    k = len(rows[0])
    for a, b in zip(rows, rows[1:]):
        for i in range(k):
            bm.faces.new((a[i], a[(i + 1) % k], b[(i + 1) % k], b[i]))
    if cap_start:
        bm.faces.new(rows[0])
    if cap_end:
        bm.faces.new(list(reversed(rows[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_object(name, bm, part, subsurf=subsurf, material=material)


def chassis_ring(x, zb, zt, w, wb=None, r=0.05, arc=2.5):
    """
    A survival-cell cross-section shaped like RV-CH-FRONT-MIN (Appendix C2, 13.1):
    flat sides, a top that is a convex arc of radius `arc`, a nearly flat underside
    (convex, R=2500) and rounded longitudinal edges of radius `r`. `w` is the half
    width at the shoulder and `wb` at the bottom. Every ring has the same number
    of points in the same places, so consecutive rings skin cleanly.
    """
    wb = w if wb is None else wb
    arc = max(arc, w * 1.05)
    under = 2.5

    def bottom(y):
        return zb + under - math.sqrt(under * under - y * y)

    a0 = math.acos(w / arc)  # shoulder angle on the top arc
    centre_z = zt - arc
    shoulder = Vector((w, centre_z + arc * math.sin(a0)))
    corner = Vector((wb, bottom(wb)))

    def fillet(p, d_in, d_out, n):
        d_in, d_out = d_in.normalized(), d_out.normalized()
        turn = math.acos(max(-1.0, min(1.0, d_in.dot(d_out))))
        d = r * math.tan(turn / 2)
        t1 = p - d_in * d
        c = t1 + Vector((-d_in.y, d_in.x)) * r
        a1 = math.atan2(*(t1 - c).yx)
        pts = [c + Vector((math.cos(a1 + turn * i / n), math.sin(a1 + turn * i / n))) * r for i in range(n + 1)]
        return pts, d

    side = shoulder - corner
    low, d_low = fillet(corner, Vector((1, wb / math.sqrt(under * under - wb * wb))), side, 5)
    tangent = Vector((-math.sin(a0), math.cos(a0)))
    high, d_high = fillet(shoulder, side, tangent, 5)

    half = []
    for i in range(5):  # underside, from the centreline out to the lower edge
        y = (wb - d_low) * i / 5
        half.append(Vector((y, bottom(y))))
    half += low
    for i in range(1, 6):  # flat side
        half.append(low[-1].lerp(high[0], i / 6))
    half += high
    a_start = a0 + d_high / arc
    for i in range(1, 7):  # top arc, up to the centreline
        a = a_start + (math.pi / 2 - a_start) * i / 7
        half.append(Vector((arc * math.cos(a), centre_z + arc * math.sin(a))))
    top = Vector((0.0, zt))
    outline = half + [top] + [Vector((-p.x, p.y)) for p in reversed(half[1:])]
    return [(x, p.x, p.y) for p in outline]


def strut(name, a, b, chord=0.08, thickness=0.024, nose_down=3.0, part=None, material=None):
    """
    A faired suspension member from a to b (C3.17): a symmetric aerofoil section
    normal to the load line, at most 100 mm across, an aspect ratio no greater
    than 3.5:1 and between 0 and 10 degrees nose down. The load line runs through
    the section's thickest point, about 30% back from the leading edge.
    """
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    across = axis.cross(Vector((0, 0, 1))).normalized()
    if across.x < 0:
        across = -across
    up = across.cross(axis).normalized()
    if up.z < 0:
        up = -up
    tilt = math.radians(nose_down)
    chord_dir = across * math.cos(tilt) - up * math.sin(tilt)
    thick_dir = up * math.cos(tilt) + across * math.sin(tilt)
    prof = airfoil_points(1.0, thickness / chord, 0.0, n=14)
    rings = []
    for p in (a, b):
        rings.append([tuple(p + chord_dir * chord * (0.3 - u) + thick_dir * chord * h) for u, h in prof])
    return skin(name, rings, part, material, subsurf=0)


def member(name, a, b, M, chord=0.08, thickness=0.024, part=None, bracket=True):
    """
    A suspension member as it is built: the carbon fairing stops short of each end,
    where a titanium sleeve carries a spherical bearing, and the inboard end sits in
    a clevis bolted to the chassis or gearbox. `a` is the inboard pickup.
    """
    a, b = Vector(a), Vector(b)
    axis = (b - a).normalized()
    gap = 0.045
    strut(name, a + axis * gap, b - axis * gap, chord=chord, thickness=thickness, part=part, material=M["strut"])
    r = thickness * 0.42
    for k, (end, inward) in enumerate(((a, axis), (b, -axis))):
        rod(f"{name}_sleeve_{k}", end + inward * 0.012, end + inward * (gap + 0.01), r=r, part=part, material=M["axle"])
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=r * 1.35)
        mesh_object(f"{name}_eye_{k}", bm, part, material=M["axle"]).location = end + inward * 0.008
    if bracket:
        block(f"{name}_clevis", tuple(a - axis * 0.006), (0.034, 0.03, 0.03), part=part, material=M["clevis"], bevel=0.006)


def curve_tube(name, points, radius, part=None, material=None, oval=None):
    """A round tube along a smooth curve through `points`; `oval` = (across, tall) half
    sizes swaps the round section for a flattened one that stays level, like the halo's fairing."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.use_fill_caps = True
    if oval:
        prof = bpy.data.curves.new(f"{name}_section", "CURVE")
        ring = prof.splines.new("NURBS")
        ring.points.add(15)
        for k, pt in enumerate(ring.points):
            t = 2 * math.pi * k / 16
            pt.co = (oval[1] * math.cos(t), oval[0] * math.sin(t), 0, 1)
        ring.use_cyclic_u = True
        ring.order_u = 4
        ring.resolution_u = 4
        cu.bevel_mode = "OBJECT"
        cu.bevel_object = bpy.data.objects.new(f"{name}_section", prof)
        cu.twist_mode = "Z_UP"
    else:
        cu.bevel_depth = radius
        cu.bevel_resolution = 6
    sp = cu.splines.new("NURBS")
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (*co, 1)
    sp.use_endpoint_u = True
    sp.order_u = 4
    sp.resolution_u = 24
    obj = bpy.data.objects.new(name, cu)
    link(obj, part)
    if material:
        cu.materials.append(material)
    return obj


# --------------------------------------------------------------------------
# materials
# --------------------------------------------------------------------------


def principled(name, color, rough=0.4, metal=0.0, coat=0.0, coat_rough=0.03, spec=0.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Specular IOR Level"].default_value = spec
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    return m


def livery(name, base, accent, axis, lo, hi, lower_z=None, lower_tilt=0.0):
    """
    Glossy paint with a stripe: `accent` where the object-space coordinate on
    `axis` falls between lo and hi, `base` elsewhere. `axis` is "X", "Y" or "Z", or a
    direction (x, y, z) for a band that runs across the body at an angle. With
    `lower_z`, everything below that height is bare black carbon, as on real cars;
    `lower_tilt` slopes that line, raising it by that much per metre rearwards.
    """
    m = orange_peel(principled(name, base, rough=0.28, coat=1.0, coat_rough=0.02))
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    if isinstance(axis, str):
        along = sep.outputs[axis]
    else:
        dot = nt.nodes.new("ShaderNodeVectorMath")
        dot.operation = "DOT_PRODUCT"
        dot.inputs[1].default_value = axis
        nt.links.new(tc.outputs["Object"], dot.inputs[0])
        along = dot.outputs["Value"]
    gt = nt.nodes.new("ShaderNodeMath")
    gt.operation = "GREATER_THAN"
    gt.inputs[1].default_value = lo
    lt = nt.nodes.new("ShaderNodeMath")
    lt.operation = "LESS_THAN"
    lt.inputs[1].default_value = hi
    nt.links.new(along, gt.inputs[0])
    nt.links.new(along, lt.inputs[0])
    both = nt.nodes.new("ShaderNodeMath")
    both.operation = "MULTIPLY"
    nt.links.new(gt.outputs[0], both.inputs[0])
    nt.links.new(lt.outputs[0], both.inputs[1])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = (*base, 1)
    mix.inputs["B"].default_value = (*accent, 1)
    nt.links.new(both.outputs[0], mix.inputs["Factor"])
    result = mix.outputs["Result"]
    if lower_z is not None:
        height = nt.nodes.new("ShaderNodeMath")
        height.operation = "MULTIPLY_ADD"
        height.inputs[1].default_value = lower_tilt
        nt.links.new(sep.outputs["X"], height.inputs[0])
        nt.links.new(sep.outputs["Z"], height.inputs[2])
        below = nt.nodes.new("ShaderNodeMath")
        below.operation = "LESS_THAN"
        below.inputs[1].default_value = lower_z
        nt.links.new(height.outputs[0], below.inputs[0])
        dark = nt.nodes.new("ShaderNodeMix")
        dark.data_type = "RGBA"
        dark.inputs["B"].default_value = (0.012, 0.012, 0.013, 1)
        nt.links.new(result, dark.inputs["A"])
        nt.links.new(below.outputs[0], dark.inputs["Factor"])
        result = dark.outputs["Result"]
    nt.links.new(result, nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def grain(m, scale, strength):
    """A fine random texture in the surface itself: sand-cast metal, wrinkle paint."""
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 3
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], nt.nodes["Principled BSDF"].inputs["Normal"])
    return m


def orange_peel(m, strength=0.012):
    """The faint ripple of a sprayed clear coat. It breaks reflections up slightly, as on real paint."""
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 700
    noise.inputs["Detail"].default_value = 2
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], nt.nodes["Principled BSDF"].inputs["Coat Normal"])
    return m


def panel_lines(m, seams=(), fasteners=()):
    """
    Panel joints and quarter-turn fasteners drawn into a paint shader, so they follow
    every curve of the bodywork without cutting the mesh. Both sides are mirrored (the
    shader reads |y|), and object coordinates keep each seam on its panel when the car
    comes apart.

    A seam is (n, c, within): the plane n . p = c, limited to where every (axis, lo, hi)
    in `within` holds for axis . p. A fastener row is (n, c, along, pitch, offset, within):
    heads every `pitch` metres along `along`, `offset` metres off the seam's plane.
    Each joint is a 3 mm V-groove that darkens the paint; each fastener a ringed head.
    """
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links
    bsdf = nodes["Principled BSDF"]
    tc = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tc.outputs["Object"], sep.inputs[0])
    comb = nodes.new("ShaderNodeCombineXYZ")
    links.new(sep.outputs["X"], comb.inputs["X"])
    links.new(_math(nodes, links, "ABSOLUTE", sep.outputs["Y"]), comb.inputs["Y"])
    links.new(sep.outputs["Z"], comb.inputs["Z"])
    P = comb.outputs[0]

    def dot(axis):
        v = Vector(axis).normalized()
        d = nodes.new("ShaderNodeVectorMath")
        d.operation = "DOT_PRODUCT"
        d.inputs[1].default_value = v
        links.new(P, d.inputs[0])
        return d.outputs["Value"], Vector(axis).length

    def inside(within, value):
        for axis, lo, hi in within:
            t, k = dot(axis)
            value = _math(nodes, links, "MULTIPLY", value, _math(nodes, links, "GREATER_THAN", t, lo / k))
            value = _math(nodes, links, "MULTIPLY", value, _math(nodes, links, "LESS_THAN", t, hi / k))
        return value

    def vee(dist, half):
        # 1 on the line, falling to 0 at `half` either side
        return _math(nodes, links, "MAXIMUM", _math(nodes, links, "SUBTRACT", 1.0, _math(nodes, links, "DIVIDE", _math(nodes, links, "ABSOLUTE", dist), half)), 0.0)

    depth = None
    for n, c, within in seams:
        d, k = dot(n)
        g = inside(within, vee(_math(nodes, links, "SUBTRACT", d, c / k), 0.0016))
        depth = g if depth is None else _math(nodes, links, "MAXIMUM", depth, g)
    for n, c, along, pitch, offset, within in fasteners:
        d, k = dot(n)
        across = _math(nodes, links, "SUBTRACT", d, c / k + offset)
        t, ka = dot(along)
        u = _math(nodes, links, "MULTIPLY", _math(nodes, links, "SUBTRACT", _math(nodes, links, "FRACT", _math(nodes, links, "DIVIDE", t, pitch)), 0.5), pitch)
        r = _math(nodes, links, "SQRT", _math(nodes, links, "ADD", _math(nodes, links, "MULTIPLY", u, u), _math(nodes, links, "MULTIPLY", across, across)))
        ring = inside(within, vee(_math(nodes, links, "SUBTRACT", r, 0.0055), 0.0008))
        depth = ring if depth is None else _math(nodes, links, "MAXIMUM", depth, ring)
    if depth is None:
        return m

    # the groove: a bump into the base normal and, under the orange peel, the clear coat's
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = 0.0012
    links.new(_math(nodes, links, "MULTIPLY", depth, -1.0), bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    peel = next((n for n in nodes if n.bl_idname == "ShaderNodeBump" and n is not bump), None)
    if peel is not None:
        links.new(bump.outputs["Normal"], peel.inputs["Normal"])
    # and the shadow in it: darken whatever colour the paint already has
    shade = nodes.new("ShaderNodeMix")
    shade.data_type = "RGBA"
    shade.inputs["B"].default_value = (0.02, 0.02, 0.022, 1)
    base = bsdf.inputs["Base Color"]
    if base.is_linked:
        links.new(base.links[0].from_socket, shade.inputs["A"])
    else:
        shade.inputs["A"].default_value = base.default_value
    links.new(_math(nodes, links, "MULTIPLY", depth, 0.85), shade.inputs["Factor"])
    links.new(shade.outputs["Result"], base)
    return m


TOWS_PER_M = 220  # tow width about 4.5 mm, as on a 3K twill


def carbon(name, gloss=True):
    """
    Twill carbon fibre, the 2x2 weave on a real car. The fibre bundles (tows) run at right angles in
    alternate cells, each with a sheen along its fibres, so neighbouring tows catch the light differently
    and the weave shimmers as the view moves. Each tow is darker at its edges and a touch different in
    tone. Gloss parts sit under a clear coat with a faint ripple; satin parts have none.
    """
    m = principled(name, (0.01, 0.01, 0.011), rough=0.32 if gloss else 0.55, coat=1.0 if gloss else 0.0, coat_rough=0.03, spec=0.5 if gloss else 0.35)
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links
    op = lambda kind, a=None, b=None: _math(nodes, links, kind, a, b)  # noqa: E731
    b = nodes["Principled BSDF"]
    tc = nodes.new("ShaderNodeTexCoord")
    mp = nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (TOWS_PER_M,) * 3
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(45))
    links.new(tc.outputs["Object"], mp.inputs["Vector"])
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(mp.outputs["Vector"], sep.inputs[0])
    x, y = sep.outputs["X"], sep.outputs["Y"]
    u, v = op("FLOOR", x), op("FLOOR", y)
    # 2x2 twill: the cells alternate in diagonal pairs between tows along X (warp) and along Y (weft)
    warp = op("LESS_THAN", op("FLOORED_MODULO", op("ADD", u, v), 4), 2)
    across = op("ADD", op("MULTIPLY", warp, op("FRACT", y)), op("MULTIPLY", op("SUBTRACT", 1, warp), op("FRACT", x)))
    profile = op("POWER", op("SINE", op("MULTIPLY", across, math.pi)), 0.5)
    cell = nodes.new("ShaderNodeCombineXYZ")
    links.new(u, cell.inputs["X"])
    links.new(v, cell.inputs["Y"])
    rnd = nodes.new("ShaderNodeTexWhiteNoise")
    rnd.noise_dimensions = "3D"
    links.new(cell.outputs[0], rnd.inputs["Vector"])
    tone = op("MULTIPLY_ADD", rnd.outputs["Value"], 0.35)
    tone.node.inputs[2].default_value = 0.65
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.003, 0.003, 0.0035, 1)
    ramp.color_ramp.elements[1].color = (0.016, 0.016, 0.018, 1)
    links.new(op("MULTIPLY", profile, tone), ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    # kept modest: from a distance a tow is a pixel or two, and a strong sheen turns into streaks
    b.inputs["Anisotropic"].default_value = 0.4 if gloss else 0.25
    links.new(op("MULTIPLY", warp, 0.25), b.inputs["Anisotropic Rotation"])
    tangent = nodes.new("ShaderNodeTangent")
    tangent.direction_type = "RADIAL"
    tangent.axis = "Z"
    links.new(tangent.outputs["Tangent"], b.inputs["Tangent"])
    if gloss:
        orange_peel(m)
    return m


def heat_tinted_titanium(name):
    """Titanium exhaust, blued and straw-gold by heat towards its hot end, bare grey back from it."""
    m = principled(name, (0.36, 0.3, 0.27), rough=0.26, metal=1.0)
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 6
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    t = nt.nodes.new("ShaderNodeMath")
    t.operation = "MULTIPLY_ADD"
    t.inputs[1].default_value = 0.25
    nt.links.new(noise.outputs["Fac"], t.inputs[0])
    nt.links.new(sep.outputs["X"], t.inputs[2])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.05, (0.16, 0.13, 0.32, 1)
    els[1].position, els[1].color = 0.75, (0.36, 0.3, 0.27, 1)
    gold = els.new(0.35)
    gold.color = (0.62, 0.45, 0.17, 1)
    nt.links.new(t.outputs[0], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def brushed(name, colour, rough=0.26):
    """Brushed metal: a strong sheen along the brushing and fine grain lines across it."""
    m = principled(name, colour, rough=rough, metal=1.0)
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Anisotropic"].default_value = 0.85
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (12, 1400, 12)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.0
    noise.inputs["Detail"].default_value = 4
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    tangent = nt.nodes.new("ShaderNodeTangent")
    tangent.direction_type = "RADIAL"
    tangent.axis = "X"
    nt.links.new(tangent.outputs["Tangent"], b.inputs["Tangent"])
    return m


def iridium_visor(name):
    """A tinted race visor with an iridium coating: thin-film interference shifts it from gold to violet."""
    m = principled(name, (0.02, 0.018, 0.014), rough=0.03, metal=0.6, coat=1.0)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Thin Film Thickness"].default_value = 420
    b.inputs["Thin Film IOR"].default_value = 1.9
    return m


def emissive(name, color, strength):
    m = principled(name, color, rough=0.3)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Emission Color"].default_value = (*color, 1)
    b.inputs["Emission Strength"].default_value = strength
    return m


# --------------------------------------------------------------------------
# the car
# --------------------------------------------------------------------------


def wing_span(name, station, y0, y1, steps=16, thickness=0.09, camber=-0.06, part=None, material=None):
    """
    A wing element whose leading edge, height, chord and angle can change along
    the span: station(y) -> (x_le, z_le, chord, aoa). Sections trail backwards
    (towards -X) and a positive angle lifts the trailing edge, as on a real
    downforce wing.
    """
    prof = airfoil_points(1.0, thickness, camber)
    bm = bmesh.new()
    rings = []
    for j in range(steps + 1):
        y = y0 + (y1 - y0) * j / steps
        x_le, z, chord, aoa = station(y)
        a = math.radians(aoa)
        ring = []
        for u, h in prof:
            x = x_le - chord * (u * math.cos(a) - h * math.sin(a))
            zz = z + chord * (u * math.sin(a) + h * math.cos(a))
            ring.append(bm.verts.new((x, y, zz)))
        rings.append(ring)
    _bridge(bm, rings)
    return mesh_object(name, bm, part, smooth=True, material=material)


def wing(name, x_le, z, chord, y0, y1, aoa=10, thickness=0.09, camber=-0.06, part=None, material=None, steps=12):
    """A straight wing element with the same section across its span."""
    return wing_span(name, lambda y: (x_le, z, chord, aoa), y0, y1, steps, thickness, camber, part, material)


def wing_te(station):
    """Trailing-edge point (x, z) of a wing station, for stacking slotted elements."""
    x_le, z, chord, aoa = station
    a = math.radians(aoa)
    return x_le - chord * math.cos(a), z + chord * math.sin(a)


def _bridge(bm, rows):
    """Skin consecutive rings of vertices and cap both ends."""
    k = len(rows[0])
    for r0, r1 in zip(rows, rows[1:]):
        for i in range(k):
            bm.faces.new((r0[i], r0[(i + 1) % k], r1[(i + 1) % k], r1[i]))
    bm.faces.new(rows[0])
    bm.faces.new(list(reversed(rows[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


def ribbon(name, pts, t, part=None, material=None, bevel=0.003):
    """A thin vertical sheet following a path in plan; pts are (x, y, z_bottom, z_top)."""
    bm = bmesh.new()
    rows = []
    for i, (x, y, zb, zt) in enumerate(pts):
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, len(pts) - 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(tx, ty) or 1
        nx, ny = -ty / ln * t / 2, tx / ln * t / 2
        rows.append([bm.verts.new(c) for c in ((x - nx, y - ny, zb), (x + nx, y + ny, zb), (x + nx, y + ny, zt), (x - nx, y - ny, zt))])
    _bridge(bm, rows)
    return mesh_object(name, bm, part, smooth=False, bevel=bevel, material=material)


def sheet_rows(name, rows, part=None, material=None, bevel=0.004):
    """A thin sheet built from horizontal slices: rows are (z, y_centre, thickness, x_front, x_back)."""
    bm = bmesh.new()
    rings = []
    for z, y, t, xf, xb in rows:
        rings.append([bm.verts.new(c) for c in ((xf, y - t / 2, z), (xb, y - t / 2, z), (xb, y + t / 2, z), (xf, y + t / 2, z))])
    _bridge(bm, rings)
    return mesh_object(name, bm, part, smooth=False, bevel=bevel, material=material)


def block(name, centre, size, rx=0.0, part=None, material=None, bevel=0.01):
    """A rounded box of `size` at `centre`, tilted `rx` degrees about the X axis."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    tilt = Matrix.Rotation(math.radians(rx), 3, "X")
    for v in bm.verts:
        v.co = Vector(centre) + tilt @ Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    return mesh_object(name, bm, part, smooth=True, bevel=bevel, material=material)


def rbox(name, x0, x1, y0, y1, z0, z1, sweep=0.0, part=None, material=None, bevel=0.012):
    """A rounded box; `sweep` moves it rearwards by that many metres per metre outboard."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    ylo = min(abs(y0), abs(y1))
    for v in bm.verts:
        u, w, h = v.co.x + 0.5, v.co.y + 0.5, v.co.z + 0.5
        y = y0 + (y1 - y0) * w
        v.co = (x0 + (x1 - x0) * u - sweep * (abs(y) - ylo), y, z0 + (z1 - z0) * h)
    return mesh_object(name, bm, part, smooth=True, bevel=bevel, material=material)


def build_car():
    WHITE = (0.8, 0.81, 0.83)
    RED = (0.55, 0.018, 0.025)
    M = {
        # the joint where the nose box bolts to the chassis bulkhead
        "nose": panel_lines(livery("nose_paint", WHITE, RED, "X", S.NOSE_TIP_X - 0.18, 9), seams=[((1, 0, 0), S.XA + 0.012, ())]),
        # painted down to a line that rises from the nose to the sidepods, bare carbon below
        "cell": panel_lines(
            livery("cell_paint", WHITE, RED, "Z", 9, 9, lower_z=0.3686, lower_tilt=0.0853),
            # the dash panel ahead of the cockpit, held by a row of fasteners across the top
            seams=[((1, 0, 0), 0.92, [((0, 0, 1), 0.5, 9)])],
            fasteners=[((1, 0, 0), 0.92, (0, 1, 0), 0.07, 0.014, [((0, 0, 1), 0.56, 9), ((0, 1, 0), 0.02, 0.2)])],
        ),
        "white": orange_peel(principled("paint_white", WHITE, rough=0.28, coat=1.0, coat_rough=0.02)),
        "red": orange_peel(principled("paint_red", RED, rough=0.28, coat=1.0, coat_rough=0.02)),
        # a red sweep down each sidepod, falling with the downwash ramp
        "pod": panel_lines(
            livery("sidepod_paint", WHITE, RED, (-0.12, 0.0, 1.0), 0.46, 0.53, lower_z=0.3),
            seams=[
                # the inlet surround, a separate panel swept back like the inlet itself
                ((1, 0.5, 0), 0.69, ()),
                # top panel to flank, along the shoulder
                ((-0.05, 0, 1), 0.415, [((1, 0, 0), -1.3, 0.6)]),
            ],
            fasteners=[((-0.05, 0, 1), 0.415, (1, 0, 0), 0.09, 0.014, [((1, 0, 0), -1.2, 0.5)])],
        ),
        # a red spine along the engine cover, sweeping down to the fin
        "cover": panel_lines(
            livery("cover_paint", WHITE, RED, (-0.25, 0.0, 1.0), 0.98, 9, lower_z=0.47),
            seams=[
                # where the cover meets the roll hoop and airbox
                ((1, 0, 0), -0.4, ()),
                # cover to sidepod, falling with the bodywork towards the gearbox
                ((-0.17, 0, 1), 0.722, [((1, 0, 0), -1.75, -0.4)]),
            ],
            fasteners=[((-0.17, 0, 1), 0.722, (1, 0, 0), 0.1, 0.014, [((1, 0, 0), -1.65, -0.45)])],
        ),
        "helmet": livery("helmet_paint", (0.9, 0.62, 0.05), RED, "Z", -0.035, 0.0),
        "carbon": carbon("carbon_gloss"),
        "carbon_satin": carbon("carbon_satin", gloss=False),
        "wingcarbon": carbon("carbon_wing", gloss=False),
        "visor": iridium_visor("visor"),
        "lens": principled("camera_lens", (0.01, 0.012, 0.02), rough=0.02, coat=1.0),
        "black": orange_peel(principled("gloss_black", (0.005, 0.005, 0.006), rough=0.08, coat=1.0)),
        "matte_black": principled("matte_black", (0.008, 0.008, 0.009), rough=0.6, spec=0.3),
        "rubber": tyre_rubber("rubber", S.TYRE_W_FRONT, S.TYRE_R_FRONT),
        "rim": principled("magnesium_rim", (0.05, 0.05, 0.055), rough=0.32, metal=0.9),
        "disc_cover": carbon("wheel_disc_carbon"),
        "nut": principled("wheel_nut", (0.12, 0.12, 0.13), rough=0.3, metal=1.0),
        "stripe": chequer("tyre_chequer", (0.85, 0.6, 0.04)),
        "rim_lip": principled("rim_lip_machined", (0.42, 0.42, 0.44), rough=0.22, metal=1.0),
        "spoke": principled("rim_spokes", (0.07, 0.07, 0.075), rough=0.3, metal=0.9),
        "axle": principled("axle_titanium", (0.62, 0.6, 0.58), rough=0.22, metal=1.0),
        "nut_ring": principled("nut_anodised", (0.6, 0.02, 0.03), rough=0.28, metal=0.7),
        "sidewall": principled("sidewall_text", (0.75, 0.75, 0.75), rough=0.6, spec=0.3),
        "titanium": heat_tinted_titanium("exhaust_titanium"),
        "plank": principled("plank", (0.5, 0.38, 0.24), rough=0.65, spec=0.3),
        # a deep red lens, faintly lit, as the rain lights look on a parked car
        "light": emissive("rain_light", (0.5, 0.012, 0.01), 0.8),
        "safety_light": emissive("mirror_safety_light", (1.0, 0.75, 0.35), 3),
        "mirror": principled("mirror_glass", (0.85, 0.86, 0.88), rough=0.02, metal=1.0),
        "pu_metal": brushed("pu_aluminium", (0.62, 0.62, 0.64)),
        "cast": grain(principled("cast_aluminium", (0.52, 0.52, 0.54), rough=0.42, metal=1.0), 650, 0.08),
        "wrinkle": grain(principled("wrinkle_black", (0.01, 0.01, 0.012), rough=0.62, spec=0.25), 1400, 0.3),
        "anodised_blue": principled("mgu_k_anodised", (0.02, 0.07, 0.3), rough=0.3, metal=1.0),
        "hv": principled("hv_orange", (0.8, 0.17, 0.015), rough=0.45),
        "hose": principled("coolant_hose", (0.02, 0.02, 0.022), rough=0.7, spec=0.3),
        "brake": principled("brake_disc", (0.05, 0.05, 0.05), rough=0.6),
        "decal_white": principled("decal_white", (0.9, 0.9, 0.9), rough=0.3, coat=1.0),
        "decal_yellow": principled("decal_yellow", (0.95, 0.68, 0.02), rough=0.3, coat=1.0),
        # suspension fairings: thin and round enough that gloss carbon mirrors the
        # studio strips like chrome, so a dark satin with a soft coat instead
        "strut": principled("strut_carbon", (0.012, 0.012, 0.014), rough=0.4, spec=0.3, coat=0.35, coat_rough=0.25),
        "clevis": brushed("clevis_steel", (0.3, 0.3, 0.32), rough=0.3),
        # the inside of a duct: light falls off down it, so it reads near black
        "void": principled("duct_void", (0.002, 0.002, 0.002), rough=0.9, spec=0.1),
    }
    XC = S.XC_PLANE

    # --- nose and survival cell share one family of cross-sections, so the nose
    #     joins the cell on a shared edge instead of pinching into it ---
    def under(x):
        # RV-BODY-FRONT underside: Z=125 at XF-1000, 225 at XC-1830, 195 at XC-875
        pts = [(S.fx(-1000), 0.125), (S.cx(-1830), 0.225), (S.cx(-875), 0.195)]
        for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
            if x1 <= x <= x0:
                return z0 + (z1 - z0) * (x0 - x) / (x0 - x1)
        return pts[-1][1]

    # nose: 200 mm wide at the tip, 1.2 m ahead of the front axle (RS-NOSE), its top
    # well inside the 11 m arc of RV-BODY-FRONT that rises to Z=568 at XA
    tip = S.NOSE_TIP_X
    nose_rings = [
        chassis_ring(tip + 0.018, 0.153, 0.185, 0.04, 0.036, r=0.014, arc=0.06),
        chassis_ring(tip, 0.134, 0.21, 0.092, 0.08, r=0.03, arc=0.14),
        chassis_ring(tip - 0.2, under(tip - 0.2) + 0.02, 0.272, 0.106, 0.092, r=0.04, arc=0.17),
        chassis_ring(tip - 0.5, under(tip - 0.5) + 0.02, 0.362, 0.119, 0.106, r=0.046, arc=0.21),
        chassis_ring(tip - 0.8, under(tip - 0.8) + 0.015, 0.45, 0.13, 0.122, r=0.05, arc=0.28),
    ]
    # the front bulkhead at XA: at least 284 x 310 mm here (RV-CH-FRONT-MIN)
    bulkhead = chassis_ring(S.XA, under(S.XA) + 0.008, 0.54, 0.145, r=0.05, arc=0.42)
    nose = skin("nose", nose_rings + [bulkhead], part="nose", material=M["nose"], cap_end=False)

    # survival cell: flat sides and a rounded top (RV-CH-FRONT-MIN), 380 mm wide at
    # XC-1330 and 490 x 415 mm at XC-875, where the top arc flattens to R=2500;
    # beside the cockpit it widens to the sidepods (RV-BODY-FRONT, up to 800 mm)
    cell_rings = [bulkhead]
    for xc_mm, w, zt, arc in ((-1600, 0.171, 0.585, 0.9), (-1330, 0.195, 0.615, 1.4), (-1100, 0.224, 0.635, 2.0), (-875, 0.25, 0.645, 2.5)):
        x = S.cx(xc_mm)
        cell_rings.append(chassis_ring(x, under(x) + 0.006, zt, w, r=0.05, arc=arc))
    cell_rings += [
        chassis_ring(0.3, 0.1, 0.645, 0.3, 0.2, r=0.06),
        chassis_ring(-0.05, 0.08, 0.67, 0.34, 0.2, r=0.06),
        chassis_ring(XC, 0.07, 0.74, 0.3, 0.2, r=0.06, arc=0.8),
        chassis_ring(XC - 0.08, 0.09, 0.72, 0.22, 0.15, r=0.05, arc=0.5),
    ]
    cell = skin("survival_cell", cell_rings, part="cell", material=M["cell"], cap_start=False)
    loft(
        "cockpit_rim",
        [
            dict(x=0.56, z=0.655, w=0.012, top=0.01, bot=0.01),
            dict(x=0.53, z=0.66, w=0.16, top=0.022, bot=0.02, n=4),
            dict(x=0.25, z=0.665, w=0.235, top=0.026, bot=0.02, n=4),
            dict(x=-0.1, z=0.675, w=0.24, top=0.028, bot=0.02, n=4),
            dict(x=XC + 0.02, z=0.7, w=0.21, top=0.04, bot=0.02, n=4),
            dict(x=XC - 0.02, z=0.7, w=0.01, top=0.01, bot=0.01),
        ],
        part="cell",
        material=M["carbon"],
        ring=24,
    )
    loft(
        "cockpit_opening",
        [
            dict(x=0.5, z=0.682, w=0.01, top=0.005, bot=0.005),
            dict(x=0.47, z=0.688, w=0.15, top=0.01, bot=0.008, n=5),
            dict(x=XC + 0.07, z=0.71, w=0.2, top=0.012, bot=0.01, n=5),
            dict(x=XC + 0.04, z=0.71, w=0.01, top=0.005, bot=0.005),
        ],
        part="cell",
        material=M["black"],
        ring=24,
    )
    # headrest padding, at least 95 mm thick beside the helmet (C12.x)
    for s in (1, -1):
        loft(
            f"headrest_{s}",
            [
                dict(x=0.04, y=s * 0.19, z=0.72, w=0.01, top=0.01, bot=0.01),
                dict(x=0.02, y=s * 0.19, z=0.72, w=0.05, top=0.05, bot=0.04, n=3),
                dict(x=XC + 0.03, y=s * 0.18, z=0.73, w=0.05, top=0.06, bot=0.04, n=3),
                dict(x=XC + 0.01, y=s * 0.18, z=0.73, w=0.01, top=0.01, bot=0.01),
            ],
            part="cell",
            material=M["matte_black"],
            ring=20,
        )

    # driver: a helmet shaped like one (long chin bar, flat crown, rear spoiler),
    # with the visor cut from a slightly larger shell where the eye-port is
    head = Vector((-0.07, 0, 0.765))
    shell = [
        dict(x=0.145, z=-0.04, w=0.035, top=0.03, bot=0.03),
        dict(x=0.13, z=-0.02, w=0.085, top=0.075, bot=0.07, n=2.4),
        dict(x=0.09, z=-0.005, w=0.113, top=0.105, bot=0.1, n=2.3),
        dict(x=0.02, z=0.0, w=0.124, top=0.122, bot=0.11, n=2.25),
        dict(x=-0.06, z=0.0, w=0.12, top=0.118, bot=0.1, n=2.3),
        dict(x=-0.12, z=-0.01, w=0.095, top=0.09, bot=0.085, n=2.4),
        dict(x=-0.15, z=-0.02, w=0.035, top=0.035, bot=0.035),
    ]
    helmet = loft("helmet", shell, ring=40, part="cell", material=M["helmet"])
    helmet.location = head
    visor = loft("visor", [dict(d, w=d["w"] + 0.003, top=d["top"] + 0.003, bot=d["bot"] + 0.003) for d in shell], ring=40, part="cell", material=M["visor"])
    visor.location = head
    port = rbox("visor_port", 0.035, 0.2, -0.105, 0.105, -0.012, 0.042, part="cell", bevel=0.02)
    port.location = head
    port.hide_render = port.hide_viewport = True
    cut = visor.modifiers.new("eye_port", "BOOLEAN")
    cut.operation = "INTERSECT"
    cut.solver = "EXACT"
    cut.object = port
    wing("helmet_spoiler", head.x - 0.07, head.z + 0.11, 0.06, -0.06, 0.06, aoa=-8, thickness=0.14, part="cell", material=M["helmet"], steps=4)

    # halo: front fixing at XC-975, Z=660; rear mounts on Z=695 (C12.4.2)
    hx, hz = S.HALO_FRONT
    side = [(-0.2, 0.25, S.HALO_REAR_Z), (-0.15, 0.262, 0.85), (0.0, 0.268, 0.905), (0.2, 0.245, 0.925), (0.36, 0.17, 0.93), (0.46, 0.07, 0.93)]
    hoop = [(x, -y, z) for x, y, z in side] + [(0.49, 0, 0.93)] + [(x, y, z) for x, y, z in reversed(side)]
    # the titanium hoop sits in a carbon fairing: a flattened oval, wider than it is tall
    curve_tube("halo", hoop, 0.027, part="cell", material=M["carbon"], oval=(0.036, 0.022))
    curve_tube("halo_pillar", [(0.49, 0, 0.925), (0.56, 0, 0.88), (0.63, 0, 0.78), (hx, 0, hz)], 0.028, part="cell", material=M["carbon"], oval=(0.03, 0.026))

    # mirrors: swept pods from Y=470 to 680 (RV-MIRROR-BODY), real mirror glass on the
    # back, the 2026 lateral safety light on the outer end, and both stays (C3.7.5)
    sweep = 0.08 / 0.21
    for s in (1, -1):
        loft(
            f"mirror_{s}",
            [
                dict(x=x, y=s * 0.575, z=0.68, w=w, top=h, bot=h, n=3.2, sx=-s * sweep)
                for x, w, h in ((0.524, 0.07, 0.008), (0.518, 0.092, 0.022), (0.5, 0.1, 0.031), (0.468, 0.102, 0.034), (0.436, 0.101, 0.033), (0.428, 0.097, 0.028))
            ],
            part="cell",
            material=M["white"],
        )
        rbox(f"mirror_glass_{s}", 0.424, 0.432, s * 0.487, s * 0.663, 0.658, 0.702, sweep, part="cell", material=M["mirror"], bevel=0.004)
        rbox(f"mirror_light_{s}", 0.375, 0.43, s * 0.672, s * 0.679, 0.672, 0.688, 0, part="cell", material=M["safety_light"], bevel=0.003)
        strut(f"mirror_inner_stay_{s}", (0.49, s * 0.24, 0.62), (0.47, s * 0.49, 0.66), chord=0.06, thickness=0.014, part="cell", material=M["carbon"])
        plate(f"mirror_rear_stay_{s}", [(0.4, 0.66), (0.43, 0.66), (0.3, 0.55), (0.2, 0.5), (0.17, 0.52)], s * 0.56, 0.01, part="cell", material=M["carbon"])

    # TV cameras (C8.16). Position 2: bullet pods either side of the nose, inside
    # RV-CAMERA-2 (XF-150 to -450, Z 325-550, under the line from the nose tip to XA)
    for s in (1, -1):
        pod = lathe_x(f"camera_2_{s}", [(0.0, 1.955), (0.012, 1.956), (0.02, 1.948), (0.021, 1.9), (0.02, 1.81), (0.012, 1.79), (0.0, 1.785)], 0.425, part="nose", material=M["matte_black"])
        pod.location.y = s * 0.27
        lens = lathe_x(f"camera_2_lens_{s}", [(0.0, 1.9575), (0.011, 1.9565), (0.011, 1.954)], 0.425, part="nose", material=M["lens"])
        lens.location.y = s * 0.27
        strut(f"camera_2_stalk_{s}", (1.865, s * 0.12, 0.39), (1.865, s * 0.255, 0.422), chord=0.06, thickness=0.012, part="nose", material=M["wingcarbon"])
    # position 1 looks back at the driver from behind the halo's front mount;
    # position 5 (the 360 camera) sits on the chassis ahead of XC-1250
    rbox("camera_1", 0.575, 0.63, -0.028, 0.028, 0.64, 0.682, part="cell", material=M["matte_black"], bevel=0.008)
    loft("camera_5", [dict(x=1.05, z=0.618, w=0.004, top=0.004, bot=0.004), dict(x=1.04, z=0.62, w=0.03, top=0.028, bot=0.01, n=2.4), dict(x=0.96, z=0.625, w=0.03, top=0.026, bot=0.01, n=2.4), dict(x=0.95, z=0.625, w=0.004, top=0.004, bot=0.004)], ring=24, part="cell", material=M["matte_black"])
    # driver-cooling inlet on the chassis top (RV-DRI-COOL: XA+100 to +525, Y<125,
    # Z 550-675) and the CCU antenna behind it (C3.13.3, C8.5.4)
    loft(
        "driver_cooling",
        [
            dict(x=1.375, z=0.592, w=0.046, top=0.024, bot=0.02, n=3),
            dict(x=1.36, z=0.594, w=0.048, top=0.026, bot=0.02, n=3),
            dict(x=1.25, z=0.6, w=0.042, top=0.016, bot=0.02, n=3),
            dict(x=1.14, z=0.605, w=0.012, top=0.003, bot=0.01, n=3),
        ],
        ring=28,
        part="cell",
        material=M["cell"],
    )
    loft("driver_cooling_mouth", [dict(x=1.377, z=0.594, w=0.038, top=0.017, bot=0.012, n=3), dict(x=1.366, z=0.594, w=0.038, top=0.017, bot=0.012, n=3)], ring=28, part="cell", material=M["matte_black"], subsurf=1)
    strut("ccu_antenna", (0.86, 0, 0.625), (0.83, 0, 0.71), chord=0.03, thickness=0.006, nose_down=0, part="cell", material=M["matte_black"])

    pods = {}
    # --- sidepods: swept inlet (RV-SIDEPOD), up to 715 mm wide and Z=600 tall,
    #     tapering to 575 mm at XR-500 (RV-EC), deeply undercut ---
    for s in (1, -1):
        tag = "l" if s > 0 else "r"
        pods[s] = loft(
            f"sidepod_{tag}",
            [
                dict(x=0.56, y=s * 0.52, z=0.45, w=0.16, top=0.09, bot=0.07, n=4, sx=-0.5 * s),
                dict(x=0.55, y=s * 0.52, z=0.45, w=0.175, top=0.1, bot=0.09, n=4, sx=-0.5 * s),
                # the top falls away soon after the inlet (the downwash ramp every 2026 car has) and the
                # flanks tuck in hard below the shoulder (the undercut)
                dict(x=0.35, y=s * 0.53, z=0.45, w=0.19, top=0.13, bot=0.31, wb=0.045, n=3.4, sx=-0.3 * s),
                dict(x=0.0, y=s * 0.5, z=0.42, w=0.2, top=0.12, bot=0.3, wb=0.035, n=3.2),
                dict(x=-0.4, y=s * 0.44, z=0.38, w=0.19, top=0.1, bot=0.27, wb=0.035, n=3.0),
                dict(x=-0.9, y=s * 0.34, z=0.34, w=0.14, top=0.08, bot=0.24, wb=0.035, n=2.8),
                dict(x=-1.4, y=s * 0.24, z=0.3, w=0.09, top=0.07, bot=0.2, n=2.6),
                dict(x=-1.75, y=s * 0.17, z=0.29, w=0.05, top=0.05, bot=0.16, n=2.6),
                dict(x=-1.78, y=s * 0.17, z=0.3, w=0.01, top=0.01, bot=0.01),
            ],
            part="sidepods",
            material=M["pod"],
        )
        loft(
            f"sidepod_inlet_{tag}",
            [
                dict(x=0.566, y=s * 0.52, z=0.455, w=0.01, top=0.008, bot=0.008, sx=-0.5 * s),
                dict(x=0.562, y=s * 0.52, z=0.455, w=0.15, top=0.072, bot=0.058, n=4.5, sx=-0.5 * s),
                dict(x=0.52, y=s * 0.52, z=0.455, w=0.14, top=0.065, bot=0.05, n=4.5, sx=-0.5 * s),
                dict(x=0.51, y=s * 0.52, z=0.455, w=0.01, top=0.008, bot=0.008, sx=-0.5 * s),
            ],
            part="sidepods",
            material=M["black"],
            ring=24,
        )
        for i in range(6):
            x = -0.32 - i * 0.075
            slab(
                f"louvre_{tag}_{i}",
                [(x, s * 0.38), (x - 0.03, s * 0.38), (x - 0.03, s * 0.54), (x, s * 0.54)],
                0.535 - i * 0.009,
                0.543 - i * 0.009,
                part="sidepods",
                material=M["black"],
                bevel=0.002,
            )

    # --- engine cover: spine from Z=967 behind the roll hoop down to Z=570 at the
    #     gearbox (RS-EC), with the airbox and the shark fin ---
    cover = loft(
        "engine_cover",
        [
            dict(x=-0.27, z=0.8, w=0.12, top=0.14, bot=0.1),
            dict(x=-0.31, z=0.79, w=0.15, top=0.17, bot=0.2, n=2.6),
            dict(x=-0.6, z=0.72, w=0.2, top=0.24, bot=0.35, wb=0.3, n=3.0),
            dict(x=-0.9, z=0.65, w=0.2, top=0.26, bot=0.4, wb=0.28, n=3.0),
            dict(x=-1.3, z=0.55, w=0.15, top=0.2, bot=0.4, wb=0.2, n=3.0),
            dict(x=-1.6, z=0.48, w=0.1, top=0.12, bot=0.33, n=2.8),
            dict(x=-1.78, z=0.45, w=0.075, top=0.1, bot=0.25, n=2.6),
            dict(x=-1.8, z=0.45, w=0.01, top=0.01, bot=0.01),
        ],
        part="engineCover",
        material=M["cover"],
    )
    # the deck that closes the slot between the cover's flanks and the sidepods' shoulders,
    # so the engine doesn't show through from above; it lifts off with the cover
    for s in (1, -1):
        slab(f"engine_bay_deck_{s}", [(-0.27, s * 0.12), (-0.27, s * 0.3), (-0.6, s * 0.3), (-1.0, s * 0.22), (-1.0, s * 0.12)], 0.39, 0.4, part="engineCover", material=M["carbon_satin"], bevel=0.003)
    loft(
        "airbox_inlet",
        [
            dict(x=-0.285, z=0.89, w=0.01, top=0.008, bot=0.008),
            dict(x=-0.29, z=0.89, w=0.075, top=0.055, bot=0.045, n=2.2),
            dict(x=-0.35, z=0.89, w=0.07, top=0.05, bot=0.04, n=2.2),
            dict(x=-0.36, z=0.89, w=0.01, top=0.008, bot=0.008),
        ],
        part="engineCover",
        material=M["black"],
        ring=24,
    )
    # position 4: the T-camera on top of the roll hoop, forward of XC+80, and
    # position 3 either side of it (XC to XC+300, Z 840-900, inner face Y 120-170)
    strut("t_cam_stalk", (-0.335, 0, 0.95), (-0.325, 0, 1.0), chord=0.04, thickness=0.012, nose_down=0, part="engineCover", material=M["matte_black"])
    rbox("t_cam", -0.3, -0.355, -0.085, 0.085, 0.995, 1.028, part="engineCover", material=M["matte_black"], bevel=0.01)
    for s in (1, -1):
        lathe_x(f"camera_3_{s}", [(0.0, -0.302), (0.012, -0.303), (0.019, -0.312), (0.02, -0.38), (0.012, -0.41), (0.0, -0.415)], 0.87, part="engineCover", material=M["matte_black"]).location.y = s * 0.163
    plate(
        "shark_fin",
        [(-0.7, 0.955), (-1.0, 0.93), (-1.375, 0.85), (-1.7, 0.815), (-1.76, 0.62), (-1.5, 0.66), (-1.2, 0.78), (-0.9, 0.89)],
        0,
        0.01,
        part="engineCover",
        material=M["red"],
    )
    # --- power unit, hidden under the engine cover until the car comes apart (C5): the
    #     1.6-litre 90-degree V6 bolted to the back of the survival cell, its single turbo
    #     behind it (no MGU-H from 2026), the MGU-K on the crankcase's right side and the
    #     battery under the fuel cell, joined by high-voltage cables in safety orange ---
    crank_z = 0.16
    # the engine's front face and back face; set back from the cell so the heads clear the
    # gap between the cockpit, the engine cover and the sidepods' shoulders
    x0, x1 = -0.47, -1.02
    pitch = 0.106  # cylinder spacing: 80 mm bores (C5.2.4) with walls between
    loft(
        "pu_crankcase",
        [
            dict(x=x0, z=crank_z - 0.02, w=0.1, top=0.1, bot=0.09, wb=0.06, n=4),
            dict(x=x0 - 0.012, z=crank_z - 0.02, w=0.125, top=0.12, bot=0.1, wb=0.075, n=4),
            dict(x=x1 + 0.012, z=crank_z - 0.02, w=0.125, top=0.12, bot=0.1, wb=0.075, n=4),
            dict(x=x1, z=crank_z - 0.02, w=0.1, top=0.1, bot=0.09, wb=0.06, n=4),
        ],
        part="powerUnit",
        material=M["cast"],
        subsurf=1,
    )
    crank = Vector(((x0 + x1) / 2, 0, crank_z))
    for s in (1, -1):
        axis = Vector((0, s * math.sqrt(0.5), math.sqrt(0.5)))  # each bank 45 degrees off vertical
        out = Vector((0, s * math.sqrt(0.5), -math.sqrt(0.5)))
        fwd = Vector((s * 0.022, 0, 0))  # the left bank sits half a crank throw ahead of the right
        block(f"pu_block_{s}", tuple(crank + fwd + axis * 0.105), (0.4, 0.125, 0.11), rx=-45 * s, part="powerUnit", material=M["cast"], bevel=0.01)
        block(f"pu_bank_{s}", tuple(crank + fwd + axis * 0.19), (0.41, 0.13, 0.075), rx=-45 * s, part="powerUnit", material=M["cast"], bevel=0.012)
        block(f"pu_cam_cover_{s}", tuple(crank + fwd + axis * 0.236), (0.38, 0.11, 0.022), rx=-45 * s, part="powerUnit", material=M["wrinkle"], bevel=0.008)
        for i in (-1, 0, 1):
            at = crank + fwd + Vector((i * pitch, 0, 0))
            # an ignition coil on each cylinder, down the middle of the cam cover
            rod(f"pu_coil_{s}_{i}", at + axis * 0.244, at + axis * 0.276, r=0.011, part="powerUnit", material=M["matte_black"])
            # exhaust ports on the outside of the vee; the primaries sweep down and back to a collector
            port = at + axis * 0.19 + out * 0.062
            curve_tube(
                f"pu_primary_{s}_{i}",
                [tuple(port), tuple(port + out * 0.045), (port.x - 0.07, port.y + s * 0.02, port.z - 0.075), (x1 - 0.005, s * 0.165, 0.26 + 0.012 * i), (x1 - 0.035, s * 0.15, 0.275)],
                0.016,
                part="powerUnit",
                material=M["titanium"],
            )
        curve_tube(f"pu_collector_{s}", [(x1 - 0.03, s * 0.152, 0.272), (x1 - 0.08, s * 0.13, 0.3), (x1 - 0.12, s * 0.075, 0.355), (x1 - 0.135, s * 0.04, 0.37)], 0.026, part="powerUnit", material=M["titanium"])
    # the intake plenum in the vee, fed by the compressor behind it
    loft(
        "pu_plenum",
        [
            dict(x=x0 - 0.02, z=0.41, w=0.03, top=0.02, bot=0.02),
            dict(x=x0 - 0.05, z=0.405, w=0.06, top=0.045, bot=0.035, n=3),
            dict(x=x1 + 0.03, z=0.41, w=0.065, top=0.05, bot=0.04, n=3),
            dict(x=x1 + 0.01, z=0.42, w=0.04, top=0.03, bot=0.03),
        ],
        part="powerUnit",
        material=M["carbon_satin"],
    )

    def volute(name, xc, r, tube, material):
        """A turbo scroll: a doughnut round the shaft with a hub on its open face."""
        ring = [(r + tube * math.cos(a), xc + tube * math.sin(a)) for a in (2 * math.pi * k / 20 for k in range(21))]
        obj = lathe_x(name, ring, z=turbo_z, part="powerUnit", material=material, steps=48)
        lathe_x(f"{name}_hub", [(0.0, xc - tube * 0.6), (r * 0.8, xc - tube * 0.6), (r, xc), (r * 0.8, xc + tube * 0.6), (0.0, xc + tube * 0.6)], z=turbo_z, part="powerUnit", material=material, steps=48)
        return obj

    turbo_z = 0.39
    # compressor and turbine back to back on one shaft, just behind the engine
    volute("pu_compressor", x1 - 0.045, 0.05, 0.032, M["cast"])
    lathe_x("pu_turbo_shaft", [(0.0, x1 - 0.07), (0.03, x1 - 0.07), (0.03, x1 - 0.12), (0.0, x1 - 0.12)], z=turbo_z, part="powerUnit", material=M["pu_metal"])
    volute("pu_turbo", x1 - 0.15, 0.045, 0.03, M["titanium"])
    curve_tube("pu_charge_pipe", [(x1 - 0.045, 0.06, 0.44), (x1 - 0.04, 0.03, 0.485), (x1 - 0.015, 0.0, 0.48), (x1 + 0.02, 0, 0.445)], 0.028, part="powerUnit", material=M["pu_metal"])
    curve_tube("pu_downpipe", [(x1 - 0.18, 0, turbo_z), (-1.36, 0, 0.415), (-1.55, 0, 0.44), (S.EXHAUST_EXIT_X + 0.42, 0, S.EXHAUST_Z)], 0.05, part="powerUnit", material=M["titanium"])

    # MGU-K: a finned motor on the crankcase, geared to the crank
    fins = [(0.062, x0 - 0.04)] + [(0.062 + 0.006 * (k % 2), x0 - 0.05 - 0.012 * k) for k in range(15)] + [(0.062, x0 - 0.23)]
    mgu = lathe_x("pu_mgu_k", [(0.0, x0 - 0.035), (0.05, x0 - 0.035)] + fins + [(0.045, x0 - 0.24), (0.0, x0 - 0.24)], z=0.15, part="powerUnit", material=M["anodised_blue"], steps=64)
    mgu.location.y = -0.19
    # the battery under the fuel cell, in a carbon case with its high-voltage connector
    block("pu_battery", (-0.23, 0, 0.15), (0.28, 0.36, 0.11), part="powerUnit", material=M["carbon_satin"], bevel=0.012)
    block("pu_battery_connector", (-0.376, -0.12, 0.16), (0.018, 0.06, 0.04), part="powerUnit", material=M["hv"], bevel=0.004)
    warning_triangle("hv_battery", Matrix.Translation((-0.23, 0.0, 0.2062)) @ Matrix.Rotation(-math.pi / 2, 4, "Z"), M, part="powerUnit", side=0.06)
    for k, dz in enumerate((-0.012, 0.012)):
        curve_tube(f"pu_hv_cable_{k}", [(-0.384, -0.12, 0.16 + dz), (-0.42, -0.15, 0.165 + dz), (x0 + 0.01, -0.19, 0.17 + dz), (x0 - 0.035, -0.205, 0.175 + dz)], 0.007, part="powerUnit", material=M["hv"])
    loft(
        "pu_bellhousing",
        [
            dict(x=x1, z=0.18, w=0.09, top=0.08, bot=0.08),
            dict(x=-1.4, z=0.22, w=0.095, top=0.09, bot=0.1, n=3),
            dict(x=-1.62, z=0.26, w=0.12, top=0.12, bot=0.14, n=3),
            dict(x=-1.7, z=0.27, w=0.14, top=0.13, bot=0.16, n=3),
        ],
        part="powerUnit",
        material=M["carbon_satin"],
        cap=True,
    )

    # gearbox casing between the rear wheels
    loft(
        "gearbox",
        [
            dict(x=-1.7, z=0.27, w=0.14, top=0.13, bot=0.16),
            dict(x=-2.0, z=0.28, w=0.12, top=0.11, bot=0.14),
            dict(x=-2.02, z=0.28, w=0.01, top=0.01, bot=0.01),
        ],
        part="powerUnit",
        material=M["carbon_satin"],
        ring=20,
    )
    # one tailpipe, 110 mm bore, exiting 395 mm behind the rear axle (C3.9.2, RV-TAILPIPE)
    r_out = S.EXHAUST_BORE / 2 + 0.006
    lathe_x(
        "exhaust",
        [(r_out, S.EXHAUST_EXIT_X + 0.42), (r_out, S.EXHAUST_EXIT_X), (S.EXHAUST_BORE / 2, S.EXHAUST_EXIT_X), (S.EXHAUST_BORE / 2, S.EXHAUST_EXIT_X + 0.3)],
        z=S.EXHAUST_Z,
        part="powerUnit",
        material=M["titanium"],
    )
    lathe_x("exhaust_inner", [(0.0, S.EXHAUST_EXIT_X + 0.14), (S.EXHAUST_BORE / 2, S.EXHAUST_EXIT_X + 0.14)], z=S.EXHAUST_Z, part="powerUnit", material=M["matte_black"])
    # crash structure (RV-TAIL) with the rain light on its tail
    loft(
        "crash_structure",
        [
            dict(x=-1.95, z=0.3, w=0.13, top=0.08, bot=0.1),
            dict(x=-2.3, z=0.29, w=0.09, top=0.07, bot=0.08),
            dict(x=-2.58, z=0.28, w=0.06, top=0.055, bot=0.055),
            dict(x=-2.6, z=0.28, w=0.01, top=0.01, bot=0.01),
        ],
        part="rearWing",
        material=M["carbon"],
        ring=20,
    )
    light = slab("rain_light", [(-2.588, -0.035), (-2.588, 0.035), (-2.612, 0.035), (-2.612, -0.035)], 0.245, 0.31, part="rearWing", material=M["light"], bevel=0.003)

    # --- floor: 770 mm half width, 890 at the front corners (RV-FLOOR-FOOT), 365 mm
    #     at the diffuser; tunnels, floor boards, plank and diffuser ---
    half = [(1.125, 0.1), (0.9, 0.17), (0.9, 0.85), (0.8, 0.89), (0.72, 0.89), (0.45, 0.77), (-1.515, 0.70), (-1.515, 0.40), (-1.7, 0.365), (-2.15, 0.365), (-2.15, 0.345), (-1.25, 0.345)]
    outline = [(1.125, 0.0)] + half + [(-1.25, 0.0)] + [(x, -y) for x, y in reversed(half)]
    slab("floor", outline, 0.0, 0.015, part="floor", material=M["carbon_satin"])
    plank_half = [(1.12, 0.075), (0.86, 0.125), (-0.55, 0.125), (-1.5, 0.05)]
    plank = [(1.12, 0.0)] + plank_half + [(-1.5, 0.0)] + [(x, -y) for x, y in reversed(plank_half)]
    slab("plank", plank, -0.01, 0.0, part="floor", material=M["plank"], bevel=0.003)
    # the raised floor body (tunnel roofs and fences) under the chassis (RV-FLOOR-BODY)
    loft(
        "floor_body",
        [
            dict(x=1.2, z=0.05, w=0.05, top=0.03, bot=0.03),
            dict(x=0.9, z=0.1, w=0.25, top=0.1, bot=0.09, n=5),
            dict(x=0.3, z=0.12, w=0.38, top=0.12, bot=0.11, n=6),
            dict(x=-0.8, z=0.1, w=0.39, top=0.1, bot=0.09, n=6),
            dict(x=-1.2, z=0.12, w=0.3, top=0.1, bot=0.11, n=5),
            dict(x=-1.5, z=0.14, w=0.24, top=0.07, bot=0.13, n=4),
            dict(x=-1.52, z=0.14, w=0.01, top=0.01, bot=0.01),
        ],
        part="floor",
        material=M["carbon_satin"],
        subsurf=1,
    )
    for s in (1, -1):
        # floor edge lip
        ribbon(f"floor_edge_{s}", [(0.72, s * 0.885, 0.0, 0.04), (0.45, s * 0.768, 0.0, 0.06), (-0.5, s * 0.735, 0.0, 0.07), (-1.515, s * 0.70, 0.0, 0.06)], 0.01, part="floor", material=M["carbon"])
        # floor boards, new for 2026 (RV-FLOOR-BOARD, RS-FLOOR-BOARD), and their brace
        ribbon(
            f"floor_board_{s}",
            # tallest just behind the front wheel, sweeping down towards the sidepod
            [(0.9, s * 0.85, 0.015, 0.24), (0.75, s * 0.84, 0.015, 0.26), (0.6, s * 0.81, 0.015, 0.22), (0.45, s * 0.78, 0.015, 0.15), (0.3, s * 0.75, 0.015, 0.09), (0.22, s * 0.735, 0.015, 0.05)],
            0.01,
            part="floor",
            material=M["wingcarbon"],
        )
        y0, y1 = (0.2, 0.84) if s > 0 else (-0.84, -0.2)
        wing(f"floor_board_brace_{s}", 0.88, 0.25, 0.12, y0, y1, aoa=0, thickness=0.1, part="floor", material=M["wingcarbon"], steps=6)
        # turning vanes under the sidepod inlet (RV-FLOOR-LED)
        for i, y in enumerate((0.36, 0.46, 0.56)):
            plate(f"floor_vane_{s}_{i}", [(0.475, 0.015), (0.475, 0.12), (0.33, 0.1), (0.325, 0.015)], s * y, 0.008, part="floor", material=M["carbon"])
        # diffuser sidewall (RS-FLOOR-SIDEWALL)
        ribbon(f"diffuser_side_{s}", [(-1.25, s * 0.355, 0.0, 0.08), (-1.5, s * 0.355, 0.0, 0.19), (-2.15, s * 0.355, 0.0, 0.27)], 0.02, part="floor", material=M["carbon_satin"])
        # floor winglet (C3.5.8)
        y0, y1 = (0.18, 0.33) if s > 0 else (-0.33, -0.18)
        wing(f"floor_winglet_{s}", S.FLOOR_WINGLET[0] + 0.06, S.FLOOR_WINGLET[1], 0.1, y0, y1, aoa=12, thickness=0.09, part="floor", material=M["wingcarbon"], steps=6)
    # tunnel roof rising to the diffuser exit at Z=250
    plate("diffuser", [(-1.25, 0.06), (-1.5, 0.17), (-2.15, 0.25), (-2.15, 0.265), (-1.5, 0.185), (-1.25, 0.075)], 0, 0.71, part="floor", material=M["carbon_satin"], bevel=0.006)
    for y in (-0.25, -0.12, 0.12, 0.25):
        plate(f"diffuser_strake_{y}", [(-1.4, 0.012), (-1.5, 0.175), (-2.15, 0.255), (-2.15, 0.012)], y, 0.008, part="floor", material=M["carbon"])

    # --- front wing: three elements, 10 mm slots (C3.10.1); leading edge swept from
    #     XF-1225 to XF-1000 and the profiles rising outboard (RV-FW-PROFILES) ---
    span = S.FW_HALF_SPAN

    def fw_main(y):
        t = min(abs(y) / span, 1)
        return 2.775 - 0.225 * t, 0.072 + 0.045 * t**1.5, 0.2 - 0.04 * t, 3 + 3 * t

    # The flaps stay flat by the nose, then grow in chord and steepen outboard, so that they sweep
    # up to meet the endplate as on every 2026 wing.
    def outboard(y):
        t = min(max((abs(y) - 0.18) / (span - 0.18), 0), 1)
        return t * t * (3 - 2 * t)

    def fw_flap1(y):
        t = outboard(y)
        x, z = wing_te(fw_main(y))
        return x + 0.022, z + 0.016, 0.1 + 0.04 * t, 14 + 12 * t

    def fw_flap2(y):
        t = outboard(y)
        x, z = wing_te(fw_flap1(y))
        return x + 0.02, z + 0.016, 0.08 + 0.035 * t, 24 + 16 * t

    wing_span("fw_main", fw_main, -span, span, steps=32, thickness=0.08, part="frontWing", material=M["wingcarbon"])
    for s in (1, -1):
        y0, y1 = (0.1, 0.664) if s > 0 else (-0.664, -0.1)  # flaps stop inside the endplate
        # bare carbon, but for the colour on the top flap
        for flap, station, mat in (("fw_flap1", fw_flap1, M["wingcarbon"]), ("fw_flap2", fw_flap2, M["red"])):
            obj = wing_span(f"{flap}_{s}", station, y0, y1, steps=16, thickness=0.085, part="frontWing", material=mat)
            # the flap turns about its own leading edge in Straight Mode
            root, tip = Vector((station(y0)[0], y0, station(y0)[1])), Vector((station(y1)[0], y1, station(y1)[1]))
            axis = (tip - root).normalized()
            obj["pivot"], obj["axis"] = tuple(root), tuple(axis if axis.y > 0 else -axis)
        # endplate (RV-FWEP-BODY): a flat sheet between Y=575 and 680, cut at the back by a
        # 925 mm cylinder round the front axle so it clears the tyre. The volume reaches Z=375,
        # but the 2026 cars use only its lower part: low endplates, the top front corner eased, the
        # flaps ending against the inside
        def tyre_cut(z):
            return S.XF_AXLE + math.sqrt(0.4625**2 - (z - 0.36) ** 2) + 0.015

        rows = []
        for i in range(13):
            k = i / 12
            z = 0.078 + (0.3 - 0.078) * k
            # the leading edge leans back more and more towards the top, giving a curved top corner
            xf = min(2.6, S.fx(-1050 + (z * 1000 - 250) * 2.4)) - 0.012 * (1 - k) - 0.05 * k**3
            rows.append((z, s * 0.664, S.FW_ENDPLATE_T, xf, tyre_cut(z)))
        sheet_rows(f"fw_endplate_{s}", rows, part="frontWing", material=M["wingcarbon"])
        # footplates (RV-FWEP-IFP / OFP): a flat foot under the endplate and an outer
        # foot that sweeps out to Y=900 ahead of the tyre, up to Z=170
        slab(
            f"fw_footplate_{s}",
            [(2.58, s * 0.6), (2.58, s * 0.69), (2.4, s * 0.745), (2.2, s * 0.815), (2.0, s * 0.875), (1.985, s * 0.875), (1.97, s * 0.6)],
            0.075,
            0.083,
            part="frontWing",
            material=M["wingcarbon"],
            bevel=0.003,
        )
        ribbon(
            f"fw_outer_foot_{s}",
            [(2.52, s * 0.695, 0.075, 0.095), (2.38, s * 0.75, 0.075, 0.12), (2.22, s * 0.815, 0.075, 0.145), (2.08, s * 0.865, 0.075, 0.16), (1.995, s * 0.89, 0.075, 0.15)],
            0.01,
            part="frontWing",
            material=M["wingcarbon"],
        )
        # dive plane off the endplate (RV-FWEP-DIVEPLANE: XF-950 to -550, Z 175-340)
        y0, y1 = (0.668, 0.86) if s > 0 else (-0.86, -0.668)
        wing_span(f"fw_diveplane_{s}", lambda y: (2.36 - 0.06 * (abs(y) - 0.668) / 0.19, 0.24 - 0.03 * (abs(y) - 0.668) / 0.19, 0.08, 10), y0, y1, steps=6, thickness=0.1, part="frontWing", material=M["wingcarbon"])
        # strakes under the wing, inboard of the endplate (RV-FW-STRAKE: Y 450-555)
        for y in (0.49, 0.545):
            x_le, z_le, chord, aoa = fw_main(y)
            plate(f"fw_strake_{s}_{y}", [(x_le - 0.02, z_le - 0.01), (x_le - chord * 0.9, z_le - 0.012), (x_le - chord * 0.9, z_le - 0.04), (x_le - 0.06, z_le - 0.035)], s * y, 0.006, part="frontWing", material=M["wingcarbon"], bevel=0.002)
        # twin pylons, Y=50 to 150 (RV-FW-PYLON)
        plate(f"fw_pylon_{s}", [(2.72, 0.08), (2.7, 0.16), (2.56, 0.18), (2.52, 0.09)], s * 0.06, S.FW_PYLON_T * 0.6, part="frontWing", material=M["wingcarbon"])

    # --- rear wing: profiles to Y=575 whose underside rises from Z=725 to 785
    #     outboard (RV-RW-PROFILES), endplates that curve in to the brace, twin pylons ---
    rs = S.RW_HALF_SPAN

    def spoon(y):
        t = min(max((abs(y) - 0.15) / (rs - 0.15), 0), 1)
        return 0.04 * t * t * (3 - 2 * t)

    wing_span("rw_main", lambda y: (-2.02, 0.73 + spoon(y), 0.25, 8), -rs, rs, steps=24, thickness=0.11, part="rearWing", material=M["wingcarbon"])
    def rw_flap_station(y):
        return -2.255, 0.785 + spoon(y), 0.23, 22

    rw_flap = wing_span("rw_flap", rw_flap_station, -rs + 0.01, rs - 0.01, steps=24, thickness=0.09, part="rearWing", material=M["red"])
    rw_flap["pivot"], rw_flap["axis"] = (-2.255, 0.0, 0.785), (0.0, 1.0, 0.0)
    # Gurney flap: a 12 mm lip standing up along the flap's trailing edge, part of the flap so it moves with it
    gx, gz = wing_te(rw_flap_station(0))
    ys = [-rs + 0.012 + (2 * rs - 0.024) * k / 16 for k in range(17)]
    gurney = ribbon("rw_gurney", [(gx + 0.002, y, gz + spoon(y) - 0.002, gz + spoon(y) + 0.012) for y in ys], 0.004, part="rearWing", material=M["wingcarbon"])
    gurney["pivot"], gurney["axis"] = rw_flap["pivot"], rw_flap["axis"]
    loft(
        "rw_actuator_fairing",
        [
            dict(x=-2.19, z=0.875, w=0.006, top=0.006, bot=0.006),
            dict(x=-2.22, z=0.878, w=0.03, top=0.034, bot=0.026, n=2.2),
            dict(x=-2.34, z=0.88, w=0.034, top=0.036, bot=0.028, n=2.2),
            dict(x=-2.46, z=0.876, w=0.022, top=0.024, bot=0.02, n=2.2),
            dict(x=-2.49, z=0.874, w=0.006, top=0.006, bot=0.006),
        ],
        part="rearWing",
        material=M["wingcarbon"],
        ring=16,
    )

    def rw_endplate_rows(s):
        rows = []
        for i in range(15):
            z = 0.31 + (0.87 - 0.31) * i / 14
            inner = 0.345 if z <= 0.425 else (0.345 + (z - 0.425) / 0.275 * 0.19 if z <= 0.7 else 0.535)
            outer = 0.375 if z <= 0.375 else (0.375 + (z - 0.375) / 0.3 * 0.2 if z <= 0.675 else 0.575)
            xf = -2.225 + (z - 0.31) / 0.39 * 0.21 if z <= 0.7 else (-2.015 if z <= 0.8 else -2.015 - (z - 0.8) / 0.07 * 0.085)
            xb = -2.475 - (z - 0.31) / 0.56 * 0.115
            rows.append((z, s * (inner + outer) / 2, 0.014, xf, xb))
        return rows

    for s in (1, -1):
        sheet_rows(f"rw_endplate_{s}", rw_endplate_rows(s), part="rearWing", material=M["wingcarbon"])
        plate(f"rw_pylon_{s}", [(-1.9, 0.32), (-1.93, 0.45), (-2.06, 0.75), (-2.2, 0.76), (-2.22, 0.6), (-2.2, 0.32)], s * 0.085, S.RW_PYLON_T, part="rearWing", material=M["wingcarbon"])
        for y in (0.2, 0.35, 0.5)[: S.RW_SEPARATOR_PAIRS]:
            dz = spoon(y)
            plate(f"rw_separator_{s}_{y}", [(-2.245, 0.775 + dz), (-2.285, 0.775 + dz), (-2.285, 0.8 + dz), (-2.245, 0.8 + dz)], s * y, 0.008, part="rearWing", material=M["wingcarbon"])
        # the two extra rain lights, new for 2026, in the endplates' trailing edges
        # between Z=700 and 870, facing rearwards (C14.3.3)
        def te(z):
            return -2.475 - (z - 0.31) / 0.56 * 0.115

        plate(f"rw_light_{s}", [(te(0.72) + 0.004, 0.72), (te(0.85) + 0.004, 0.85), (te(0.85) - 0.003, 0.85), (te(0.72) - 0.003, 0.72)], s * 0.555, 0.016, part="rearWing", material=M["light"], bevel=0.002)
        text_decal(
            f"rw_name_{s}",
            "LIGHTS OUT",
            Matrix.Translation((-2.35, s * 0.5665, 0.775)) @ (Matrix.Rotation(math.pi, 4, "Z") if s > 0 else Matrix()) @ Matrix.Rotation(math.pi / 2, 4, "X"),
            0.058,
            M["decal_white"],
            part="rearWing",
        )
    # the brace that replaces the beam wing: XR+375 to 625, Z 310-350 (RV-RW-BRACE)
    wing("rw_brace", -2.235, 0.33, 0.23, -0.375, 0.375, aoa=0, thickness=0.16, part="rearWing", material=M["wingcarbon"], steps=12)

    # --- decals ---
    a = math.radians(16.3)
    start_lights("nose_lights", Matrix.Translation((1.97, 0, 0.53)) @ Matrix.Rotation(a, 4, "Y") @ Matrix.Rotation(math.pi / 2, 4, "Z"), M["red"], part="nose", wrap=nose, r=0.011)
    text_decal("nose_number", "07", Matrix.Translation((2.2, 0, 0.383)) @ Matrix.Rotation(a, 4, "Y") @ Matrix.Rotation(math.pi / 2, 4, "Z"), 0.14, M["matte_black"], part="nose", wrap=nose, weight="black")
    for s in (1, -1):
        rot = (Matrix.Rotation(math.pi, 4, "Z") if s > 0 else Matrix()) @ Matrix.Rotation(math.pi / 2, 4, "X")
        text_decal(f"fin_number_{s}", "07", Matrix.Translation((-1.2, s * 0.0062, 0.835)) @ rot, 0.07, M["decal_white"], part="engineCover", weight="black")

    for s in (1, -1):
        rot = (Matrix.Rotation(math.pi, 4, "Z") if s > 0 else Matrix()) @ Matrix.Rotation(math.pi / 2, 4, "X")
        # the name at sponsor size on the sidepods and the engine cover
        text_decal(f"pod_name_{s}", "LIGHTS OUT", Matrix.Translation((-0.3, s * 0.8, 0.36)) @ rot, 0.1, M["matte_black"], part="sidepods", wrap=pods[s], weight="black")
        text_decal(f"cover_name_{s}", "LIGHTS OUT", Matrix.Translation((-1.0, s * 0.6, 0.64)) @ rot, 0.055, M["matte_black"], part="engineCover", wrap=cover, weight="black")
        # the brand mark, five red start lights, by the airbox
        start_lights(f"cover_lights_{s}", Matrix.Translation((-0.56, s * 0.6, 0.78)) @ rot, M["red"], part="engineCover", wrap=cover, r=0.011)
        # the site on the outside of each front wing endplate
        text_decal(f"fw_site_{s}", "lightsout.fyi", Matrix.Translation((2.4, s * 0.69, 0.17)) @ rot, 0.026, M["decal_white"], part="frontWing")
        # high-voltage warnings: beside the cockpit, over the battery, and on the engine cover
        warning_triangle(f"hv_cell_{s}", Matrix.Translation((0.12, s * 0.6, 0.6)) @ rot, M, part="cell", wrap=cell)
        warning_triangle(f"hv_cover_{s}", Matrix.Translation((-0.45, s * 0.6, 0.86)) @ rot, M, part="engineCover", wrap=cover, side=0.04)
        tilt = Matrix.Rotation(s * math.radians(12), 4, "Z")
        text_decal(f"nose_site_{s}", "lightsout.fyi", Matrix.Translation((2.08, s * 0.25, 0.3)) @ rot @ tilt, 0.034, M["matte_black"], part="nose", wrap=nose)

    # --- suspension: six members per corner (C10.3.2), each in an aerofoil fairing
    #     at most 100 mm across with a 3.5:1 aspect ratio (C3.17.3). Z is above the
    #     floor. Pushrods at both ends, as most of the 2026 grid runs ---
    fz = S.WHEEL_Z_FRONT
    fy = S.HALF_WIDTH - S.TYRE_W_FRONT + 0.035  # pickups inside the drum (C10.3.4c)
    up_f, low_f = (S.XF_AXLE - 0.01, fy, fz + 0.175), (S.XF_AXLE + 0.01, fy + 0.015, fz - 0.095)  # lower above ZW=-100
    rz = S.WHEEL_Z_REAR
    ry = S.HALF_WIDTH - S.TYRE_W_REAR + 0.035
    up_r, low_r = (S.XR_AXLE + 0.01, ry, rz + 0.19), (S.XR_AXLE, ry + 0.01, rz - 0.035)  # lower above ZW=-40
    for s in (1, -1):
        def on(p):
            return (p[0], s * p[1], p[2])

        # front: two wishbones whose inboard legs are over 300 mm apart in X and
        # above Z=250 (C10.3.5), the upper one raked for anti-dive
        member(f"f_upper_front_{s}", on((1.6, 0.13, 0.5)), on(up_f), M, part="cell")
        member(f"f_upper_rear_{s}", on((1.15, 0.168, 0.545)), on(up_f), M, part="cell")
        member(f"f_lower_front_{s}", on((1.62, 0.13, 0.27)), on(low_f), M, part="cell")
        member(f"f_lower_rear_{s}", on((1.2, 0.165, 0.26)), on(low_f), M, part="cell")
        # steering track rod, just below the upper wishbone's front leg
        member(f"f_track_rod_{s}", on((1.52, 0.15, 0.44)), on((S.XF_AXLE + 0.1, fy - 0.01, fz + 0.14)), M, chord=0.06, thickness=0.018, part="cell")
        # pushrod from the bottom of the upright up to the rocker inside the chassis top
        member(f"f_pushrod_{s}", on((1.32, 0.16, 0.56)), on((S.XF_AXLE - 0.02, fy - 0.04, fz - 0.07)), M, chord=0.055, thickness=0.018, part="cell")

        # rear: wishbones to the gearbox and crash structure, never the power unit
        # (C10.3.10), a toe link and a pushrod
        member(f"r_upper_front_{s}", on((-1.75, 0.12, 0.42)), on(up_r), M, part="powerUnit")
        member(f"r_upper_rear_{s}", on((-2.1, 0.09, 0.37)), on(up_r), M, part="powerUnit")
        member(f"r_lower_front_{s}", on((-1.75, 0.14, 0.22)), on(low_r), M, part="powerUnit")
        member(f"r_lower_rear_{s}", on((-2.05, 0.11, 0.24)), on(low_r), M, part="powerUnit")
        member(f"r_toe_link_{s}", on((-2.05, 0.1, 0.3)), on((S.XR_AXLE - 0.12, ry, rz + 0.04)), M, chord=0.05, thickness=0.016, part="powerUnit")
        member(f"r_pushrod_{s}", on((-1.8, 0.1, 0.4)), on((S.XR_AXLE + 0.02, ry - 0.03, rz - 0.02)), M, chord=0.05, thickness=0.016, part="powerUnit")
        # driveshaft in its own fairing (C3.17.4)
        strut(f"r_driveshaft_{s}", on((S.XR_AXLE, 0.14, rz + 0.01)), on((S.XR_AXLE, ry - 0.02, rz)), chord=0.1, thickness=0.06, nose_down=0, part="powerUnit", material=M["wingcarbon"])

    # everything built so far is sprung: sit it on its ride height with the rake
    # the wheel-centre heights imply, pivoting about the front axle
    sprung = bpy.data.objects.new("sprung", None)
    link(sprung)
    for o in list(bpy.context.scene.objects):
        if o is not sprung and o.parent is None:
            o.parent = sprung
            o.matrix_parent_inverse = Matrix.Translation((-S.XF_AXLE, 0, 0))
    sprung.location = (S.XF_AXLE, 0, S.RIDE_FRONT)
    sprung.rotation_euler = (0, S.RAKE, 0)

    # --- wheels (unsprung): 18-inch rims, Pirelli's 2026 sizes, the mandatory
    #     annular disc (C10.7.5), sidewall lettering, brake drums and ducts ---
    for name, x, w_tyre, r_tyre in (("front", S.XF_AXLE, S.TYRE_W_FRONT, S.TYRE_R_FRONT), ("rear", S.XR_AXLE, S.TYRE_W_REAR, S.TYRE_R_REAR)):
        y = S.HALF_WIDTH - w_tyre / 2
        for s in (1, -1):
            tag = f"{name}_{'l' if s > 0 else 'r'}"
            at = (x, s * y, r_tyre)
            wheel_assembly(tag, at, s, w_tyre, r_tyre, M)
            face = s * (w_tyre / 2 - 0.012)  # the rim's outer plane, as in wheel_assembly
            # the brake drum: its carbon bell fills the wheel behind the spokes and
            # carries on inboard of the tyre (C3.14.2); the disc spins inside it
            lathe(
                f"drum_{tag}",
                [
                    (0.05, face - s * 0.08),
                    (0.18, face - s * 0.08),
                    (0.2, face - s * 0.1),
                    (0.2, s * (-w_tyre / 2 - 0.085)),
                    (0.188, s * (-w_tyre / 2 - 0.102)),
                    (0.07, s * (-w_tyre / 2 - 0.108)),
                    (0.055, s * (-w_tyre / 2 - 0.125)),
                    (0.0, s * (-w_tyre / 2 - 0.127)),
                ],
                steps=64,
                part="brakes",
                material=M["carbon"],
            ).location = at
            # the drum's seal flange where it meets the rim (C3.14.2 b)
            lathe(f"drum_flange_{tag}", [(0.2, s * (-w_tyre / 2 + 0.012)), (0.226, s * (-w_tyre / 2 + 0.012)), (0.226, s * (-w_tyre / 2 + 0.002)), (0.2, s * (-w_tyre / 2 - 0.004))], steps=64, part="brakes", material=M["wingcarbon"]).location = at
            disc_r = 0.164 if name == "front" else 0.14  # 328 mm front, 280 mm rear
            disc_y = s * (-w_tyre / 2 + 0.06)
            lathe(f"brake_{tag}", [(0.06, disc_y - 0.016), (disc_r, disc_y - 0.016), (disc_r, disc_y + 0.016), (0.06, disc_y + 0.016)], steps=48, part="brakes", material=M["brake"]).location = at
            if name == "rear":
                # rear scoop on the drum's inboard face (C3.14.4) and the drum
                # deflector below the axle, under ZW=-170 (C3.14.5)
                inner = s * (y - w_tyre / 2 - 0.05)
                brake_scoop(f"brake_scoop_{tag}", x + 0.205, inner, r_tyre - 0.09, 0.028, 0.048, part="brakes", material=M["carbon"], void=M["void"])
                yi = y - w_tyre / 2
                ribbon(
                    f"drum_deflector_{tag}",
                    [(x + 0.2, s * (yi - 0.03), 0.07, 0.15), (x + 0.05, s * (yi - 0.045), 0.06, 0.165), (x - 0.1, s * (yi - 0.04), 0.06, 0.16), (x - 0.2, s * (yi - 0.02), 0.07, 0.14)],
                    0.01,
                    part="brakes",
                    material=M["wingcarbon"],
                )
            if name == "front":
                # brake-cooling scoop on the inboard face of the drum, facing forward
                # (C3.14.4), and the rear deflector that turns the tyre wake inboard
                # (C3.14.7, no more than 15 mm thick). The 2025 arch over the tyre is gone.
                inner = s * (y - w_tyre / 2 - 0.055)
                brake_scoop(f"brake_scoop_{tag}", x + 0.215, inner, r_tyre - 0.035, 0.034, 0.072, part="brakes", material=M["carbon"], void=M["void"])
                yi = y - w_tyre / 2
                ribbon(
                    f"drum_deflector_{tag}",
                    [(x - 0.04, s * (yi - 0.105), r_tyre - 0.1, r_tyre + 0.09), (x - 0.13, s * (yi - 0.1), r_tyre - 0.12, r_tyre + 0.08), (x - 0.22, s * (yi - 0.075), r_tyre - 0.13, r_tyre + 0.04), (x - 0.27, s * (yi - 0.045), r_tyre - 0.12, r_tyre - 0.01)],
                    0.012,
                    part="brakes",
                    material=M["wingcarbon"],
                )

    return light


def wheel_assembly(tag, at, s, w_tyre, r_tyre, M, part="wheels"):
    """
    The part of a wheel that turns: the tyre with its compound chequer and
    sidewall lettering, and the magnesium rim with its spokes, annular disc and
    centre-lock nut. `at` is the wheel centre and `s` the side its outer face
    points to (+1 left, -1 right). M needs rubber, stripe, sidewall, rim_lip,
    rim, spoke, disc_cover, nut, axle and nut_ring.
    """
    lathe(f"tyre_{tag}", tyre_profile(w_tyre, r_tyre), part=part, material=M["rubber"], subsurf=1).location = at
    side_y = s * (w_tyre / 2 + 0.0068)
    lathe(f"chequer_{tag}", [(0.2825, side_y), (0.2995, side_y)], steps=144, part=part, material=M["stripe"]).location = at
    for k, start in enumerate((0, math.pi)):
        sidewall_text(f"sidewall_{tag}_{k}", "LIGHTS OUT", (at[0], at[1] + s * (w_tyre / 2 + 0.0068), r_tyre), s, 0.258, 0.027, start, M["sidewall"], part=part)
    # magnesium rim (C10.7.1): the outboard lip, the barrel, and twelve spokes
    # dished back to the hub; the centre is open again for 2026
    face = s * (w_tyre / 2 - 0.012)
    lathe(f"rim_lip_{tag}", [(S.RIM_R - 0.004, face), (S.RIM_LIP_R, face + s * 0.004), (S.RIM_LIP_R, face - s * 0.02), (S.RIM_R - 0.01, face - s * 0.05)], steps=96, part=part, material=M["rim_lip"]).location = at
    lathe(f"rim_barrel_{tag}", [(0.223, face - s * 0.045), (0.223, s * (-w_tyre / 2 + 0.01))], steps=96, part=part, material=M["rim"]).location = at
    spokes(f"rim_spokes_{tag}", 12, 0.05, 0.222, face - s * 0.058, face - s * 0.03, 0.024, 0.015, 0.016, part=part, material=M["spoke"]).location = at
    lathe(f"rim_hub_{tag}", [(0.0, face - s * 0.048), (0.042, face - s * 0.048), (0.062, face - s * 0.062), (0.062, face - s * 0.075)], steps=48, part=part, material=M["spoke"]).location = at
    # the annular outboard disc (C10.7.5): a flat carbon ring to within 2 mm of
    # the rim, leaving the spokes and the hub on show
    lathe(
        f"wheel_disc_{tag}",
        [(S.WHEEL_DISC_INNER_R, face - s * 0.013), (S.WHEEL_DISC_INNER_R + 0.004, face - s * 0.009), (S.RIM_R - 0.002, face - s * 0.004)],
        steps=144,
        part=part,
        material=M["disc_cover"],
    ).location = at
    # centre-lock nut on a protruding titanium axle with its retaining ring
    lathe(f"nut_{tag}", [(0.0, face - s * 0.014), (0.036, face - s * 0.014), (0.038, face - s * 0.022), (0.038, face - s * 0.05)], steps=6, part=part, material=M["nut"]).location = at
    lathe(f"axle_{tag}", [(0.0, face + s * 0.024), (0.014, face + s * 0.023), (0.018, face + s * 0.016), (0.018, face - s * 0.016)], steps=32, part=part, material=M["axle"]).location = at
    lathe(f"nut_ring_{tag}", [(0.0179, face + s * 0.009), (0.0215, face + s * 0.007), (0.0215, face - s * 0.003), (0.0179, face - s * 0.005)], steps=32, part=part, material=M["nut_ring"]).location = at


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
    m = principled(name, (0.01, 0.01, 0.011), rough=0.6, spec=0.35)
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


def lathe_x(name, profile_rx, z, part=None, material=None, steps=48):
    """Spin an (radius, x) profile around an X-aligned axis at height z (the exhaust)."""
    bm = bmesh.new()
    verts = [bm.verts.new((x, 0, r)) for r, x in profile_rx]
    edges = [bm.edges.new((a, b)) for a, b in zip(verts, verts[1:])]
    bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(1, 0, 0), steps=steps, angle=2 * math.pi)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = mesh_object(name, bm, part, material=material)
    obj.location = (0, 0, z)
    return obj


DECAL_FONTS = {
    "bold": "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "black": "/System/Library/Fonts/Supplemental/Arial Black.ttf",
}


def decal_font(weight):
    """A heavy system font for livery lettering, or Blender's own if it is missing."""
    path = DECAL_FONTS.get(weight)
    if path and os.path.exists(path):
        return bpy.data.fonts.load(path, check_existing=True)
    return None


def text_decal(name, body, matrix, size, material, part=None, wrap=None, weight="bold"):
    """Flat text sitting on a surface: race numbers and lettering. `matrix` places
    the text's XY plane (reading along local X, facing local Z). With `wrap`, the
    letters are diced and projected onto that object so they follow its curve."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = 0.0006
    font = decal_font(weight)
    if font:
        cu.font = font
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.materials.append(material)
    obj = bpy.data.objects.new(name, cu)
    link(obj, part)
    obj.matrix_world = matrix
    if wrap is None:
        return obj
    cu.extrude = 0.0
    bpy.context.view_layer.update()
    bm = bmesh.new()
    bm.from_mesh(bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get())))
    bpy.data.objects.remove(obj)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for _ in range(4):
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > size * 0.04], cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=bm.faces)
    obj = mesh_object(name, bm, part, smooth=True, material=material)
    obj.matrix_world = matrix
    sw = obj.modifiers.new("wrap", "SHRINKWRAP")
    sw.wrap_method = "PROJECT"
    sw.use_project_z = True
    sw.use_negative_direction = True
    sw.use_positive_direction = True
    sw.offset = 0.0008
    sw.target = wrap
    return obj


def sticker(name, outline, matrix, material, part=None, wrap=None, lift=0.0008):
    """
    A flat shape stuck onto the bodywork like a decal: `outline` is a polygon in its own XY
    plane, placed by `matrix` and projected along local Z onto `wrap`. `lift` stands it off the
    surface, so stacked layers (a sticker's border, its fill, its symbol) stay in order.
    """
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, y, 0.0)) for x, y in outline])
    bmesh.ops.triangulate(bm, faces=[face])
    size = max(max(abs(x), abs(y)) for x, y in outline)
    for _ in range(3):
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > size * 0.3], cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=bm.faces)
    obj = mesh_object(name, bm, part, smooth=True, material=material)
    obj.matrix_world = matrix
    if wrap is not None:
        sw = obj.modifiers.new("wrap", "SHRINKWRAP")
        sw.wrap_method = "PROJECT"
        sw.use_project_z = True
        sw.use_negative_direction = True
        sw.use_positive_direction = True
        sw.offset = lift
        sw.target = wrap
    return obj


def warning_triangle(name, matrix, M, part=None, wrap=None, side=0.05):
    """The yellow high-voltage warning every hybrid car carries: a black-edged yellow triangle with a bolt."""
    def tri(a):
        return [(-a / 2, -a * 0.289), (a / 2, -a * 0.289), (0.0, a * 0.577)]

    sticker(f"{name}_edge", tri(side * 1.14), matrix, M["matte_black"], part, wrap, lift=0.0008)
    sticker(f"{name}_fill", tri(side), matrix, M["decal_yellow"], part, wrap, lift=0.0013)
    k = side / 0.05
    bolt = [(0.004 * k, 0.019 * k), (-0.007 * k, -0.001 * k), (0.0, -0.001 * k), (-0.004 * k, -0.017 * k), (0.008 * k, 0.003 * k), (0.001 * k, 0.003 * k)]
    sticker(f"{name}_bolt", bolt, matrix, M["matte_black"], part, wrap, lift=0.0018)


def start_lights(name, matrix, material, part=None, wrap=None, r=0.012):
    """The brand mark: five red start lights in a row along the sticker's local X."""
    circle = [(r * math.cos(t), r * math.sin(t)) for t in (i / 20 * math.tau for i in range(20))]
    for i in range(5):
        sticker(f"{name}_{i}", circle, matrix @ Matrix.Translation(((i - 2) * r * 2.6, 0, 0)), material, part, wrap, lift=0.0015)


def sidewall_text(name, body, centre, side, radius, size, start, material, part=None):
    """
    Lettering moulded round a tyre's outer sidewall. The text follows a clockwise
    circle so the letters stand outwards, centred on the angle `start` from the top.
    """
    length = len(body) * size * 0.62
    a0 = math.pi / 2 - start + length / 2 / radius
    path = bpy.data.curves.new(name + "_path", "CURVE")
    path.dimensions = "3D"
    sp = path.splines.new("POLY")
    n = 128
    sp.points.add(n - 1)
    for k, p in enumerate(sp.points):
        a = a0 - 2 * math.pi * k / n
        p.co = (radius * math.cos(a), radius * math.sin(a), 0, 1)
    sp.use_cyclic_u = True
    path_obj = bpy.data.objects.new(name + "_path", path)
    link(path_obj, part)
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = 0.0005
    cu.follow_curve = path_obj
    cu.materials.append(material)
    obj = bpy.data.objects.new(name, cu)
    link(obj, part)
    # local X along the reader's right, local Y up, local Z out of the sidewall
    xs = -1 if side > 0 else 1
    basis = Matrix(((xs, 0, 0, 0), (0, 0, side, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    basis.translation = centre
    obj.matrix_world = basis
    path_obj.matrix_world = basis
    return obj


def chequer(name, colour, inner=0.2825, cell=0.0085, blocks=216):
    """
    Pirelli's 2026 compound marking: two rows of chequered-flag blocks in the
    compound colour, in arcs at the front and back of the sidewall (the lettering
    sits top and bottom). Drawn on a flat ring; the black squares are left clear
    so the rubber shows through.
    """
    m = principled(name, colour, rough=0.55)
    nt = m.node_tree
    nodes, links = nt.nodes, nt.links

    def math_node(op, a=None, b=None):
        n = nodes.new("ShaderNodeMath")
        n.operation = op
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
    x, z = sep.outputs["X"], sep.outputs["Z"]
    angle = math_node("ARCTAN2", x, z)
    radius = math_node("SQRT", math_node("ADD", math_node("MULTIPLY", x, x), math_node("MULTIPLY", z, z)))
    col = math_node("FLOOR", math_node("MULTIPLY", angle, blocks / (2 * math.pi)))
    row = math_node("FLOOR", math_node("DIVIDE", math_node("SUBTRACT", radius, inner), cell))
    check = math_node("FLOORED_MODULO", math_node("ADD", col, row), 2)
    arcs = math_node("GREATER_THAN", math_node("ABSOLUTE", math_node("SINE", angle)), 0.5)
    show = math_node("MULTIPLY", check, arcs)
    clear = nodes.new("ShaderNodeBsdfTransparent")
    mix = nodes.new("ShaderNodeMixShader")
    links.new(show, mix.inputs["Fac"])
    links.new(clear.outputs[0], mix.inputs[1])
    links.new(nodes["Principled BSDF"].outputs[0], mix.inputs[2])
    links.new(mix.outputs[0], nodes["Material Output"].inputs["Surface"])
    return m


def spokes(name, n, hub_r, rim_r, hub_y, rim_y, hub_w, rim_w, depth, part=None, material=None):
    """`n` tapered straight spokes round the Y axis, from the hub out to the rim barrel."""
    bm = bmesh.new()
    for k in range(n):
        a = 2 * math.pi * (k + 0.5) / n
        out = Vector((math.sin(a), 0, math.cos(a)))
        across = Vector((math.cos(a), 0, -math.sin(a)))
        rings = []
        for r, y, w in ((hub_r, hub_y, hub_w), (rim_r, rim_y, rim_w)):
            c = out * r + Vector((0, y, 0))
            rings.append([bm.verts.new(c + across * (w / 2) * i + Vector((0, depth / 2 * j, 0))) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        _bridge(bm, rings)
    return mesh_object(name, bm, part, smooth=False, bevel=0.003, material=material)


def brake_scoop(name, x0, y, z, w, h, part=None, material=None, void=None):
    """A forward-facing brake-cooling inlet: a rounded lip at x0 that turns back
    into a throat, so the opening reads as a hole rather than a lump. The throat's
    floor and walls, where the duct turns towards the disc, take `void`, so they read dark."""
    sections = []
    for dx, k, dz in ((-0.09, 0.68, 0.0), (-0.006, 0.7, 0.0), (0.0, 0.84, 0.0), (-0.008, 1.0, 0.0), (-0.07, 1.05, 0.004), (-0.19, 1.1, 0.012)):
        sections.append(dict(x=x0 + dx, y=y, z=z + dz, w=w * k, top=h * k, bot=h * min(k, 1.0), n=4))
    obj = loft(name, sections, ring=32, part=part, material=material)
    if void is not None:
        obj.data.materials.append(void)
        # loft builds the walls ring by ring, then caps the first section (the throat's floor)
        floor = next(p for p in obj.data.polygons if p.loop_total == 32)
        for p in [floor, *obj.data.polygons[:64]]:  # with the walls, and the lip's inner face
            p.material_index = 1
    return obj


def tyre_profile(w, r1):
    """Half-section of a tyre: from the rim, out over a rounded shoulder, back to the rim."""
    r0 = S.RIM_R + 0.005
    sh = 0.042  # shoulder radius
    pts = [(r0, -w / 2 + 0.01), (r0 + 0.03, -w / 2 - 0.004), (r1 - sh, -w / 2 - 0.006)]
    for i in range(1, 6):
        a = math.pi / 2 * i / 6
        pts.append((r1 - sh + math.sin(a) * sh, -w / 2 + sh - math.cos(a) * sh))
    pts += [(r1, -w / 2 + sh), (r1 + 0.002, 0), (r1, w / 2 - sh)]
    for i in range(5, 0, -1):
        a = math.pi / 2 * i / 6
        pts.append((r1 - sh + math.sin(a) * sh, w / 2 - sh + math.cos(a) * sh))
    pts += [(r1 - sh, w / 2 + 0.006), (r0 + 0.03, w / 2 + 0.004), (r0, w / 2 - 0.01)]
    return pts


# --------------------------------------------------------------------------
# studio, camera, render
# --------------------------------------------------------------------------


def build_studio(hdri):
    scene = bpy.context.scene
    world = bpy.data.worlds.new("studio")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(hdri)
    mp = nt.nodes.new("ShaderNodeMapping")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(110))
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
    bg = nt.nodes["Background"]
    bg.inputs["Strength"].default_value = 0.45
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])

    # a big soft overhead light and two strip lights, as in car photography
    def area(name, loc, rot, size, power, shape="RECTANGLE", size_y=None):
        d = bpy.data.lights.new(name, "AREA")
        d.shape = shape
        d.size = size
        if size_y:
            d.size_y = size_y
        d.energy = power
        o = bpy.data.objects.new(name, d)
        o.location = loc
        o.rotation_euler = rot
        link(o)

    area("softbox", (0, 0, 4.2), (0, 0, 0), 5.0, 1300, size_y=2.4)
    area("kicker", (4.5, -1.5, 0.6), (math.radians(90), 0, math.radians(70)), 2.0, 160, size_y=0.5)
    area("strip_left", (1.5, 4.5, 1.4), (math.radians(80), 0, math.radians(180)), 6.0, 500, size_y=0.6)
    area("strip_right", (-1.0, -4.5, 1.6), (math.radians(-80), 0, 0), 6.0, 420, size_y=0.6)

    # ground that only catches shadows, so frames sit on any page background
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=20)
    ground = mesh_object("ground", bm, smooth=False)
    ground.is_shadow_catcher = True

def product_light():
    """
    The lessons from the tyre renders (blender/render_tyres.py), for the whole car. Used by every car render. The shadow-catching
    floor stays out of reflections and bounced light, where it showed as a light-grey surface that the
    tyres, the carbon and the white bodywork mirrored, washing them out. The surroundings are dimmed,
    and a key from the hero camera's left and a rim light from behind give the car a lit side, a shaded
    side and edges, and reflection strips give the paint and metal something bright to reflect. AgX Punchy
    keeps the livery's colours and the carbon's blacks.
    """
    scene = bpy.context.scene
    ground = bpy.data.objects["ground"]
    ground.visible_glossy = False
    ground.visible_diffuse = False
    scene.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.25
    scene.view_settings.look = "AgX - Punchy"
    lights = {o.name: o for o in bpy.data.objects if o.type == "LIGHT"}
    lights["softbox"].data.energy = 1000
    lights["strip_left"].data.energy = 300
    lights["strip_right"].data.energy = 260

    def area(name, loc, size, size_y, power):
        d = bpy.data.lights.new(name, "AREA")
        d.shape = "RECTANGLE"
        d.size, d.size_y, d.energy = size, size_y, power
        o = bpy.data.objects.new(name, d)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 0.4)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(o)

    # high, so its shadow falls short and close under the car
    area("car_key", (3.0, -5.5, 8.0), 4.0, 2.5, 3000)
    area("car_rim", (-7.0, 5.0, 3.5), 7.0, 0.8, 1800)

    # Reflection strips, as in car photography: long glowing panels that only shiny surfaces see (no light,
    # no shadow, not in the picture), so the paint and the metal carry long, clean highlight lines.
    def strip(name, loc, rot, length, width, strength):
        bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=rot)
        o = bpy.context.active_object
        o.name = name
        o.scale = (length, width, 1)
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.remove(nt.nodes["Principled BSDF"])
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Strength"].default_value = strength
        nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
        o.data.materials.append(mat)
        o.visible_camera = o.visible_diffuse = o.visible_shadow = False
        o.visible_transmission = o.visible_volume_scatter = False

    strip("strip_top", (0.0, 0.0, 6.0), (0, 0, 0), 9.0, 0.9, 6.0)
    strip("strip_side_r", (0.5, -5.5, 3.0), (math.radians(65), 0, 0), 9.0, 0.7, 4.0)
    strip("strip_side_l", (0.5, 5.5, 3.0), (math.radians(-65), 0, 0), 9.0, 0.7, 4.0)


SHOTS = {
    "hero": dict(loc=(7.4, -5.6, 1.05), target=(0.2, 0, 0.4), lens=55),
    "side": dict(loc=(0.1, -10.2, 0.9), target=(0.1, 0, 0.45), lens=50),
    "top": dict(loc=(-0.15, 0.0, 9.5), target=(-0.15, 0, 0), lens=45),
    "chassis": dict(loc=(3.3, -2.3, 1.15), target=(1.05, 0, 0.42), lens=50),
    "front_detail": dict(loc=(4.6, -2.7, 0.62), target=(2.0, 0, 0.28), lens=45),
    "rear": dict(loc=(-6.4, 4.4, 1.7), target=(-0.2, 0, 0.5), lens=55),
    "wheel_front": dict(loc=(2.55, -2.25, 0.5), target=(1.55, -0.8, 0.34), lens=70),
    "wheel_rear": dict(loc=(-0.7, -2.35, 0.62), target=(-1.85, -0.76, 0.34), lens=60),
    "front_corner": dict(loc=(3.1, 0.05, 0.42), target=(1.55, -0.6, 0.33), lens=40),
    "front_suspension": dict(loc=(2.95, -1.05, 1.3), target=(1.45, -0.5, 0.42), lens=40),
}


def build_camera(shot):
    s = SHOTS[shot]
    cam = bpy.data.cameras.new("camera")
    cam.lens = s["lens"]
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = 5.6
    o = bpy.data.objects.new("camera", cam)
    link(o)
    o.location = s["loc"]
    direction = Vector(s["target"]) - Vector(s["loc"])
    o.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam.dof.focus_distance = direction.length
    bpy.context.scene.camera = o


def configure_render(samples, scale):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1200
    scene.render.resolution_percentage = int(scale * 100)
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            scene.view_settings.look = look
            break
        except TypeError:
            continue


def composite_previews(path):
    """Write previews of the transparent render over the site's dark and light backgrounds."""
    import numpy as np

    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    for label, bg in (("dark", (0.0075, 0.0075, 0.009)), ("light", (0.955, 0.955, 0.96))):
        a = px[..., 3:4]
        out = px.copy()
        out[..., :3] = px[..., :3] * a + np.array(bg) * (1 - a)
        out[..., 3] = 1
        im = bpy.data.images.new(f"preview_{label}", w, h, alpha=True)
        im.pixels[:] = out.ravel()
        im.filepath_raw = path.replace(".png", f"_{label}.png")
        im.file_format = "PNG"
        im.save()


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(HERE, "out", "hero"))
    ap.add_argument("--samples", type=int, default=96)
    ap.add_argument("--scale", type=float, default=0.5)
    ap.add_argument("--shot", default="hero", choices=sorted(SHOTS))
    ap.add_argument("--save-blend", action="store_true")
    args = ap.parse_args(argv)

    reset_scene()
    build_car()
    build_studio(os.path.join(HERE, "assets", "studio_small_09_2k.hdr"))
    build_camera(args.shot)
    configure_render(args.samples, args.scale)
    product_light()

    out = os.path.abspath(args.out) + ".png"
    os.makedirs(os.path.dirname(out), exist_ok=True)
    if args.save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=out.replace(".png", ".blend"))
    bpy.context.scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    composite_previews(out)
    print("RENDERED", out)


if __name__ == "__main__":
    main()
