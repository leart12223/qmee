#pragma once

#include "CoreMinimal.h"
#include "Abilities/AbilityTypes.h"
#include "GameFramework/Actor.h"
#include "AbilityProjectile.generated.h"

class UNiagaraComponent;
class UProjectileMovementComponent;
class USphereComponent;

// Generic data-driven projectile spawned by UAbilityExecutorComponent for gameplay.type == "projectile".
UCLASS()
class CONVERGENCE_API AAbilityProjectile : public AActor
{
	GENERATED_BODY()

public:
	AAbilityProjectile();

	void InitFromAbility(const FAbilityDef& Def, float InDamage, AActor* InCaster);

	UPROPERTY(VisibleAnywhere, Category = "Projectile") TObjectPtr<USphereComponent> Collision;
	UPROPERTY(VisibleAnywhere, Category = "Projectile") TObjectPtr<UProjectileMovementComponent> Movement;
	UPROPERTY(VisibleAnywhere, Category = "Projectile") TObjectPtr<UNiagaraComponent> Vfx;

protected:
	UFUNCTION()
	void OnOverlap(UPrimitiveComponent* OverlappedComp, AActor* OtherActor, UPrimitiveComponent* OtherComp, int32 OtherBodyIndex, bool bFromSweep, const FHitResult& SweepResult);

private:
	FAbilityDef Ability;
	float Damage = 0.f;
	int32 HitsRemaining = 1;
	TWeakObjectPtr<AActor> Caster;
	TSet<TWeakObjectPtr<AActor>> AlreadyHit;
};
