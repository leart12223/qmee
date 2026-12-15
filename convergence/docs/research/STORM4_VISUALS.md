# The "Storm 4 look": how it is made, and how to get it in three.js

Research notes on the visual style and rendering techniques of *NARUTO SHIPPUDEN: Ultimate Ninja STORM 4* (CyberConnect2, 2016). The aim is to build an **original** game with a comparable look in three.js (r170, WebGL2, iPhone-class GPUs). We study techniques and principles only. Do not copy assets, characters, UI layouts, logos or iconography.

Compiled 2026-12-15.

### How to read the confidence tags

| Tag | Meaning |
|---|---|
| **[S]** | Sourced. A developer talk, an official developer blog, or reverse-engineering code. The link sits next to the claim. |
| **[S-GG]** | Sourced, but for *Guilty Gear Xrd* (Arc System Works). This is the canonical, documented anime-shading pipeline, and we use it where CyberConnect2 never published details. |
| **[O]** | Observation of the shipped game: screenshots, footage, reviews. It is plausible but **not verified** against developer material. Treat any number as an estimate. |
| **[R]** | Our recommendation for this project. It is not a claim about Storm 4. |

**Bottom line on sources:** CyberConnect2 (CC2) has never published a full shader breakdown of the Storm engine ("CCS"). The Storm 4 talk slides (KYUSHU CEDEC 2015) need a login. What we *can* verify comes from four places:

- CEDEC and GDC press summaries.
- CC2's own "Storm Graphics 3" developer blog.
- The Digital Foundry face-off quoted below.
- The community reverse-engineering of Storm 4's `.xfbin` model and material format (Blender importer source code).

The deepest documented reference for *how* to build this kind of shading is still Arc System Works' Guilty Gear Xrd material. We lean on it and tag it clearly.

---

## 0. TL;DR: what the Storm look relies on most

1. **Hard two-tone cel shading that artists control, not physics.** The shadow terminator is placed by artists through edited normals and per-vertex or per-texel threshold offsets. The shadow colour is a **tinted, saturated darker version of the base colour**, never grey or black. Storm 4 materials carry a "tone offset" and a "cel shade" parameter for this. [S] [S-GG]
2. **Clean dark outlines whose weight varies,** plus **inner lines baked into textures**. Outlines are assigned per material through an "outline ID". [S]
3. **Per-shot authored lighting.** Cutscene files animate the directional light colour, intensity and rotation, plus ambient and point lights, per scene. Character lighting is tuned for readability, not physical consistency. [S] [S-GG]
4. **Rim / falloff light and per-material "glare" (bloom mask).** Both are explicit per-material parameters in Storm 4 data. [S]
5. **Hand-painted, lower-detail backgrounds.** In Storm 2 these were painted by the anime's own background studio onto minimal "perspective map" geometry. The backgrounds are then colour-graded per stage and time of day. [S]
6. **Anime timing over everything:**
   - Held poses, strong anticipation, slow-then-fast tempo for scale.
   - Cel-style smears and motion blur.
   - Camera shake with roll.
   - Two-colour, frame-stepped VFX.
   - Fixed-camera cinematic cuts for supers.

   This is "persuasiveness and tempo over realism". [S]

---

## 1. Character shading

### 1.1 What we know about Storm 4 specifically

