# Bleach: Convergence of the Abyss — Unreal Engine 5 project

A private, non-commercial fan action-RPG. This folder holds the UE 5.4+ C++ source. The pure
combat logic does not depend on the engine and has its own unit tests, which run without Unreal.

## Layout

```
ue5/
├── ConvergenceOfTheAbyss.uproject          modules: Convergence (Default), ConvergenceShaders (PostConfigInit)
├── Config/                                 DefaultEngine/Game/Input.ini (CombatHit trace channel, asset manager, Enhanced Input)
├── Content/Data/KatanaMoves.csv            DataTable import for FMoveFrameRow (generated from FrameData.h)
├── Shaders/                                mapped to the virtual path /Convergence by the ConvergenceShaders module
│   ├── ToonLighting.ush                    half-lambert, ILM bias, two- or three-tone terminators (T1 .50, T2 .18, W .005), rim step .62, SDF face shadow
│   ├── InkLines.ush                        Sobel edges on depth + normal + custom stencil
│   ├── ImpactFrame.ush                     luminance threshold 0.45, ink/paper inversion
│   └── SpeedLines.ush                      polar speed lines
├── Source/
│   ├── Convergence.Target.cs / ConvergenceEditor.Target.cs
│   ├── ConvergenceShaders/                 AddShaderSourceDirectoryMapping("/Convergence", Shaders/)
│   └── Convergence/
│       ├── Convergence.Build.cs            GameplayAbilities, GameplayTags, GameplayTasks, EnhancedInput, Niagara, Chaos, Json, JsonUtilities
│       ├── Public|Private/Logic/           engine-free C++20 (namespace Convergence::Logic)
│       │   FrameData.h            60 Hz, MoveFrameData, katana table, hitstun/juggle, Just Block, movement tech
│       │   InputBuffer.h/.cpp     8/6/4 f windows, stick direction relative to the lock-on target (45° cones)
│       │   CancelResolver.h/.cpp  Step > JumpOnHit > EnemyStep > Attack > FormSwitch > Guard; step spam; katana string router
│       │   StyleRank.h/.cpp       D..SSS meter, freshness ring, decay, hit-taken, rank buffs
│       │   DamageModel.h          Base*(1+.04*Stat)*Form*Style*Vow(≤2.2)*(1-Def/(Def+400)), crit ×1.5, counter ×1.5
│       │   ClashMinigame.h/.cpp   weight resolution, 4%/press, AI 6/9/11 presses/s, 2.5 s, ring timing +15%
│       │   AwakeningGauge.h, Instability.h, ElementMatrix.h, CustomizationRules.h
│       ├── Combat/      CombatTypes, UMoveDataAsset (+FMoveFrameRow : FTableRowBase), URaceDefinition, UReleaseComponent, UCombatComponent
│       ├── Style/       UStyleRankSubsystem (tickable world subsystem, fixed 60 Hz)
│       ├── World/       UWorldElementSubsystem (2 m grid, Wet/Frozen/Burning/Electrified/Mud/Toxic)
│       ├── Customization/ FCharacterCustomization, UCustomizationCatalog, UCustomizationComponent, UConvergenceSaveGame
│       ├── Abilities/   UAbilityLibrary (abilities.json), UAbilityExecutorComponent, AAbilityProjectile
│       └── Character/   AConvergenceCharacter (Enhanced Input)
└── Tests/LogicTests.cpp + Makefile
```

## Opening the project in UE5

1. Install UE 5.4 or later, plus the platform toolchain (Visual Studio 2022 on Windows, clang on Linux).
2. Right-click `ConvergenceOfTheAbyss.uproject` and choose *Generate project files*, then build the
   `ConvergenceEditor` target. You can also open the `.uproject` directly and let the editor build the modules.
3. Editor setup (assets are not in the repo):
   - **Input:** create `IA_Move` and `IA_Look` (Axis2D) and these Digital actions: `IA_Light`, `IA_Heavy`,
     `IA_Special`, `IA_Jump`, `IA_Movement`, `IA_Guard`, `IA_Lock`, `IA_Radial`, `IA_FormLeft`, `IA_FormRight`,
     `IA_AssistUp`, `IA_AssistDown`, `IA_L3`, `IA_R3`. Create one mapping context with the gamepad
     layout X/Y/B/A/RT/LT/RB/LB/D-pad/L3/R3, then assign everything in a Blueprint subclass of
     `AConvergenceCharacter`. Release is L3+R3 pressed within `ChordWindowSeconds`. R3 alone is Taunt.
   - **Moves:** import `Content/Data/KatanaMoves.csv` as a DataTable of `FMoveFrameRow`. Create one
     `UMoveDataAsset` per move and give it the matching `MoveId`: Light1–4, PauseA, PauseB, Heavy,
     Stinger, Launcher, AirLight, AirFinisher, HelmSplitter. Each asset needs a montage and hitboxes,
     where a hitbox is two sockets plus a radius (default `blade_base` → `blade_tip`). It can also
     point at a DataTable row.
   - **Races:** create one `URaceDefinition` per race and click *Apply Spec Defaults*. This fills in
     Shunpo, Hirenkyaku or Sonído and the release ladder. Then fill `BaseMoves`.
   - **Collision:** Config already sets up the `CombatHit` trace channel (GameTraceChannel1).
     Character meshes and capsules must overlap it.
   - **Materials:** the master toon material needs a `BaseColor` and an `EmissiveColor` vector
     parameter. Prefix material slot names with `Skin_`, `Hair_`, `Eye_`, `ClothP_`, `ClothS_`,
     `ClothA_` or `Glow_`. In Custom nodes, include `/Convergence/ToonLighting.ush` and the other
     shader files. The ink-line post-process material needs at least one SceneTexture node in the
     graph so that `SceneTextureLookup` compiles. It also needs custom depth with stencil
     (`r.CustomDepth=3`, already set in Config).
