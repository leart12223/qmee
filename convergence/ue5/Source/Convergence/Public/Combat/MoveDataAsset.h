#pragma once

#include "CoreMinimal.h"
#include "Combat/CombatTypes.h"
#include "Engine/DataAsset.h"
#include "Engine/DataTable.h"
#include "Logic/FrameData.h"

#include <string>
#include "MoveDataAsset.generated.h"

class UAnimMontage;
class UNiagaraSystem;

// Frame data for one move. Usable both as a DataTable row (bulk tuning in CSV) and
// embedded in a UMoveDataAsset (per-move asset with montage / VFX references).
USTRUCT(BlueprintType)
struct FMoveFrameRow : public FTableRowBase
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Frames", meta = (ClampMin = "1")) int32 Startup = 5;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Frames", meta = (ClampMin = "1")) int32 Active = 3;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Frames", meta = (ClampMin = "0")) int32 Recovery = 14;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Frames") int32 AttackCancelFrame = 10;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Frames") int32 StepCancelFrame = 9;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Damage", meta = (ClampMin = "1")) int32 Hits = 1;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Damage") int32 Damage = 42;     // per hit
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Damage") int32 Hitstop = 3;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Damage") int32 MoveStun = 20;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Style")  int32 StyleBase = 10;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Clash")  EClashClass ClashWeight = EClashClass::Light;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Motion") float LaunchHeightCm = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Motion") float TravelCm = 0.f;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Flags", meta = (Bitmask, BitmaskEnum = "/Script/Convergence.EMoveFlags")) uint8 Flags = 0;

	bool HasFlag(EMoveFlags F) const { return (Flags & static_cast<uint8>(F)) != 0; }

	// Converts to the engine-free struct used by CancelResolver & co. Id must outlive the result.
	Convergence::Logic::MoveFrameData ToLogic() const;

	static FMoveFrameRow FromLogic(const Convergence::Logic::MoveFrameData& In);
};

UCLASS(BlueprintType)
class CONVERGENCE_API UMoveDataAsset : public UPrimaryDataAsset
{
	GENERATED_BODY()

public:
	// Stable id ("Light1", "Stinger", ...). Used for style freshness and combo routing.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Move")
	FName MoveId;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Move")
	FText DisplayName;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Move", meta = (ShowOnlyInnerProperties))
	FMoveFrameRow Frames;

	// Optional override: pull frames from a DataTable row instead of the inline struct.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Move", meta = (RowType = "/Script/Convergence.MoveFrameRow"))
	FDataTableRowHandle FrameRowOverride;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Hitboxes")
	TArray<FSocketCapsuleHitbox> Hitboxes;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Presentation")
	TObjectPtr<UAnimMontage> Montage = nullptr;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Presentation")
	TObjectPtr<UNiagaraSystem> HitVfx = nullptr;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Presentation")
	TObjectPtr<UNiagaraSystem> TrailVfx = nullptr;

	// Element tag applied on hit (feeds UWorldElementSubsystem), e.g. Element.Fire.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Gameplay")
	FGameplayTag ElementTag;

	UFUNCTION(BlueprintPure, Category = "Move")
	FMoveFrameRow GetFrames() const;

	// Cached engine-free view (Id points into MoveIdAnsi).
	const Convergence::Logic::MoveFrameData& GetLogic() const;

	virtual FPrimaryAssetId GetPrimaryAssetId() const override
	{
		return FPrimaryAssetId(TEXT("MoveData"), GetFName());
	}

#if WITH_EDITOR
	virtual void PostEditChangeProperty(FPropertyChangedEvent& PropertyChangedEvent) override;
#endif

private:
	mutable bool bLogicCached = false;
	mutable Convergence::Logic::MoveFrameData CachedLogic;
	mutable std::string MoveIdAnsi;
};