**Proprietary "super toon" shader in an in-house engine (CCS).** CC2's president Hiroshi Matsuyama said their cel shading is a CC2-specific in-house shader that sits "a few ranks above the usual toon shading". He said it combines "two different functions", but did not say which. [S] ([Game Developer Q&A](https://www.gamedeveloper.com/game-platforms/q-a-cyberconnect2-s-matsuyama-on-i-naruto-i-tech-plans)) The first Storm's toon shading was nominated for a CEDEC AWARD (Visual Arts) in 2009 for its shading and animation. [S] ([CC2 news](https://www.cc2.co.jp/cc2news/?p=831))

**Storm 4 material data, from reverse engineering** ([Blender-XFBIN-Importer source](https://github.com/Al-Hydra/Blender-XFBIN-Importer), files `blender/materials/shaders.py` and `xfbin_lib/xfbin/structure/nucc.py`). [S] This is community code, so the names are real file-format identifiers but some interpretations are the modders'.

- The main character shader IDs (e.g. `00 00 F0 0A`, mapped to a function named `F00A`) take **one diffuse texture**. They also take two scalar material properties:
  - **`NU_toneOffsetParam`.** This most likely shifts the light/shadow threshold, like Guilty Gear's threshold offset. [interpretation]
  - **`NU_celShadeParam`.** It selects or scales the cel-shade lookup. [interpretation]
- Other property names found in Storm-family data:
  - `NU_specularParam` and `NU_lightingParam` (4-vectors).
  - `NU_outline0Param` (a 4-vector).
  - **`NU_hatchingParam`.**
  - `NU_falloff`.
  - `NU_blendType`.
  - `NU_msParam0`.
  - `NU_waterParam`, `NU_waterColor`.
  - `NU_uvScaleScreen` (screen-space UVs, used for "screen-tone" style textures).

  Some multi-texture variants (`F002`, `F008`, …) take a second and third texture, e.g. a specular texture.
- Every XFBIN material also has these per-material fields:
  - `alpha`.
  - **`glare`**, a 0–1 per-material bloom/glare amount.
  - UV offset and scale for 4 UV sets. These can be animated, which drives scrolling or texture-swap effects.
  - `BlendRate` / `BlendType`.
  - **`fallOff`**, a fresnel/rim term.
  - **`outlineID`**.

  Animation files can key all of these, including **Falloff, Glare, Alpha and OutlineID**, per frame.
- Rigging flags on Storm 4 models include **`OUTLINE` (0x04)**, **`BLUR` (0x10)**, which marks a mesh for the motion-blur pass, and **`SHADOW` (0x20)**, which marks it as a shadow caster.
- The importer ships a `celshade.png` lookup atlas (2048², 8 rows of hard-stepped ramps). The rows are:
  - Black/white 50:50.
  - Black / mid-grey / white.
  - A row with a **dark blue-grey shadow → white → pale blue** band.
  - A row with a **deep red** shadow band.

  This *suggests* Storm-family shading uses a **hard-stepped ramp texture lookup** selected per material, with coloured shadow rows. **Uncertain:** we could not confirm whether this PNG was ripped from the game or made by the modders.
- The importer rebuilds Storm outlines as a **post-process that compares per-material outline IDs/hashes** written to an extra buffer (AOV). The same addon also exposes the per-mesh `OUTLINE` flag. **Uncertain:** whether the shipped game draws its main silhouettes with an inverted hull, with ID/depth edge detection, or with both. Matsuyama's "two functions" comment and the existence of `outlineID` hint at a hybrid.

**Hatching, controllable shadow density and analog line weight.** At CEDEC 2016, CC2's TA Keisuke Ashizuka (who built Storm 4's shaders) co-hosted a cel-shading roundtable. CC2's stated direction there, shown with *JoJo: Eyes of Heaven* (same engine generation), was:

- **Hatching whose density does not depend on texture resolution.**
- **Controllable shadow density** for a punchy look.
- **Outlines of non-uniform thickness for an analog feel.**

For Storm 4 faces, the rig drives exaggerated deformation, and **expressions the rig can't reach are swapped in as dedicated face textures** (illustration-style). [S] ([Inside Games CEDEC 2016](https://www.inside-games.jp/article/2016/08/29/101330.html), [CGWORLD](https://cgworld.jp/article/201609-cedec-cell.html))

**Storm 2 extra cel tricks.** These were shown at GDC 2011 ([GAME Watch](https://game.watch.impress.co.jp/docs/news/431431.html)) [S]:

- Gekiga-style rough heavy lines overlaid as a texture on faces for intense expressions. Line direction follows the character's momentum.
- "Cel-style motion blur": stretched, flat smears painted as anime-tone textures on fast moves.

**Storm 3 stylised special scenes.** These come from CC2's dev blog ([Storm Graphics 3 #5](https://www.cc2.co.jp/naruto_storm3/graphics3/05.html)) [S]. One ultimate attack switches the whole frame to an ink/monochrome film look:

- Thicker, darker sumi-like outlines and shadow.
- Washi-paper background.
- Effects re-textured with ink.
- Full-screen grayscale plus film noise.

Another scene uses a watercolour treatment, with a dirty multiply filter, adjusted contrast and blur. **Lesson:** the toon pipeline is built so line weight, shadow colour and post can be **restyled per shot**.

### 1.2 The canonical anime-shading recipe (Guilty Gear Xrd), which Storm-style shading resembles

Sources: [4Gamer, Nishikawa column on GGXrd](https://www.4gamer.net/games/216/G021678/20140703095/) (p.1–2), [GAME Watch GDC 2015 report](https://game.watch.impress.co.jp/docs/news/20150307_691725.html), [CGWORLD CEDEC 2016](https://cgworld.jp/article/201609-cedec-cell.html), [ASW "Toon line control" slides](https://docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng), [GDC Vault](https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The). [S-GG]

**Two tones, not three.** Lit vs shadow is decided by a threshold (128 of 255 in their example). Motomura reports that a 3-colour split (skin / 1st shadow / 2nd shadow) made the boundaries "swim" too much. A very dark "2nd shadow" exists only as **painted, fixed occlusion**. It is not lit dynamically.

**Threshold control, in three layers:**
1. **Edited vertex normals.**
   - Face normals are hand-edited. For example, the normals of a triangle under the eye are rotated so it flips to shadow at the right moment, which gives a crisp triangular anime shadow.
   - Clothing and hair normals are transferred from simple proxy shapes; e.g. a cylinder's normals are put onto trousers, using Softimage "Gator".
   - The engine had to be modified to preserve the custom normals.
2. **Vertex colour R = threshold offset** (default 1; 0 = always shadow). It marks recesses: under the chin, inside collars and sleeves, under belts.
3. **ILM texture G = per-texel threshold offset.** At its maximum it acts as baked shadow.

**Shadow colour.** The "SSS texture" is the team's internal name; it is *not* subsurface scattering. It is a per-texel shadow-colour map:
- Shadowed pixels = base × SSS × ambient colour.
- Lit pixels ignore it.

Artistic rules: **skin shadows lean slightly red**, and **cloth shadows keep their saturation**. Shadow colour comes from scene ambient plus each material's "light transmittance". Tone changes are *specified* in texture colour, not computed.

**ILM texture channels:**
- **R** = specular intensity (larger for metal or gloss).
- **G** = threshold offset.
- **B** = highlight susceptibility (max = baked highlight; low = suppress).
- **A** = inner lines.

Highlights follow illustration conventions:
- They are kept separate between adjacent materials.
- They sit on material boundaries.
- Some are fixed in place but thin out with view angle and vanish at extreme angles.

**Lighting.** One directional light for the ground shadow. **Each character has its own light vector, keyed per animation frame in cutscenes**, chosen to keep the face bright and readable rather than to match the stage. No normal maps.

**Polycount.** About 40k triangles per character (2014 arcade/PS4), about 460–600 bones, about 170 in the head (about 70 facial).

**Comparison with Storm** [O]. Storm 4 characters read the same way:
- One hard terminator.
- Coloured shadows (warm on skin, saturated or slightly cooler on cloth).
- Very little gradient inside a tone.
- Painted occlusion in deep folds.

The Storm 4 data (`toneOffsetParam`, ramp lookup, `falloff`, `glare`) fits a **ramp-lookup two-tone + threshold-offset + fresnel rim** model.

### 1.3 Face shading [O] [S-GG]

- Faces stay **almost entirely in the lit tone** in gameplay. Shadow on the face appears only as designed shapes:
  - Under the fringe and hair.
  - A nose wedge.
  - A neck/chin band.

  It does not appear as a moving terminator across the cheeks.
- Ways to get there:
  - Spherical or proxy-transferred face normals.
  - A face-specific threshold bias.
  - Hair casting a *painted or projected* shadow band, not a real shadow map.
- Expressions use morphs/bones plus **texture swaps** for things geometry can't do: eye shapes, blush, gekiga lines. [S]

### 1.4 Specular and hair [O]

- Hair has **painted highlight shapes**: jagged anime "shine" strips in the diffuse texture or a mask. Optionally they are view-dependent: shown with a step on N·H, and only where the mask allows.
- There is no glossy BRDF. Metal (forehead protectors, blades) uses a hard-stepped specular or a matcap-like band.

### 1.5 Rim light [S for its existence as `fallOff`; O for the look]

- Characters in Storm 3/4 often show a **thin, hard-edged bright rim** on the side facing a back or side key. It is often tinted by the stage (warm at sunset, cool at night).
- It separates the character from busy backgrounds. The Storm 4 per-material **`fallOff`** parameter (animatable) is the likely mechanism.

### 1.6 Outlines

**Silhouette.** These are dark, roughly constant on screen, thicker on the outer silhouette and thinner or absent on hair tips, eyelids and fine detail. [O] Industry-standard implementation [S-GG] ([ASW toon-line slides](https://docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng)):

- **Inverted hull.** Draw the skinned mesh a second time with front-face culling (back faces only), pushed out along a *separate smoothed outline normal*. ASW stores this normal in the tangent slot so hard edges don't split the line.
- **Width** ∝ camera distance × tan(FOV/2), so the line stays stable on screen. It is clamped so it neither bloats far away nor goes hair-thin up close.
- **Per-vertex width multiplier = vertex colour A** (0.5 default; 0 = no line; 1 = 2×). It is thin on hair, eyelids and lashes, and thick on muscle and volume.
- **Vertex colour B = Z-offset.** It pushes the hull back into the body to hide unwanted inner lines (hair, under the nose) and to close "floating" lines in valleys.
- **Vertex colour G** = how much the line widens with distance.

**Line colour.** Storm-style lines are usually a **darkened, desaturated version of the local material colour** (dark brown on skin, dark navy on blue cloth), not pure black. Storm 4 assigns outline parameters per material (`NU_outline0Param`, `outlineID`). [O] [S]

**Inner lines.** Inner lines (seams, muscles, folds) are **painted or baked into textures**. ASW's "Motomura line" trick [S-GG]:
- The line texture holds only horizontal and vertical pixel lines.
- UVs are laid out (and distorted) so these map onto curves.
- Line width = how many texels a polygon spans.
- Bilinear filtering does the anti-aliasing.
- Topology is built around the lines.

**Anti-aliasing.** Storm 4 ships with **post-process AA only (FXAA)** on PS4, Xbox One and PC. [S] ([DF face-off, as reposted](https://st2.moderno.dk/face-off-naruto-shippuden-ultimate-ninja-storm-4.html); [DSOGaming 30 fps lock](https://www.dsogaming.com/news/naruto-shippuden-ultimate-ninja-storm-4-is-locked-at-30fps)) GGXrd also used FXAA. [S-GG] Hull outlines are geometry, so MSAA or FXAA both work. Texture lines get AA "for free" from bilinear sampling.

---

## 2. Character modelling style

**Polycount.**
- Storm 1 (PS3) Naruto: **~16.9k polys, face ~4k**. The PS2 model was 3.7k. [S] ([Engadget/Siliconera](https://www.engadget.com/2008/11/10/how-many-polygons-does-it-take-to-make-naruto-look-so-good/))
- Storm 4 (PS4): not published. An estimate of **~20–40k** is reasonable. [O]
- GGXrd: 40k. [S-GG]
- **For iPhone, target 8–15k triangles per hero and 3–6k per mook.** [R]

**Proportions** [O]:
- Anime/shonen: heads about 1/6.5–1/7 of body height for adults, larger for young characters.
- Long legs, small hands and feet.
- Simplified, *slightly* exaggerated musculature drawn with lines more than modelled.

**Head and eyes** [O] [S-GG]:
- The face is modelled so the front view matches model-sheet drawings. The nose is a tiny wedge, the mouth sits on a near-flat plane, the jaw is pointed.
- Eyes are **flat or slightly concave texture planes**. Iris and pupil move by **UV offset or texture swap**, not as spherical eyeballs.
- The importer flags Storm eyes as an **"UNSKINNED" separate mesh**, consistent with this. [S] ([nucc.py RiggingFlag comment](https://github.com/Al-Hydra/Blender-XFBIN-Importer))
- Cutscene faces may use different heads or rigs from battle (GGXrd did). [S-GG]

**Keeping faces flat-looking:**
- Edited or proxy normals so the face reads as one flat lit tone.
- No normal maps, no AO maps on the face.
- Lines and shapes come from texture and outline, not from geometry shading.

**Hair** [O]:
- Built as **large sculpted clumps/spikes**, each a closed volume with its own outline.
- Normals are smoothed toward a simple overall shape (a sphere or capsule for the head) so shadow falls as big shapes, not per spike. GGXrd needed extra work here. [S-GG]
- Painted highlight strips.

**Texture style** [O] [S]:
- **Flat base colours** with **painted** fixed shading: deep-fold occlusion, line art, small gradients.
- No PBR maps.
- Few, smallish textures. Shading is mostly flat colour, so **512–1024² per character is enough**. Use 1024 for the face/head atlas and 512 for the body. [R]

---

## 3. Lighting and post

**Key light policy.**
- **Storm:** lights are **authored and animated per scene**. Cutscene animation (`.anm`) curves include directional light colour, energy and rotation; point light colour, energy, location, radius and cutoff; and ambient colour and energy. [S] ([xfbin_lib anm.py](https://github.com/Al-Hydra/Blender-XFBIN-Importer))
- **GGXrd:** a per-character light vector chosen for readability. [S-GG]
- **We recommend** [R]:
  - A **character light defined in camera space**: roughly from upper front-left, ~30–45° off the view axis, ~35° above. Smoothly lerp it when the camera cuts, so faces stay mostly lit in gameplay.
  - A separate **world sun** used only for ground shadows and the environment.
  - Per-shot overrides for supers and cut-ins.

**Ambient.** A flat ambient colour per stage multiplies the shadow tint (the GG model). There is no SH or GI on characters. [S-GG] [R]

**Bloom / "glare".**
- Storm 4 has a per-material **glare** value. PC exposes a **Glare** toggle. [S] ([XFBIN material fields](https://github.com/Al-Hydra/Blender-XFBIN-Importer); [DF repost](https://st2.moderno.dk/face-off-naruto-shippuden-ultimate-ninja-storm-4.html))
- In practice it is **selective bloom**: chakra, jutsu, emissive effects and sky glow bloom; skin and cloth don't. [O]

**Depth of field.** Present, mostly in cinematics and supers. It blurs backgrounds behind sharp characters. [S] (DF mentions DOF) [O]

**Motion blur.**
- On consoles, a **frame-blending** motion blur, toggleable on PC. [S]
- Plus per-mesh blur flags. [S]
- Plus **cel-style painted smears** on fast motions. [S] (Storm 2)
- Some players claim Storm 3/4 toned blur down compared with Storm 1/2. [unverified user claim, [Steam](https://steamcommunity.com/app/349040/discussions/0/133256240726188606)]

**Colour grading.** Storm 4 added grading **variations and tone curves per stage, so one stage can have day and dusk looks**. It also added Photoshop-linked grading authoring, **chromatic "fringe"** and a **fisheye lens** effect. [S] ([KYUSHU CEDEC 2015 report](https://www.gamebusiness.jp/article/2015/11/03/11586.html))

**Lighting for focus** [S] ([Storm Graphics 3 #1](https://www.cc2.co.jp/naruto_storm3/graphics3/)). On the burning-village boss stage:
- The whole scene is pushed red.
- Light/shadow contrast is raised.
- **The brightest value is at the boss's focal point**.
- Surrounding buildings are **backlit and very dark**.

So the principle is a **value hierarchy: the brightest, most saturated thing is the subject**.

**Speed and impact devices** [S] ([GDC 2011 / Storm 2](https://game.watch.impress.co.jp/docs/news/431431.html); [Storm Graphics 3 #3](https://www.cc2.co.jp/naruto_storm3/graphics3/03.html)):
- The background is literally **rotated fast** behind the action, or the camera orbits the pair, to sell speed.
- **Camera shake:** small vertical and horizontal jitter plus **roll**, like a handheld camera, on big footsteps and hits.
- **Itano-circus missile paths.**
- **Hit flashes** and white or colour-inverted frames during supers [O]. Radial **speed lines** on dashes and supers [O].

**Resolution and frame rate.** PS4 and Xbox One run native 1080p, FXAA, **30 fps** target with uneven frame pacing. The PC version is locked at 30. [S] It looks great at 30 because the animation is pose-driven, not because of smoothness. For our DMC-style 60 Hz combat, we should **keep 60 Hz simulation** but can step some visual animations (see §5). [R]

**Decals.** Damage and dirt decals attach to bones. Environment blast decals are capped at about 20 in normal battles and 40 in boss battles. Being cel-shaded, **the decals need no normals**. [S] ([KYUSHU CEDEC 2015](https://www.gamebusiness.jp/article/2015/11/03/11586.html))

---

## 4. Environments

**Painted backgrounds on simple geometry.** For Storm 2, backgrounds were drawn by **the anime's own background studio** and mapped as "perspective maps" onto **minimal geometry**. This avoids a polygonal look and visible tiling, and characters were test-placed to check they fit. The final steps were hardware colour adjustment and post. [S] ([GDC 2011 report](https://game.watch.impress.co.jp/docs/news/431431.html))

**Arena layout.** The arena is a playable, often circular area surrounded by **modular, closely inspected** props. Storm 3's big town used **11 building part types** re-laid out repeatedly. Gameplay readability always wins: "is the boss still visible?" [S] ([Storm Graphics 3 #1](https://www.cc2.co.jp/naruto_storm3/graphics3/))

**Lower contrast than characters** [O]. Backgrounds use:
- Softer painted gradients.
- Lower saturation.
- **No or very faint outlines**.
- Lighter values in the distance.

Characters, by contrast, get hard two-tone shading plus dark outlines and rim. That alone pops them off the background. Atmospheric perspective comes from height and distance fog tinted toward the sky colour, plus painted skydomes with big stylised clouds.

**Ground contact** [O] [S]:
- A real-time **character shadow on the ground** (one directional light). [S-GG]
- Storm 4 auto-generates some background shadows instead of lightmaps. [S]
- Banding in Storm 4's ground shadows on PC suggests low-precision shadows. [S]

**Scale** [S] ([Storm Graphics 3 #3](https://www.cc2.co.jp/naruto_storm3/graphics3/03.html)):
- Giants read as giant through *slow* apparent motion.
- **Telephoto** framing from **eye-level / low angle**.
- Reference objects in frame (buildings, crowds).
- Destruction of those objects.
- Slow falls and debris.
- **Varied tempo (緩急).** A uniform 2.8× slow-down just looked like slow motion. Acceleration and deceleration within the same frame count sold the scale.

---

## 5. VFX style

**CC2's own principles** [S] ([4Gamer CC2 VFX talk](https://www.4gamer.net/games/999/G999905/20231201050/); [CGWORLD CC2 effect note](https://cgworld.jp/flashnews/01-202611-CC2-Effect.html)):
- **Layers:** **Main** (the essential read, ≤ ~4 tones), **Sub** (supports it, fewer masks, no fine texture) and **Accent** (sparkles and particles; cut first for performance).
- **Spawn order:** core → sub → accents, so energy bursts outward and fades.
- **Palette:** ~4 close hues. Example explosion: **60–70% base yellow, 20–30% orange, a little dark accent**.
- **Ease in and out, with strong contrast in speed.** Match duration to the animation and the sound.
- **"Slightly overdone is just right."** Tempo and persuasiveness beat realism and detail.
- **Directional "ghost" smear** of the silhouette for high speed.
- **Spinning:** animate the texture, not the mesh.
- **Two-tone shading** on effects.

**Storm 2 construction details** [S] ([GDC 2011](https://game.watch.impress.co.jp/docs/news/431431.html)):
- **Smoke:** several simple **two-colour patterns** stacked on one polygon. Same-coloured overlaps merge into spreading puffs. This breaks if viewed off-axis, so it is designed for the fixed cinematic camera.
- **Water burst:** a texture swap at the blast moment, a cel-blur texture variant, and a **bone-rigged mesh wave**.
- **Fire dragon:** a **falloff (fresnel) shader animates the silhouette lines**; vertex colours on the mane.
- **Embers:** flat polys with planar projection.

Storm 4 mixes **billboard particles with multi-polygon effect meshes**. A normal boss fight has ~500 particles; heavy moments reach 2,000–3,000. [S] ([KYUSHU CEDEC 2015](https://www.gamebusiness.jp/article/2015/11/03/11586.html))

**Anime FX timing rules** [S] ([CEDEC 2011 anime-effects talk, GIGAZINE](https://gigazine.net/news/20111019_anime_effect_cedec2011/)):
- Judge by **silhouette**, which must change every frame.
- **Shuffle loop frames** of 6–8-frame fire loops.
- Flip or rotate drawings for irregularity.
- **A/B alternate** spark patterns ("paka-paka" flicker).
- **Mix 1s and 2s** (some drawings held for 2 frames).
- Anime timing is ~**half** of live action (3 s of smoke → 1.5–1.8 s).
- **Hold the impact frame, then compress.**
- Charge-buzz before a beam's release.
- Insert an in-between frame on bright/dark flashes for photosensitivity safety.

**What it looks like in Storm 4** [O]:
- **Chakra/aura:** layered, flame-tongue shells hugging the silhouette, made of scrolling two-tone masks. A bright core colour plus a darker edge colour, additive inner glow with alpha-blended outer shapes. A hard edge, not a soft gradient.
- **Hit sparks:** star or spike burst cards, 3–6 frames, white core with coloured rim, plus a ring/shockwave sprite and a 1–2 frame screen flash on heavy hits.
- **Slash trails:** ribbon meshes with a crisp leading edge and stepped fade. They may get speed-line texture inside.
- **Beams:** a cylinder or ribbon with a white core and coloured shell, scrolling noise, a big muzzle flare and an impact bloom. The camera often frames the beam in perspective along its axis.
- **Animation cadence:** many effects run **frame-stepped (12–15 fps flipbooks)** while the character animation and camera stay smooth.

---

## 6. UI / HUD philosophy (principles only, do not clone layouts)

What the Storm series shows in battle, per player and mirrored [S] ([Gamepressure Storm Revolution HUD](https://gamepressure.com/narutoninjastormrevolution/interface/ze6b1e); [Push Square Storm 4 tips](https://www.pushsquare.com/news/2016/02/guide_naruto_shippuden_ultimate_ninja_storm_4_hints_and_tips_for_a_future_hokage); [Steam on 2-bar health](https://steamcommunity.com/app/349040/discussions/0/1795152172930358974)):
- A portrait plus a **health bar in the top corner**.
- **Chakra/energy** directly beneath.
- A **small segmented resource** (four substitution pips) under that.
- A **super/Storm gauge**.
- Support icons.
- **A timer top-centre**.
- **Item/tool slots in a bottom corner.**

Health is split into 2 bars, and an awakening becomes available late in the second bar.

Principles [O] [R]:
- **Everything lives in the top band and the bottom corners.** The middle ~70% of the screen is reserved for the characters. No floating damage numbers, no enemy nameplates, no minimap in versus fights.
- **The HUD is hidden entirely during supers and cutscenes.** It is replaced by full-screen cinematic framing, cut-in portraits, letterboxing and the QTE prompt only.
- **Segmented, shape-coded resources.** Pips and bars are distinguished by **shape and position**, not just colour, so they read in peripheral vision.
- **Diegetic, dynamic layering.** Gauges flash or pulse when they become usable. Text is big, short and **brush-script-flavoured for titles**, with a **clean sans for numbers and menus**.
- **Menus:** a **large rendered character or key-art figure** fills one side and a tight list or grid sits on the other. Backgrounds are blurred or graphic (paper, brush strokes, colour washes). There are few simultaneous choices, and information is revealed progressively (select → detail panel).
- **Customisation:** a live 3D model centre stage, slot categories as a short vertical list, items as a grid, and a description strip at the bottom.

**For our game** [R]:
- Pick our own motif (e.g. spiritual-pressure ink, or torn paper) and our own fonts.
- Keep to the "top band + corners + empty centre" rule.
- Collapse the HUD on supers.

---

## 7. Camera

**Battle camera** [S] [O]:
- In battle the camera is fully automatic. Storm 2 removed right-stick camera control because the tracking was good. [S] ([Worth Playing via search summary](https://worthplaying.com/article/2010/11/3/reviews/77984-ps3x360-review-naruto-shippuden-ultimate-ninja-storm-2/))
- The camera sits **roughly perpendicular to the line between the two fighters**, slightly elevated (~10–20°). It looks at their midpoint and **dollies out as they separate**. It rotates smoothly as they circle, which keeps a pseudo-2D left/right reading. [O]
- The FOV is moderate (~40–50° vertical). [O, estimate]
- **Lock-on is implicit:** attacks, dashes and projectiles home toward the opponent.

**Giant forms.** On awakening into a huge form, the camera **pulls back further**, because at the normal distance the giant fills the screen and play suffers. Windups and follow-throughs are held longer so moves read at that size. [S] ([Storm Graphics 3 #2](https://www.cc2.co.jp/naruto_storm3/graphics3/02.html))

**Bosses** [S] ([#3](https://www.cc2.co.jp/naruto_storm3/graphics3/03.html)):
- Telephoto lens.
- **Eye-level or low-angle** placement, framed with buildings.
- Shake with roll.

**Cinematic supers** [S] ([GAME Watch CEDEC 2013](https://game.watch.impress.co.jp/docs/news/612470.html)):
- **6–12 second** scripted sequences with authored cameras and lighting (see the `.anm` light curves).
- Poses lifted from the source manga and art books.
- Sometimes the whole render style is swapped (ink, watercolour).
- QTEs during the sequence.

Story cutscenes are graded A/B/C. A-rank shots have unrestricted close-ups and bespoke animation; C-rank shots are distant with library motion. **This is a budget lesson**: spend fidelity only where the camera is close. [S] ([Storm Graphics 3 #6](https://www.cc2.co.jp/naruto_storm3/graphics3/06.html))

---

## 8. If you can only do 10 things in three.js, do these (in priority order)

Target: three r170, `WebGLRenderer` (WebGL2), iPhone 12+ at 60 fps.

**Budget** [R]:
- Render at `min(devicePixelRatio, 2) × 0.75–1.0`.
- ≤ ~150 draw calls.
- Two characters (8–15k tris each) plus ~6 mooks.
- 1 shadow-casting light.
- At most **one** fullscreen composite pass plus a small bloom chain.

### 1. Custom two-tone toon material with threshold offsets (biggest win)

**Approach.**
- Use a `ShaderMaterial`, or `MeshToonMaterial` + `onBeforeCompile`. A `ShaderMaterial` is simpler and cheaper.
- Textures:
  - `baseMap`: flat colour + painted occlusion + inner lines.
  - `shadeMap`: the shadow tint. Or use a per-material `uShadowTint` colour on mobile to save a texture.
  - `ctrlMap` (an ILM-like map): R = spec mask, G = threshold offset (0.5 neutral), B = spec size/susceptibility, A = inner-line mask.
- Vertex colour (authored in Blender via bpy): **R = threshold bias / painted AO** (1 = neutral, 0 = always shadow), **A = outline width**, **B = outline z-push**.

**Fragment core (GLSL, sketch):**

```glsl
uniform vec3 uLightDirVS;      // character key light in VIEW space (camera-relative)
uniform vec3 uLightColor, uAmbient, uShadowTint, uRimColor;
uniform float uThreshold;      // ~0.5
uniform float uSoft;           // 0.0–0.02: tiny AA band, NOT a gradient
varying vec3 vNormalVS; varying vec4 vCol; varying vec2 vUv; varying vec3 vViewDir;
void main(){
  vec4 base = texture2D(baseMap, vUv);
  vec4 ctrl = texture2D(ctrlMap, vUv);
  vec3 N = normalize(vNormalVS);
  float hl = dot(N, uLightDirVS) * 0.5 + 0.5;          // half-lambert
  float t  = hl + (ctrl.g - 0.5);                      // texel offset
  t *= vCol.r;                                         // vertex bias: 0 => always shadow
  float aa = max(fwidth(t), 1e-4) + uSoft;
  float lit = smoothstep(uThreshold - aa, uThreshold + aa, t);
  vec3 shadowCol = base.rgb * uShadowTint * uAmbient; // tinted, saturated shadow (or texture2D(shadeMap))
  vec3 litCol    = base.rgb * uLightColor;
  vec3 col = mix(shadowCol, litCol, lit);
  // hard spec / hair shine
  vec3 H = normalize(uLightDirVS + vViewDir);
  float spec = step(1.0 - ctrl.b * 0.25, dot(N, H)) * ctrl.r * lit;
  col += spec * uLightColor;
  // hard rim (Storm 'falloff'), only on the lit/back-lit side
  float fres = 1.0 - max(dot(N, vViewDir), 0.0);
  float rim = smoothstep(0.62, 0.64, fres) * smoothstep(-0.2, 0.2, dot(N, uRimDirVS));
  col += rim * uRimColor;
  col *= mix(1.0, 0.0, ctrl.a);                        // inner lines (or multiply by line colour)
  gl_FragColor = vec4(col, 1.0);                       // write glare mask to alpha if doing selective bloom
}
```

**Light direction.** `uLightDirVS` is computed on the CPU from camera-relative angles, e.g. yaw −35° and pitch +35° in view space. Lerp it on camera cuts. Override it per super. Ignore scene lights for characters.

**Shadow tint presets** [R]: multiply-style tint colours, not greys.
- Skin: about `#E0A090` (warm, slightly red).
- Cloth: about `#8C8CB4` (cooler, keeps saturation).
- Night stage: shift to blue-violet.

**Mobile.** One or two texture fetches. Use `fwidth` (WebGL2 has it natively). Use no lights in three's light loop: set `lights: false` and pass uniforms yourself. This is much cheaper than a `MeshStandardMaterial`.

### 2. Inverted-hull outlines with smoothed normals, a per-vertex width, and screen-stable width

**Approach.**
- For each character mesh, create a second mesh from the **same geometry and skeleton**: a `SkinnedMesh` sharing `geometry` and `bind(skeleton, bindMatrix)`.
- Give it a `ShaderMaterial` with `side: THREE.BackSide`, `#include <skinning_pars_vertex>`, `<skinbase_vertex>`, `<skinnormal_vertex>` and `<skinning_vertex>`, plus `skinning`/morph support.
- Alternatively use `three/examples/jsm/effects/OutlineEffect.js`, which already handles skinning and per-material `userData.outlineParameters`, but it re-traverses and re-renders the whole scene. The two-mesh approach gives more control.

**Outline normal.** Compute it at load time:
1. Average the normals of all vertices at the same position (hash the quantised position).
2. Store the result as an `aOutlineNormal` attribute.

Or bake it in Blender into a second UV or colour layer. This prevents broken lines at UV and hard-edge seams.

**Vertex shader core:**

```glsl
vec4 clip = projectionMatrix * mvPosition;               // after skinning
vec3 nVS  = normalize(normalMatrix * skinnedOutlineNormal);
vec2 dir  = normalize((projectionMatrix * vec4(nVS, 0.0)).xy + 1e-6);
float px  = uWidthPx * (color.a * 2.0);                  // vcol A: 0.5 = 1x
px *= clamp(uRefDist / -mvPosition.z, 0.5, 1.25);        // thinner far away, capped up close
clip.xy += dir * px * 2.0 / uResolution * clip.w;        // constant-ish pixel width
clip.z  += uZPush * color.b * clip.w;                    // hide unwanted inner hull lines
gl_Position = clip;
```

**Fragment.** Output `uLineColor` = the material's base colour × 0.25–0.35, desaturated. This is a per-material colour, not pure black.

**Width** [R]: ~1.5–2.5 px at 1080p-equivalent for heroes, ~1–1.5 px for mooks. Scale with the render height.

**Mobile.** This is one extra draw per mesh and no fullscreen pass, so it is the cheapest outline method on tile-based GPUs. Avoid screen-space Sobel edge detection on iPhone: it needs a depth or normal prepass plus a full-res pass.

**Backgrounds.** Mostly no hull. Use a lightly darkened texture edge, or hull only big hero props.

### 3. Authored normals and vertex-colour data in the Blender pipeline

- In `tools/blender`, add bpy steps that:
  - Transfer **face normals from a proxy sphere/ellipsoid**, using the Data Transfer modifier from a UV sphere scaled to the head.
  - Transfer **hair normals from a capsule/sphere**.
  - Transfer **trouser and sleeve normals from cylinders**.
- Write vertex colours:
  - **R**: 1 default, painted lower in recesses.
  - **A**: 0.5 default; ~0.15 on hair tips, eyelids and lashes; 0.7 on silhouette mass.
  - **B**: 0, raised under the fringe and nose.
- Export custom split normals in glTF (`export_normals=True`). three's GLTFLoader keeps them. **Don't call `computeVertexNormals()`** on load.
- This is the single biggest factor in "anime faces" versus "plastic 3D faces". It costs nothing at runtime.

### 4. Flat, painted textures and a strict colour script

- Base textures: flat fills, painted fold occlusion (the "2nd shadow"), inner lines in a darker hue, and painted hair shine.
- 1024² for the head and hair atlas, 512² for body and outfit.
- Use KTX2/Basis (UASTC for faces, ETC1S for the rest) through `KTX2Loader` to save iPhone memory.
- Use linear filtering with mipmaps (not nearest), and keep line art ≥ 2 texels wide so it survives mips.
- Per stage, define a **palette card**: key light colour, ambient/shadow tint, rim colour, fog colour and grade LUT. Characters read the shadow tint and rim colour from the stage card. This gives Storm's "one stage, many moods" variants cheaply. [S] (Storm 4 day/dusk grading variants)

### 5. Camera-relative character key light, a world sun, and per-shot light overrides

- Characters: the view-space key from item 1, plus a **rim light** direction that is usually from behind and above, opposite the key, coloured by the stage.
- World: one `DirectionalLight` casting a **single shadow map for characters only**. Use a 1024² map with a tight frustum that follows the fighters' midpoint, and set `castShadow` on characters only.
- Environment shadows and occlusion are **baked into vertex colours or textures**. On weak devices, replace the shadow map with blob or projected-texture shadows.
- Supers and cut-ins: a timeline (keyframes for light dir, colour, ambient, rim and grade) that overrides the defaults. This mirrors Storm's animated light curves. [S]

### 6. A single-pass post stack: selective bloom ("glare"), grade, vignette, optional fringe

- Use `pmndrs/postprocessing` (it merges effects into one fullscreen pass), or a hand-rolled chain:
  1. Render the scene into a `WebGLRenderTarget` with `samples: 4` (MSAA in WebGL2) and `HalfFloatType` only if needed. `UnsignedByte` + sRGB is fine and cheaper.
  2. **Selective bloom.** Write a per-material **glare** value into alpha: 0 for skin and cloth, 0.6–1 for VFX, chakra and emissive. Then threshold on alpha × luminance. Run a 4–5-level downsample/upsample at ½→1/32 resolution.
  3. A final composite does bloom add, **3D LUT grade** (`LUT3dlUtils` / `LUTCubeLoader`, or a 16³ LUT strip), vignette, optional chromatic fringe during impacts, and optional fisheye or barrel warp on supers. [S] (Storm 4 added fringe and fisheye)
- **Skip DOF in gameplay.** In cutscenes only, use a cheap **2-layer DOF**: blur a half-res copy and mix by depth beyond the focus plane.
- **Mobile:** about 2–3 ms total on an A15 at 0.8× res is realistic. Expose a "low" setting that drops bloom to 3 levels and disables fringe.

### 7. Impact grammar: hit-stop, flash frames, shake with roll, speed lines

- **Hit-stop:** freeze the `AnimationMixer` (timeScale 0) for 3–8 frames scaled by attack weight. Keep VFX and camera shake running.
- **Flash frames:** 1–2 frames of a full-screen white, or a **two-tone "impact frame"**:
  - The background is replaced with a flat colour (black/white or the stage's accent).
  - Characters render as flat silhouettes or inverted.
  - Do this with a uniform toggle in the toon shader plus the clear colour.
  - Respect photosensitivity: put a mid-value frame between extremes and cap flashes per second. [S]
- **Camera shake:** trauma-based Perlin offsets plus **roll** ±1–3°, decaying over 0.2–0.5 s. [S]
- **Speed lines:** a screen-space quad shader with radial lines (polar coords, hashed angle bands, scrolling radius, masked from the centre). Turn it on for dashes and supers. It is one cheap fullscreen pass, or fold it into the composite.
- **Smears:** for very fast swings, a stretched ribbon mesh or a **ghost copy of the character** offset backwards with flat colour and alpha. This is CC2's "directional ghost" / Storm 2 cel blur. [S]

### 8. Two-tone, frame-stepped VFX on simple meshes

- Build effects from **mesh shells and cards with scrolling two-tone masks**, not particle soup.
- Shader: `step(threshold, noiseMask(uv + time*speed))` gives the core and outer bands. Colour by band (a 4-colour palette). Use additive for the core and alpha for the outer shell. Use dissolve-by-threshold for fade-outs.
- **Step the time:** `floor(time * 12.0) / 12.0` for flame, aura, sparks and smoke. Keep character and camera motion smooth. Shuffle frames in loops and flip spark sprites randomly per spawn. [S]
- Particles: `InstancedMesh` or one `Points`/instanced-quad system per effect type. Budget **≤ 300 live particles on iPhone**. This is fine because the read comes from big main shapes. [S] (main/sub/accent; cut accents first)
- Auras: duplicate the character hull (same skinned geometry, pushed out 2–4 cm) with a scrolling flame-mask shader and `side: BackSide`, plus a few flame cards on the silhouette. This reuses item 2's machinery.

### 9. Automatic two-fighter camera with super cut-ins

- Gameplay camera:
  - Look at the midpoint of the player and target.
  - Position on the perpendicular to the player→target axis, on the side the camera is already on (hysteresis so it never flips).
  - Height ~1.2–2 m above the midpoint.
  - Distance = `clamp(sep * 0.9 + 4, 5, 14)` m.
  - Vertical FOV 40–50°.
  - Critically damped spring on position and target.
- For giants, push the distance and lower the camera (low angle, telephoto FOV 25–35°). [S]
- Implicit lock-on: auto-face and home attacks toward the target.
- Supers: a timeline-driven camera with authored keys, letterbox bars, **HUD fade-out**, optional style swap (ink or monochrome grade plus a noise overlay on the composite pass), then a cut back to gameplay framing. [S]

### 10. Painted, lower-contrast environments with atmospheric fog

- Use simple geometry with **hand-painted textures** (soft gradients, baked lighting and AO in the texture or vertex colour). Rely on `MeshBasicMaterial` or a cheap unlit+fog shader for most background meshes: no realtime lighting, which is also very fast on mobile.
- **Painted skydome** (a big sphere with an equirectangular painted texture, or a 2–3 layer card-cloud parallax).
- **Exponential height fog** tinted to the sky horizon colour, so distant geometry fades toward the sky.
- Keep background saturation and contrast ~20–30% lower than characters, and **no outlines** on background, or only on hero props. The value hierarchy puts the brightest value at the focus. [S]
- Decals for craters and scorch marks: projected quads with no normals, capped at ~20, recycled. [S]

---

## 9. Pitfalls and notes for this project

- **Don't** use `MeshStandardMaterial`/PBR on characters, and don't add normal maps. Both reintroduce "3D-ness". GGXrd's guiding rule was to remove anything that looks 3D. [S-GG] ([GDC Vault](https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The))
- **Don't** use a 3-step ramp on faces. Use two tones plus painted shapes. A third tone only for very dark painted occlusion. [S-GG]
- **Don't** light characters from scene lights. Use a camera-relative key plus authored overrides. [S-GG] [S]
- **Shadow-map acne on toon surfaces** looks terrible. Don't receive realtime shadows on characters at all, or receive them through a stepped mask with a large bias. Characters cast onto the ground only. [R]
- **Animation:** anime feel comes from pose timing:
  - Hold key poses.
  - Strong anticipation.
  - Fast transitions.
  - Optionally **stepped interpolation on cutscene/super animations** (GGXrd used keyframes without in-betweens).

  The combat simulation stays at 60 Hz. [S-GG] [R]
- **IP hygiene:**
  - Original silhouettes, colour palettes and motifs.
  - No Storm or Naruto UI shapes, gauge designs, fonts or cut-in layouts.
  - Our HUD uses only the *principles* in §6.

---

## Sources

**CyberConnect2 / Storm series**
- KYUSHU CEDEC 2015, "次世代機におけるリアルタイムアニメ表現への取り組み" (Ashizuka and Min, CC2). Report: https://www.gamebusiness.jp/article/2015/11/03/11586.html. Session page (the slides need a login): https://cedil.cesa.or.jp/cedil_sessions/view/1399
- CEDEC 2016 cel-shading roundtable (Ashizuka, CC2; Motomura, ASW): https://www.inside-games.jp/article/2016/08/29/101330.html, https://cgworld.jp/article/201609-cedec-cell.html, https://cedec.cesa.or.jp/2016/session/VA/7702.html
- GDC 2011 Storm 2 "kamisakuga" talk (Matsuyama, Takeshita), GAME Watch: https://game.watch.impress.co.jp/docs/news/431431.html
- CEDEC 2013 licensed-title design talk (Matsuyama), GAME Watch: https://game.watch.impress.co.jp/docs/news/612470.html
- CC2 developer blog "Storm Graphics 3": https://www.cc2.co.jp/naruto_storm3/graphics3/ (#1 stage), /02.html (tailed beasts), /03.html (giant scale), /04.html (crowd battle), /05.html (special-style cuts), /06.html (cutscene production)
- Matsuyama Q&A (in-house "super toon" shader, CCS engine): https://www.gamedeveloper.com/game-platforms/q-a-cyberconnect2-s-matsuyama-on-i-naruto-i-tech-plans
- CEDEC AWARDS 2009 nomination: https://www.cc2.co.jp/cc2news/?p=831
- Storm 1 polycount: https://www.engadget.com/2008/11/10/how-many-polygons-does-it-take-to-make-naruto-look-so-good/
- CC2 VFX talks: https://www.4gamer.net/games/999/G999905/20231201050/, https://cgworld.jp/flashnews/01-202611-CC2-Effect.html
- Storm 4 tech (resolution, AA, 30 fps, DOF, frame-blend blur, Glare toggle): DF face-off as reposted at https://st2.moderno.dk/face-off-naruto-shippuden-ultimate-ninja-storm-4.html (quoted via search snippets; the page itself returned 503), and https://www.dsogaming.com/news/naruto-shippuden-ultimate-ninja-storm-4-is-locked-at-30fps
- Storm 4 file format, reverse-engineered (material params, glare, falloff, outline ID, rigging flags, light/ambient anim curves, celshade ramp atlas): https://github.com/Al-Hydra/Blender-XFBIN-Importer, https://github.com/SutandoTsukai181/cc2_xfbin_blender (and wiki)
- HUD: https://gamepressure.com/narutoninjastormrevolution/interface/ze6b1e, https://www.pushsquare.com/news/2016/02/guide_naruto_shippuden_ultimate_ninja_storm_4_hints_and_tips_for_a_future_hokage, https://steamcommunity.com/app/349040/discussions/0/1795152172930358974

**Anime shading reference (Arc System Works)**
- GDC 2015, Motomura, "GuiltyGearXrd's Art Style: The X Factor Between 2D and 3D": https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The (slides https://www.ggxrd.com/Motomura_Junya_GuiltyGearXrd.pdf returned 503 at research time)
- 4Gamer, Nishikawa "試験に出るゲームグラフィックス" on GGXrd (vertex colour and ILM channels, SSS texture, outlines, Motomura lines, light per character, polycounts): https://www.4gamer.net/games/216/G021678/20140703095/ and index_2.html
- GAME Watch GDC 2015 report: https://game.watch.impress.co.jp/docs/news/20150307_691725.html
- ASW "Guilty Gear Toon Line Control Techniques" (inverted hull, vertex-colour width, FOV/distance scaling, Z offset, outline normals in tangents): https://docswell.com/s/ASW_Academy/5LVY67-GG-Toonline-Eng
- CEDEC 2011 anime effect timing (GIGAZINE): https://gigazine.net/news/20111019_anime_effect_cedec2011/

**Could not access:** fandom wikis (402); Siliconera, Destructoid and GameSpot reviews (403); the NeoGAF DF thread (403); the GGXrd slide PDF (503).
