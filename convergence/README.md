# Bleach: Convergence of the Abyss

A private, non-commercial fan project: an anime action RPG set in the Bleach universe.

## Play the browser prototype
Open `index.html` in a desktop browser. It is a single self-contained file. Press **H** in game for controls; gamepad and touch also work.

- **Fully customisable soul:** you can be a Soul Reaper, Quincy or Arrancar. Body, height, build, hair, outfit, mask, accessories, nine colour channels and weapon can all be mixed freely between races.
- **Spirit dialogue:** a short quiz generates your own Zanpakutō (or Schrift, or Resurrección). It sets the name, element, release command and Bankai/Vollständig/Segunda Etapa name, and you can rename any of them.
- **DMC-style combat at a fixed 60 Hz:**
  - input buffer, attack and step cancels;
  - pause combos and Stinger;
  - launcher, air juggles, enemy step and reishi footholds;
  - Helm Splitter;
  - Just Block with counter and projectile reflect;
  - Perfect Dodge;
  - blade-lock clash minigame;
  - style rank D → SSS that buffs you.
- **Two-tier releases per race**, each with a manga cut-in, heartbeat silence, an aura and a domain:
  - Soul Reaper: Shikai → Bankai.
  - Quincy: Letzt Stil → Vollständig.
  - Arrancar: Resurrección → Segunda Etapa.
- **Techniques:** 303 from `data/abilities.json`, covering Kidō, Hohō, Hakuda, Heilig Bogen, Blut, Gintō, Schrift, Cero, Bala, Sonído, Hierro, Fullbring and more. You learn them in manga-panel skill trees (O) and equip 4 at a time.
- **Canon assists:** Rukia and Renji, Uryū and Orihime, or Grimmjow and Nel.
- **Stages:** Karakura Town → Garganta → Hueco Mundo → the Hell Convergence, ending with the Togabito boss, which has 3 phases and a poise bar. Free play follows.

Rebuild after editing `web/src`: `cd web && npm ci && node build.mjs` (add `--dev` to skip minifying and `--no-models` to skip embedding the glb kit).

## Layout
| Path | What |
|---|---|
| `web/` | Three.js + esbuild source of the browser prototype |
| `data/` | `abilities.json` (303 abilities, Espada, Sternritter, Gotei 13, Hollow evolution, Zanpakutō archetypes) + `build_abilities.py` generator |
| `docs/LORE.md` | Lore bible: cosmology, races, factions, release states, power comparison |
| `models/` | Blender-generated modular glb kit: one shared 21-bone skeleton, 2 bodies, hair, outfits, masks, weapons, accessories, enemies, presets, and previews |
| `tools/blender/` | Scripts that regenerate the kit headlessly (`bpy`) |
| `ue5/` | UE5.4 C++ project. The engine-free combat logic has g++ unit tests (`make -C ue5/Tests run`); the components, ability executor, customisation, save and toon shaders have not been compiled yet. |

The full design blueprint is in the Claude Doc made in the same session.
