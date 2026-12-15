#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Combat/RaceDefinition.h"
#include "Logic/AwakeningGauge.h"
#include "Logic/Instability.h"
#include "ReleaseComponent.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnReleaseStageChanged, int32, OldStage, int32, NewStage);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnInstabilityLevelChanged, int32, NewLevel);

// Owns the race resource, the awakening gauge, the release ladder and (for hybrids) the
// Hybrid Instability meter. Stage -1 = base form.
UCLASS(ClassGroup = (Convergence), meta = (BlueprintSpawnableComponent))
class CONVERGENCE_API UReleaseComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UReleaseComponent();

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release")
	TObjectPtr<URaceDefinition> Race = nullptr;

	// Hybrid builds (e.g. Soul Reaper with a hollow block) accrue instability while released.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release")
	bool bIsHybrid = false;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release")
	float InstabilityPerSecondReleased = 2.5f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Release")
	float InstabilityDecayPerSecond = 4.f;

	UPROPERTY(BlueprintAssignable, Category = "Release") FOnReleaseStageChanged OnStageChanged;
	UPROPERTY(BlueprintAssignable, Category = "Release") FOnInstabilityLevelChanged OnInstabilityLevelChanged;

	// Called by UCombatComponent once per 60 Hz frame.
	void StepFrame();

	UFUNCTION(BlueprintCallable, Category = "Release") bool TryAdvanceStage();
	UFUNCTION(BlueprintCallable, Category = "Release") void RevertToBase();

	UFUNCTION(BlueprintPure, Category = "Release") int32 GetStageIndex() const { return StageIndex; }
	UFUNCTION(BlueprintPure, Category = "Release") float GetFormDamageMult() const;
	UFUNCTION(BlueprintPure, Category = "Release") float GetFormDefenseMult() const;
	UFUNCTION(BlueprintPure, Category = "Release") float GetAwakeningPercent() const { return Awakening.Percent(); }
	UFUNCTION(BlueprintPure, Category = "Release") float GetResource() const { return Resource; }
	UFUNCTION(BlueprintPure, Category = "Release") float GetInstability() const { return HybridInstability.Get(); }
	UFUNCTION(BlueprintPure, Category = "Release") int32 GetInstabilityLevel() const { return static_cast<int32>(HybridInstability.Level()); }
	UFUNCTION(BlueprintPure, Category = "Release") bool IsTransforming() const { return TransformFramesLeft > 0; }

	const FReleaseStage* GetCurrentStage() const;
	UMoveDataAsset* FindMoveOverride(FName MoveId) const;

	bool SpendResource(float Amount);
	void AddResource(float Amount);

	// Awakening / resource feeds.
	void NotifyDamageDealt(float Damage);
	void NotifyDamageTaken(float Damage, float MaxHealth);
	void NotifyJustBlock() { Awakening.OnJustBlock(); }
	void NotifyTaunt() { Awakening.OnTaunt(); }

	// Regen multiplier from the style rank buff (B+ regen 1.15 .. SSS 2.0).
	void SetRegenMultiplier(float Mult) { RegenMult = Mult; }

protected:
	virtual void BeginPlay() override;

private:
	void SetStage(int32 NewStage);

	Convergence::Logic::AwakeningGauge Awakening;
	Convergence::Logic::Instability HybridInstability;

	int32 StageIndex = -1;
	int32 TransformFramesLeft = 0;
	float Resource = 0.f;
	float RegenMult = 1.f;
};
