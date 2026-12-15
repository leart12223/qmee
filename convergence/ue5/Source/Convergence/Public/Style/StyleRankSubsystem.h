#pragma once

#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"
#include "Logic/StyleRank.h"
#include "StyleRankSubsystem.generated.h"

UENUM(BlueprintType)
enum class EStyleRank : uint8
{
	D, C, B, A, S, SS, SSS
};

UENUM(BlueprintType)
enum class EStyleEvent : uint8
{
	JustBlock, JustBlockCounter, EnemyStep, PerfectDodge, Kill, AirKill, Taunt, ClashWon, EnvironmentKill
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnStyleRankChanged, EStyleRank, OldRank, EStyleRank, NewRank);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnStyleGained, float, SP, FName, Source);

// Single-player style meter for the local player. Advances at a fixed 60 Hz independent of
// render rate (accumulator), so decay matches the frame-data model.
UCLASS()
class CONVERGENCE_API UStyleRankSubsystem : public UTickableWorldSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;
	virtual void Tick(float DeltaTime) override;
	virtual TStatId GetStatId() const override { RETURN_QUICK_DECLARE_CYCLE_STAT(UStyleRankSubsystem, STATGROUP_Tickables); }
	virtual bool DoesSupportWorldType(const EWorldType::Type WorldType) const override
	{
		return WorldType == EWorldType::Game || WorldType == EWorldType::PIE;
	}

	// Hit landed by the player. AirLevel: 0 ground, 1 target airborne, 2 both airborne.
	UFUNCTION(BlueprintCallable, Category = "Style")
	float ReportHit(FName MoveId, float BaseSP, int32 AirLevel, int32 TargetsHit, int32 HitIndexInMove, bool bFirstAfterSwitchOrStep);

	UFUNCTION(BlueprintCallable, Category = "Style")
	float ReportEvent(EStyleEvent Event);

	UFUNCTION(BlueprintCallable, Category = "Style")
	void ReportHitTaken();

	UFUNCTION(BlueprintPure, Category = "Style") EStyleRank GetRank() const { return static_cast<EStyleRank>(Meter.Rank()); }
	UFUNCTION(BlueprintPure, Category = "Style") float GetMeter() const { return Meter.Meter(); }
	UFUNCTION(BlueprintPure, Category = "Style") float GetMeterNormalized() const { return Meter.Normalized(); }
	UFUNCTION(BlueprintPure, Category = "Style") float GetDamageMult() const { return Meter.Buff().DamageMult; }
	UFUNCTION(BlueprintPure, Category = "Style") float GetRegenMult() const { return Meter.Buff().RegenMult; }
	UFUNCTION(BlueprintPure, Category = "Style") float GetArcsBonus() const { return Meter.Buff().ArcsBonus; }

	UPROPERTY(BlueprintAssignable, Category = "Style") FOnStyleRankChanged OnRankChanged;
	UPROPERTY(BlueprintAssignable, Category = "Style") FOnStyleGained OnStyleGained;

	int64 GetFrame() const { return Frame; }

private:
	Convergence::Logic::StyleRankMeter Meter;
	double Accumulator = 0.0;
	int64 Frame = 0;
};
