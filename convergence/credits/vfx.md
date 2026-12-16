# Credits: rendering, post-processing and VFX

There are no external assets in this area. All shaders, noise textures, particle shapes and effect geometry are generated procedurally in code:
- web/src/render.js
- web/src/toon.js
- web/src/vfx.js
- web/src/fx/*

- Library: three.js r170 (MIT). It was already a project dependency.
- Techniques were researched from public talks and articles: Guilty Gear Xrd (Arc System Works, GDC 2015) for toon shading and outlines, and Call of Duty: Advanced Warfare (Jimenez, SIGGRAPH 2014) for the 13-tap bloom downsample. Only the methods are used; no assets or code were copied.
- The effect designs are original. The crescent wave, cero, arrows and kidō are drawn in a Bleach style but are not ripped from or recreated after any game asset.
