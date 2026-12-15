# Convergence character kit (procedural, modular)

Everything here is generated from scratch by the Blender Python scripts in
`convergence/tools/blender/`. No external or game assets are used.

## Regenerate

```bash
# one-time: Blender as a Python module (bpy 4.2 requires Python 3.11)
uv python install 3.11 && uv venv -p 3.11 .venv-bpy && VIRTUAL_ENV=$PWD/.venv-bpy uv pip install bpy==4.2.0
# full rebuild (bodies, parts, enemies, presets, previews, validation)
.venv-bpy/bin/python convergence/tools/blender/build_all.py
# or a single step, or a subset of assets:
.venv-bpy/bin/python convergence/tools/blender/build_hair.py -- hair_spiky hair_bun
# also works with a Blender binary:  blender -b -P convergence/tools/blender/build_gear.py -- wpn_spear
```
`validate_kit.py` (plain python3) checks bone sets, identical rest pose across the player kit,
material names and size limits.

## Conventions

* **Facing:** glTF **+Z** forward, **+Y** up, metres. The character's left (`*.L`) is glTF **+X**.
  (Built in Blender facing -Y; the glTF exporter converts it.)
* **Height:** 1.8 m (head top ≈ 1.80, feet at 0). Rest pose is an **A-pose** (arms 40° below horizontal).
* **Bones** (identical names and rest pose in every body/part glb):
  `root, hips, spine, chest, neck, head, shoulder.L/R, upper_arm.L/R, forearm.L/R, hand.L/R,
  thigh.L/R, shin.L/R, foot.L/R, weapon` (`weapon` is a child of `hand.R`; its head is the right-hand
  grip centre and blades extend along the bone, straight up (+Y glTF) in rest pose, with the
  cutting edge towards +Z/forward). `root` is non-deforming.
* **Materials** (recolour by name): `skin, hair, eye, cloth_primary, cloth_secondary, cloth_accent,
  metal, mask_bone, glow` (emissive), `black`. Flat Principled BSDF base colours. Some parts ship
  part-specific default colours (listed as `default_colors` in manifest.json); presets list the
  colours to apply.
* **Assembly:** load the body glb plus any part glbs and bind every skinned mesh to one skeleton
  (they all share the same bones/inverse bind matrices), or just retarget each part's skeleton
  to the body's by bone name.
* **Slots:** `hair, outfit, mask, weapon, offhand, sheath, accessory, hollow`.
  Outfits are sized to fit both `base_body_m` and `base_body_f`. `outfit_captain_haori` is an
  overlay meant to be worn on top of `outfit_shihakusho`. `hair_bald` only contains eyebrows
  (every hair style carries brows so they match the hair colour).
  `wpn_dual_blades_offhand` (slot offhand, bound to `hand.L`) pairs with `wpn_dual_blades`.
  `wpn_arrancar_claws` and `wpn_gauntlets` bind to both hands/forearms.
* **Enemies** use the same bone names but their own (scaled/hunched) rest poses.
* **Presets** (`preset_*.glb`) are original example characters combined from the kit, with a
  preview PNG each in `previews/`. `previews/parts_sheet.png` shows every part,
  `previews/bodies.png` and `previews/enemies.png` the bodies and enemies.

## Triangle counts

| id | slot | tris |
|---|---|---|
| base_body_m | bodies | 6028 |
| base_body_f | bodies | 6028 |
| hair_spiky | hair | 1420 |
| hair_short | hair | 1276 |
| hair_long_straight | hair | 908 |
| hair_ponytail | hair | 1000 |
| hair_bob_strand | hair | 1004 |
| hair_slicked_back | hair | 810 |
| hair_wild_spikes | hair | 1000 |
| hair_bald | hair | 104 |
| hair_long_flowing | hair | 962 |
| hair_bun | hair | 964 |
| outfit_shihakusho | outfit | 5040 |
| outfit_captain_haori | outfit | 4176 |
| outfit_long_coat | outfit | 7548 |
| outfit_quincy_uniform | outfit | 8770 |
| outfit_quincy_sternritter | outfit | 8164 |
| outfit_arrancar | outfit | 4980 |
| outfit_arrancar_open | outfit | 6376 |
| outfit_casual | outfit | 7788 |
| mask_full_hollow | mask | 1120 |
| mask_visored | mask | 1200 |
| mask_jaw_fragment | mask | 682 |
| mask_horn_fragment | mask | 450 |
| horns_long | hollow | 220 |
| hollow_hole_chest | hollow | 564 |
| wpn_katana | weapon | 268 |
| sheath_katana | sheath | 178 |
| wpn_cleaver | weapon | 168 |
| wpn_black_daito | weapon | 668 |
| wpn_white_katana_ribbon | weapon | 484 |
| wpn_nodachi | weapon | 268 |
| wpn_dual_blades | weapon | 268 |
| wpn_dual_blades_offhand | offhand | 268 |
| wpn_spear | weapon | 120 |
| wpn_quincy_bow | weapon | 240 |
| wpn_glow_saber | weapon | 88 |
| wpn_arrancar_claws | weapon | 804 |
| wpn_gauntlets | weapon | 2076 |
| acc_glasses | accessory | 316 |
| acc_scarf_kenseikan | accessory | 288 |
| acc_lieutenant_badge | accessory | 164 |
| acc_quincy_cross_pendant | accessory | 120 |
| hollow_grunt | enemies | 6386 |
| menos_grande | enemies | 6962 |
| togabito | enemies | 9576 |
| adjuchas | enemies | 7984 |
| reaper_vanguard | presets | 12934 |
| reaper_vanguard_awakened | presets | 16114 |
| frost_lieutenant | presets | 12716 |
| reaper_captain | presets | 16886 |
| quincy_archer | presets | 16122 |
| quincy_knight | presets | 15406 |
| arrancar_brawler | presets | 15662 |
| arrancar_duelist | presets | 13230 |
| default_soul_reaper | presets | 12790 |
| default_quincy | presets | 16434 |
| default_hollow | presets | 13234 |
