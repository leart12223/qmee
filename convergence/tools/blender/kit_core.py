"""Shared core for the procedural modular character kit.

Everything here is generated from scratch with Blender's Python API (bpy).
Coordinates inside this file are Blender world space: +Z up, character faces -Y,
character's left side is +X. The glTF exporter converts that to +Y up and the
character facing +Z.

Run any build script either with the pip `bpy` module (python3.11) or with
`blender -b -P <script>`.
"""
import json
import math
import os
import sys

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import intersect_point_line

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.abspath(os.path.join(HERE, "..", "..", "models"))
PREVIEW_DIR = os.path.join(OUT_DIR, "previews")
MANIFEST = os.path.join(OUT_DIR, "manifest.json")

BONES = ["root", "hips", "spine", "chest", "neck", "head",
         "shoulder.L", "shoulder.R", "upper_arm.L", "upper_arm.R",
         "forearm.L", "forearm.R", "hand.L", "hand.R",
         "thigh.L", "thigh.R", "shin.L", "shin.R", "foot.L", "foot.R", "weapon"]
PARENT = {"root": None, "hips": "root", "spine": "hips", "chest": "spine",
          "neck": "chest", "head": "neck",
          "shoulder.L": "chest", "shoulder.R": "chest",
          "upper_arm.L": "shoulder.L", "upper_arm.R": "shoulder.R",
          "forearm.L": "upper_arm.L", "forearm.R": "upper_arm.R",
          "hand.L": "forearm.L", "hand.R": "forearm.R",
          "thigh.L": "hips", "thigh.R": "hips", "shin.L": "thigh.L", "shin.R": "thigh.R",
          "foot.L": "shin.L", "foot.R": "shin.R", "weapon": "hand.R"}
# approximate flesh radius around each bone (used to normalise skinning distances)
BONE_RADIUS = {"hips": 0.15, "spine": 0.13, "chest": 0.15, "neck": 0.05, "head": 0.12,
               "shoulder": 0.06, "upper_arm": 0.05, "forearm": 0.042, "hand": 0.04,
               "thigh": 0.085, "shin": 0.055, "foot": 0.05}
DEFORM = [b for b in BONES if b not in ("root", "weapon")]

MATERIALS = {
    # name: (rgba, emission_strength)
    "skin": ((0.98, 0.80, 0.68, 1), 0),
    "hair": ((0.10, 0.08, 0.07, 1), 0),
    "eye": ((0.12, 0.16, 0.30, 1), 0),
    "cloth_primary": ((0.03, 0.03, 0.035, 1), 0),
    "cloth_secondary": ((0.92, 0.92, 0.90, 1), 0),
    "cloth_accent": ((0.75, 0.08, 0.08, 1), 0),
    "metal": ((0.62, 0.64, 0.68, 1), 0),
    "mask_bone": ((0.95, 0.93, 0.86, 1), 0),
    "glow": ((0.35, 0.75, 1.0, 1), 4.0),
    "black": ((0.01, 0.01, 0.012, 1), 0),
}


def hex_to_rgba(h):
    h = h.lstrip("#")
    srgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]
    return (lin[0], lin[1], lin[2], 1.0)


# ----------------------------------------------------------------------------
# scene / materials
# ----------------------------------------------------------------------------
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_material(name, color_override=None):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        rgba, emis = MATERIALS[name]
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = 0.85 if name != "metal" else 0.35
        bsdf.inputs["Metallic"].default_value = 0.6 if name == "metal" else 0.0
        if emis:
            bsdf.inputs["Emission Color"].default_value = rgba
            bsdf.inputs["Emission Strength"].default_value = emis
        mat.diffuse_color = rgba
    if color_override is not None:
        rgba = hex_to_rgba(color_override) if isinstance(color_override, str) else color_override
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = rgba
        if MATERIALS[name][1]:
            bsdf.inputs["Emission Color"].default_value = rgba
        mat.diffuse_color = rgba
    return mat


