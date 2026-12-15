"""Render previews/parts_sheet.png, previews/bodies.png and previews/enemies.png
(preset previews are rendered by build_presets.py)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402,F401

import kit_core as K  # noqa: E402
import render_util as R  # noqa: E402


def parts_sheet():
    K.reset_scene()
    m = K.load_manifest()
    parts = [p["id"] for p in m["parts"]]
    cols = 8
    cw, ch = 1.6, 2.9
    rows = (len(parts) + cols - 1) // cols
    for i, pid in enumerate(parts):
        c, r = i % cols, i // cols
        x, z = c * cw, -r * ch
        new = R.import_glb(os.path.join(K.OUT_DIR, pid + ".glb"), offset=(x, 0, z), rot_z=-0.45)
        for o in new:
            if o.type == "ARMATURE":
                o.hide_render = True
        R.add_label(pid, (x, -0.5, z - 0.12), size=0.13)
    res = (cols * 240, rows * 430)
    R.setup_render(res)
    w = (cols - 1) * cw
    top, bot = 2.45, -(rows - 1) * ch - 0.35
    span_w, span_h = w + cw, top - bot
    # Blender's ortho_scale spans the larger image dimension
    scale = max(span_w, span_h * res[0] / res[1]) if res[0] >= res[1] else max(span_h, span_w * res[1] / res[0])
    R.add_camera((w / 2, 0, (top + bot) / 2), 60, yaw_deg=0, pitch_deg=0, ortho_scale=scale)
    R.render(os.path.join(K.PREVIEW_DIR, "parts_sheet.png"))


def row(files, out, spacing, res, zc, scale, yaw=-0.45):
    K.reset_scene()
    for i, f in enumerate(files):
        R.import_glb(os.path.join(K.OUT_DIR, f + ".glb"), offset=(i * spacing, 0, 0), rot_z=yaw)
        R.add_label(f, (i * spacing, -1.5, -0.25), size=0.18 * scale)
    R.setup_render(res)
    R.add_camera(((len(files) - 1) * spacing / 2, 0, zc), 80, yaw_deg=0, pitch_deg=0,
                 ortho_scale=(len(files) - 1) * spacing + spacing)
    R.render(os.path.join(K.PREVIEW_DIR, out))


if __name__ == "__main__":
    os.makedirs(K.PREVIEW_DIR, exist_ok=True)
    parts_sheet()
    row(["base_body_m", "base_body_f"], "bodies.png", 1.6, (768, 640), 0.9, 1.0)
    row(["hollow_grunt", "menos_grande", "togabito", "adjuchas"], "enemies.png", 3.4, (1400, 1000), 3.0, 2.0)
