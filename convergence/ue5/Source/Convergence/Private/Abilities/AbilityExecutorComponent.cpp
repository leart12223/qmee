#include "Abilities/AbilityExecutorComponent.h"

#include "Abilities/AbilityLibrary.h"
#include "Abilities/AbilityProjectile.h"
#include "Combat/CombatComponent.h"
#include "Combat/ReleaseComponent.h"
#include "Convergence.h"
#include "Engine/GameInstance.h"
#include "Engine/OverlapResult.h"
#include "Engine/World.h"
#include "GameFramework/Character.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Logic/DamageModel.h"
#include "NiagaraComponent.h"
#include "NiagaraFunctionLibrary.h"
#include "World/WorldElementSubsystem.h"

UAbilityExecutorComponent::UAbilityExecutorComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
}

// =====================================================================================
// Activation
// =====================================================================================

EAbilityActivationResult UAbilityExecutorComponent::TryActivateSelected(AActor* Target)
{
	if (!EquippedAbilities.IsValidIndex(SelectedSlot)) return EAbilityActivationResult::UnknownAbility;
	return TryActivate(EquippedAbilities[SelectedSlot], Target);
}

void UAbilityExecutorComponent::CycleSelected(int32 Delta)
{
	if (EquippedAbilities.Num() == 0) return;
	SelectedSlot = (SelectedSlot + Delta + EquippedAbilities.Num()) % EquippedAbilities.Num();
}

float UAbilityExecutorComponent::GetCooldownRemaining(FName AbilityId) const
{
	const double* End = CooldownEnds.Find(AbilityId);
	const UWorld* World = GetWorld();
	return (End && World) ? FMath::Max(0.f, static_cast<float>(*End - World->GetTimeSeconds())) : 0.f;
}

EAbilityActivationResult UAbilityExecutorComponent::TryActivate(FName AbilityId, AActor* Target)
{
	const UGameInstance* GI = GetWorld() ? GetWorld()->GetGameInstance() : nullptr;
	const UAbilityLibrary* Library = GI ? GI->GetSubsystem<UAbilityLibrary>() : nullptr;
	const FAbilityDef* Def = Library ? Library->Find(AbilityId) : nullptr;
	if (!Def) return EAbilityActivationResult::UnknownAbility;
	if (Def->Gameplay.Type == EAbilityGameplayType::Passive) return EAbilityActivationResult::Passive;
	if (PendingCast.IsSet()) return EAbilityActivationResult::Busy;

	if (const UCombatComponent* Combat = GetOwner()->FindComponentByClass<UCombatComponent>())
	{
		if (!Combat->CanMoveFreely()) return EAbilityActivationResult::Busy;
	}
	if (GetCooldownRemaining(AbilityId) > 0.f) return EAbilityActivationResult::OnCooldown;
	if (!PayCost(*Def, false)) return EAbilityActivationResult::NotEnoughResource;

	PayCost(*Def, true);
	CooldownEnds.Add(AbilityId, GetWorld()->GetTimeSeconds() + Def->Cooldown);

	if (Def->Gameplay.CastTime > KINDA_SMALL_NUMBER)
	{
		FPendingCast NewCast;
		NewCast.Def = *Def;
		NewCast.Target = Target;
		NewCast.Remaining = Def->Gameplay.CastTime;
		PendingCast = MoveTemp(NewCast);
		return EAbilityActivationResult::Casting;
	}
	Execute(*Def, Target);
	return EAbilityActivationResult::Activated;
}

bool UAbilityExecutorComponent::PayCost(const FAbilityDef& Def, bool bCommit) const
{
	if (Def.Cost.Amount <= 0.f || Def.Cost.Resource == TEXT("none")) return true;
	UReleaseComponent* Release = GetOwner()->FindComponentByClass<UReleaseComponent>();
	if (!Release) return true; // AI without resources: free
	if (!bCommit) return Release->GetResource() + KINDA_SMALL_NUMBER >= Def.Cost.Amount;
	return Release->SpendResource(Def.Cost.Amount);
}

void UAbilityExecutorComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);

	if (PendingCast.IsSet())
	{
		PendingCast->Remaining -= DeltaTime;
		// Getting hit interrupts the cast.
		const UCombatComponent* Combat = GetOwner()->FindComponentByClass<UCombatComponent>();
		if (Combat && (Combat->GetState() == ECombatState::HitStun || Combat->GetState() == ECombatState::Launched))
		{
			PendingCast.Reset();
		}
		else if (PendingCast->Remaining <= 0.f)
		{
			const FPendingCast Finished = PendingCast.GetValue();
			PendingCast.Reset();
			Execute(Finished.Def, Finished.Target.Get());
		}
	}

	for (int32 I = Modifiers.Num() - 1; I >= 0; --I)
	{
		FTimedModifier& M = Modifiers[I];
		M.Remaining -= DeltaTime;
		if (M.Remaining > 0.f) continue;
		if (AActor* A = M.Actor.Get())
		{
			if (UCombatComponent* C = A->FindComponentByClass<UCombatComponent>())
			{
				C->Power -= M.PowerDelta;
				C->Defense -= M.DefenseDelta;
			}
		}
		Modifiers.RemoveAtSwap(I);
	}
}

// =====================================================================================
// Dispatch
// =====================================================================================

void UAbilityExecutorComponent::Execute(const FAbilityDef& Def, AActor* Target)
{
	switch (Def.Gameplay.Type)
	{
	case EAbilityGameplayType::Projectile: DoProjectile(Def, Target); break;
	case EAbilityGameplayType::Beam:       DoBeam(Def, Target); break;
	case EAbilityGameplayType::Melee:      DoMelee(Def); break;
	case EAbilityGameplayType::Aoe:        DoAoe(Def, Target); break;
	case EAbilityGameplayType::Buff:       DoStatModifier(Def, GetOwner(), true); break;
	case EAbilityGameplayType::Debuff:     DoStatModifier(Def, Target, false); break;
	case EAbilityGameplayType::Bind:       DoBind(Def, Target); break;
	case EAbilityGameplayType::Movement:   DoMovement(Def, Target); break;
	case EAbilityGameplayType::Heal:       DoHeal(Def); break;
	case EAbilityGameplayType::Summon:     DoSummon(Def); break;
	case EAbilityGameplayType::Barrier:    DoBarrier(Def); break;
	case EAbilityGameplayType::Transform:  DoTransform(Def); break;
	case EAbilityGameplayType::Passive:    break; // applied on equip (stub)
	default:
		UE_LOG(LogConvergence, Warning, TEXT("Ability %s has unknown gameplay.type '%s'"), *Def.Id.ToString(), *Def.Gameplay.TypeName.ToString());
		return;
	}
	OnExecuted.Broadcast(Def.Id, Def.Gameplay.Type);
}

// =====================================================================================
// Helpers
// =====================================================================================

FVector UAbilityExecutorComponent::AimDirection(AActor* Target) const
{
	const AActor* Owner = GetOwner();
	if (Target)
	{
		const FVector D = (Target->GetActorLocation() - Owner->GetActorLocation()).GetSafeNormal();
		if (!D.IsNearlyZero()) return D;
	}
	return Owner->GetActorForwardVector();
}

float UAbilityExecutorComponent::ScaledDamage(const FAbilityDef& Def) const
{
	// Spread the JSON damage across hits; attacker multipliers are applied in DealAbilityDamage.
	return Def.Gameplay.Damage / static_cast<float>(FMath::Max(1, Def.Gameplay.Hits));
}

void UAbilityExecutorComponent::SpawnVfx(const FAbilityDef& Def, const FVector& Where, const FRotator& Rot) const
{
	const TObjectPtr<UNiagaraSystem>* Sys = ShapeVfx.Find(Def.Vfx.Shape);
	if (!Sys || !*Sys) return;
	if (UNiagaraComponent* NC = UNiagaraFunctionLibrary::SpawnSystemAtLocation(GetWorld(), *Sys, Where, Rot))
	{
		NC->SetVariableLinearColor(TEXT("Color"), Def.Vfx.Color);
		NC->SetVariableLinearColor(TEXT("Color2"), Def.Vfx.Color2);
		NC->SetVariableFloat(TEXT("Radius"), Def.Gameplay.RadiusCm());
	}
}

