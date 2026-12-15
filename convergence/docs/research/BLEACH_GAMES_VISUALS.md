# Bleach games: visuals, VFX and UI research (spec for an original three.js fan game)

Researched December 2026. The goal is to understand *why* licensed Bleach games read as "Bleach" and turn that into rules for our own original game. We are not copying assets, UI layouts, logos, character designs or canonical characters. Every recommendation below should be read as "do this with OUR original characters, palettes and moves".

**Confidence legend:** **[S]** sourced (link given), **[O]** my own observation or recollection of the games and anime, not verified in this session, **[R]** a recommendation or inference for our build. Fandom wikis returned HTTP 402 and several review sites (GameSpot, GamesHub, ANN) returned 403, so some claims rest on search-result summaries rather than full articles. Those are flagged.

---

## 0. Executive summary

1. **Rebirth of Souls (RoS)** is a Tamsoft-developed 3D arena fighter. Its strongest asset is in-fight presentation: transformations ("Awakening" into Shikai, Bankai or Resurrección), cinematic finisher cut-scenes ("Kikon moves"), and a big, bold, high-contrast on-screen text style. Its weakest is story mode, which reviewers call static and under-animated (mostly manga panels with little movement). [S: [Famitsu](https://www.famitsu.com/article/202412/28237), [Game Watch](https://game.watch.impress.co.jp/docs/preview/1649633.html), review round-up below]
2. Reviewers' visual complaints about RoS line up with our own problem: characters look **washed out at a distance**, and lighting and colour grading are "not TYBW enough". Several critics wanted the sharper grading of the *Thousand-Year Blood War* (TYBW) anime. [S: see §1.1]
3. The Bleach "look" comes from **graphic design, not from rendering detail**: large flat areas of black and white, one saturated accent per character, negative space, sharp silhouettes, and very little text, set big and confident when it does appear.
4. On mobile, **Brave Souls** proves you can sell Bleach with simple toon models, a drag-anywhere movement scheme, **flick to dodge** (with invincibility frames), a few big right-thumb buttons, and special moves gated by a tiny pip resource (Soul Bombs, maximum 3). [S: [official how-to](https://bleach-bravesouls.com/en/howto/article06.html) (via search summary), [The Gamer's Library review](https://www.thegamerslibrary.com/bleach-brave-souls-review.html), [VIZ blog](https://www.viz.com/blog/posts/bleach-brave-souls)]
5. **Fix for black and white clothes:** never render cloth at pure black (#000) or pure white (#FFF). Use anime-style colour design: lift the black to a tinted charcoal, push its shadow darker, and give it a cool rim and a sheen band. Pull the white down to an off-white with a cool lavender or blue shadow. Use **no tone mapping** on toon materials, and bloom only on emissive VFX. Details in §1.4.

---

## 1. Character rendering

### 1.1 What the games do (evidence)

**Rebirth of Souls (PS5/PS4/XSX/PC, March 2025, Tamsoft / Bandai Namco)**
- It is cel-shaded, and the smooth, finished-looking character shading is praised. [S: [NoobFeed](https://www.noobfeed.com/reviews/bleach-rebirth-of-souls-review), [Gameblog FR](https://www.gameblog.fr/jeu-video/ed/news/bleach-rebirth-of-souls-gameplay-showcase-607314)] Reviewers credit it with "detailed character models" and say it captures Bleach's style "brilliantly". [S: [Push Square](https://pushsquare.com/reviews/ps5/bleach-rebirth-of-souls)]
- **Known weakness:** one review says characters seen from a distance often look washed out, likely a cel-shading problem. [S: search summary of reviews, possibly [Best Buy blog](https://blog.bestbuy.ca/video-games/bleach-rebirth-of-souls-review); not verified in full] One critic wanted sharper colour grading and lighting like the TYBW anime, and a Reddit commenter disliked the shadows and backgrounds. [S: [r/bleach megathread mirror](https://redlib.ssps.io/r/bleach/comments/1jg0y1x/bleach_rebirth_of_souls_megathread), via search summary]
- Several stages use **real-time ray-traced reflective floors**, which gives the "manga world" a grounded, premium look. [S: [Game Watch preview](https://game.watch.impress.co.jp/docs/preview/1649633.html)] Another reviewer criticised low-poly arena textures. [S: [Game8](https://game8.co/articles/reviews/bleach-rebirth-of-souls-gameplay-and-story-info), via search summary]
- Faces are **expressive close-ups**, and transformations change the model "dramatically". Small character touches carry a lot: one character's eyes open on Awakening, and another casts off clothing for a powered state. [S: [Famitsu](https://www.famitsu.com/article/202412/28237), [Game Watch](https://game.watch.impress.co.jp/docs/preview/1649633.html), [Push Square](https://pushsquare.com/reviews/ps5/bleach-rebirth-of-souls)]
- **Engine and pipeline are unconfirmed.** A foro3d article claims UE5 with a custom toon shader, a post-process silhouette outline, and flat colour plus contour-line textures. It cites no sources and reads as speculation, so do not rely on it. [S: [foro3d](https://foro3d.com/en/2026/mayo/cel-shading-y-bankai-en-ue5-el-pipeline-tecnico-de-bleach-rebirth.html)]
- [O] In-fight, RoS uses fairly hard two-tone shading with thin dark outlines and bright, slightly cool key lighting. Black shihakushō reads as a dark charcoal with visible fold highlights rather than as #000.

**Brave Souls (KLab, Unity, mobile 2015 → PC, PS4, Xbox, Switch)**
- It uses a Unity engine with simple, cel-shaded, chibi-leaning 3D models that ran without slowdown on a tablet. [S: [Wikipedia](https://en.wikipedia.org/wiki/Bleach:_Brave_Souls), [The Gamer's Library](https://www.thegamerslibrary.com/bleach-brave-souls-review.html), [MobyGames](https://www.mobygames.com/game/130471/bleach-brave-souls/)]
- The game's real art investment is in **2D illustrations** (Kubo drew some alternate designs) and in animated special moves. The 3D models are small on screen. [S: [Wikipedia](https://en.wikipedia.org/wiki/Bleach:_Brave_Souls); [ComicBook on Bankai previews](https://comicbook.com/anime/news/bleach-bankai-kenpachi-unohana-yachiru-anime-game)]
- **Lesson [R]:** at phone-size, silhouette and colour blocking matter far more than shading subtlety. Brave Souls-scale characters are perhaps 15–25% of screen height, and they still read because every outfit is a big black-and-white block with one accent.

**Older games (context)**
- *Blade Battlers 2nd* (PS2) was praised as one of the better cel-shaded PS2 efforts. [S: [blog review](https://animegamesgames.blogspot.com/2014/01/bleach-blade-battlers-2nd-ps2.html)]
- *Soul Resurrección* (PS3, 2011) got "beautiful cel-shaded graphics" for characters and special moves, but its environments were called bland and repetitive. [S: [Soul Resurrección reviews, e.g. God is a Geek](https://godisageek.com/2011/09/bleach-soul-resurreccion-review/), [We Got This Covered](https://wegotthiscovered.com/gaming/bleach-soul-resurreccion-review/), via search summaries]
- The DS games (*Blade of Fate*, *Dark Souls*, by Treasure) used large, detailed, fluidly animated 2D sprites, with anime art in cutscenes. [S: [Nintendo World Report](https://www.nintendoworldreport.com/review/14713/bleach-the-blade-of-fate-nintendo-ds), [GameSpot](https://www.gamespot.com/reviews/bleach-dark-souls/1900-6200646/)]
- Recurring lesson: **characters and moves get the budget, environments are an afterthought**, and reviewers notice. We should not repeat that.

### 1.2 Kubo's source language that the renderer must serve
- Heavy black fills, large white negative space, minimal backgrounds in fights, fast cuts and dramatic angle changes. [S: low-reliability aggregator summaries; consistent with [Tite Kubo — Wikipedia](https://en.wikipedia.org/wiki/Tite_Kubo)] [O] This is strongly confirmed by the manga itself, especially the later volumes.
- **Fashion-driven design:** clean lines, bold contrasts and experimental silhouettes. Comparisons to Yohji Yamamoto and Junya Watanabe are fan readings, and the Margiela link is speculation, not fact. [S: [Yokogao Mag](https://www.yokogaomag.com/editorial/bleach-fashion-tite-kubo)]
- The TYBW anime moved to a **darker, more contrasty palette** than the 2004 series. Art Director was Yoshio Tanioka and Colour Design was Saori Goda. [S: [Sportskeeda trailer analysis](https://sportskeeda.com/anime/can-studio-pierrot-s-animation-justice-thousand-year-blood-war-arc-bleach), staff list via [Anime Corner](https://animecorner.me/bleach-thousand-year-blood-war-anime-releases-colored-key-visual/)]
- [O] The TYBW grade is cool and desaturated in base tones: blue-grey shadows and slightly greenish or cyan midtones in Soul Society. Saturation is reserved for reiatsu (spiritual-pressure energy), blood and a character's signature colour. Black-and-white inner-world sequences and stark white flashes are recurring devices. One TYBW scene turns an inner world back to monochrome. [S: review snippet via search; otherwise O]

### 1.3 Toon shading spec [R]

Use **one custom `ShaderMaterial`** (or `MeshToonMaterial` patched with `onBeforeCompile`) shared across characters:

| Feature | Spec | Why |
|---|---|---|
| Light model | `NdotL` from a **per-character key-light direction** passed as a uniform, independent of scene lights. | Guilty Gear Xrd (Arc System Works, GDC 2015) gave each character its own light so faces stay readable. It used no normal maps, and artists hand-controlled where shadow falls. [S: [Game Watch GDC report](https://game.watch.impress.co.jp/docs/news/20150307_691725.html), [GDC Vault](https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The)] |
| Steps | 2 tones (lit and shadow), with a hard `smoothstep(t-0.01, t+0.01, NdotL + bias)`. Optional third tone only for cloth "deep fold". | Bleach is graphic. Soft gradients read as mushy on small screens. |
| Shadow bias | Vertex colour R = shadow-threshold offset (artist-painted). | Xrd-style control. Bakes "where the shadow wants to be" into the mesh. |
| Shadow colour | A **separate shadow-colour per material** (texture or uniform), *not* `base * 0.5`. | Anime colour design picks the shadow hue by hand: cool for white cloth, warm for skin. |
| Specular | A hard-edged "sheen band" (stepped Blinn) on hair and on black cloth only. | It gives black cloth form (§1.4). |
| Rim | Stepped fresnel, `pow(1-NdotV, 3) > 0.55`, masked to the **shadow side** (`NdotL<0.2`), tinted cool. | It separates dark silhouettes from dark backgrounds. |
| Face | Normals transferred from a sphere or ellipsoid proxy at export (Blender Data Transfer), *or* the face shading is skipped entirely and the shadow comes from a painted mask. | Prevents ugly nose and cheek shadow blobs. Xrd also tuned face shadows by hand. [S: Game Watch above] |
| Outline | **Inverted hull**: a second draw with `side: BackSide`, extruded along a smoothed normal (stored in a vertex attribute) in clip space so width is constant in pixels. Vertex colour A sets thickness (thin at fingertips and hair tips, 0 inside the mouth). | It is the cheapest robust outline on mobile: one extra draw call per mesh and no full-screen pass. Post-process Sobel outlines are expensive on iPhone fill-rate. |
| Line colour | Not pure black: `shadowColour * 0.35`, saturation-boosted. On black cloth use a **dark blue-grey line slightly lighter than the cloth**, or drop the outline there and rely on the rim. | This is like anime "colour trace" (iro-tore) lines. A black line on black cloth is invisible and only adds aliasing. |
| Inner lines | Painted into the base texture at high resolution, or as separate thin geometry strips for key creases (collar V, hakama pleats). | Xrd-style. Texture lines blur at close range, so use geometry for hero creases. |
| Animation | Optional "on twos" (12 fps pose stepping) for special-move cut-ins only. Keep gameplay at full rate for responsiveness. | Xrd used keyframe-only motion borrowed from sprite and limited animation. [S: Game Watch above] |
| Tone mapping | `renderer.toneMapping = THREE.NoToneMapping` for toon passes, with `outputColorSpace = SRGBColorSpace`. If ACES is wanted for VFX, render VFX into a separate HDR target. | ACES and Filmic desaturate and compress toon colours. This is a likely cause of "washed out". |

### 1.4 Black and white clothing: the void and blow-out problem [R, partly O]

How anime colour design handles it [O]: the "black" robes are painted as very dark, slightly blue or violet greys, never true black. Shadows are a step darker. A thin cool highlight shape runs along fold crests and the shoulder line. "White" uniforms are painted off-white with lavender or blue-grey shadows, and the highlight colour is just slightly brighter than the base. The base is never the brightest value on screen, because effects and sky must still be able to outshine it.

Concrete values (sRGB, tweak per scene):

| Material | Lit base | Shadow | Rim / sheen | Outline |
|---|---|---|---|---|
| Black robe (shihakushō-type) | `#2A2C36` | `#121319` | rim `#6E7A96` (cool), sheen band `#4A5066` | `#0A0B10` at 1.0px, or skip it and keep the rim |
| White under-robe / sash | `#E9E7E1` (warm off-white) | `#A7A9BE` | — | `#5A5C70` |
| White uniform (Arrancar/Quincy-type) | `#EEF0F4` | `#B4B8CC` (lavender-blue) | optional faint cool rim `#FFFFFF` at 30% | `#4D5266` |
| Skin | `#F6DCC8` | `#D9A595` (warm, slightly red) | — | `#7A4A42` |

Rules:
1. **Value budget:** reserve L* < 8 for the shadow side of black cloth, and L* > 95 for VFX cores and the sky. No cloth texel reaches either extreme.
2. **Local contrast beats global contrast.** A black robe needs a *light* background or a rim behind it, and a white uniform needs a *mid or dark* background or a cool shadow. Plan stage palettes so a character's dominant value always opposes the arena's dominant value. Keep Hueco Mundo sand mid-grey-warm at night (see §4).
3. **Bloom:** threshold above 1.0 in linear space. Only additive VFX materials (energy, eyes, blades mid-release) write values above 1. White cloth tops out around 0.85.
4. **Exposure** should be per-character, not global. Because the key light is a per-character uniform, auto-dimming it for white-clad characters by about 8% keeps shadows visible.
5. **Distance readability fix** (the RoS complaint): increase outline thickness slightly with camera distance (clamp to 1.2–2px at 1080p-equivalent), and raise rim strength at distance. Without this, small characters turn into grey smudges.
6. **Fabric motion:** black robes read best when sleeves and hakama have big secondary-motion shapes. Use 2–4 bone chains with spring dynamics, not cloth sim. The silhouette movement is the detail.

### 1.5 Faces [R + O]
- Keep faces mostly **unshaded or one shadow shape**, with large expressive eyes. Line weight on the face should be thinner than on the body.
- Use texture swaps or flipbook UVs for eyes and mouth (3–6 expressions), not blendshapes, to save mobile cost and to stay graphic.
- Signature beats come through the face: eyes snapping open, a pupil-ring change in powered states, and a hollow-mask-style half-face overlay for "corrupted" forms. RoS uses moments like an eye-opening on Awakening and a voice swap to a darker alter-ego. [S: [Famitsu](https://www.famitsu.com/article/202412/28237), [Game Watch](https://game.watch.impress.co.jp/docs/preview/1649633.html)]

---

## 2. Releases and special moves

### 2.1 What RoS does (evidence)
- **Awakening** is triggered when the Fighting Spirit gauge fills. An "EVOLUTION" prompt appears below the bars, and pressing L3+R3 enters the awakened state. Characters enter Shikai, Bankai or Resurrección after a **brief cut**, and the model changes dramatically. Some characters have a second "Re-Awakening" stage. [S: [Bandai Namco starter guide](https://en.bandainamcoent.eu/bleach/news/bleach-rebirth-of-souls-starter-guide), [Game Watch](https://game.watch.impress.co.jp/docs/preview/1649633.html), [PlayStation page](https://www.playstation.com/en-sg/games/bleach-rebirth-of-souls)]
- Fighting further in the awakened state reaches **Kikon Channel**, shown with "SUBLIMATION" on screen. [S: starter guide]
- **Kikon moves (finishers):** when a fighter's Reishi (health) enters the red zone, a flashy warning appears ("NOW OR NEVER" before a Soul Break). Holding R2 plays a **cinematic finisher**. The finisher then shows **huge text giving how many Konpaku (lives) were destroyed**. Famitsu compares the effect to a manga's big splash page. [S: [Famitsu](https://www.famitsu.com/article/202412/28237), [Game Watch](https://game.watch.impress.co.jp/docs/preview/1649633.html), starter guide]
- **Counters and Shunpo** (flash-step): a successful flash-step behind the opponent triggers a **brief cut-in**. [S: Game Watch, Famitsu]
- Finishers and some moves **destroy parts of the stage**. [S: Famitsu]
- **Reverse actions are colour-coded**: Soul Reverse is white, Chain Reverse is yellow, and Burst Reverse is blue. [S: starter guide] This is a good example of conveying state by colour instead of text.
- **Criticism:** special-move and finisher animations are long and cannot be skipped, so they pile up over a match. [S: [Shacknews](https://shacknews.com/article/143717/bleach-rebirth-of-souls-review-score?amphtml=1), search summaries]
- One review says the game adopts the manga's art style in **combat splash pages**, and that framing and illustrations work well in some cutscenes. [S: GamesHub via search summary; page returned 403] Story mode uses lightly coloured manga-panel illustrations, which some find classy and most find static. [S: [GosuGamers](https://www.gosugamers.net/entertainment/news/74665-bleach-rebirth-of-souls-review-a-mediocre-recap-of-a-beloved-anime-series), search summaries]

### 2.2 Bleach staging grammar (anime and manga) [O]
- **Release sequence beats:** (1) quiet — the camera is close on the face or hand, ambient audio drops; (2) the command phrase and the weapon's name are spoken; (3) **reiatsu column**: a vertical pillar or dome of energy, often with a dark core and a coloured edge, with debris and dust ring and the screen whiting or blacking out; (4) **reveal** — slow pan up a new silhouette, wind on cloth, then a beat of stillness; (5) the first strike is shown in a single wide shot.
- **Black and white flash frames:** single frames of full-screen inverted or monochrome images on impact (manga-style "speed" moments), and white-out frames.
- **Cut-in bands:** a horizontal or diagonal letterbox strip showing only the eyes, or a hand on a hilt.
- **Getsuga-style slash wave [O]:** a crescent blade of energy, wider than the character. In the base form it is pale blue-white with a white core. In the powered form it is **black with a red or crimson rim** (a reversal of the usual bright-core logic). It leaves a long gouge in the ground and dust.
- **Cero-style beam [O]:** a charge sphere forms at a fingertip or mouth with converging sparks, then a **thick, slightly irregular cylindrical beam** with a bright core, a coloured outer sheath and a spiral or ribbon twist, ending in a dome explosion. Colour is a per-character identity (red is common, with green, black, pink and others).
- **Typography during moves:** the release name is spoken and sometimes shown, but usually as **small, elegant text or kanji**, not a big game-y banner. RoS goes louder with big gothic or bold text for system events. [S: Famitsu describes the bold gothic system text]

### 2.3 Our release and special-move spec [R]

Keep **total release time ≤ 2.2 s** and the **finisher ≤ 3.5 s**, and make every cinematic skippable or speed-up-able after first view (RoS's top complaint).

| t (s) | Beat | three.js implementation |
|---|---|---|
| 0.00 | Hit-stop / input confirm | `timeScale = 0` for gameplay; UI tween keeps running |
| 0.00–0.25 | **Mono flash** | Full-screen post pass: `mix(col, step(0.5, luma), k)` with k from 0→1→0.6. Two-tone ink look with a paper-white background |
| 0.10–0.70 | **Cut-in band** | A 2D canvas or plane in screen space: diagonal strip 18–22% of screen height, slides in from the side, showing a pre-rendered close-up (eyes) of OUR character rendered to a RenderTarget once at load. Black band with white ink edge |
| 0.40–1.40 | **Reiatsu column** | A cylinder mesh with an additive scrolling-noise shader (`uv.y` scroll plus a 2D noise texture), with a dark inner cylinder rendered first (normal blending, alpha) to get "dark core, bright edge". 1 ground-ring quad and ~60 GPU-instanced debris quads |
| 1.20 | **White-out frame** | 2 frames of full white (or full black for a "dark" character) |
| 1.30–2.20 | **Reveal** | Swap meshes during the white-out. The camera dolly-up is pre-authored as a spline. Slow-mo 0.3× for 0.4 s, then snap back |
| 2.20 | Text | Release name shown **once**, small (4–5% of screen height), vertical Japanese-style serif plus a thin Latin subtitle, fading in 0.15 s and holding 0.8 s. No banner, no exclamation marks |

**Slash wave (crescent):** a curved ribbon mesh (a 32-segment arc extruded) with a shader using a gradient along the width: edge colour → core colour → edge colour. Alpha erodes using a noise threshold rising over lifetime. Leave a decal-trail quad on the ground that fades over 2 s. Variants: light (cool white-blue, additive) and dark (normal-blended black core, additive red rim, plus a thin black outline hull).

**Beam (cero-type):** an inner cylinder (additive, white-to-colour), an outer cylinder (additive, scrolling noise, fresnel-edge brighter), and 2 helical ribbons. Charge-up sphere: a fresnel sphere plus 20–30 converging instanced sparks. Impact: an expanding hemisphere with an inverted fresnel, 1 frame of mono flash, and camera shake (trauma model, 0.25 s).

**Reiatsu aura (idle-powered state):** do NOT use a big particle system on mobile. Use 2–3 camera-facing "flame" sheet planes around the body with a scrolling flame-noise shader masked by a vertical gradient, plus a silhouette glow (the outline hull rendered again, slightly thicker, additive, per-character colour, pulsing). It is cheap and very Bleach: the aura reads as **outline-hugging flicker**, not as a fog cloud.

**Finisher:** pre-authored camera, 2–3 shots max. End with a **"splash panel" freeze**: the frame is captured to a texture, posterised to 3 values (black, paper, one accent colour), and a panel border and speed-line overlay are added. Show the result (e.g. "×3") in big type for 0.6 s. This borrows RoS's "manga splash" idea as a technique, with our own layout.

---

## 3. Battle HUD and menus

### 3.1 RoS battle HUD (evidence)
- **Top of screen:** each fighter's **Reishi bar** (health) sits under a character icon. It is white normally and turns red as it drops. Next to it is the **Fighting Spirit gauge**, and the **Konpaku** counter (starts at 9) is the actual win condition. [S: [Game Watch](https://game.watch.impress.co.jp/docs/preview/1649633.html), [Famitsu](https://www.famitsu.com/article/202412/28237)]
- **Below the bars:** contextual prompts in English caps: EVOLUTION, NOW OR NEVER, SUBLIMATION. [S: starter guide, Game Watch]
- **Lower corners:** the Spiritual Power gauge, the Reverse gauge, character-unique resources, and the Guard gauge. [S: starter guide, Game Watch]
- System text uses **bold gothic (sans) type with strong colour contrast**, and the text effects are a big part of the style. [S: Famitsu]
- Critics say the HUD has many gauges and bars to monitor, which is overwhelming for newcomers. [S: [CGM](https://www.cgmagonline.com/review/game/bleach-rebirth-of-souls-ps5/)] **Your suspicion is half-right:** RoS has little *text*, but quite a lot of *gauges*.
- Title screen uses **two-tone colour**. Results, character select and loading screens share the flashy style. [S: Game Watch, Famitsu]

### 3.2 Brave Souls HUD (evidence)
- Party portraits (up to 3) can be tapped to swap characters. Portraits carry an affinity colour icon (red, green, blue, purple, orange). [S: [The Gamer's Library](https://www.thegamerslibrary.com/bleach-brave-souls-review.html), [mmos.com](https://mmos.com/review/bleach-brave-souls/)]
- Special moves are gated by **Soul Bombs** (start with 1, max 3, found in breakable objects). A coloured (purple) button triggers them. [S: official how-to, via search summary: [article06](https://bleach-bravesouls.com/en/howto/article06.html)]
- Reviewers called the screen "a little cluttered" with several meters, and the console port UI "woeful". [S: [VIZ blog](https://www.viz.com/blog/posts/bleach-brave-souls), [TheXboxHub](https://www.thexboxhub.com/bleach-brave-souls-review/)] We should be cleaner.

### 3.3 Our HUD spec (mobile-first, minimal) [R]

Design principle: **"ink on paper"**. Thin white and black strokes, one accent colour per fighter, almost no words.

| Element | Placement (portrait-safe, landscape primary) | Size | Notes |
|---|---|---|---|
| Player HP | Top-left, inset by `env(safe-area-inset-*)` + 16px | 34% width × 6px bar, 1px white keyline | White fill, turns to the accent then red below 30%. Draws "damage ghost" trailing in grey |
| Enemy HP | Top-right, mirrored | same | — |
| Lives / soul stocks | Under each HP bar | 8px diamonds or brush dots | Breaking a stock: a dot shatters into 4 shards and the screen flashes 1 frame |
| Power gauge | Under the HP bar, 50% of its width, 3px | — | Pulses when full. The prompt to release is the gauge glowing plus the release button lighting up, not a text banner |
| Timer | Top-centre, optional | 22px digits, thin serif | Hide in free-play |
| Character portrait | **None** in-fight, or a 28px circular ink mask | — | Saves space. Show the portrait only in the cut-in |
| Context words | Centre-low, 1–2 words max, e.g. "AWAKEN", "BREAK" | 6–8% screen height | Appears ≤1.2 s, ink-stroke wipe in and out. Use at most 3–4 distinct words in the whole game |
| Damage numbers | **Off** | — | Bleach is about clean hits, not numbers |
| Combo counter | Right-middle, small, only ≥5 hits | 18px | Fades after 1 s |

Everything else is contextual: guard gauge only while guarding, a cooldown ring around a button only while it is cooling down, enemy offscreen arrows only when needed.

### 3.4 Menus and typography [R + O]
- **Never use the official Bleach logo or its lettering.** [O] The logo is a custom wordmark, so even a lookalike risks reading as copying. Make our own title wordmark.
- Kubo's covers and chapter title pages [O]: a single character on white (or black) with huge negative space, a thin, small title, chapter poems in light type, and English or Spanish or German words used for flavour (Spanish for Arrancar terms, German for Quincy terms). Translate that as:
  - **Display:** a high-contrast serif or Mincho for Japanese (e.g. *Shippori Mincho B1*, *Zen Old Mincho*, from Google Fonts), and for Latin a light, wide-tracked serif (*Cormorant Garamond* 300) **or** a thin geometric sans (*Jost* 200–300, letter-spacing 0.25em).
  - **System and HUD:** one condensed bold sans for short system words (*Oswald* 600 or *Barlow Condensed* 700), all caps, used sparingly. This matches RoS's "bold gothic" system text in spirit, without copying.
  - Two weights maximum on any screen.
- **Colour scheme:** paper white `#F4F3EF`, ink `#111216`, one accent per faction (soul-reaper crimson `#C8102E`-ish, hollow bone-white plus teal or green, quincy blue `#2B6CD3`). The menu background alternates black and white per faction instead of using gradients.
- **Character select:** full-height character render on one side against flat white or black, a **huge thin numeral or kanji** behind the character as a graphic element (like Kubo's covers), and a name in thin type. Cursor movement does a fast horizontal ink-wipe. Avoid grid-of-portraits clutter by showing 6–8 at a time in a strip.
- **Customisation** (Brave Souls has accessories and costumes): limit to colour variants of the accent, 2–3 silhouette accessories (scarf, armband, haori), and a hilt or guard choice. Each accessory should change the **silhouette** visibly, because that is what reads on a phone.

---

## 4. Environments

Evidence: Soul Resurrección had five locations (Soul Society, Hueco Mundo, Las Noches corridors and dome, Karakura Town) and was criticised for samey, rock-and-statue-dotted arenas. [S: [We Got This Covered](https://wegotthiscovered.com/gaming/bleach-soul-resurreccion-review/), [God is a Geek](https://godisageek.com/2011/09/bleach-soul-resurreccion-review/) via search summaries] RoS has detailed backdrops with ray-traced reflective floors on some stages, but critics also cited low-poly textures. [S: Game Watch, Game8] The arena structure is themed around the three factions: World of the Living, Soul Society and Hueco Mundo. [S: search summary of roster articles]

Location looks [O, from the anime and manga; render with our own original layouts]:

| Realm | Palette | Sky | Key shapes | Mobile build |
|---|---|---|---|---|
| **Living world town (Karakura-type)** | Warm greys, beige plaster, rust | Orange-pink **sunset** or deep blue night with a large moon | Telephone poles and sagging wires (a great silhouette motif), narrow streets, a river embankment, school rooftop with fence | Flat-shaded box buildings, one 512² trim atlas, wires as `Line2`. Sky: a gradient dome shader with 2–3 hand-painted cloud cards |
| **Soul Society (Seireitei-type)** | **White walls**, dark grey-blue tile roofs, pale stone, small red accents | Bright, clear, high blue sky with a few long clouds | Endless white wall corridors with roof caps (repeating, graphic, great for negative space), tall towers, wide plazas | Instanced wall segments; the sky is a flat gradient. Use height fog of pale blue to fade the corridors |
| **Hueco Mundo desert** | **Pale sand (warm grey) under black sky**, white dead quartz-like trees, bone | Eternal **night, black-indigo with a thin crescent moon** | Dunes, crystal trees, fallen pillars | Very cheap: a dune heightfield with flat toon shading; sand lit by a cool moonlight so it sits mid-value (keeps white uniforms readable); black sky with stars as points |
| **White fortress (Las Noches-type)** | **White architecture**, black floors or the reverse, cyan or blue false sky inside the dome | Interior has a painted blue day sky (artificial) | Huge pillars, vast empty halls, strong single-point perspective | A mirrored, reflective floor is the "expensive" look (RoS uses RT). On mobile, fake it with a flipped-geometry pass or a blurred planar reflection at ¼ resolution, or just a glossy gradient floor |
| **Hell (fan-extrapolated)** | Black, oxblood, bone, dull iron; ember orange | Dark red overcast, no sun | Giant gates with skull and chain motifs, chains from the sky, black floating blobs ("Hell's phosphorous air" from the one-shot) [S: [Sportskeeda on No Breaths From Hell](https://www.sportskeeda.com/anime/bleach-hell-arc-colored-one-shot-manga-proves-fans-ultimate-satisfaction-thousand-year-blood-war-anime-adaptation)] | Canon visual reference for Hell is thin (a 2010 film and a 2023 one-shot), so design freely. **Uncertain**: no game in this list features Hell stages |

Environment rules [R]:
- **Two-value backdrops:** each arena has one dominant value (light or dark) that opposes the dominant cloth value of most fighters (see §1.4).
- **Minimal detail near the fighters, graphic silhouettes far away**, like Kubo's empty fight backgrounds. Breakable props near the arena edge (RoS and Brave Souls both use destructible objects) add feedback cheaply.
- **During releases and finishers, dim the environment to ~30% and desaturate it**, so the background goes "manga white" or "ink black" and the character pops. This is the single cheapest trick for selling the manga feel.

---

## 5. Mobile lessons from Brave Souls [S where linked, otherwise R]

1. **Movement is drag-anywhere on the left half** (no fixed d-pad graphic). [S: [The Gamer's Library](https://www.thegamerslibrary.com/bleach-brave-souls-review.html), [VIZ](https://www.viz.com/blog/posts/bleach-brave-souls)] → Implement a floating joystick that appears where the thumb lands, with a 12% screen-height radius, and that fades when released.
2. **Flick to dodge, with invincibility frames** (the official guide says you are momentarily invincible). [S: official how-to via search summary] → A flick is >40 px in <160 ms anywhere. Dodge is the Bleach "flash-step" fantasy, so give it an after-image (2–3 ghost meshes using the outline material at fading alpha) and a soft *shff* sound.
3. **Holding attack auto-targets the nearest enemy.** [S: The Gamer's Library] → Use soft lock-on. On a phone, aiming is the enemy of fun.
4. **Specials are resource pips, not a full bar** (Soul Bombs, max 3). [S: official how-to] → Pips are legible at a glance and need no numbers.
5. **Party swap by tapping portraits.** [S: The Gamer's Library] → Optional for us. If used, make portraits 44pt minimum (Apple HIG minimum hit target).
6. **Clutter is the known failure.** Reviewers flagged too many meters. [S: VIZ, TheXboxHub] → Target ≤4 always-visible HUD elements.
7. **Button design [R]:** the right thumb has one **primary attack button**: a 76–84 pt circle, white ring on 35% black, at bottom-right inset 24 pt from the safe area. Around it in an arc are 2 skills (56 pt) and the release or special button (64 pt). The special button glows in the accent colour when available and shows pips. Icons only, no labels. Pressed state: scale to 0.92 and an ink-splash ring.
8. **Story presentation:** Brave Souls tells its story visual-novel style with portraits, backgrounds and dialogue. [S: VIZ] RoS used manga panels but with too little motion. [S: reviews] → If we use panels, *animate them*: parallax layers, a camera pan within the panel, screen-shake on SFX lettering, and panel-to-panel camera moves. That fixes the "static" complaint for very little cost.
9. **iPhone tech [R]:** cap DPR at 2, render at 0.75–0.85 internal scale with outlines drawn after upscale if possible, ≤60 draw calls in fights, one shared toon material per character via texture atlas, KTX2/Basis textures, avoid real-time shadows (use a blob or projected-silhouette shadow decal, which is also very anime), and 30 fps fallback with motion intact.

---

## 6. Audio and presentation (brief)

- **Release voice lines are essential.** The command phrase and the weapon's name are spoken, and RoS swaps one character's voice to a darker alter-ego during a power-up. [S: Famitsu] → Record or synthesise short original release phrases. Keep a quiet beat before the line, then cut the music for 0.3 s and bring it back hard.
- **Music:** the anime score (Shirō Sagisu) mixes rock guitars and drums with orchestra and **chanting choir**, and uses flamenco or Spanish guitar for the arrancar villains. [S: [fan analysis](https://fictionhorizon.com/why-does-bleach-have-the-best-music/), [TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/AwesomeMusic/Bleach) — low reliability; consistent with [O]] RoS's soundtrack was praised as "rocking" by Push Square, while CGM found it generic and missed the anime themes. [S: [Push Square](https://pushsquare.com/reviews/ps5/bleach-rebirth-of-souls), [CGM](https://www.cgmagonline.com/review/game/bleach-rebirth-of-souls-ps5/)] → Commission or use original tracks in that idiom: driving rock riff, choir pad stinger on release, and nylon-guitar themes for the hollow-type faction. Do not use the anime tracks.
- **Sound effects [O]:** sharp metallic *shing* on blade clash, a soft whoosh-pop for flash-step, a deep sub-bass rumble under a reiatsu column, and a glass-shatter for breaking a life stock (RoS's "Konpaku destroyed" moment is the obvious analogue).
- **Silence is a tool:** drop ambience at the start of a release sequence.

---

## 7. Top 12 things that make it feel like Bleach (prioritised, with three.js-on-mobile implementation)

1. **Black and white value design with one accent per character.** *Implement:* the palette table in §1.4. Use `NoToneMapping`, separate shadow colours, and an art-bible rule that every character is ≥60% black-or-white with ≤1 saturated accent.
2. **Hard two-tone toon shading with a per-character key light.** *Implement:* a custom `ShaderMaterial` with an `NdotL` step plus vertex-colour threshold bias. The light direction is a uniform attached to the camera rig (Xrd technique).
3. **Readable black cloth: cool rim plus sheen band, never #000.** *Implement:* stepped fresnel masked to the shadow side, a stepped-Blinn band, and line colour lighter than the cloth. Increase rim and outline with distance.
4. **Clean, constant-width ink outlines.** *Implement:* inverted hull in clip space, smoothed normals in a custom attribute, thickness in vertex alpha. It is one extra draw per mesh, with no post-process.
5. **The release sequence:** mono flash → eye cut-in band → reiatsu column → white-out swap → reveal, in ≤2.2 s and skippable. *Implement:* a screen-space post pass for the mono flash, a pre-rendered RenderTarget cut-in on a 2D overlay plane, and an additive scrolling-noise cylinder with a dark inner core.
6. **Signature energy attacks with a dark-core and bright-edge option.** *Implement:* crescent ribbon mesh and multi-cylinder beam shaders (§2.3). Use normal-blended black cores plus additive rims for "dark" variants.
7. **Manga splash-panel finishers.** *Implement:* capture the frame to a texture, posterise to ink/paper/accent, add panel border and speed lines, and show the result in huge type for 0.6 s, then return to play.
8. **Negative-space environments.** *Implement:* low-detail, two-value arenas with a strong far silhouette. Dim and desaturate the environment during cinematics with a single uniform on all environment materials.
9. **Flash-step movement fantasy.** *Implement:* a flick dodge with invincibility frames, 2–3 after-image ghost hulls, a 1-frame camera snap, and a brief cut-in when it lands behind an enemy (RoS's Shunpo cut).
10. **Outline-hugging reiatsu aura.** *Implement:* a second additive hull pass with pulsing thickness, plus 2–3 flame-noise sheet planes. No heavy particle clouds.
11. **Minimal, elegant HUD and typography.** *Implement:* thin keyline bars, pips instead of numbers, ≤4 permanent elements, 1–2 word contextual prompts, Mincho or thin serif for flavour, and condensed bold sans for system words. Build it in HTML/CSS over the canvas (crisp text, cheap) and respect `safe-area-inset`.
12. **Voice-first, music-backed releases.** *Implement:* WebAudio with a ducking bus. Release line plus 0.3 s music cut, then choir and drums stinger. Unlock audio on the first touch (iOS requirement).

---

## 8. Open questions and uncertainty

- RoS **engine, shader specifics and outline method** are not confirmed by any primary source. The foro3d piece is speculative.
- **Exact HUD pixel placement** in RoS and Brave Souls is described in text sources only. The layout in §3.3 is our own design, deliberately different.
- **Brave Souls touch layout details** (exact button positions, labels) come from reviews and official-guide summaries. The official how-to pages render client-side and could not be read directly.
- **Heat the Soul (PSP)** and **Shattered Blade (Wii)** coverage was not found in usable detail this session. They are not required for the spec.
- **Hell** has almost no game reference. Treat it as an original-design space.
- The TYBW grade description in §1.2 is my observation, not a staff statement. The staff interview found (Oricon / Anime Mojo) covers photo and video reference, not colour. [S: [Anime Mojo](https://animemojo.com/shonen/bleach/bleach-thousand-year-blood-war-part-3-directors-reveal-the-unique-way-they-visualized-key-scenes-a18961)]

## 9. Source list

- Famitsu RoS preview: https://www.famitsu.com/article/202412/28237
- Game Watch RoS hands-on: https://game.watch.impress.co.jp/docs/preview/1649633.html
- Bandai Namco RoS starter guide: https://en.bandainamcoent.eu/bleach/news/bleach-rebirth-of-souls-starter-guide
- Bandai Namco system trailer news: https://www.bandainamcoent.com/news/bleach-rebirth-of-souls-system-trailer
- PlayStation RoS page: https://www.playstation.com/en-sg/games/bleach-rebirth-of-souls
- PlayStation Blog launch post: https://blog.playstation.com/?p=398936
- Push Square review: https://pushsquare.com/reviews/ps5/bleach-rebirth-of-souls
- CGM review: https://www.cgmagonline.com/review/game/bleach-rebirth-of-souls-ps5/
- Shacknews review: https://shacknews.com/article/143717/bleach-rebirth-of-souls-review-score?amphtml=1
- GosuGamers review: https://www.gosugamers.net/entertainment/news/74665-bleach-rebirth-of-souls-review-a-mediocre-recap-of-a-beloved-anime-series
- NoobFeed review: https://www.noobfeed.com/reviews/bleach-rebirth-of-souls-review
- foro3d (speculative, uncited): https://foro3d.com/en/2026/mayo/cel-shading-y-bankai-en-ue5-el-pipeline-tecnico-de-bleach-rebirth.html
- Brave Souls Wikipedia: https://en.wikipedia.org/wiki/Bleach:_Brave_Souls
- Brave Souls official how-to: https://bleach-bravesouls.com/en/howto/article06.html
- VIZ blog on Brave Souls: https://www.viz.com/blog/posts/bleach-brave-souls
- The Gamer's Library Brave Souls review: https://www.thegamerslibrary.com/bleach-brave-souls-review.html
- TheXboxHub Brave Souls review: https://www.thexboxhub.com/bleach-brave-souls-review/
- Guilty Gear Xrd GDC talk: https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The ; Game Watch report: https://game.watch.impress.co.jp/docs/news/20150307_691725.html
- Yokogao Mag on Bleach fashion: https://www.yokogaomag.com/editorial/bleach-fashion-tite-kubo
- Soul Resurrección reviews: https://wegotthiscovered.com/gaming/bleach-soul-resurreccion-review/ , https://godisageek.com/2011/09/bleach-soul-resurreccion-review/
- DS games: https://www.nintendoworldreport.com/review/14713/bleach-the-blade-of-fate-nintendo-ds , https://www.gamespot.com/reviews/bleach-dark-souls/1900-6200646/
- TYBW staff and palette: https://animecorner.me/bleach-thousand-year-blood-war-anime-releases-colored-key-visual/ , https://sportskeeda.com/anime/can-studio-pierrot-s-animation-justice-thousand-year-blood-war-arc-bleach