# ----------------------------------------------------------------------------
# skeleton
# ----------------------------------------------------------------------------
def make_joints(scale=1.0, hunch_deg=0.0, arm=1.0, leg=1.0, shoulder_w=1.0, apose_deg=40.0,
                neck_len=1.0):
    """Return {bone: (head Vector, tail Vector)} in Blender space for the rest pose."""
    V = Vector
    J = {}
    hip_z = 0.95 * leg
    J["root"] = (V((0, 0, 0)), V((0, 0, 0.1)))
    J["hips"] = (V((0, 0, hip_z)), V((0, 0, hip_z + 0.10)))
    J["spine"] = (V((0, 0, hip_z + 0.10)), V((0, 0, hip_z + 0.27)))
    cz = hip_z + 0.27
    J["chest"] = (V((0, 0, cz)), V((0, 0, cz + 0.20)))
    J["neck"] = (V((0, 0, cz + 0.20)), V((0, 0, cz + 0.20 + 0.08 * neck_len)))
    hz = cz + 0.20 + 0.08 * neck_len
    J["head"] = (V((0, 0, hz)), V((0, 0, hz + 0.30)))
    a = math.radians(apose_deg)
    for side, sx in (("L", 1), ("R", -1)):
        sz = cz + 0.18
        J["shoulder." + side] = (V((0.03 * sx, 0, sz)), V((0.17 * sx * shoulder_w, 0, sz)))
        d = V((math.cos(a) * sx, 0, -math.sin(a)))
        p0 = V((0.18 * sx * shoulder_w, 0, sz))
        p1 = p0 + d * 0.28 * arm
        p2 = p1 + d * 0.25 * arm
        p3 = p2 + d * 0.10 * arm
        J["upper_arm." + side] = (p0, p1)
        J["forearm." + side] = (p1, p2)
        J["hand." + side] = (p2, p3)
        k = V((0.11 * sx, 0, 0.52 * leg))
        an = V((0.115 * sx, 0, 0.09))
        J["thigh." + side] = (V((0.10 * sx, 0, hip_z - 0.02)), k)
        J["shin." + side] = (k, an)
        J["foot." + side] = (an, V((0.115 * sx, -0.13, 0.02)))
    # hunch: rotate everything above the chest base forward around X
    if hunch_deg:
        R = Matrix.Rotation(math.radians(hunch_deg), 4, "X")
        piv = J["chest"][0].copy()
        upper = ["chest", "neck", "head", "shoulder.L", "shoulder.R", "upper_arm.L", "upper_arm.R",
                 "forearm.L", "forearm.R", "hand.L", "hand.R"]
        for b in upper:
            h, t = J[b]
            J[b] = ((R @ (h - piv)) + piv, (R @ (t - piv)) + piv)
    # weapon bone: grip centre of right hand, pointing straight up (+Z blender / +Y glTF)
    h, t = J["hand.R"]
    g = h.lerp(t, 0.5)
    J["weapon"] = (g, g + V((0, 0, 0.15)))
    if scale != 1.0:
        J = {b: (h * scale, t * scale) for b, (h, t) in J.items()}
    J["_hunch"] = hunch_deg
    J["_scale"] = scale
    return J


def bone_frame(J, bone):
    """Matrix with origin at the bone head; local Z along the bone, local -Y roughly forward."""
    h, t = J[bone]
    z = (t - h).normalized()
    fwd = Vector((0, -1, 0))
    x = fwd.cross(z)
    if x.length < 1e-4:
        x = Vector((1, 0, 0))
    x.normalize()
    y = z.cross(x).normalized()
    M = Matrix((x, y, z)).transposed().to_4x4()
    M.translation = h
    return M


def head_frame(J):
    """Head-local frame: origin at head bone base, +Z up the head, -Y = face direction."""
    M = Matrix.Rotation(math.radians(J.get("_hunch", 0.0)), 4, "X")
    M = Matrix.Translation(J["head"][0]) @ M @ Matrix.Scale(J.get("_scale", 1.0), 4)
    return M


def build_armature(J, name="Armature"):
    arm = bpy.data.armatures.new(name)
    obj = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    eb = {}
    for b in BONES:
        e = arm.edit_bones.new(b)
        e.head, e.tail = J[b]
        e.roll = 0.0
        eb[b] = e
    for b in BONES:
        if PARENT[b]:
            eb[b].parent = eb[PARENT[b]]
            eb[b].use_connect = False
    for b in BONES:
        arm.edit_bones[b].use_deform = b != "root"
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