void UAbilityExecutorComponent::ApplyElement(const FAbilityDef& Def, const FVector& Where, float RadiusCm) const
{
	if (UWorldElementSubsystem* Elements = GetWorld()->GetSubsystem<UWorldElementSubsystem>())
	{
		const EElementKind E = UWorldElementSubsystem::ElementFromName(Def.Gameplay.Element.ToString());
		if (E != EElementKind::None) Elements->ApplyElement(Where, E, RadiusCm, GetOwner());
	}
}

void UAbilityExecutorComponent::DealAbilityDamage(AActor* Caster, AActor* Victim, const FAbilityDef& Def, float Damage, const FVector& Where)
{
	if (!Victim || Victim == Caster) return;
	UCombatComponent* VictimCombat = Victim->FindComponentByClass<UCombatComponent>();
	if (!VictimCombat) return;
	UCombatComponent* CasterCombat = Caster ? Caster->FindComponentByClass<UCombatComponent>() : nullptr;
	const UReleaseComponent* CasterRelease = Caster ? Caster->FindComponentByClass<UReleaseComponent>() : nullptr;

	Convergence::Logic::DamageInput In;
	In.Base = Damage;
	In.Stat = CasterCombat ? CasterCombat->Power : 0.f;
	In.FormMult = CasterRelease ? CasterRelease->GetFormDamageMult() : 1.f;
	In.Defense = VictimCombat->Defense;
	float Vow = 1.f;
	if (CasterCombat) for (float V : CasterCombat->VowMultipliers) Vow *= V;
	In.VowMult = Vow;

	FCombatHitPayload P;
	P.Instigator = Caster;
	P.MoveId = Def.Id;
	P.Damage = Convergence::Logic::ComputeDamage(In);
	P.Hitstop = 4;
	P.MoveStun = 24;
	P.ClashWeight = static_cast<int32>(EClashClass::Special);
	P.HitLocation = Where;
	P.HitDirection = Caster ? (Victim->GetActorLocation() - Caster->GetActorLocation()).GetSafeNormal2D() : FVector::ForwardVector;
	VictimCombat->ReceiveHit(P, CasterCombat);
}

void UAbilityExecutorComponent::DamageSphere(const FAbilityDef& Def, const FVector& Centre, float RadiusCm, int32 MaxTargets)
{
	TArray<FOverlapResult> Overlaps;
	FCollisionQueryParams Params(SCENE_QUERY_STAT(AbilitySphere), false, GetOwner());
	GetWorld()->OverlapMultiByObjectType(Overlaps, Centre, FQuat::Identity, FCollisionObjectQueryParams(ECC_Pawn),
		FCollisionShape::MakeSphere(FMath::Max(50.f, RadiusCm)), Params);

	TSet<AActor*> Done;
	for (const FOverlapResult& O : Overlaps)
	{
		AActor* A = O.GetActor();
		if (!A || Done.Contains(A)) continue;
		Done.Add(A);
		for (int32 H = 0; H < Def.Gameplay.Hits; ++H)
		{
			DealAbilityDamage(GetOwner(), A, Def, ScaledDamage(Def), A->GetActorLocation());
		}
		if (MaxTargets > 0 && Done.Num() >= MaxTargets) break;
	}
}

// =====================================================================================
// Types
// =====================================================================================

void UAbilityExecutorComponent::DoProjectile(const FAbilityDef& Def, AActor* Target)
{
	const FVector Dir = AimDirection(Target);
	const FVector Start = GetOwner()->GetActorLocation() + Dir * 80.f + FVector(0, 0, 40.f);
	UClass* Class = ProjectileClass ? ProjectileClass.Get() : AAbilityProjectile::StaticClass();
	FActorSpawnParameters SP;
	SP.Owner = GetOwner();
	SP.Instigator = Cast<APawn>(GetOwner());
	SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	if (AAbilityProjectile* Proj = GetWorld()->SpawnActor<AAbilityProjectile>(Class, Start, Dir.Rotation(), SP))
	{
		Proj->InitFromAbility(Def, Def.Gameplay.Damage, GetOwner());
	}
	SpawnVfx(Def, Start, Dir.Rotation());
}

