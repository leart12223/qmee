#pragma once

#include "CoreMinimal.h"
#include "Combat/CombatTypes.h"
#include "CharacterCustomizationTypes.generated.h"

// ---------------------------------------------------------------------------------------
// Appearance
// ---------------------------------------------------------------------------------------

UENUM(BlueprintType)
enum class EBodyType : uint8 { Slim, Average, Athletic, Heavy, Towering };

// Colour channels; each maps to a material-slot name prefix (see UCustomizationComponent).
UENUM(BlueprintType)
enum class EColorChannel : uint8
{
	Skin, Hair, Eye, ClothPrimary, ClothSecondary, ClothAccent, Glow
};

// Single-mesh part slots. Accessories are a separate list.
UENUM(BlueprintType)
enum class EPartSlot : uint8
{
	Hair, Outfit, Mask, Weapon, Offhand, Sheath
};

// ---------------------------------------------------------------------------------------
// Power build — Soul Reaper
// ---------------------------------------------------------------------------------------

UENUM(BlueprintType)
enum class EZanpakutoShape : uint8 { Katana, Nodachi, Wakizashi, TwinBlades, Cleaver, Scythe, Spear, Chain, Fan, Gauntlet };

UENUM(BlueprintType)
enum class ESpiritType : uint8 { Beast, Warrior, Elder, Child, Serpent, Avian, Phantom, Construct };

UENUM(BlueprintType)
enum class EElementAffinity : uint8 { None, Fire, Ice, Lightning, Water, Earth, Wind, Poison, Light, Shadow };

// Archetype of the first and second release; drives which ability tree the build unlocks.
UENUM(BlueprintType)
enum class EReleaseArchetype : uint8 { Melee, Kido, Elemental, Illusion, Binding, Summoner, Support, Ranged };

// ---------------------------------------------------------------------------------------
// Power build — Quincy
// ---------------------------------------------------------------------------------------

UENUM(BlueprintType)
enum class EQuincyWeaponForm : uint8 { Bow, Crossbow, Saber, Shield, Whip, Cannon, Daggers };

UENUM(BlueprintType)
enum class EVollstandigStyle : uint8 { Seraphic, Sovereign, Arbiter, Tempest, Bastion };

// ---------------------------------------------------------------------------------------
// Power build — Hollow / Arrancar
// ---------------------------------------------------------------------------------------

UENUM(BlueprintType)
enum class EHollowMaskStyle : uint8 { Skull, Horned, Beaked, Fanged, Visor, Shattered, Crowned };

UENUM(BlueprintType)
enum class EHollowBodyForm : uint8 { Humanoid, Bestial, Serpentine, Winged, Arachnid, Colossus };

UENUM(BlueprintType)
enum class EResurreccionArchetype : uint8 { Predator, Armored, Swarm, Elemental, Trickster, Titan };

// Thematic "aspect" that flavours a Hollow's abilities (original list for this project).
UENUM(BlueprintType)
enum class EAspectOfDeath : uint8 { Decay, Hunger, Silence, Ruin, Fear, Oblivion, Sorrow, Pride, Wrath, Void };

// ---------------------------------------------------------------------------------------

USTRUCT(BlueprintType)
struct FSoulReaperBuild
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Soul Reaper") FString ZanpakutoName;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Soul Reaper") EZanpakutoShape Shape = EZanpakutoShape::Katana;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Soul Reaper") ESpiritType SpiritType = ESpiritType::Warrior;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Soul Reaper") EElementAffinity Element = EElementAffinity::None;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Soul Reaper") EReleaseArchetype ShikaiArchetype = EReleaseArchetype::Melee;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Soul Reaper") EReleaseArchetype BankaiArchetype = EReleaseArchetype::Elemental;
};

USTRUCT(BlueprintType)
struct FQuincyBuild
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quincy") EQuincyWeaponForm WeaponForm = EQuincyWeaponForm::Bow;
	// Single letter A..Z.
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quincy") FString SchriftLetter = TEXT("A");
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quincy") EVollstandigStyle VollstandigStyle = EVollstandigStyle::Seraphic;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Quincy") EElementAffinity Element = EElementAffinity::Light;
};

USTRUCT(BlueprintType)
struct FHollowBuild
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Hollow") EHollowMaskStyle MaskStyle = EHollowMaskStyle::Skull;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Hollow") EHollowBodyForm BodyForm = EHollowBodyForm::Humanoid;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Hollow") EResurreccionArchetype ResurreccionArchetype = EResurreccionArchetype::Predator;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Hollow") EAspectOfDeath Aspect = EAspectOfDeath::Hunger;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Hollow") EElementAffinity Element = EElementAffinity::Shadow;
};

USTRUCT(BlueprintType)
struct FPowerBuild
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Power") FSoulReaperBuild SoulReaper;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Power") FQuincyBuild Quincy;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Power") FHollowBuild Hollow;
	// Hybrid unlock: a second race block is active (accrues Hybrid Instability).
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Power") bool bHybrid = false;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Power", meta = (EditCondition = "bHybrid")) EConvergenceRace HybridSecondary = EConvergenceRace::Hollow;
};

// The full persisted description of a player character.
USTRUCT(BlueprintType)
struct FCharacterCustomization
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Identity") FString CharacterName = TEXT("Nameless");
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Identity") EConvergenceRace Race = EConvergenceRace::SoulReaper;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Body") EBodyType BodyType = EBodyType::Average;
	// Uniform height scale, clamped to [0.85, 1.15].
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Body", meta = (ClampMin = "0.85", ClampMax = "1.15")) float Height = 1.f;

	// sRGB colours authored in the UI; converted to linear for materials.
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Colors") TMap<EColorChannel, FColor> Colors;

	// Part ids resolved through UCustomizationCatalog (NAME_None = empty slot).
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Parts") TMap<EPartSlot, FName> Parts;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Parts") TArray<FName> Accessories;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Power") FPowerBuild Power;

	FCharacterCustomization()
	{
		Colors.Add(EColorChannel::Skin, FColor(224, 190, 160));
		Colors.Add(EColorChannel::Hair, FColor(30, 30, 36));
		Colors.Add(EColorChannel::Eye, FColor(90, 70, 50));
		Colors.Add(EColorChannel::ClothPrimary, FColor(20, 20, 24));
		Colors.Add(EColorChannel::ClothSecondary, FColor(235, 235, 235));
		Colors.Add(EColorChannel::ClothAccent, FColor(150, 20, 30));
		Colors.Add(EColorChannel::Glow, FColor(80, 160, 255));
	}

	FLinearColor GetLinearColor(EColorChannel Channel) const;
};
