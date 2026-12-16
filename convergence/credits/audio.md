# Audio credits

All music is **original**: it is composed procedurally in WebAudio by `web/src/audio.js`. It uses no samples and borrows no existing melodies. Bleach soundtrack material is not used, imitated or quoted.

Sound effects and ambience mix WebAudio synthesis with the CC0 recordings listed below. The clips were trimmed, normalised, converted to mono, looped with crossfades and re-encoded to Ogg/Opus by `audio/build_audio.py`. The results are in `audio/src/*.ogg`, and `web/build.mjs` embeds them as the `virtual:audio` module.

Every external file is **CC0 1.0 (public domain)**. Attribution is not required, but it is given here with thanks.

| Clip(s) in `audio/src` | Source | Author | Licence |
|---|---|---|---|
| `sword_*`, `clash_*` | [20 Sword Sound Effects (Attacks and Clashes)](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) | StarNinjas | CC0 |
| `impact_*` | [10 Impact/Shield Blocks](https://opengameart.org/content/10-impactshield-blocks) | StarNinjas | CC0 |
| `swish_*` | [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) | artisticdude | CC0 |
| `roar_0..2`, `chain_*`, `flame_*` | [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx) | rubberduck | CC0 |
| `roar_3..7`, `scream_*` | [80 CC0 creature SFX](https://opengameart.org/content/80-cc0-creature-sfx) | rubberduck | CC0 |
| `thud_*`, `gong_0`, `bell_0` | [100 CC0 SFX](https://opengameart.org/content/100-cc0-sfx) | rubberduck | CC0 |
| `step_*`, `stepwood_*`, `thunder_0`, `amb_traffic` (highway loop) | [100 CC0 SFX #2](https://opengameart.org/content/100-cc0-sfx-2) | rubberduck | CC0 |
| `boom_*` | [25 CC0 bang / firework SFX](https://opengameart.org/content/25-cc0-bang-firework-sfx) | rubberduck | CC0 |
| `bone_*` | [Deep Bone Crack/Break SFX](https://opengameart.org/content/deep-bone-crackbreak-sfx) | Zane Little Music | CC0 |
| `menos_0` | [CC0 Deep Monster Roar](https://opengameart.org/content/cc0-deep-monster-roar) | trazzz123 | CC0 |
| `moan_*` | [Ghost Monster Voice Moaning & Growling](https://opengameart.org/content/ghost-monster-voice-moaning-growling) | qubodup | CC0 |
| `amb_crickets` | [Crickets Ambient Noise - loopable](https://opengameart.org/content/crickets-ambient-noise-loopable) | Wolfgang_ | CC0 |
| `crow_0` | [Crow](https://opengameart.org/content/crow) | fvcalderan | CC0 |
| `crow_1` | [Crow caw](https://opengameart.org/content/crow-caw) | zeroisnotnull | CC0 |
| `crows_0` | [Crows singing](https://opengameart.org/content/crows-singing) | IgnasD | CC0 |
| `amb_wind` | [Park ambiences](https://opengameart.org/content/park-ambiences) (wind) | Thimras | CC0 |
| `amb_desert` | [Space Winds](https://opengameart.org/content/space-winds) | aquinn | CC0 |
| `amb_abyss` | [Ambient horror](https://opengameart.org/content/ambient-horror) | techiew | CC0 |
| `amb_fire` | [Fire Crackling](https://opengameart.org/content/fire-crackling) | AntumDeluge | CC0 |

The following sounds are synthesised in code and use no recordings:
- the level-crossing bell and passing train, cars and higurashi cicadas;
- furin wind chimes, the shishi-odoshi and the temple bell fallback;
- the flash-step, sonido, reiatsu rumble, cero charge, Quincy arrow and garganta sky-crack layers;
- the release choir/brass hit and all UI sounds.