void UAbilityExecutorComponent::DoBeam(const FAbilityDef& Def, AActor* Target)
{
	const FVector Dir = AimDirection(Target);
	const FVector Start = GetOwner()->GetActorLocation() + FVector(0, 0, 40.f);
	const FVector End = Start + Dir * FMath::Max(100.f, Def.Gameplay.RangeCm());
	TArray<FHitResult> Hits;
	FCollisionQueryParams Params(SCENE_QUERY_STAT(AbilityBeam), false, GetOwner());
	GetWorld()->SweepMultiByChannel(Hits, Start, End, FQuat::Identity, ConvergenceCollision::CombatHit,
		FCollisionShape::MakeSphere(FMath::Max(20.f, Def.Gameplay.RadiusCm())), Params);
	TSet<AActor*> Done;
	for (const FHitResult& H : Hits)
	{
		AActor* A = H.GetActor();
		if (!A || Done.Contains(A)) continue;
		Done.Add(A);
		for (int32 I = 0; I < Def.Gameplay.Hits; ++I) DealAbilityDamage(GetOwner(), A, Def, ScaledDamage(Def), H.ImpactPoint);
	}
	SpawnVfx(Def, Start, Dir.Rotation());
	ApplyElement(Def, End, Def.Gameplay.RadiusCm());
}

void UAbilityExecutorComponent::DoMelee(const FAbilityDef& Def)
{
	const float Reach = FMath::Max(150.f, Def.Gameplay.RangeCm());
	const FVector Centre = GetOwner()->GetActorLocation() + GetOwner()->GetActorForwardVector() * (Reach * 0.5f);
	DamageSphere(Def, Centre, Reach * 0.5f);
	SpawnVfx(Def, Centre, GetOwner()->GetActorRotation());
	ApplyElement(Def, Centre, 0.f);
}

void UAbilityExecutorComponent::DoAoe(const FAbilityDef& Def, AActor* Target)
{
	// Centred on the target if within range, otherwise on the caster.
	FVector Centre = GetOwner()->GetActorLocation();
	if (Target && FVector::Dist(Target->GetActorLocation(), Centre) <= Def.Gameplay.RangeCm())
	{
		Centre = Target->GetActorLocation();
	}
	DamageSphere(Def, Centre, Def.Gameplay.RadiusCm());
	SpawnVfx(Def, Centre, FRotator::ZeroRotator);
	ApplyElement(Def, Centre, Def.Gameplay.RadiusCm());
}

void UAbilityExecutorComponent::DoStatModifier(const FAbilityDef& Def, AActor* Target, bool bBuff)
{
	if (!Target) return;
	UCombatComponent* C = Target->FindComponentByClass<UCombatComponent>();
	if (!C) return;
	FTimedModifier M;
	M.Actor = Target;
	M.Remaining = FMath::Max(1.f, Def.Gameplay.Duration);
	// Buff: +damage% power (min +10%). Debuff: -25% defence.
	if (bBuff)
	{
		M.PowerDelta = C->Power * FMath::Max(0.1f, Def.Gameplay.Damage / 100.f);
	}
	else
	{
		M.DefenseDelta = -C->Defense * 0.25f;
		if (Def.Gameplay.Damage > 0.f) DealAbilityDamage(GetOwner(), Target, Def, Def.Gameplay.Damage, Target->GetActorLocation());
	}
	C->Power += M.PowerDelta;
	C->Defense += M.DefenseDelta;
	Modifiers.Add(M);
	SpawnVfx(Def, Target->GetActorLocation(), FRotator::ZeroRotator);
}

