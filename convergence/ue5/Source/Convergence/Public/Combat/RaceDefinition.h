#pragma once

#include "CoreMinimal.h"
#include "Combat/CombatTypes.h"
#include "Engine/DataAsset.h"
#include "GameplayTagContainer.h"
#include "RaceDefinition.generated.h"

class AActor;
class UMoveDataAsset;
class UNiagaraSystem;

USTRUCT(BlueprintType)
struct FMovementTechDef
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Movement") FName Name = TEXT("Shunpo");
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Movement") float DistanceCm = 750.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Movement", meta = (ClampMin = "1")) int32 Frames = 6;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Movement") int32 InvulnFirstFrame = 1;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Movement") int32 InvulnLastFrame = 4;
	// Hirenkyaku: keeps a slight hover and ignores gravity during the dash.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Movement") bool bGlide = false;
	// Sonido: leaves an after-image decoy that enemies may target.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Movement") bool bSpawnsDecoy = false;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Movement") TSubclassOf<AActor> DecoyClass;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Movement") float DecoyLifetimeSeconds = 1.5f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Movement") TObjectPtr<UNiagaraSystem> Vfx = nullptr;

	bool IsInvulnerable(int32 Frame) const { return InvulnFirstFrame > 0 && Frame >= InvulnFirstFrame && Frame <= InvulnLastFrame; }
};

// One rung of a release ladder (Shikai -> Bankai; Letzt Stil -> Vollstandig; Resurreccion -> Segunda Etapa).
USTRUCT(BlueprintType)
struct FReleaseStage
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release") FName StageId;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release") FText DisplayName;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release") FGameplayTag StageTag;
	// Awakening % required to enter this stage (consumed on entry).
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release", meta = (ClampMin = "0", ClampMax = "100")) float AwakeningCost = 50.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release") float DamageMult = 1.25f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release") float SpeedMult = 1.1f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release") float DefenseMult = 1.1f;
	// Race resource drained per second while the stage is held; at 0 the stage reverts.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release") float ResourceDrainPerSecond = 4.f;
	// Frames of the transformation cinematic (character is invulnerable, state = Release).
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release") int32 TransformFrames = 45;
	// Optional moveset overrides active during this stage (keyed by move id).
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release") TMap<FName, TObjectPtr<UMoveDataAsset>> MoveOverrides;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release") TObjectPtr<UNiagaraSystem> TransformVfx = nullptr;
};

UCLASS(BlueprintType)
class CONVERGENCE_API URaceDefinition : public UPrimaryDataAsset
{
	GENERATED_BODY()

public:
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Race") EConvergenceRace Race = EConvergenceRace::SoulReaper;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Race") FText DisplayName;
	// "Reiatsu", "Reishi", "Hunger".
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Resource") FName ResourceName = TEXT("Reiatsu");
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Resource") float ResourceMax = 100.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Resource") float ResourceRegenPerSecond = 5.f;
	// Hollow "Hunger" fills from dealing damage instead of regenerating.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Resource") float ResourcePerDamageDealt = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Resource") float StaminaMax = 100.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Resource") float StaminaRegenPerSecond = 30.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Movement") FMovementTechDef MovementTech;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release") TArray<FReleaseStage> ReleaseLadder;

	// Default moveset (keyed by move id: Light1..Light4, PauseA, PauseB, Heavy, Stinger, Launcher,
	// AirLight, AirFinisher, HelmSplitter).
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Moves") TMap<FName, TObjectPtr<UMoveDataAsset>> BaseMoves;

	// Fills MovementTech + ReleaseLadder names with the spec defaults for Race.
	UFUNCTION(CallInEditor, Category = "Race")
	void ApplySpecDefaults();

	virtual FPrimaryAssetId GetPrimaryAssetId() const override
	{
		return FPrimaryAssetId(TEXT("RaceDefinition"), GetFName());
	}
};
