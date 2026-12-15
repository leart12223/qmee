#pragma once

#include "CoreMinimal.h"
#include "GameplayTagContainer.h"
#include "Subsystems/WorldSubsystem.h"
#include "Logic/ElementMatrix.h"
#include "WorldElementSubsystem.generated.h"

class UNiagaraSystem;

UENUM(BlueprintType)
enum class ESurfaceState : uint8
{
	None, Wet, Frozen, Burning, Electrified, Mud, Toxic
};

UENUM(BlueprintType)
enum class EElementKind : uint8
{
	None, Water, Ice, Fire, Lightning, Earth, Poison
};

USTRUCT(BlueprintType)
struct FElementCell
{
	GENERATED_BODY()

	UPROPERTY(BlueprintReadOnly, Category = "Element") ESurfaceState State = ESurfaceState::None;
	UPROPERTY(BlueprintReadOnly, Category = "Element") float RemainingSeconds = 0.f;
	UPROPERTY(BlueprintReadOnly, Category = "Element") float GroundZ = 0.f;
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE_FourParams(FOnElementReaction, FIntPoint, Cell, ESurfaceState, NewState, uint8, ReactionFx, float, BurstDamage);

/**
 * World surface states on a 2 m grid (Wet / Frozen / Burning / Electrified / Mud / Toxic) with the
 * interaction matrix from Convergence::Logic::React. Occupants standing in a cell receive
 * per-state effects via QueryAt (movement / damage application lives in the character).
 */
UCLASS()
class CONVERGENCE_API UWorldElementSubsystem : public UTickableWorldSubsystem
{
	GENERATED_BODY()

public:
	virtual void Tick(float DeltaTime) override;
	virtual TStatId GetStatId() const override { RETURN_QUICK_DECLARE_CYCLE_STAT(UWorldElementSubsystem, STATGROUP_Tickables); }

	UFUNCTION(BlueprintPure, Category = "Element") static FIntPoint WorldToCell(const FVector& Location);
	UFUNCTION(BlueprintPure, Category = "Element") static FVector CellToWorld(FIntPoint Cell, float Z = 0.f);

	// Apply an element at a location; returns the resulting state of the centre cell.
	UFUNCTION(BlueprintCallable, Category = "Element")
	ESurfaceState ApplyElement(const FVector& Location, EElementKind Element, float RadiusCm = 0.f, AActor* Source = nullptr);

	// Tag form (Element.Fire, Element.Water, ...) used by moves and abilities.
	ESurfaceState ApplyElementAt(const FVector& Location, const FGameplayTag& ElementTag, AActor* Source = nullptr);

	UFUNCTION(BlueprintPure, Category = "Element") ESurfaceState QueryAt(const FVector& Location) const;
	UFUNCTION(BlueprintPure, Category = "Element") int32 NumActiveCells() const { return Cells.Num(); }

	static EElementKind ElementFromName(const FString& Name);

	// Ground speed multiplier for the state at a location (Frozen slides, Mud slows).
	UFUNCTION(BlueprintPure, Category = "Element") float GetMoveSpeedMultAt(const FVector& Location) const;
	// Damage per second for occupants (Burning / Electrified / Toxic).
	UFUNCTION(BlueprintPure, Category = "Element") float GetDamagePerSecondAt(const FVector& Location) const;

	UPROPERTY(BlueprintAssignable, Category = "Element") FOnElementReaction OnReaction;

	// Optional per-state looping VFX; spawned on state change (pooling left to Niagara).
	UPROPERTY(EditAnywhere, Category = "Element") TMap<ESurfaceState, TObjectPtr<UNiagaraSystem>> StateVfx;

	UPROPERTY(EditAnywhere, Category = "Element") bool bDebugDraw = false;

private:
	void ApplyToCell(FIntPoint Cell, Convergence::Logic::ElementKind Element, float Z, int32 SpreadDepth);
	void SetCell(FIntPoint Cell, Convergence::Logic::SurfaceState NewState, float Z);

	TMap<FIntPoint, FElementCell> Cells;
};
