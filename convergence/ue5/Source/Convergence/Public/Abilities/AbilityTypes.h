#pragma once

#include "CoreMinimal.h"
#include "AbilityTypes.generated.h"

UENUM(BlueprintType)
enum class EAbilityGameplayType : uint8
{
	Unknown, Projectile, Beam, Melee, Aoe, Buff, Debuff, Bind, Movement, Heal, Summon, Barrier, Transform, Passive
};

USTRUCT(BlueprintType)
struct FAbilityCost
{
	GENERATED_BODY()
	// "reiatsu", "reishi", "hunger", "stamina", "none"
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FName Resource = TEXT("none");
	UPROPERTY(BlueprintReadOnly, Category = "Ability") float Amount = 0.f;
};

// gameplay{} block. Distances in the JSON are metres; *Cm helpers convert.
USTRUCT(BlueprintType)
struct FAbilityGameplay
{
	GENERATED_BODY()
	UPROPERTY(BlueprintReadOnly, Category = "Ability") EAbilityGameplayType Type = EAbilityGameplayType::Unknown;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FName TypeName;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") float Damage = 0.f;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") float Speed = 0.f;     // m/s
	UPROPERTY(BlueprintReadOnly, Category = "Ability") float Range = 0.f;     // m
	UPROPERTY(BlueprintReadOnly, Category = "Ability") float Radius = 0.f;    // m
	UPROPERTY(BlueprintReadOnly, Category = "Ability") float Duration = 0.f;  // s
	UPROPERTY(BlueprintReadOnly, Category = "Ability") int32 Hits = 1;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FName Element = TEXT("spirit");
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FName Status = TEXT("none");
	UPROPERTY(BlueprintReadOnly, Category = "Ability") float CastTime = 0.f;  // s

	float RangeCm() const { return Range * 100.f; }
	float RadiusCm() const { return Radius * 100.f; }
	float SpeedCm() const { return Speed * 100.f; }
};

USTRUCT(BlueprintType)
struct FAbilityVfx
{
	GENERATED_BODY()
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FLinearColor Color = FLinearColor::White;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FLinearColor Color2 = FLinearColor::White;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FName Shape = TEXT("orb");
};

USTRUCT(BlueprintType)
struct FAbilityDef
{
	GENERATED_BODY()
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FName Id;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FText Name;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FName Race;   // soul_reaper / quincy / hollow / shared
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FName Tree;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FAbilityCost Cost;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") float Cooldown = 0.f;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FAbilityGameplay Gameplay;
	UPROPERTY(BlueprintReadOnly, Category = "Ability") FAbilityVfx Vfx;
};

UENUM(BlueprintType)
enum class EAbilityActivationResult : uint8
{
	Activated, Casting, UnknownAbility, OnCooldown, NotEnoughResource, Busy, Passive
};
