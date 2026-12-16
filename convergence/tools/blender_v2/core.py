"""Core of the v2 procedural anime character kit (Blender 4.2 / bpy).

Blender space inside the build scripts: +Z up, character faces -Y, character's left = +X.
The glTF exporter converts to +Y up, character facing +Z.
"""
import json
import math
import os
import struct
import sys

import numpy as np
import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import sdf as S  # noqa: E402

OUT_DIR = os.path.abspath(os.path.join(HERE, "..", "..", "models_v2"))
PREVIEW_DIR = os.path.join(OUT_DIR, "previews")
MANIFEST = os.path.join(OUT_DIR, "manifest.json")
CACHE = os.path.join(HERE, "_cache")
os.makedirs(CACHE, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)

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
DEFORM = [b for b in BONES if b not in ("root", "weapon")]

MATERIAL_NAMES = ["skin", "hair", "eye", "cloth_primary", "cloth_secondary", "cloth_accent",
                  "metal", "mask_bone", "glow", "black"]
# default colours (sRGB hex)
DEFAULT_HEX = {
    "skin": "#f6d7c3", "hair": "#2a2230", "eye": "#4a7fd0", "cloth_primary": "#1b1b22",
    "cloth_secondary": "#ecebe6", "cloth_accent": "#b3262c", "metal": "#b9bec8",
    "mask_bone": "#f1ecdf", "glow": "#5fd0ff", "black": "#0c0c10",
}


