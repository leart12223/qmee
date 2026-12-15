#include "Abilities/AbilityProjectile.h"

#include "Abilities/AbilityExecutorComponent.h"
#include "Components/SphereComponent.h"
#include "GameFramework/ProjectileMovementComponent.h"
#include "NiagaraComponent.h"

AAbilityProjectile::AAbilityProjectile()
{
	Collision = CreateDefaultSubobject<USphereComponent>(TEXT("Collision"));
	Collision->InitSphereRadius(30.f);
	Collision->SetCollisionProfileName(TEXT("OverlapAllDynamic"));
	RootComponent = Collision;

	Movement = CreateDefaultSubobject<UProjectileMovementComponent>(TEXT("Movement"));
	Movement->ProjectileGravityScale = 0.f;
	Movement->bRotationFollowsVelocity = true;

	Vfx = CreateDefaultSubobject<UNiagaraComponent>(TEXT("Vfx"));
	Vfx->SetupAttachment(RootComponent);
}

void AAbilityProjectile::InitFromAbility(const FAbilityDef& Def, float InDamage, AActor* InCaster)
{
	Ability = Def;
	Damage = InDamage;
	Caster = InCaster;
	HitsRemaining = Def.Gameplay.Hits;
	Collision->SetSphereRadius(FMath::Max(10.f, Def.Gameplay.RadiusCm()));
	const float Speed = FMath::Max(100.f, Def.Gameplay.SpeedCm());
	Movement->InitialSpeed = Speed;
	Movement->MaxSpeed = Speed;
	Movement->Velocity = GetActorForwardVector() * Speed;
	SetLifeSpan(Def.Gameplay.RangeCm() > 0.f ? Def.Gameplay.RangeCm() / Speed : 3.f);
	Vfx->SetVariableLinearColor(TEXT("Color"), Def.Vfx.Color);
	Vfx->SetVariableLinearColor(TEXT("Color2"), Def.Vfx.Color2);
	Collision->OnComponentBeginOverlap.AddDynamic(this, &AAbilityProjectile::OnOverlap);
}

void AAbilityProjectile::OnOverlap(UPrimitiveComponent*, AActor* OtherActor, UPrimitiveComponent*, int32, bool, const FHitResult&)
{
	if (!OtherActor || OtherActor == Caster.Get() || AlreadyHit.Contains(OtherActor)) return;
	AlreadyHit.Add(OtherActor);
	UAbilityExecutorComponent::DealAbilityDamage(Caster.Get(), OtherActor, Ability, Damage, GetActorLocation());
	if (--HitsRemaining <= 0) Destroy();
}
