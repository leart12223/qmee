"""Toon preview rendering (EEVEE Next): Diffuse -> Shader to RGB -> constant 2-tone ColorRamp
with a tinted shadow colour, plus inverted-hull outlines (Solidify, flipped normals, black
emissive back-face-culled material)."""
import math
import os

import numpy as np
import bpy
from mathutils import Vector, Euler, Quaternion, Matrix

import core as K

SHADOW_TINT = (0.66, 0.58, 0.78)
OUTLINE_MAT = "_outline"


def setup(res=(1600, 900)):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE_NEXT"
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.eevee.taa_render_samples = 16
    try:
        sc.eevee.use_shadows = True
        sc.eevee.shadow_ray_count = 1
        sc.eevee.shadow_step_count = 4
    except Exception:
        pass
    if sc.world is None:
        sc.world = bpy.data.worlds.new("w")
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    bg.inputs["Strength"].default_value = 0.0
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = 3.0
    sun.angle = math.radians(1.0)
    sun.use_shadow = False  # cel shading from normals only (outline hulls must not shadow)
    so = bpy.data.objects.new("sun", sun)
    sc.collection.objects.link(so)
    d = Vector((-0.5, -1.0, 0.75)).normalized()  # light comes from front-left-top
    so.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    return sc


def outline_material():
    m = bpy.data.materials.get(OUTLINE_MAT)
    if m:
        return m
    m = bpy.data.materials.new(OUTLINE_MAT)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (0.012, 0.010, 0.018, 1)
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(e.outputs[0], o.inputs[0])
    m.use_backface_culling = True
    return m


def _principled_inputs(mat):
    """Extract (base rgba, base image, emission rgba*strength, emission image, alpha image)."""
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    base = (0.8, 0.8, 0.8, 1)
    img = None
    emis = (0, 0, 0)
    eimg = None
    alpha_img = None
    if bsdf is None:
        return base, img, emis, eimg, alpha_img

    def upstream_image(sock):
        seen = [sock]
        while seen:
            s = seen.pop()
            for l in s.links:
                n = l.from_node
                if n.type == "TEX_IMAGE":
                    return n.image
                for i in n.inputs:
                    if i.is_linked:
                        seen.append(i)
        return None

    bc = bsdf.inputs["Base Color"]
    base = tuple(bc.default_value)
    if bc.is_linked:
        img = upstream_image(bc)
        # find tint (Mix multiply or glTF importer's factor)
        n = bc.links[0].from_node
        if n.type == "MIX" and n.blend_type == "MULTIPLY":
            base = tuple(n.inputs[7].default_value)
        elif n.type == "MIX_RGB":
            base = tuple(n.inputs[2].default_value)
        else:
            base = (1, 1, 1, 1)
    ec = bsdf.inputs["Emission Color"]
    es = bsdf.inputs["Emission Strength"].default_value
    if ec.is_linked:
        eimg = upstream_image(ec)
        emis = (es, es, es)
    else:
        c = ec.default_value
        emis = (c[0] * es, c[1] * es, c[2] * es)
    if bsdf.inputs["Alpha"].is_linked:
        alpha_img = upstream_image(bsdf.inputs["Alpha"]) or img
    return base, img, emis, eimg, alpha_img