def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(h):
    h = h.lstrip("#")
    return tuple(srgb_to_lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


# =====================================================================================
# skeleton (rest pose shared by every body / part file)
# =====================================================================================
A_POSE_DEG = 40.0          # upper arms 40 deg below horizontal, in the coronal plane


def _arm_dir(sx):
    a = math.radians(A_POSE_DEG)
    return Vector((math.cos(a) * sx, 0, -math.sin(a)))


def hand_matrix(side):
    """4x4 world matrix of the canonical hand frame.
    Canonical model = RIGHT hand: origin wrist, +X to knuckles, +Y thumb side, +Z back of hand
    (palm faces -Z). In rest the hand continues the forearm, palm down, thumb forward.
    The LEFT hand is the right hand mirrored in world X (use mirror_points + flipped winding)."""
    X = _arm_dir(-1)                        # right arm direction
    Zb = Vector((-X.z, 0, X.x)) * -1        # perpendicular in coronal plane, pointing up
    if Zb.z < 0:
        Zb = -Zb
    Y = Zb.cross(X).normalized()            # thumb: comes out forward (-Y)
    M = Matrix((X, Y, Zb)).transposed().to_4x4()
    M.translation = joints()["hand.R"][0]
    return M


# fist hole (grip) centre in the canonical hand frame; handle axis = canonical +Y (thumb side)
GRIP_CANON = Vector((0.074, 0.0, -0.028))


def joints():
    """{bone: (head, tail, z_axis_hint)} in Blender space. Height 1.78 m."""
    V = Vector
    J = {}
    fwd = V((0, -1, 0))
    J["root"] = (V((0, 0, 0)), V((0, 0, 0.12)), fwd)
    J["hips"] = (V((0, 0, 0.975)), V((0, 0, 1.075)), fwd)
    J["spine"] = (V((0, 0, 1.075)), V((0, 0, 1.235)), fwd)
    J["chest"] = (V((0, 0, 1.235)), V((0, 0, 1.455)), fwd)
    J["neck"] = (V((0, 0, 1.455)), V((0, 0, 1.560)), fwd)
    J["head"] = (V((0, 0, 1.560)), V((0, 0, 1.780)), fwd)
    for side, sx in (("L", 1), ("R", -1)):
        fore = _arm_dir(sx)
        J["shoulder." + side] = (V((0.022 * sx, 0, 1.425)), V((0.160 * sx, 0, 1.432)), fwd)
        s = V((0.172 * sx, 0, 1.420))
        e = s + fore * 0.295
        w = e + fore * 0.255
        J["upper_arm." + side] = (s, e, fwd)
        J["forearm." + side] = (e, w, fwd)
        J["hand." + side] = (w, w + fore * 0.085, fwd)
        hip = V((0.092 * sx, 0, 0.950))
        knee = V((0.098 * sx, 0, 0.515))
        ankle = V((0.103 * sx, 0, 0.085))
        J["thigh." + side] = (hip, knee, fwd)
        J["shin." + side] = (knee, ankle, fwd)
        J["foot." + side] = (ankle, V((0.108 * sx, -0.125, 0.022)), V((0, 0, 1)))
    # weapon: grip centre of the right fist, pointing straight up
    J["weapon"] = (None, None, fwd)
    return J


def grip_point(side="R"):
    g = hand_matrix("R") @ GRIP_CANON
    if side == "L":
        g = Vector((-g.x, g.y, g.z))
    return g


def _joints_full():
    J = joints()
    g = grip_point("R")
    # blade along the fist's handle axis = forward (-Y blender / +Z glTF); local Z = cutting edge
    # direction (the fist's punching direction = along the forearm)
    J["weapon"] = (g, g + Vector((0, -0.15, 0)), _arm_dir(-1))
    return J


JOINTS = None


def J():
    global JOINTS
    if JOINTS is None:
        JOINTS = _joints_full()
    return JOINTS


def build_armature(name="Armature", joints_override=None):
    Jd = joints_override or J()
    arm = bpy.data.armatures.new(name)
    obj = bpy.data.objects.new(name, arm)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    eb = {}
    for b in BONES:
        e = arm.edit_bones.new(b)
        h, t, zh = Jd[b]
        e.head, e.tail = h, t
        e.align_roll(zh)
        eb[b] = e
    for b in BONES:
        if PARENT[b]:
            eb[b].parent = eb[PARENT[b]]
            eb[b].use_connect = False
        eb[b].use_deform = b != "root"
    bpy.ops.object.mode_set(mode="OBJECT")
    return obj


# =====================================================================================
# scene / materials
# =====================================================================================
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global JOINTS
    JOINTS = None


def get_material(name, color=None, image=None, emissive_image=None, alpha_from_image=False,
                 emission_strength=None):
    """Principled material, exported by the glTF exporter. color: hex or rgba."""
    key = name
    mat = bpy.data.materials.get(key)
    if mat is not None and image is None and emissive_image is None:
        if color is not None:
            _set_color(mat, color)
        return mat
    if mat is not None:
        mat = bpy.data.materials.new(name)  # will get .001; renamed at export by patcher
    else:
        mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.4 if name == "metal" else 0.85
    bsdf.inputs["Metallic"].default_value = 0.0
    _set_color(mat, color or DEFAULT_HEX[name])
    if name == "glow":
        bsdf.inputs["Emission Strength"].default_value = emission_strength or 3.0
    if image is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = image
        tex.interpolation = "Linear"
        mul = nt.nodes.new("ShaderNodeMix")
        mul.data_type = "RGBA"
        mul.blend_type = "MULTIPLY"
        mul.inputs["Factor"].default_value = 1.0
        rgba = bsdf.inputs["Base Color"].default_value[:]
        mul.inputs[7].default_value = rgba
        nt.links.new(tex.outputs["Color"], mul.inputs[6])
        nt.links.new(mul.outputs[2], bsdf.inputs["Base Color"])
        mat["_tint_node"] = mul.name
        if alpha_from_image:
            nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
            mat.blend_method = "CLIP" if hasattr(mat, "blend_method") else None
    if emissive_image is not None:
        et = nt.nodes.new("ShaderNodeTexImage")
        et.image = emissive_image
        nt.links.new(et.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.0
    return mat


def _set_color(mat, color):
    rgba = hex_rgba(color) if isinstance(color, str) else tuple(color)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if "_tint_node" in mat.keys():
        mat.node_tree.nodes[mat["_tint_node"]].inputs[7].default_value = rgba
    else:
        bsdf.inputs["Base Color"].default_value = rgba
    if mat.name.split(".")[0] == "glow":
        bsdf.inputs["Emission Color"].default_value = rgba
    mat.diffuse_color = rgba


# =====================================================================================
# mesh helpers
# =====================================================================================
def mesh_from_arrays(name, verts, faces, link=True):
    me = bpy.data.meshes.new(name)
    verts = np.asarray(verts, dtype=np.float64)
    me.vertices.add(len(verts))
    me.vertices.foreach_set("co", verts.astype(np.float32).ravel())
    faces = [list(map(int, f)) for f in faces]
    nl = [len(f) for f in faces]
    me.loops.add(sum(nl))
    me.polygons.add(len(faces))
    starts = np.concatenate([[0], np.cumsum(nl)[:-1]]).astype(np.int32)
    me.polygons.foreach_set("loop_start", starts)
    me.loops.foreach_set("vertex_index", np.array([i for f in faces for i in f], dtype=np.int32))
    me.update(calc_edges=True)
    me.validate()
    obj = bpy.data.objects.new(name, me)
    if link:
        bpy.context.scene.collection.objects.link(obj)
    return obj


def obj_from_bmesh(name, bm, link=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    obj = bpy.data.objects.new(name, me)
    if link:
        bpy.context.scene.collection.objects.link(obj)
    return obj


def mesh_arrays(obj):
    me = obj.data
    V = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get("co", V)
    V = V.reshape(-1, 3)
    F = [tuple(p.vertices) for p in me.polygons]
    return V, F


def set_verts(obj, V):
    obj.data.vertices.foreach_set("co", np.asarray(V, dtype=np.float32).ravel())
    obj.data.update()


def apply_modifiers(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    old = obj.data
    obj.modifiers.clear()
    obj.data = me
    bpy.data.meshes.remove(old)
    return obj


def tri_count(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def select_only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def _quadriflow_guide(name, scene, voxel, target, lo, hi):
    """Coarse manifold guide mesh -> QuadriFlow. Returns object or None."""
    for gv in (0.004, 0.005, 0.006, 0.008, 0.003):
        g = max(voxel, gv)
        V, F = S.marching_cubes(scene, g, lo, hi)
        for rv in (g, g * 1.5, g * 2.0):
            obj = mesh_from_arrays(name, V, F)
            _fix_normals(obj)
            m = obj.modifiers.new("r", "REMESH")
            m.mode = "VOXEL"
            m.voxel_size = rv
            apply_modifiers(obj)
            n0 = len(obj.data.polygons)
            select_only(obj)
            try:
                bpy.ops.object.quadriflow_remesh(target_faces=int(target), use_preserve_sharp=False,
                                                 use_preserve_boundary=False, use_mesh_symmetry=False,
                                                 smooth_normals=False, mode="FACES", seed=3)
            except RuntimeError:
                pass
            n1 = len(obj.data.polygons)
            if 0 < n1 < n0 * 0.5:
                return obj
            bpy.data.objects.remove(obj)
    return None


def sdf_mesh(name, scene, voxel, target_faces, method="decimate", lo=None, hi=None,
             subdiv=1, smooth_normals=True, project=True, protect=None, relax=3):
    """SDF -> marching cubes -> remesh (QuadriFlow quads, or collapse-decimate) -> optional
    Catmull-Clark subdivision -> projection back onto the exact SDF surface -> analytic
    normals (custom split normals from the SDF gradient)."""
    obj = None
    if method == "quadriflow":
        obj = _quadriflow_guide(name, scene, voxel, target_faces // (4 ** subdiv), lo, hi)
        if obj is None:
            print("[kit] quadriflow failed for", name, "- falling back to decimate")
            method = "decimate"
        elif subdiv:
            m = obj.modifiers.new("sub", "SUBSURF")
            m.levels = subdiv
            m.subdivision_type = "CATMULL_CLARK"
            apply_modifiers(obj)
    if method == "decimate":
        V, F = S.marching_cubes(scene, voxel, lo, hi)
        obj = mesh_from_arrays(name, V, F)
        _fix_normals(obj)
        m = obj.modifiers.new("d", "DECIMATE")
        m.ratio = min(1.0, (2 * target_faces) / max(1, len(obj.data.polygons)))
        m.use_collapse_triangulate = True
        if protect is not None:
            # denser triangles where protect(V) is high (joints, face) for clean deformation
            g = obj.vertex_groups.new(name="_protect")
            w = np.clip(protect(V), 0, 1)
            for i in np.nonzero(w > 0.01)[0]:
                g.add([int(i)], float(w[i]), "REPLACE")
            m.vertex_group = "_protect"
            m.vertex_group_factor = 4.0
        apply_modifiers(obj)
        for g in list(obj.vertex_groups):
            obj.vertex_groups.remove(g)
        if relax:
            relax_project(obj, scene, relax)
    if project:
        V, _ = mesh_arrays(obj)
        V = S.project(scene, V)
        set_verts(obj, V)
    for p in obj.data.polygons:
        p.use_smooth = True
    if smooth_normals:
        sdf_normals(obj, scene)
    return obj


def relax_project(obj, scene, iters=3, alpha=0.5):
    """Tangential Laplacian relaxation + projection onto the SDF: evens out triangle sizes
    and shapes without changing the surface."""
    V, F = mesh_arrays(obj)
    E = np.zeros(len(obj.data.edges) * 2, dtype=np.int64)
    obj.data.edges.foreach_get("vertices", E)
    E = E.reshape(-1, 2)
    n = len(V)
    deg = np.bincount(E.ravel(), minlength=n).astype(np.float64)
    for _ in range(iters):
        acc = np.zeros_like(V)
        np.add.at(acc, E[:, 0], V[E[:, 1]])
        np.add.at(acc, E[:, 1], V[E[:, 0]])
        avg = acc / np.maximum(deg, 1)[:, None]
        Nn = scene.grad(V)
        dvec = avg - V
        dvec -= (dvec * Nn).sum(1, keepdims=True) * Nn   # tangential only
        V = V + alpha * dvec
        V = S.project(scene, V, iters=3)
    set_verts(obj, V)


def _fix_normals(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def sdf_normals(obj, scene, blend=None):
    """Set custom split normals from the SDF gradient (perfectly smooth cel shading)."""
    V, _ = mesh_arrays(obj)
    N = scene.grad(V)
    set_custom_normals(obj, N)
    return N


def set_custom_normals(obj, N):
    me = obj.data
    for p in me.polygons:
        p.use_smooth = True
    me.normals_split_custom_set_from_vertices([tuple(n) for n in np.asarray(N)])


def get_vertex_normals(obj):
    """Per-vertex normals honouring custom split normals (averaged per vertex)."""
    me = obj.data
    n = len(me.vertices)
    acc = np.zeros((n, 3))
    ln = np.zeros(len(me.loops) * 3)
    me.corner_normals.foreach_get("vector", ln) if hasattr(me, "corner_normals") else None
    ln = ln.reshape(-1, 3)
    vi = np.zeros(len(me.loops), dtype=np.int64)
    me.loops.foreach_get("vertex_index", vi)
    np.add.at(acc, vi, ln)
    acc /= (np.linalg.norm(acc, axis=1, keepdims=True) + 1e-12)
    return acc


# =====================================================================================
# outline attributes (stored as custom glTF attributes _OUTLINE_NORMAL / _OUTLINE_WIDTH)
# =====================================================================================
def bake_outline_attrs(obj, width=None, merge_dist=1e-4):
    """Smoothed (position-welded, area-weighted) normals that never split at hard edges or
    material seams, stored as point attribute '_OUTLINE_NORMAL' (vec3, object space), and an
    outline width factor '_OUTLINE_WIDTH' (float 0..1) from width(V, N) or 1."""
    me = obj.data
    V, F = mesh_arrays(obj)
    n = len(V)
    # weld by position
    key = np.round(V / merge_dist).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    acc = np.zeros((inv.max() + 1, 3))
    for p in me.polygons:
        nn = np.array(p.normal) * p.area
        for vi in p.vertices:
            acc[inv[vi]] += nn
    acc /= (np.linalg.norm(acc, axis=1, keepdims=True) + 1e-12)
    N = acc[inv]
    if "_OUTLINE_NORMAL" in me.attributes:
        me.attributes.remove(me.attributes["_OUTLINE_NORMAL"])
    a = me.attributes.new("_OUTLINE_NORMAL", "FLOAT_VECTOR", "POINT")
    a.data.foreach_set("vector", N.astype(np.float32).ravel())
    w = np.ones(n) if width is None else np.clip(np.asarray(width(V, N), dtype=np.float64), 0, 1)
    if "_OUTLINE_WIDTH" in me.attributes:
        me.attributes.remove(me.attributes["_OUTLINE_WIDTH"])
    b = me.attributes.new("_OUTLINE_WIDTH", "FLOAT", "POINT")
    b.data.foreach_set("value", w.astype(np.float32))
    return N, w


# =====================================================================================
# skinning
# =====================================================================================
def seg_dist(P, a, b):
    a, b = np.asarray(a), np.asarray(b)
    ab = b - a
    t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-12), 0, 1)
    return np.linalg.norm(P - (a + t[:, None] * ab), axis=1), t


def set_weights(obj, W):
    """W: dict bone -> np.array weights per vertex (normalised here, top-4 kept)."""
    names = list(W.keys())
    M = np.stack([np.asarray(W[b], dtype=np.float64) for b in names], axis=1)
    M[M < 1e-4] = 0
    # keep top 4 influences
    if M.shape[1] > 4:
        idx = np.argsort(-M, axis=1)[:, 4:]
        np.put_along_axis(M, idx, 0, axis=1)
    s = M.sum(1, keepdims=True)
    s[s == 0] = 1
    M = M / s
    for g in list(obj.vertex_groups):
        obj.vertex_groups.remove(g)
    for j, b in enumerate(names):
        nz = np.nonzero(M[:, j] > 1e-4)[0]
        if len(nz) == 0:
            continue
        g = obj.vertex_groups.new(name=b)
        for i in nz:
            g.add([int(i)], float(M[i, j]), "REPLACE")


def get_weights(obj):
    n = len(obj.data.vertices)
    W = {}
    names = {g.index: g.name for g in obj.vertex_groups}
    for v in obj.data.vertices:
        for g in v.groups:
            b = names[g.group]
            if b not in W:
                W[b] = np.zeros(n)
            W[b][v.index] = g.weight
    return W


def rigid_weights(n, bone):
    return {bone: np.ones(n)}


def transfer_weights(src_objs, dst, max_dist=None):
    """Copy skin weights from nearest surface point of source meshes (barycentric)."""
    V, _ = mesh_arrays(dst)
    acc = {}
    best = np.full(len(V), np.inf)
    for src in src_objs:
        Ws = get_weights(src)
        SV, SF = mesh_arrays(src)
        bm = bmesh.new()
        bm.from_mesh(src.data)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.verts.ensure_lookup_table()
        bm.faces.ensure_lookup_table()
        tree = BVHTree.FromBMesh(bm)
        for i, p in enumerate(V):
            loc, nor, fi, d = tree.find_nearest(Vector(p))
            if loc is None or d >= best[i]:
                continue
            best[i] = d
            f = bm.faces[fi]
            a, b, c = (v.co for v in f.verts)
            w = _bary(loc, a, b, c)
            ids = [v.index for v in f.verts]
            for bn, arr in Ws.items():
                val = w[0] * arr[ids[0]] + w[1] * arr[ids[1]] + w[2] * arr[ids[2]]
                if bn not in acc:
                    acc[bn] = np.zeros(len(V))
                acc[bn][i] = val
            for bn in acc:
                if bn not in Ws:
                    acc[bn][i] = 0
        bm.free()
    return acc


def _bary(p, a, b, c):
    v0, v1, v2 = b - a, c - a, p - a
    d00, d01, d11 = v0.dot(v0), v0.dot(v1), v1.dot(v1)
    d20, d21 = v2.dot(v0), v2.dot(v1)
    den = d00 * d11 - d01 * d01
    if abs(den) < 1e-14:
        return (1, 0, 0)
    v = (d11 * d20 - d01 * d21) / den
    w = (d00 * d21 - d01 * d20) / den
    u = 1 - v - w
    return (max(u, 0), max(v, 0), max(w, 0))


def bind(obj, arm):
    obj.parent = arm
    m = obj.modifiers.new("Armature", "ARMATURE")
    m.object = arm
    return obj


# =====================================================================================
# export + glb patching
# =====================================================================================
def export_glb(path, objs, attributes=True):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True,
                              export_animations=False, export_skins=True, export_yup=True,
                              export_apply=False, export_materials="EXPORT",
                              export_normals=True, export_tangents=False,
                              export_attributes=attributes, export_morph=False,
                              export_extras=False, export_image_format="AUTO")
    return os.path.getsize(path)


def read_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    clen = struct.unpack_from("<I", data, 12)[0]
    js = json.loads(data[20:20 + clen])
    off = 20 + clen
    binary = b""
    if off < len(data):
        blen = struct.unpack_from("<I", data, off)[0]
        binary = data[off + 8: off + 8 + blen]
    return js, binary


def write_glb(path, js, binary):
    jb = json.dumps(js, separators=(",", ":")).encode()
    jb += b" " * ((4 - len(jb) % 4) % 4)
    binary += b"\0" * ((4 - len(binary) % 4) % 4)
    out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(jb) + (8 + len(binary) if binary else 0))
    out += struct.pack("<II", len(jb), 0x4E4F534A) + jb
    if binary:
        out += struct.pack("<II", len(binary), 0x004E4942) + binary
    with open(path, "wb") as f:
        f.write(out)


def patch_glb(path, alpha_mask=(), double_sided=(), extras=None, clamp=False, factors=None):
    """Normalise material names (strip .001), set alphaMode MASK for decal materials,
    doubleSided where requested, and asset extras."""
    js, binary = read_glb(path)
    for m in js.get("materials", []):
        base = m["name"].split(".")[0]
        m["name"] = base
        if base in alpha_mask and "baseColorTexture" in m.get("pbrMetallicRoughness", {}):
            m["alphaMode"] = "MASK"
            m["alphaCutoff"] = 0.5
        elif m.get("alphaMode") == "BLEND":
            m.pop("alphaMode")
        m.pop("doubleSided", None)
        if base in double_sided:
            m["doubleSided"] = True
        if factors and base in factors:
            m.setdefault("pbrMetallicRoughness", {})["baseColorFactor"] = list(hex_rgba(factors[base]))
        if "emissiveTexture" in m:
            m["emissiveFactor"] = [1.0, 1.0, 1.0]
    if clamp:
        for smp in js.get("samplers", []):
            smp["wrapS"] = smp["wrapT"] = 33071
    if extras:
        js.setdefault("asset", {})["extras"] = extras
    write_glb(path, js, binary)
    return os.path.getsize(path)


# =====================================================================================
# manifest
# =====================================================================================
def load_manifest():
    if os.path.exists(MANIFEST):
        with open(MANIFEST) as f:
            return json.load(f)
    return {}


def update_manifest(section, entry):
    m = load_manifest()
    for k in ("bodies", "faces", "parts", "enemies", "presets"):
        m.setdefault(k, [])
    lst = m.setdefault(section, [])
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


def wanted():
    """`script.py -- name1 name2` rebuilds a subset."""
    if "--" in sys.argv:
        names = sys.argv[sys.argv.index("--") + 1:]
        return lambda n: (not names) or n in names
    return lambda n: True


def mirror_points(P):
    P = np.array(P, dtype=np.float64)
    P[..., 0] *= -1
    return P


def V3(*a):
    return np.array(a, dtype=np.float64)


def jp(bone, end=0):
    """Joint position as numpy (end 0 = head, 1 = tail)."""
    return np.array(J()[bone][end])


# =====================================================================================
# generic skinned mesh builder from arrays
# =====================================================================================
def build_mesh(name, V, F, mats=("skin",), fmat=None, N=None, W=None, outline_N=None,
               outline_w=None, uv=None, arm=None, colors=None, smooth=True, mat_objs=None):
    """V (n,3), F list of index tuples, fmat per-face material index into mats.
    N: per-vertex custom normals; W: {bone: weights}; outline_N / outline_w per vertex."""
    obj = mesh_from_arrays(name, V, F)
    me = obj.data
    for i, m in enumerate(mats):
        mo = (mat_objs or {}).get(m) or get_material(m, (colors or {}).get(m))
        me.materials.append(mo)
    if fmat is not None:
        me.polygons.foreach_set("material_index", np.asarray(fmat, dtype=np.int32))
    if uv is not None:
        uvl = me.uv_layers.new(name="UVMap")
        vi = np.zeros(len(me.loops), dtype=np.int64)
        me.loops.foreach_get("vertex_index", vi)
        uvl.data.foreach_set("uv", np.asarray(uv, dtype=np.float32)[vi].ravel())
    for p in me.polygons:
        p.use_smooth = smooth
    if N is not None:
        set_custom_normals(obj, N)
    if W is not None:
        set_weights(obj, W)
    if outline_N is None:
        bake_outline_attrs(obj, (lambda V_, N_: outline_w) if outline_w is not None else None)
    else:
        a = me.attributes.new("_OUTLINE_NORMAL", "FLOAT_VECTOR", "POINT")
        a.data.foreach_set("vector", np.asarray(outline_N, dtype=np.float32).ravel())
        b = me.attributes.new("_OUTLINE_WIDTH", "FLOAT", "POINT")
        w = np.ones(len(V)) if outline_w is None else np.asarray(outline_w)
        b.data.foreach_set("value", w.astype(np.float32))
    if arm is not None:
        bind(obj, arm)
    return obj


def subset(V, F, keep_faces, *per_vertex):
    """Extract faces (bool mask) with re-indexed vertices; per_vertex arrays/dicts follow."""
    F = [f for f, k in zip(F, keep_faces) if k]
    used = sorted({i for f in F for i in f})
    remap = {o: n for n, o in enumerate(used)}
    F2 = [tuple(remap[i] for i in f) for f in F]
    idx = np.array(used, dtype=np.int64)
    out = [np.asarray(V)[idx], F2]
    for a in per_vertex:
        if a is None:
            out.append(None)
        elif isinstance(a, dict):
            out.append({k: np.asarray(v)[idx] for k, v in a.items()})
        else:
            out.append(np.asarray(a)[idx])
    return out


def obj_arrays(obj):
    """V, F and per-vertex normals (custom normals averaged)."""
    V, F = mesh_arrays(obj)
    me = obj.data
    ln = np.zeros(len(me.loops) * 3)
    me.corner_normals.foreach_get("vector", ln)
    ln = ln.reshape(-1, 3)
    vi = np.zeros(len(me.loops), dtype=np.int64)
    me.loops.foreach_get("vertex_index", vi)
    N = np.zeros_like(V)
    np.add.at(N, vi, ln)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    return V, F, N


def weld_normals(V, N, merge_dist=1e-4):
    key = np.round(np.asarray(V) / merge_dist).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    acc = np.zeros((inv.max() + 1, 3))
    np.add.at(acc, inv, N)
    acc /= np.linalg.norm(acc, axis=1, keepdims=True) + 1e-12
    return acc[inv]


def save_npz(name, **kw):
    np.savez_compressed(os.path.join(CACHE, name + ".npz"), **{k: np.asarray(v, dtype=object) if k == "F" else v for k, v in kw.items()})


def load_npz(name):
    d = np.load(os.path.join(CACHE, name + ".npz"), allow_pickle=True)
    return {k: (list(map(tuple, d[k])) if k == "F" else d[k]) for k in d.files}