4. **Ability data:** `UAbilityLibrary` reads `convergence/data/abilities.json`, which is
   `<project>/../data/abilities.json`. You can override the path with `-AbilitiesJson=<path>` or the
   `AbilitiesJsonOverride` config key. For packaged builds, copy the file to `Content/Data/` and add
   that folder to *Additional Non-Asset Directories to Package*.

## Running the logic tests (no Unreal needed)

```
cd ue5/Tests
make run          # g++ -std=c++20 -Wall -Wextra -Wpedantic -Wshadow -Werror
```

The suite currently has 28 tests and 221 checks, and all of them pass. It covers:
- the katana frame-data table against the spec;
- phases and multi-hit frames;
- hitstun floor and juggle decay;
- Just Block windows;
- buffer windows and lock-relative directions;
- cancel priority, frame gates, step cost and spam doubling, and the enemy-step cooldown;
- string routing for Light1–4, pause combos A and B, Stinger, Launcher and the air string;
- style formula, freshness ring, rank-up and reset, decay, hit taken, taunt cooldown and buffs;
- the damage formula and vow cap;
- clash resolution and the minigame;
- the awakening gauge and instability thresholds;
- the element matrix and customization rules.

## Design decisions where the spec was ambiguous

- **Frame numbering and timing**
  - Frames are 1-based. `attackCancelFrame` and `stepCancelFrame` are absolute frame numbers within the move.
  - The combat frame stops during hitstop, so buffered inputs do not expire while frozen.
- **Pause combos**
  - The 18–30 f wait is measured between light presses: after L2 it gives PauseA, after L3 it gives PauseB.
  - A gap longer than 30 f restarts the string at Light1.
- **Air string:** three AirLights, then AirFinisher. Air heavy is Helm Splitter, whose active frames are held until landing.
- **Juggle:** lift is multiplied by 0.94 for each air hit. After 40 air hits the target is forced to fall.
- **Style meter**
  - Hit taken at S or above: drop one rank and keep 40% of the fill fraction.
  - Decaying through 0 drops one rank, with the meter set to 50% (a placeholder).
  - Air factor: 1.0 on the ground, 1.3 when the target is airborne, 1.5 when both fighters are airborne.
  - The hits of a multi-hit move share the freshness value of their first hit.
- **Step cost:** stamina is spent first and reiatsu is the fallback. It doubles when 3 or more steps happened in the last 60 f.
- **Clash ring:** the ring closes every 30 f, and the last 4 frames of each cycle count as perfect.
- **Placeholder numbers:**
  - Hirenkyaku frames and invulnerability (12 f, invulnerable f1–3).
  - Sonído frames and invulnerability (5 f, invulnerable f1–3).
  - MoveStun and StyleBase for each move.
  - Helm Splitter damage.
  - Release-stage multipliers.
  - Element durations and burst damage.

## What is stubbed or incomplete

- **No content assets:** there are no meshes, montages, Niagara systems, input assets, maps or
  Blueprints. The code checks for null everywhere and does nothing when an asset is missing.
- **Not compiled under Unreal:** UE is not installed in this environment, so the engine-layer code
  is written to the 5.4 API but has not been compiled. The engine-free logic has been compiled and tested.
- **Combat:**
  - Wall bounce applies a knockback impulse but does not detect walls.
  - Normal block does not check direction.
  - Clash detection uses a heuristic: the defender is in its active frames and its target or lock is the attacker.
  - Draws in the clash minigame are settled by a coin flip.
  - AI-vs-AI clashes are settled by a coin flip.
  - There is no networking or replication; this is a single-player design.
- **Specials (B):** routed to `UAbilityExecutorComponent::TryActivateSelected`. The LB radial menu
  only broadcasts `OnRadialMenu`, so the UI is still to do. Assists only broadcast `OnAssistCalled`.
- **Ability executor:**
  - All 13 `gameplay.type` values are dispatched.
  - `status`, `passive` and per-ability summon or VFX assets are config-driven or no-ops.
  - Buffs and debuffs change `Power` and `Defense` for a set time.
  - The GameplayAbilities and GameplayTasks modules are linked but not used yet. The executor is
    meant to be wrapped in a `UGameplayAbility` later.
- **Hybrid instability:** it builds up and reaches Breakdown, which forces a revert and a vent. The
  burst and self-damage effects at Breakdown are left to listeners.
- **World elements:** surface damage from the element grid is non-lethal (it clamps at 0 HP) and
  uses `Heal(-dps)`. Spread propagates up to 3 cells.
- **Customization:**
  - Height scales only the mesh, not the capsule.
  - Body-type variants are chosen per body mesh.
  - There is no morph-target support.
  - The catalog loads parts synchronously; an async streaming version is still to do.
- **`data/abilities.json`:** this file did not exist in the repo when this was written. The loader
  uses the schema from `data/lib/helpers.py` and accepts `null` for numeric fields.