# ----------------------------------------------------------------------------
# bmesh primitive helpers (return new bmesh objects in world space)
# ----------------------------------------------------------------------------
def _xform(bm, M):
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return bm


def align_z(direction):
    """Rotation matrix taking +Z to direction."""
    d = Vector(direction).normalized()
    return d.to_track_quat("Z", "Y").to_matrix().to_4x4()


def ellipsoid(center, radii, rot=None, u=16, v=10):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0)
    M = Matrix.Translation(center) @ (rot or Matrix()) @ Matrix.Diagonal((*radii, 1))
    return _xform(bm, M)


def cone(a, b, ra, rb, segs=12, cap=True, squash=None):
    """Truncated cone from a (radius ra) to b (radius rb). squash=(sx,sy) scales cross-section."""
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=segs,
                          radius1=ra, radius2=rb, depth=L)
    S = Matrix.Diagonal((*(squash or (1, 1)), 1, 1))
    M = Matrix.Translation((a + b) / 2) @ align_z(b - a) @ S
    return _xform(bm, M)


def capsule(a, b, ra, rb, segs=12):
    bm = cone(a, b, ra, rb, segs)
    merge(bm, ellipsoid(a, (ra, ra, ra), u=segs, v=8))
    merge(bm, ellipsoid(b, (rb, rb, rb), u=segs, v=8))
    return bm