def toonify_material(mat, color_override=None):
    if mat.name == OUTLINE_MAT or mat.get("_toon"):
        return
    base, img, emis, eimg, aimg = _principled_inputs(mat)
    if color_override is not None:
        base = K.hex_rgba(color_override) if isinstance(color_override, str) else color_override
        if mat.name.split(".")[0] == "glow" and eimg is None:
            s = max(emis) if max(emis) > 0 else 3.0
            emis = (base[0] * s, base[1] * s, base[2] * s)
    nt = mat.node_tree
    nt.nodes.clear()
    L = nt.links.new
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (1, 1, 1, 1)
    s2r = nt.nodes.new("ShaderNodeShaderToRGB")
    L(diff.outputs[0], s2r.inputs[0])
    bw = nt.nodes.new("ShaderNodeRGBToBW")
    L(s2r.outputs[0], bw.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*SHADOW_TINT, 1)
    ramp.color_ramp.elements[1].position = 0.42
    ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    L(bw.outputs[0], ramp.inputs[0])
    col = nt.nodes.new("ShaderNodeMix")
    col.data_type = "RGBA"
    col.blend_type = "MULTIPLY"
    col.inputs["Factor"].default_value = 1.0
    L(ramp.outputs[0], col.inputs[6])
    tex = None
    if img is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        tint = nt.nodes.new("ShaderNodeMix")
        tint.data_type = "RGBA"
        tint.blend_type = "MULTIPLY"
        tint.inputs["Factor"].default_value = 1.0
        tint.inputs[7].default_value = base
        L(tex.outputs["Color"], tint.inputs[6])
        L(tint.outputs[2], col.inputs[7])
    else:
        col.inputs[7].default_value = base
    add = nt.nodes.new("ShaderNodeMix")
    add.data_type = "RGBA"
    add.blend_type = "ADD"
    add.inputs["Factor"].default_value = 1.0
    L(col.outputs[2], add.inputs[6])
    if eimg is not None:
        et = nt.nodes.new("ShaderNodeTexImage")
        et.image = eimg
        L(et.outputs["Color"], add.inputs[7])
    else:
        add.inputs[7].default_value = (*emis, 1)
    em = nt.nodes.new("ShaderNodeEmission")
    L(add.outputs[2], em.inputs["Color"])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    if aimg is not None:
        at = tex if (tex is not None and tex.image == aimg) else nt.nodes.new("ShaderNodeTexImage")
        at.image = aimg
        gt = nt.nodes.new("ShaderNodeMath")
        gt.operation = "GREATER_THAN"
        gt.inputs[1].default_value = 0.5
        L(at.outputs["Alpha"], gt.inputs[0])
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        L(gt.outputs[0], mix.inputs[0])
        L(tr.outputs[0], mix.inputs[1])
        L(em.outputs[0], mix.inputs[2])
        L(mix.outputs[0], out.inputs[0])
        try:
            mat.surface_render_method = "DITHERED"
        except Exception:
            mat.blend_method = "HASHED"
    else:
        L(em.outputs[0], out.inputs[0])
    mat["_toon"] = 1


def toonify_all(colors=None):
    colors = colors or {}
    for m in list(bpy.data.materials):
        if m.use_nodes and m.node_tree and not m.get("_toon") and m.name != OUTLINE_MAT:
            toonify_material(m, colors.get(m.name.split(".")[0]))


def add_outline(obj, thickness=0.0035):
    if obj.type != "MESH":
        return
    om = outline_material()
    if OUTLINE_MAT not in [m.name for m in obj.data.materials if m]:
        obj.data.materials.append(om)
    idx = [m.name if m else "" for m in obj.data.materials].index(OUTLINE_MAT)
    mod = obj.modifiers.new("outline", "SOLIDIFY")
    mod.thickness = thickness
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.use_even_offset = False
    mod.use_quality_normals = True
    mod.material_offset = idx
    mod.material_offset_rim = idx


def look_at(cam, target):
    d = Vector(target) - cam.location
    cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def camera(loc, target, ortho=None, lens=85):
    cd = bpy.data.cameras.new("cam")
    c = bpy.data.objects.new("cam", cd)
    bpy.context.scene.collection.objects.link(c)
    c.location = Vector(loc)
    look_at(c, target)
    if ortho:
        cd.type = "ORTHO"
        cd.ortho_scale = ortho
    else:
        cd.lens = lens
    cd.clip_start = 0.05
    cd.clip_end = 400
    bpy.context.scene.camera = c
    return c


def render(path, bg=(236, 236, 242), bg2=(205, 208, 222), labels=None):
    sc = bpy.context.scene
    tmp = path + ".raw.png"
    sc.render.filepath = tmp
    bpy.ops.render.render(write_still=True)
    from PIL import Image, ImageDraw
    im = Image.open(tmp).convert("RGBA")
    W, H = im.size
    # vertical gradient background
    g = np.linspace(0, 1, H)[:, None, None]
    bgarr = (np.array(bg)[None, None, :] * (1 - g) + np.array(bg2)[None, None, :] * g)
    bgarr = np.repeat(bgarr, W, axis=1).astype(np.uint8)
    base = Image.fromarray(bgarr, "RGB").convert("RGBA")
    base.alpha_composite(im)
    out = base.convert("RGB")
    if labels:
        dr = ImageDraw.Draw(out)
        for (x, y, t) in labels:
            dr.text((x, y), t, fill=(40, 40, 60))
    out.save(path)
    os.remove(tmp)
    return path
