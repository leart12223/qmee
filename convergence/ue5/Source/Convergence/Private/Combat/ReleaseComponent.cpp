#include "Combat/ReleaseComponent.h"

#include "Convergence.h"
#include "NiagaraFunctionLibrary.h"

UReleaseComponent::UReleaseComponent()
{
	PrimaryComponentTick.bCanEverTick = false; // driven by UCombatComponent's fixed step
}

void UReleaseComponent::BeginPlay()
{
	Super::BeginPlay();
	Resource = Race ? (Race->ResourceRegenPerSecond > 0.f ? Race->ResourceMax : 0.f) : 100.f;
}

const FReleaseStage* UReleaseComponent::GetCurrentStage() const
{
	if (!Race || !Race->ReleaseLadder.IsValidIndex(StageIndex)) return nullptr;
	return &Race->ReleaseLadder[StageIndex];
}

UMoveDataAsset* UReleaseComponent::FindMoveOverride(FName MoveId) const
{
	if (const FReleaseStage* Stage = GetCurrentStage())
	{
		if (const TObjectPtr<UMoveDataAsset>* Found = Stage->MoveOverrides.Find(MoveId))
		{
			return Found->Get();
		}
	}
	return nullptr;
}

float UReleaseComponent::GetFormDamageMult() const
{
	const FReleaseStage* Stage = GetCurrentStage();
	float Mult = Stage ? Stage->DamageMult : 1.f;
	if (bIsHybrid)
	{
		Mult *= Convergence::Logic::Instability::DamageBonus(HybridInstability.Level());
	}
	return Mult;
}

float UReleaseComponent::GetFormDefenseMult() const
{
	const FReleaseStage* Stage = GetCurrentStage();
	return Stage ? Stage->DefenseMult : 1.f;
}

bool UReleaseComponent::TryAdvanceStage()
{
	if (!Race || TransformFramesLeft > 0) return false;
	const int32 Next = StageIndex + 1;
	if (!Race->ReleaseLadder.IsValidIndex(Next)) return false;
	const FReleaseStage& Stage = Race->ReleaseLadder[Next];
	if (!Awakening.TryConsume(Stage.AwakeningCost)) return false;

	TransformFramesLeft = Stage.TransformFrames;
	if (Stage.TransformVfx && GetOwner())
	{
		UNiagaraFunctionLibrary::SpawnSystemAttached(Stage.TransformVfx, GetOwner()->GetRootComponent(), NAME_None,
			FVector::ZeroVector, FRotator::ZeroRotator, EAttachLocation::SnapToTarget, true);
	}
	SetStage(Next);
	return true;
}

void UReleaseComponent::RevertToBase()
{
	SetStage(-1);
}

void UReleaseComponent::SetStage(int32 NewStage)
{
	if (NewStage == StageIndex) return;
	const int32 Old = StageIndex;
	StageIndex = NewStage;
	UE_LOG(LogConvergence, Verbose, TEXT("%s release stage %d -> %d"), *GetNameSafe(GetOwner()), Old, NewStage);
	OnStageChanged.Broadcast(Old, NewStage);
}

bool UReleaseComponent::SpendResource(float Amount)
{
	if (Resource + KINDA_SMALL_NUMBER < Amount) return false;
	Resource = FMath::Max(0.f, Resource - Amount);
	return true;
}

void UReleaseComponent::AddResource(float Amount)
{
	const float Max = Race ? Race->ResourceMax : 100.f;
	Resource = FMath::Clamp(Resource + Amount, 0.f, Max);
}

void UReleaseComponent::NotifyDamageDealt(float Damage)
{
	Awakening.OnDamageDealt(Damage);
	if (Race && Race->ResourcePerDamageDealt > 0.f)
	{
		AddResource(Damage * Race->ResourcePerDamageDealt);
	}
}

void UReleaseComponent::NotifyDamageTaken(float Damage, float MaxHealth)
{
	if (MaxHealth > 0.f)
	{
		Awakening.OnHpLost(Damage / MaxHealth);
	}
}

void UReleaseComponent::StepFrame()
{
	constexpr float Dt = 1.f / 60.f;

	if (TransformFramesLeft > 0)
	{
		--TransformFramesLeft;
	}

	if (Race)
	{
		AddResource(Race->ResourceRegenPerSecond * RegenMult * Dt);
	}

	if (const FReleaseStage* Stage = GetCurrentStage())
	{
		if (!SpendResource(Stage->ResourceDrainPerSecond * Dt))
		{
			RevertToBase();
		}
	}

	if (bIsHybrid)
	{
		const bool bChanged = StageIndex >= 0
			? HybridInstability.Add(InstabilityPerSecondReleased * Dt)
			: HybridInstability.Decay(InstabilityDecayPerSecond);
		if (bChanged)
		{
			OnInstabilityLevelChanged.Broadcast(static_cast<int32>(HybridInstability.Level()));
		}
		if (HybridInstability.Level() == Convergence::Logic::InstabilityLevel::Breakdown)
		{
			// Breakdown: forced revert + vent. Gameplay burst / self-damage handled by listeners.
			RevertToBase();
			HybridInstability.Vent();
			OnInstabilityLevelChanged.Broadcast(static_cast<int32>(HybridInstability.Level()));
		}
	}
}