def box(center, size, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    M = Matrix.Translation(center) @ (rot or Matrix()) @ Matrix.Diagonal((*size, 1))
    return _xform(bm, M)


def torus(center, R, r, axis=(0, 0, 1), seg=16, rseg=6, squash=(1, 1)):
    bm = bmesh.new()
    verts = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        ring = []
        for j in range(rseg):
            b = 2 * math.pi * j / rseg
            rr = R + r * math.cos(b)
            ring.append(bm.verts.new((rr * math.cos(a) * squash[0], rr * math.sin(a) * squash[1],
                                      r * math.sin(b))))
        verts.append(ring)
    for i in range(seg):
        for j in range(rseg):
            a0, a1 = verts[i][j], verts[(i + 1) % seg][j]
            b1, b0 = verts[(i + 1) % seg][(j + 1) % rseg], verts[i][(j + 1) % rseg]
            bm.faces.new((a0, a1, b1, b0))
    M = Matrix.Translation(center) @ align_z(axis)
    return _xform(bm, M)


def prism(points2d, thickness, M=None, bevel_tip=False):
    """Extrude a 2D polygon (x,y) along Z by thickness (centred). Returns closed solid."""
    bm = bmesh.new()
    n = len(points2d)
    top = [bm.verts.new((x, y, thickness / 2)) for x, y in points2d]
    bot = [bm.verts.new((x, y, -thickness / 2)) for x, y in points2d]
    # ensure CCW for outward normals
    area = sum(points2d[i][0] * points2d[(i + 1) % n][1] - points2d[(i + 1) % n][0] * points2d[i][1]
               for i in range(n))
    order = list(range(n)) if area > 0 else list(reversed(range(n)))
    bm.faces.new([top[i] for i in order])
    bm.faces.new([bot[i] for i in reversed(order)])
    for k in range(n):
        i, j = order[k], order[(k + 1) % n]
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    if M is not None:
        _xform(bm, M)
    return bm


def blade(points2d, thickness, edge_side=None, M=None):
    """Like prism but the thickness tapers to an edge on vertices flagged in edge_side (list of bool)."""
    bm = bmesh.new()
    n = len(points2d)
    area = sum(points2d[i][0] * points2d[(i + 1) % n][1] - points2d[(i + 1) % n][0] * points2d[i][1]
               for i in range(n))
    order = list(range(n)) if area > 0 else list(reversed(range(n)))
    top, bot = {}, {}
    for i, (x, y) in enumerate(points2d):
        t = thickness * (0.15 if edge_side and edge_side[i] else 1.0) / 2
        top[i] = bm.verts.new((x, y, t))
        bot[i] = bm.verts.new((x, y, -t))
    bm.faces.new([top[i] for i in order])
    bm.faces.new([bot[i] for i in reversed(order)])
    for k in range(n):
        i, j = order[k], order[(k + 1) % n]
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    if M is not None:
        _xform(bm, M)
    return bm


def spike(base, direction, length, radius, bend=(0, 0, 0), sides=5, segs=3, squash=1.0):
    """Curved cone (hair spike / horn / claw). bend is a vector added at the tip (quadratic)."""
    base = Vector(base)
    d = Vector(direction).normalized()
    bend = Vector(bend)
    bm = bmesh.new()
    # frame
    up = Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))
    u = d.cross(up).normalized()
    v = d.cross(u).normalized()
    rings = []
    for s in range(segs):
        t = s / segs
        c = base + d * length * t + bend * (t * t)
        # tangent
        tan = (d * length + bend * 2 * t).normalized()
        uu = tan.cross(v).normalized()
        vv = uu.cross(tan).normalized()
        r = radius * (1 - t) ** 0.9
        ring = [bm.verts.new(c + (uu * math.cos(2 * math.pi * k / sides) * squash +
                                  vv * math.sin(2 * math.pi * k / sides)) * r) for k in range(sides)]
        rings.append(ring)
    tip = bm.verts.new(base + d * length + bend)
    bm.faces.new(list(reversed(rings[0])))
    for s in range(segs - 1):
        for k in range(sides):
            a, b = rings[s][k], rings[s][(k + 1) % sides]
            c, e = rings[s + 1][(k + 1) % sides], rings[s + 1][k]
            bm.faces.new((a, b, c, e))
    for k in range(sides):
        bm.faces.new((rings[-1][k], rings[-1][(k + 1) % sides], tip))
    bm.normal_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def tube_path(points, radii, sides=8, cap=True):
    """Generalised tube along a polyline with per-point radius (rope, ponytail, chain, tail)."""
    pts = [Vector(p) for p in points]
    bm = bmesh.new()
    rings = []
    prev_u = None
    for i, p in enumerate(pts):
        if i == 0:
            tan = (pts[1] - pts[0]).normalized()
        elif i == len(pts) - 1:
            tan = (pts[-1] - pts[-2]).normalized()
        else:
            tan = (pts[i + 1] - pts[i - 1]).normalized()
        if prev_u is None:
            ref = Vector((0, 0, 1)) if abs(tan.z) < 0.9 else Vector((1, 0, 0))
            u = tan.cross(ref).normalized()
        else:
            u = (prev_u - tan * prev_u.dot(tan)).normalized()
        v = tan.cross(u).normalized()
        prev_u = u
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        rx, ry = (r if isinstance(r, tuple) else (r, r))
        rings.append([bm.verts.new(p + u * math.cos(2 * math.pi * k / sides) * rx +
                                   v * math.sin(2 * math.pi * k / sides) * ry) for k in range(sides)])
    for s in range(len(rings) - 1):
        for k in range(sides):
            bm.faces.new((rings[s][k], rings[s][(k + 1) % sides], rings[s + 1][(k + 1) % sides],
                          rings[s + 1][k]))
    if cap:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def loft(rings, a0=0.0, a1=360.0, seg=24, thickness=0.012, closed=None, offset=0.0):
    """Garment shell. rings: list of (center, rx, ry) horizontal ellipses (blender space).
    Angle 0 = front (-Y), increasing towards the character's left (+X).
    a0..a1 is the covered angular range; a full 360 makes a closed tube.
    Result is solidified (thickness) so it has volume and consistent normals."""
    full = (a1 - a0) >= 359.9
    n = seg if full else seg + 1
    bm = bmesh.new()
    grid = []
    for c, rx, ry in rings:
        c = Vector(c)
        row = []
        for k in range(n):
            ang = math.radians(a0 + (a1 - a0) * k / seg)
            row.append(bm.verts.new(c + Vector((math.sin(ang) * rx, -math.cos(ang) * ry, 0))))
        grid.append(row)
    for i in range(len(grid) - 1):
        for k in range(seg):
            k2 = (k + 1) % n
            bm.faces.new((grid[i][k], grid[i + 1][k], grid[i + 1][k2], grid[i][k2]))
    bm.normal_update()
    return solidify(bm, thickness, offset)


