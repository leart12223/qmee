"""Assemble preset characters from kit glbs into combined glbs, and render previews.

Presets are ORIGINAL characters/archetypes assembled from the generic kit; the game can
compose any look itself from the parts listed in manifest.json.
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402

import kit_core as K  # noqa: E402
import render_util as R  # noqa: E402

PRESETS = [
    {"id": "reaper_vanguard", "body": "base_body_m", "race": "soul_reaper",
     "parts": ["hair_spiky", "outfit_shihakusho", "wpn_nodachi", "sheath_katana"],
     "colors": {"hair": "#3d7bd9", "eye": "#2a3a7a", "cloth_primary": "#121214",
                "cloth_secondary": "#f0f0ec", "cloth_accent": "#b8892a"}},
    {"id": "reaper_vanguard_awakened", "body": "base_body_m", "race": "soul_reaper",
     "parts": ["hair_spiky", "outfit_long_coat", "wpn_black_daito", "mask_horn_fragment"],
     "colors": {"hair": "#3d7bd9", "eye": "#2a3a7a", "cloth_primary": "#101012",
                "cloth_accent": "#1f8c8c", "glow": "#40e0d0"}},
    {"id": "frost_lieutenant", "body": "base_body_f", "race": "soul_reaper",
     "parts": ["hair_ponytail", "outfit_shihakusho", "wpn_white_katana_ribbon", "acc_lieutenant_badge"],
     "colors": {"hair": "#c9d4e0", "eye": "#5a3a8a", "cloth_primary": "#141418",
                "cloth_secondary": "#f2f2ee", "metal": "#e9f1fa", "cloth_accent": "#c9b48a"}},
    {"id": "reaper_captain", "body": "base_body_f", "race": "soul_reaper",
     "parts": ["hair_long_straight", "outfit_shihakusho", "outfit_captain_haori", "wpn_katana",
               "sheath_katana", "acc_scarf_kenseikan"],
     "colors": {"hair": "#5a2a1e", "eye": "#6a3018", "cloth_primary": "#121214",
                "cloth_secondary": "#f4f4f0", "cloth_accent": "#7a1f2a"}},
    {"id": "quincy_archer", "body": "base_body_f", "race": "quincy",
     "parts": ["hair_bun", "outfit_quincy_uniform", "wpn_quincy_bow", "acc_quincy_cross_pendant"],
     "colors": {"hair": "#2b1a3a", "eye": "#1d5a8a", "cloth_primary": "#f2f2f0",
                "cloth_accent": "#2f6fd6", "cloth_secondary": "#1a1a1a", "glow": "#7fd0ff",
                "metal": "#cfd6de"}},
    {"id": "quincy_knight", "body": "base_body_m", "race": "quincy",
     "parts": ["hair_slicked_back", "outfit_quincy_sternritter", "wpn_glow_saber", "acc_glasses"],
     "colors": {"hair": "#d8c27a", "eye": "#3a5a3a", "cloth_primary": "#ececea",
                "cloth_secondary": "#f8f8f6", "glow": "#8fd8ff", "metal": "#5a6068"}},
    {"id": "arrancar_brawler", "body": "base_body_m", "race": "hollow",
     "parts": ["hair_long_flowing", "outfit_arrancar_open", "wpn_gauntlets", "horns_long"],
     "colors": {"hair": "#9a1d2a", "eye": "#c08a10", "cloth_primary": "#f4f4f0",
                "metal": "#2a2a30", "cloth_accent": "#d4a020", "mask_bone": "#efe8d8"}},
    {"id": "arrancar_duelist", "body": "base_body_f", "race": "hollow",
     "parts": ["hair_bob_strand", "outfit_arrancar", "wpn_dual_blades", "wpn_dual_blades_offhand",
               "mask_jaw_fragment"],
     "colors": {"hair": "#2fa86a", "eye": "#1f6a40", "cloth_primary": "#f4f4f0"}},
    {"id": "default_soul_reaper", "body": "base_body_m", "race": "soul_reaper",
     "parts": ["hair_short", "outfit_shihakusho", "wpn_katana", "sheath_katana"],
     "colors": {"hair": "#2a1d16", "cloth_primary": "#121214", "cloth_secondary": "#f0f0ec"}},
    {"id": "default_quincy", "body": "base_body_m", "race": "quincy",
     "parts": ["hair_short", "outfit_quincy_uniform", "wpn_quincy_bow", "acc_quincy_cross_pendant"],
     "colors": {"hair": "#1a1a22", "cloth_primary": "#f2f2f0", "cloth_accent": "#2f6fd6",
                "cloth_secondary": "#1a1a1a", "metal": "#cfd6de"}},
    {"id": "default_hollow", "body": "base_body_m", "race": "hollow",
     "parts": ["hair_short", "outfit_arrancar", "wpn_katana", "mask_jaw_fragment"],
     "colors": {"hair": "#3a3a40", "cloth_primary": "#f4f4f0"}},
]


def canon(name):
    return re.sub(r"\.\d+$", "", name)


def assemble(preset):
    K.reset_scene()
    files = [preset["body"]] + preset["parts"]
    arm0 = None
    meshes = []
    for f in files:
        new = R.import_glb(os.path.join(K.OUT_DIR, f + ".glb"))
        for o in new:
            if o.type == "ARMATURE" and arm0 is None:
                arm0 = o
        for o in new:
            if o.type == "MESH" and o.vertex_groups:
                mw = o.matrix_world.copy()
                o.parent = arm0
                o.matrix_world = mw
                for m in o.modifiers:
                    if m.type == "ARMATURE":
                        m.object = arm0
                meshes.append(o)
    for o in list(bpy.data.objects):
        if o not in meshes and o is not arm0:
            bpy.data.objects.remove(o)
    # unify materials by canonical name and apply preset colours
    for o in meshes:
        for slot in o.material_slots:
            if slot.material is None:
                continue
            nm = canon(slot.material.name)
            mat = bpy.data.materials.get(nm) or slot.material
            if mat.name != nm:
                mat.name = nm
            slot.material = mat
    for m in list(bpy.data.materials):
        if m.users == 0:
            bpy.data.materials.remove(m)
    for nm, col in preset["colors"].items():
        m = bpy.data.materials.get(nm)
        if m is None:
            continue
        rgba = K.hex_to_rgba(col)
        b = m.node_tree.nodes.get("Principled BSDF")
        b.inputs["Base Color"].default_value = rgba
        if nm == "glow":
            b.inputs["Emission Color"].default_value = rgba
        m.diffuse_color = rgba
    return arm0, meshes


def build(preset):
    arm, meshes = assemble(preset)
    fn = "preset_" + preset["id"] + ".glb"
    size = K.export_glb(os.path.join(K.OUT_DIR, fn), [arm] + meshes)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
    print(f"[kit] {fn}: {tris} tris, {size/1024:.1f} KB")
    # preview 512x768
    R.setup_render((512, 768))
    R.fix_viewport_colors()
    for nm, col in preset["colors"].items():
        m = bpy.data.materials.get(nm)
        if m:
            m.diffuse_color = K.hex_to_rgba(col)
    R.add_camera((0, 0, 1.0), 30, yaw_deg=-28, pitch_deg=6, ortho_scale=2.6 if "wpn_nodachi" not in preset[
        "parts"] else 2.8)
    os.makedirs(K.PREVIEW_DIR, exist_ok=True)
    R.render(os.path.join(K.PREVIEW_DIR, preset["id"] + ".png"))
    entry = dict(preset)
    entry["file"] = fn
    entry["tris"] = tris
    K.update_manifest("presets", entry)


if __name__ == "__main__":
    want = K.only(sys.argv)
    for p in PRESETS:
        if want(p["id"]):
            build(p)
