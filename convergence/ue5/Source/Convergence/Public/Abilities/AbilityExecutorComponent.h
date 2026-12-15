#pragma once

#include "CoreMinimal.h"
#include "Abilities/AbilityTypes.h"
#include "Components/ActorComponent.h"
#include "AbilityExecutorComponent.generated.h"

class AAbilityProjectile;
class UNiagaraSystem;

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnAbilityExecuted, FName, AbilityId, EAbilityGameplayType, Type);

/**
 * Generic executor for abilities.json entries: checks cost / cooldown, waits castTime, then
 * dispatches on gameplay.type (projectile, beam, melee, aoe, buff, debuff, bind, movement, heal,
 * summon, barrier, transform, passive).
 */
UCLASS(ClassGroup = (Convergence), meta = (BlueprintSpawnableComponent))
class CONVERGENCE_API UAbilityExecutorComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UAbilityExecutorComponent();

	// Abilities bound to Special (B) and the LB radial menu (8 slots).
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Abilities") TArray<FName> EquippedAbilities;
	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Abilities") int32 SelectedSlot = 0;

	UPROPERTY(EditAnywhere, Category = "Abilities") TSubclassOf<AAbilityProjectile> ProjectileClass;
	// Summon actor per ability id (fallback: DefaultSummonClass).
	UPROPERTY(EditAnywhere, Category = "Abilities") TMap<FName, TSubclassOf<AActor>> SummonClasses;
	UPROPERTY(EditAnywhere, Category = "Abilities") TSubclassOf<AActor> DefaultSummonClass;
	// VFX per vfx.shape ("orb", "slash", "beam", "ring", ...). Colour params "Color"/"Color2".
	UPROPERTY(EditAnywhere, Category = "Abilities") TMap<FName, TObjectPtr<UNiagaraSystem>> ShapeVfx;

	UFUNCTION(BlueprintCallable, Category = "Abilities") EAbilityActivationResult TryActivate(FName AbilityId, AActor* Target);
	UFUNCTION(BlueprintCallable, Category = "Abilities") EAbilityActivationResult TryActivateSelected(AActor* Target);
	UFUNCTION(BlueprintCallable, Category = "Abilities") void CycleSelected(int32 Delta);
	UFUNCTION(BlueprintPure, Category = "Abilities") float GetCooldownRemaining(FName AbilityId) const;
	UFUNCTION(BlueprintPure, Category = "Abilities") bool IsCasting() const { return PendingCast.IsSet(); }

	// Executes immediately with no cost / cooldown checks (cheats, scripted sequences).
	void Execute(const FAbilityDef& Def, AActor* Target);

	// Shared damage path for every ability type (uses the Logic damage model and the target's
	// UCombatComponent so Just Block / invulnerability rules still apply).
	static void DealAbilityDamage(AActor* Caster, AActor* Victim, const FAbilityDef& Def, float Damage, const FVector& Where);

	UPROPERTY(BlueprintAssignable, Category = "Abilities") FOnAbilityExecuted OnExecuted;

protected:
	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

private:
	bool PayCost(const FAbilityDef& Def, bool bCommit) const;
	float ScaledDamage(const FAbilityDef& Def) const;
	void SpawnVfx(const FAbilityDef& Def, const FVector& Where, const FRotator& Rot) const;
	void ApplyElement(const FAbilityDef& Def, const FVector& Where, float RadiusCm) const;
	void DamageSphere(const FAbilityDef& Def, const FVector& Centre, float RadiusCm, int32 MaxTargets = 0);

	void DoProjectile(const FAbilityDef& Def, AActor* Target);
	void DoBeam(const FAbilityDef& Def, AActor* Target);
	void DoMelee(const FAbilityDef& Def);
	void DoAoe(const FAbilityDef& Def, AActor* Target);
	void DoStatModifier(const FAbilityDef& Def, AActor* Target, bool bBuff);
	void DoBind(const FAbilityDef& Def, AActor* Target);
	void DoMovement(const FAbilityDef& Def, AActor* Target);
	void DoHeal(const FAbilityDef& Def);
	void DoSummon(const FAbilityDef& Def);
	void DoBarrier(const FAbilityDef& Def);
	void DoTransform(const FAbilityDef& Def);

	FVector AimDirection(AActor* Target) const;

	struct FPendingCast
	{
		FAbilityDef Def;
		TWeakObjectPtr<AActor> Target;
		float Remaining = 0.f;
	};
	TOptional<FPendingCast> PendingCast;

	struct FTimedModifier
	{
		TWeakObjectPtr<AActor> Actor;
		float PowerDelta = 0.f;
		float DefenseDelta = 0.f;
		float Remaining = 0.f;
	};
	TArray<FTimedModifier> Modifiers;

	TMap<FName, double> CooldownEnds; // world time seconds
};
