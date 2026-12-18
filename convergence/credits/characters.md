# Characters and animation: credits

## VRM base models (models_v2/vrm/*.vrm)

All eight anime humanoids come from the **VIPE Heroes Genesis** collection by **Polygonal Mind / VIPE**,
found through the opensourceavatars.com listing (https://www.opensourceavatars.com, project "VIPE Heroes Genesis").

- **Licence:** CC BY 4.0 (the listing's licence, and `licenseName: CC_BY` in each file's VRM meta).
- **Uses allowed in the meta:** violent use `Allow`, commercial use `Allow`, sexual use `Allow`.
- **Caveat:** the VRM0 meta also says `allowedUserName: ExplicitlyLicensedPerson`. This is an avatar-use field: it states who may *perform as* the avatar. It conflicts with the CC BY licence. Re-check with the authors before a commercial release.

| In game | Source model | Original file (IPFS) |
|---|---|---|
| vrm_m_short | VIPE Hero #2046 | https://dweb.link/ipfs/QmTsStNU8G4n7A99zvUPM3kiLCzSSC2DawKo4kqzo6iZke/default_2046.vrm |
| vrm_m_spiky | VIPE Hero #2422 (sunglasses removed) | https://dweb.link/ipfs/QmeK5vSaCQ9faJKQqfRmGMU2yXVP999oNQb6se5m7KYthv/default_2422.vrm |
| vrm_m_wild | VIPE Hero #2952 | https://dweb.link/ipfs/QmaVFpcA1nGhoKpoHnHG7p6cv4Vs84zMrxjg7x941P7iEE/default_2952.vrm |
| vrm_m_swept | VIPE Hero #732 | https://dweb.link/ipfs/QmTgxpaNWSW6bRCcJFxgSvQLb6Lbbu64gTX6YcraPTkWQD/default_732.vrm |
| vrm_f_braid | VIPE Hero #2668 | https://dweb.link/ipfs/QmNstm91qdT4RkKKWEhvgRgXn996XRYsu6j8pPPTDM7kao/default_2668.vrm |
| vrm_f_twin | VIPE Hero #382 | https://dweb.link/ipfs/QmZzw7mRGrWejinPb6B7WyUTqg2vUAEePChYwm7XR53uqk/default_382.vrm |
| vrm_f_curly | VIPE Hero #2146 | https://dweb.link/ipfs/QmbDaEHxUGZazXo3iP2LZmmGviGFpCM9RbcmrxHABW9Hfj/default_2146.vrm |
| vrm_f_bob | VIPE Hero #1595 | https://dweb.link/ipfs/QmQ1pMz79YDSWBJ3kTi3KSRswsx5iQ4MBKPJFUjJaQutaD/default_1595.vrm |

**Changes made (CC BY requires saying so).** Each model was processed with `tools/blender_v2/vrm/` (prep_vrm.mjs and prep_vrm2.py):

- The body mesh is split into body, hair and eye parts by UV.
- The thumbnail is removed. On #2422 the sunglasses are removed.
- Textures are re-encoded as WebP at 1024 px, and meshes are meshopt-compressed.

At runtime the game also changes the models:

- It recolours them through its own toon shader.
- The creator's outfits (shihakushō, Quincy uniform, Arrancar jacket), weapons and accessories cover the original clothes.
- It drives the models with the game's own animation clips.

## Code libraries

- three.js 0.170: MIT, © three.js authors.
- @pixiv/three-vrm 3.5.1: MIT, © pixiv Inc. Used for VRM loading, spring bones and expressions.
- meshoptimizer decoder (bundled with three.js examples): MIT, © Arseny Kapoulkine.
- glTF-Transform 4.5.1 (build-time tool only): MIT, © Don McCurdy.

## Original work (this project)

These were all made for this game and are not taken from any other game or media:

- The procedural v2 kit bodies, hair, faces and props (`tools/blender_v2/`, `models_v2/*.glb`).
- Garments, weapons and accessories (`web/src/rig_*.js`).
- The animation clips (`web/src/anim.js`).

## Private fan models (not part of the repository or the public build)

Only a private build made with `node web/build.mjs --fan --out <file outside the repo>` includes these. Their files are in `models_fan/`, which git ignores. The default build and the committed `index.html` don't contain them, and the game falls back to the normal characters without them. They are used for personal, non-commercial play only. We don't redistribute them, and the textures are not recoloured (only resized and recompressed).

- **Ishida Uryū (Sternritter outfit)** with **Heilig Bogen**, from "Uryu Ishida Pack" by **FridaUchiha** (MMD). Edited by FridaUchiha. The model's own credits list Up Body by ES 嘆きの舞P, Coat by Stekino Mai, Hair by MijumaruNr1 and Head by SirKnightThomas.
- **Jugram Haschwalth (Blood War)**, from "Quincy Pack" by **FridaUchiha** (MMD). Edited by FridaUchiha. The model's own credits list Up Body by ES 嘆きの舞P, Coat by Stekino Mai, Hair by Agahat and TDA and Head by SirKnightThomas.
- Converted from pmx to glb (skeleton, textures and face morphs kept). The bones are mapped to the game's humanoid rig and driven by the game's own animation clips.
