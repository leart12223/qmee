#pragma once

#include "CoreMinimal.h"
#include "GameplayTagContainer.h"
#include "CombatTypes.generated.h"

class AActor;

UENUM(BlueprintType)
enum class ECombatState : uint8
{
	Neutral,
	Startup,
	Active,
	Recovery,
	Airborne,
	Dash,
	Guard,
	JustBlock,
	HitStun,
	Launched,
	Clash,
	Release,
	Downed
};

UENUM(BlueprintType)
enum class EConvergenceRace : uint8
{
	SoulReaper UMETA(DisplayName = "Soul Reaper"),
	Quincy,
	Hollow     UMETA(DisplayName = "Hollow / Arrancar")
};

// Mirrors Convergence::Logic::InputButton (static_asserted in CombatComponent.cpp).
UENUM(BlueprintType)
enum class EConvergenceButton : uint8
{
	Light, Heavy, Special, Jump, Movement, Guard, Lock, Radial,
	FormLeft, FormRight, AssistUp, AssistDown, Release, Taunt
};

UENUM(BlueprintType, meta = (Bitflags, UseEnumValuesAsMaskValuesInEditor = "true"))
enum class EMoveFlags : uint8
{
	None       = 0       UMETA(Hidden),
	Heavy      = 1 << 0,
	Launcher   = 1 << 1,
	MultiHit   = 1 << 2,
	WallBounce = 1 << 3,
	OTG        = 1 << 4,
	Wave       = 1 << 5,
	UntilLand  = 1 << 6,
	Travel     = 1 << 7,
};
ENUM_CLASS_FLAGS(EMoveFlags);

UENUM(BlueprintType)
enum class EClashClass : uint8
{
	Light   = 1,
	Heavy   = 2,
	Special = 3
};

// A capsule hitbox defined by two sockets on the owner's weapon / body mesh.
USTRUCT(BlueprintType)
struct FSocketCapsuleHitbox
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Hitbox")
	FName StartSocket = TEXT("blade_base");

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Hitbox")
	FName EndSocket = TEXT("blade_tip");

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Hitbox", meta = (ClampMin = "1"))
	float RadiusCm = 18.f;

	// Optional: use the weapon slot mesh instead of the body mesh.
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Hitbox")
	bool bUseWeaponMesh = true;
};

// Payload sent from attacker to defender when a hitbox connects.
USTRUCT(BlueprintType)
struct FCombatHitPayload
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly, Category = "Hit") TWeakObjectPtr<AActor> Instigator;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") FName MoveId;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") float Damage = 0.f;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") int32 Hitstop = 0;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") int32 MoveStun = 0;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") int32 AttackerComboHits = 0;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") int32 ClashWeight = 1;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") float LaunchHeightCm = 0.f;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") uint8 Flags = 0;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") FVector HitLocation = FVector::ZeroVector;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") FVector HitDirection = FVector::ForwardVector;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") FGameplayTag Element;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") bool bCrit = false;
	UPROPERTY(BlueprintReadOnly, Category = "Hit") bool bCounter = false;

	bool HasFlag(EMoveFlags F) const { return (Flags & static_cast<uint8>(F)) != 0; }
};

UENUM(BlueprintType)
enum class EHitResponse : uint8
{
	Hit,
	Blocked,
	JustBlocked,
	Invulnerable,
	Clash
};