def arm_loft(J, side, rings, thickness=0.012, seg=12):
    """Sleeve shell along upper_arm/forearm. rings: (t along arm 0..1.06 of upper+fore, r_forward,
    r_down, droop) where droop pushes the ring centre down (hanging sleeve)."""
    p0 = J["upper_arm." + side][0]
    p2 = J["forearm." + side][1]
    axis = p2 - p0
    d = axis.normalized()
    fwd = Vector((0, -1, 0))
    dn = d.cross(fwd).normalized()
    if dn.z > 0:
        dn = -dn
    bm = bmesh.new()
    grid = []
    for t, rf, rd, droop in rings:
        c = p0 + axis * t + dn * droop
        row = []
        for k in range(seg):
            ang = 2 * math.pi * k / seg
            row.append(bm.verts.new(c + fwd * math.cos(ang) * rf + dn * math.sin(ang) * rd))
        grid.append(row)
    for i in range(len(grid) - 1):
        for k in range(seg):
            k2 = (k + 1) % seg
            bm.faces.new((grid[i][k], grid[i][k2], grid[i + 1][k2], grid[i + 1][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # make normals point away from arm axis
    f = bm.faces[0]
    f.normal_update()
    cen = f.calc_center_median()
    tpar = (cen - p0).dot(d)
    if f.normal.dot(cen - (p0 + d * tpar)) < 0:
        for f in bm.faces:
            f.normal_flip()
    return solidify(bm, thickness, 0.0)


def merge(dst, src):
    """Append bmesh src into dst."""
    me = bpy.data.meshes.new("_tmp")
    src.to_mesh(me)
    dst.from_mesh(me)
    bpy.data.meshes.remove(me)
    src.free()
    return dst


def union(*bms):
    out = bmesh.new()
    for b in bms:
        merge(out, b)
    return out


def _eval_mods(bm, setup):
    me = bpy.data.meshes.new("_ev")
    bm.to_mesh(me)
    obj = bpy.data.objects.new("_ev", me)
    bpy.context.scene.collection.objects.link(obj)
    setup(obj)
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me2 = bpy.data.meshes.new_from_object(ev)
    out = bmesh.new()
    out.from_mesh(me2)
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(me)
    bpy.data.meshes.remove(me2)
    return out


def solidify(bm, thickness, offset=0.0):
    def s(o):
        m = o.modifiers.new("sol", "SOLIDIFY")
        m.thickness = thickness
        m.offset = offset
        m.use_even_offset = True
        m.use_quality_normals = True
    out = _eval_mods(bm, s)
    bm.free()
    bmesh.ops.recalc_face_normals(out, faces=out.faces)
    return out


def remesh(bm, voxel=0.01, target_tris=2000, smooth=1):
    """Voxel-remesh a union of overlapping solids into one clean closed surface, then decimate."""
    def r(o):
        m = o.modifiers.new("rm", "REMESH")
        m.mode = "VOXEL"
        m.voxel_size = voxel
        m.adaptivity = 0.0
        if smooth:
            sm = o.modifiers.new("sm", "SMOOTH")
            sm.factor = 0.5
            sm.iterations = smooth
    out = _eval_mods(bm, r)
    bm.free()
    tris = sum(len(f.verts) - 2 for f in out.faces)
    if tris > target_tris:
        ratio = target_tris / tris

        def d(o):
            m = o.modifiers.new("dec", "DECIMATE")
            m.ratio = ratio
            m.use_collapse_triangulate = True
        out2 = _eval_mods(out, d)
        out.free()
        out = out2
    bmesh.ops.recalc_face_normals(out, faces=out.faces)
    return out


def bisect_keep(bm, co, no, fill=True):
    """Remove everything on the +no side of the plane through co; fill the cut."""
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no, clear_outer=True)
    if fill:
        edges = [e for e in bm.edges if e.is_boundary]
        if edges:
            bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def transformed(bm, M):
    return _xform(bm, M)


def mirror_x(bm):
    bm2 = bm.copy()
    bmesh.ops.transform(bm2, matrix=Matrix.Diagonal((-1, 1, 1, 1)), verts=bm2.verts)
    for f in bm2.faces:
        f.normal_flip()
    return bm2


# ----------------------------------------------------------------------------
# decals: geometry projected onto an existing surface (eyes, collars, stripes)
# ----------------------------------------------------------------------------
class Surface:
    def __init__(self, bm):
        self.bm = bm
        self.tree = BVHTree.FromBMesh(bm)

    def hit(self, origin, direction):
        loc, nor, idx, dist = self.tree.ray_cast(Vector(origin), Vector(direction).normalized(), 10.0)
        return loc, nor


def project_points(surf, pts2d, view="front", lift=0.004):
    """Map 2D points to the surface. view: front (x,z from -Y), back (x,z from +Y),
    top (x,y from +Z), left/right sides (y,z from +X/-X)."""
    out = []
    for p in pts2d:
        a, b = p
        if view == "front":
            o, d = (a, -3, b), (0, 1, 0)
        elif view == "back":
            o, d = (a, 3, b), (0, -1, 0)
        elif view == "top":
            o, d = (a, b, 4), (0, 0, -1)
        elif view == "left":
            o, d = (3, a, b), (-1, 0, 0)
        else:
            o, d = (-3, a, b), (1, 0, 0)
        loc, nor = surf.hit(o, d)
        if loc is None:
            return None
        out.append(loc + nor * lift)
    return out


def decal_poly(surf, pts2d, view="front", lift=0.004, thick=0.0):
    """Fan polygon conforming to the surface (with an outward face)."""
    cx = sum(p[0] for p in pts2d) / len(pts2d)
    cy = sum(p[1] for p in pts2d) / len(pts2d)
    pts = project_points(surf, [(cx, cy)] + list(pts2d), view, lift)
    if pts is None:
        return bmesh.new()
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in pts]
    c = vs[0]
    ring = vs[1:]
    for i in range(len(ring)):
        bm.faces.new((c, ring[i], ring[(i + 1) % len(ring)]))
    _orient_out(bm, view)
    if thick:
        bm = solidify(bm, thick, -1)
    return bm


def ribbon(surf, path2d, width, view="front", lift=0.004, thick=0.006, subdiv=3):
    """Strip of given width following a 2D path projected onto the surface."""
    pts = []
    for i in range(len(path2d) - 1):
        a, b = Vector(path2d[i]), Vector(path2d[i + 1])
        for s in range(subdiv):
            pts.append(a.lerp(b, s / subdiv))
    pts.append(Vector(path2d[-1]))
    left, right = [], []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        nrm = Vector((-t.y, t.x))
        left.append(tuple(p + nrm * width / 2))
        right.append(tuple(p - nrm * width / 2))
    L = project_points(surf, left, view, lift)
    R = project_points(surf, right, view, lift)
    bm = bmesh.new()
    if L is None or R is None:
        return bm
    lv = [bm.verts.new(p) for p in L]
    rv = [bm.verts.new(p) for p in R]
    for i in range(len(lv) - 1):
        bm.faces.new((lv[i], rv[i], rv[i + 1], lv[i + 1]))
    _orient_out(bm, view)
    if thick:
        bm = solidify(bm, thick, -1)
    return bm


def _orient_out(bm, view):
    want = {"front": Vector((0, -1, 0)), "back": Vector((0, 1, 0)), "top": Vector((0, 0, 1)),
            "left": Vector((1, 0, 0)), "right": Vector((-1, 0, 0))}[view]
    for f in bm.faces:
        f.normal_update()
        if f.normal.dot(want) < 0:
            f.normal_flip()


# ----------------------------------------------------------------------------
# Part assembly, skinning and export
# ----------------------------------------------------------------------------
def _seg_dist(p, a, b):
    ab = b - a
    L2 = ab.length_squared
    t = 0.0 if L2 == 0 else max(0.0, min(1.0, (p - a).dot(ab) / L2))
    return (p - (a + ab * t)).length


class Part:
    """Collects mesh pieces (bmesh, material, bone set) and builds one skinned mesh object."""

    def __init__(self, name, J):
        self.name = name
        self.J = J
        self.pieces = []

    def add(self, bm, mat, bones=None, smooth=False):
        """bones: None -> auto skin over all deform bones, str -> rigid, list -> auto among list."""
        if isinstance(bones, str):
            bones = [bones]
        self.pieces.append((bm, mat, bones, smooth))
        return self

    def _weights(self, co, bones):
        J = self.J
        sc = J.get("_scale", 1.0)
        cand = bones or DEFORM
        if len(cand) == 1:
            return {cand[0]: 1.0}
        # side restriction
        if abs(co.x) > 0.03 * sc:
            bad = ".R" if co.x > 0 else ".L"
            c2 = [b for b in cand if not b.endswith(bad)]
            if c2:
                cand = c2
        ds = []
        for b in cand:
            h, t = J[b]
            r = BONE_RADIUS[b.split(".")[0]] * sc
            ds.append((_seg_dist(co, h, t) / r, b))
        ds.sort()
        dmin = ds[0][0]
        ws = [(math.exp(-(d - dmin) / 0.35), b) for d, b in ds[:3]]
        ws = [(w, b) for w, b in ws if w > 0.02]
        s = sum(w for w, _ in ws)
        return {b: w / s for w, b in ws}

    def build(self, arm_obj=None, color_overrides=None):
        verts, faces, fmats, fsmooth, vweights = [], [], [], [], []
        mats = []
        for bm, mat, bones, smooth in self.pieces:
            if mat not in mats:
                mats.append(mat)
            mi = mats.index(mat)
            bm.verts.ensure_lookup_table()
            bm.verts.index_update()
            off = len(verts)
            for v in bm.verts:
                verts.append(v.co.copy())
                vweights.append(self._weights(v.co, bones))
            for f in bm.faces:
                faces.append([off + v.index for v in f.verts])
                fmats.append(mi)
                fsmooth.append(smooth)
        me = bpy.data.meshes.new(self.name)
        me.from_pydata([tuple(v) for v in verts], [], faces)
        me.validate()
        for m in mats:
            me.materials.append(get_material(m, (color_overrides or {}).get(m)))
        me.polygons.foreach_set("material_index", fmats)
        me.polygons.foreach_set("use_smooth", fsmooth)
        obj = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(obj)
        groups = {}
        for i, w in enumerate(vweights):
            for b, x in w.items():
                if b not in groups:
                    groups[b] = obj.vertex_groups.new(name=b)
                groups[b].add([i], x, "REPLACE")
        if arm_obj is not None:
            obj.parent = arm_obj
            mod = obj.modifiers.new("Armature", "ARMATURE")
            mod.object = arm_obj
        self.obj = obj
        self.tris = sum(len(p.vertices) - 2 for p in me.polygons)
        self.mats = mats
        return obj


def export_glb(path, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True,
                              export_animations=False, export_skins=True, export_yup=True,
                              export_apply=False, export_materials="EXPORT",
                              export_morph=False, export_extras=False)
    return os.path.getsize(path)


def export_part(part, J, filename=None, color_overrides=None):
    """Build armature + mesh for a Part in a fresh scene and export it."""
    arm = build_armature(J)
    obj = part.build(arm, color_overrides)
    path = os.path.join(OUT_DIR, filename or (part.name + ".glb"))
    size = export_glb(path, [arm, obj])
    print(f"[kit] {os.path.basename(path)}: {part.tris} tris, {size/1024:.1f} KB, mats={part.mats}")
    return {"tris": part.tris, "bytes": size, "materials": part.mats}


# ----------------------------------------------------------------------------
# manifest
# ----------------------------------------------------------------------------
def load_manifest():
    if os.path.exists(MANIFEST):
        with open(MANIFEST) as f:
            return json.load(f)
    return {}


def update_manifest(section, entry):
    m = load_manifest()
    m.setdefault("bones", BONES)
    m.setdefault("facing", "+Z")
    m["bones"] = BONES
    m["facing"] = "+Z"
    for k in ("bodies", "parts", "enemies", "presets"):
        m.setdefault(k, [])
    lst = m[section]
    for i, e in enumerate(lst):
        if e["id"] == entry["id"]:
            lst[i] = entry
            break
    else:
        lst.append(entry)
    tmp = MANIFEST + ".tmp"
    with open(tmp, "w") as f:
        json.dump(m, f, indent=1)
    os.replace(tmp, MANIFEST)


def only(argv_filter):
    """Allow `script.py -- name1 name2` to rebuild a subset."""
    if "--" in sys.argv:
        names = sys.argv[sys.argv.index("--") + 1:]
        return lambda n: (not names) or n in names
    return lambda n: True