void UAbilityExecutorComponent::DoBind(const FAbilityDef& Def, AActor* Target)
{
	if (!Target || FVector::Dist(Target->GetActorLocation(), GetOwner()->GetActorLocation()) > FMath::Max(200.f, Def.Gameplay.RangeCm())) return;
	if (UCombatComponent* C = Target->FindComponentByClass<UCombatComponent>())
	{
		if (Def.Gameplay.Damage > 0.f) DealAbilityDamage(GetOwner(), Target, Def, Def.Gameplay.Damage, Target->GetActorLocation());
		if (!C->IsInvulnerable())
		{
			C->ForceState(ECombatState::HitStun, FMath::RoundToInt(FMath::Max(0.5f, Def.Gameplay.Duration) * 60.f));
		}
	}
	SpawnVfx(Def, Target->GetActorLocation(), FRotator::ZeroRotator);
}

void UAbilityExecutorComponent::DoMovement(const FAbilityDef& Def, AActor* Target)
{
	ACharacter* C = Cast<ACharacter>(GetOwner());
	if (!C) return;
	const FVector Dir = Target ? AimDirection(Target) : C->GetActorForwardVector();
	const float Dist = FMath::Max(300.f, Def.Gameplay.RangeCm());
	const FVector Start = C->GetActorLocation();
	C->SetActorLocation(Start + FVector(Dir.X, Dir.Y, 0.f).GetSafeNormal() * Dist, true);
	SpawnVfx(Def, Start, Dir.Rotation());
	if (Def.Gameplay.Damage > 0.f) DamageSphere(Def, C->GetActorLocation(), 150.f);
}

void UAbilityExecutorComponent::DoHeal(const FAbilityDef& Def)
{
	if (UCombatComponent* C = GetOwner()->FindComponentByClass<UCombatComponent>())
	{
		// "damage" field doubles as heal amount (% of max HP if <= 100).
		const float Amount = Def.Gameplay.Damage <= 100.f ? C->MaxHealth * Def.Gameplay.Damage / 100.f : Def.Gameplay.Damage;
		C->Heal(Amount);
	}
	SpawnVfx(Def, GetOwner()->GetActorLocation(), FRotator::ZeroRotator);
}

void UAbilityExecutorComponent::DoSummon(const FAbilityDef& Def)
{
	TSubclassOf<AActor> Class = DefaultSummonClass;
	if (const TSubclassOf<AActor>* Found = SummonClasses.Find(Def.Id)) Class = *Found;
	if (!Class)
	{
		UE_LOG(LogConvergence, Verbose, TEXT("Summon %s: no summon class configured"), *Def.Id.ToString());
		return;
	}
	FActorSpawnParameters SP;
	SP.Owner = GetOwner();
	SP.Instigator = Cast<APawn>(GetOwner());
	SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
	const FVector Where = GetOwner()->GetActorLocation() + GetOwner()->GetActorForwardVector() * 200.f;
	if (AActor* Summon = GetWorld()->SpawnActor<AActor>(Class, Where, GetOwner()->GetActorRotation(), SP))
	{
		Summon->SetLifeSpan(FMath::Max(1.f, Def.Gameplay.Duration));
	}
	SpawnVfx(Def, Where, FRotator::ZeroRotator);
}

void UAbilityExecutorComponent::DoBarrier(const FAbilityDef& Def)
{
	if (UCombatComponent* C = GetOwner()->FindComponentByClass<UCombatComponent>())
	{
		FTimedModifier M;
		M.Actor = GetOwner();
		M.Remaining = FMath::Max(1.f, Def.Gameplay.Duration);
		M.DefenseDelta = 400.f; // halves incoming damage at base defence
		C->Defense += M.DefenseDelta;
		Modifiers.Add(M);
	}
	SpawnVfx(Def, GetOwner()->GetActorLocation(), FRotator::ZeroRotator);
}

void UAbilityExecutorComponent::DoTransform(const FAbilityDef& Def)
{
	if (UReleaseComponent* R = GetOwner()->FindComponentByClass<UReleaseComponent>())
	{
		if (R->TryAdvanceStage())
		{
			if (UCombatComponent* C = GetOwner()->FindComponentByClass<UCombatComponent>())
			{
				const FReleaseStage* Stage = R->GetCurrentStage();
				C->ForceState(ECombatState::Release, Stage ? Stage->TransformFrames : 45);
			}
		}
	}
	SpawnVfx(Def, GetOwner()->GetActorLocation(), FRotator::ZeroRotator);
}
