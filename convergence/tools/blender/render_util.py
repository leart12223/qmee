"""Preview rendering helpers (Workbench, flat material colours + outlines)."""
import math
import os

import bpy
from mathutils import Vector

import kit_core as K


def import_glb(path, offset=(0, 0, 0), rot_z=0.0):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.parent is None:
            o.location = Vector(offset)
            o.rotation_mode = "XYZ"
            o.rotation_euler = (0, 0, rot_z)
    fix_viewport_colors()
    return new


def fix_viewport_colors():
    """Workbench shows material.diffuse_color; copy it from the Principled base colour."""
    for m in bpy.data.materials:
        if m.use_nodes and m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == "BSDF_PRINCIPLED":
                    c = n.inputs["Base Color"].default_value
                    m.diffuse_color = (c[0], c[1], c[2], 1)


def setup_render(res=(512, 768), engine="BLENDER_WORKBENCH", bg=(0.86, 0.88, 0.92)):
    sc = bpy.context.scene
    sc.render.engine = engine
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sh = sc.display.shading
    sh.light = "STUDIO"
    sh.color_type = "MATERIAL"
    sh.show_object_outline = True
    sh.object_outline_color = (0.05, 0.05, 0.08)
    sh.show_cavity = True
    sh.cavity_type = "WORLD"
    sh.show_shadows = False
    sh.background_type = "VIEWPORT"
    sh.background_color = bg
    sc.display.render_aa = "8"
    if sc.world is None:
        sc.world = bpy.data.worlds.new("w")
    sc.world.color = bg
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.exposure = 0.45


def add_camera(target, dist, yaw_deg=25.0, pitch_deg=8.0, ortho_scale=None, lens=50):
    cam_data = bpy.data.cameras.new("cam")
    cam = bpy.data.objects.new("cam", cam_data)
    bpy.context.scene.collection.objects.link(cam)
    yaw, pitch = math.radians(yaw_deg), math.radians(pitch_deg)
    # character faces -Y in blender space; camera in front (negative Y)
    d = Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch)))
    cam.location = Vector(target) + d * dist
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    if ortho_scale:
        cam_data.type = "ORTHO"
        cam_data.ortho_scale = ortho_scale
    else:
        cam_data.lens = lens
    cam_data.clip_end = 200
    bpy.context.scene.camera = cam
    return cam


def add_label(text, loc, size=0.08, rot=(math.radians(90), 0, 0)):
    cu = bpy.data.curves.new("lbl", "FONT")
    cu.body = text
    cu.size = size
    cu.align_x = "CENTER"
    o = bpy.data.objects.new("lbl", cu)
    o.location = loc
    o.rotation_euler = rot
    o.data.materials.append(K.get_material("black"))
    bpy.context.scene.collection.objects.link(o)
    return o


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
