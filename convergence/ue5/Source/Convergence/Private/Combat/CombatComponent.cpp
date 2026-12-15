#include "Combat/CombatComponent.h"

#include "Combat/MoveDataAsset.h"
#include "Combat/RaceDefinition.h"
#include "Combat/ReleaseComponent.h"
#include "Convergence.h"
#include "Engine/World.h"
#include "GameFramework/Character.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Animation/AnimInstance.h"
#include "Components/SkeletalMeshComponent.h"
#include "EngineUtils.h"
#include "Logic/DamageModel.h"
#include "Logic/FrameData.h"
#include "NiagaraFunctionLibrary.h"
#include "Style/StyleRankSubsystem.h"
#include "World/WorldElementSubsystem.h"

using namespace Convergence::Logic;

static_assert(static_cast<uint8>(EConvergenceButton::Taunt) == static_cast<uint8>(InputButton::Taunt));
static_assert(static_cast<uint8>(EConvergenceButton::Light) == static_cast<uint8>(InputButton::Light));

namespace
{
	FName KatanaMoveName(KatanaMove M)
	{
		const std::string_view Id = Katana(M).Id;
		return FName(FString(static_cast<int32>(Id.size()), Id.data()));
	}

	AiDifficulty ToLogic(EClashAiDifficulty D)
	{
		return D == EClashAiDifficulty::Easy ? AiDifficulty::Easy : D == EClashAiDifficulty::Hard ? AiDifficulty::Hard : AiDifficulty::Normal;
	}

	constexpr int32 kComboResetFrames = 60;
	constexpr int32 kClashLoserStun = 40;
	constexpr int32 kClashRecoilStun = 18;
}

UCombatComponent::UCombatComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
	PrimaryComponentTick.TickGroup = TG_PrePhysics;
}

void UCombatComponent::BeginPlay()
{
	Super::BeginPlay();
	OwnerCharacter = Cast<ACharacter>(GetOwner());
	Release = GetOwner() ? GetOwner()->FindComponentByClass<UReleaseComponent>() : nullptr;
	Health = MaxHealth;
	Stamina = Race ? Race->StaminaMax : 100.f;
	if (Forms.Num() == 0)
	{
		Forms.AddDefaulted();
	}
}

void UCombatComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);

	Accumulator = FMath::Min(Accumulator + DeltaTime, 0.25); // clamp catch-up after hitches
	while (Accumulator >= kFrameSeconds)
	{
		Accumulator -= kFrameSeconds;
		StepFrame();
	}
}

// =====================================================================================
// Input
// =====================================================================================

Vec2 UCombatComponent::ToTargetXY() const
{
	const AActor* Owner = GetOwner();
	if (!Owner) return Vec2{ 1.f, 0.f };
	FVector Dir = Owner->GetActorForwardVector();
	if (const AActor* Target = LockTarget.Get())
	{
		Dir = Target->GetActorLocation() - Owner->GetActorLocation();
	}
	return Vec2{ static_cast<float>(Dir.X), static_cast<float>(Dir.Y) };
}

void UCombatComponent::PushInput(EConvergenceButton Button, FVector2D StickWorld)
{
	const StickDir Dir = ResolveStickDirection(Vec2{ static_cast<float>(StickWorld.X), static_cast<float>(StickWorld.Y) }, ToTargetXY());
	uint8 Mods = ModNone;
	if (bLockHeld || LockTarget.IsValid()) Mods |= ModLockHeld;
	if (bGuardHeld) Mods |= ModGuardHeld;
	Buffer.Press(static_cast<InputButton>(Button), Dir, Mods, CombatFrame);

	// Remember stick for dash direction.
	if (Button == EConvergenceButton::Movement)
	{
		const FVector Stick3(StickWorld.X, StickWorld.Y, 0.0);
		if (Stick3.SizeSquared() > 0.0625)
		{
			DashDirection = Stick3.GetSafeNormal();
		}
		else if (const AActor* Owner = GetOwner())
		{
			// Neutral: back-step away from the target / facing.
			const Vec2 T = ToTargetXY();
			DashDirection = -FVector(T.X, T.Y, 0.f).GetSafeNormal();
			if (DashDirection.IsNearlyZero()) DashDirection = -Owner->GetActorForwardVector();
		}
	}
}

// =====================================================================================
// Fixed step
// =====================================================================================

void UCombatComponent::StepFrame()
{
	if (HitstopFrames > 0)
	{
		--HitstopFrames;
		if (HitstopFrames == 0) SetHitstopFreeze(false);
		return; // combat frame does not advance during hitstop
	}
	++CombatFrame;

	if (Release) Release->StepFrame();
	RegenResources();

	if (CombatFrame - LastComboHitFrame > kComboResetFrames) ComboHits = 0;

	ProcessInputs();

	switch (State)
	{
	case ECombatState::Startup:
	case ECombatState::Active:
	case ECombatState::Recovery:
		StepMove();
		break;
	case ECombatState::Dash:
		StepDash();
		break;
	default:
		StepReactions();
		break;
	}
}

void UCombatComponent::RegenResources()
{
	const float Max = Race ? Race->StaminaMax : 100.f;
	const float Regen = Race ? Race->StaminaRegenPerSecond : 30.f;
	if (CombatFrame - LastStaminaSpendFrame > 30)
	{
		float Mult = 1.f;
		if (IsPlayer())
		{
			if (const UStyleRankSubsystem* Style = GetStyle()) Mult = Style->GetRegenMult();
		}
		if (Release) Release->SetRegenMultiplier(Mult);
		Stamina = FMath::Min(Max, Stamina + Regen * Mult / 60.f);
	}
}

bool UCombatComponent::IsAirborne() const
{
	const ACharacter* C = OwnerCharacter.Get();
	return C && C->GetCharacterMovement() && C->GetCharacterMovement()->IsFalling();
}

CancelState UCombatComponent::BuildCancelState() const
{
	CancelState S;
	const bool bInMove = CurrentMove && (State == ECombatState::Startup || State == ECombatState::Active || State == ECombatState::Recovery);
	S.Move = bInMove ? &CurrentMove->GetLogic() : nullptr;
	S.FrameInMove = FrameInMove;
	S.MoveHasHit = bMoveHasHit;
	S.Airborne = IsAirborne();
	S.InHitstun = State == ECombatState::HitStun || State == ECombatState::Launched || State == ECombatState::Downed
		|| State == ECombatState::Clash || State == ECombatState::Release || State == ECombatState::Dash;
	S.AirActionsRemaining = AirActionsRemaining;
	S.Stamina = Stamina;
	S.Reiatsu = Release ? Release->GetResource() : 0.f;
	S.Now = CombatFrame;
	return S;
}

void UCombatComponent::NearestEnemy(int32& OutId, float& OutDistCm) const
{
	OutId = -1;
	OutDistCm = 1e9f;
	const AActor* Owner = GetOwner();
	UWorld* World = GetWorld();
	if (!Owner || !World) return;
	// Lock target first; otherwise any combatant in range.
	if (const AActor* T = LockTarget.Get())
	{
		OutId = static_cast<int32>(T->GetUniqueID());
		OutDistCm = static_cast<float>(FVector::Dist(T->GetActorLocation(), Owner->GetActorLocation()));
		return;
	}
	for (TActorIterator<ACharacter> It(World); It; ++It)
	{
		if (*It == Owner || !It->FindComponentByClass<UCombatComponent>()) continue;
		const float D = static_cast<float>(FVector::Dist(It->GetActorLocation(), Owner->GetActorLocation()));
		if (D < OutDistCm)
		{
			OutDistCm = D;
			OutId = static_cast<int32>(It->GetUniqueID());
		}
	}
}

void UCombatComponent::ProcessInputs()
{
	const int64 Now = CombatFrame;

	if (State == ECombatState::Clash)
	{
		if (ClashGame.Active())
		{
			while (Buffer.ConsumeAny({ InputButton::Light, InputButton::Heavy, InputButton::Special }, Now))
			{
				ClashGame.Press(ClashSide::Player, Now);
			}
			ClashGame.Tick(Now);
			OnClashUpdated.Broadcast(ClashGame.Balance(), ClashGame.FramesRemaining(Now));
			if (!ClashGame.Active())
			{
				const ClashResult R = ClashGame.Result();
				const bool bWon = R == ClashResult::PlayerWins || (R == ClashResult::Draw && FMath::RandBool());
				EndClash(bWon);
				if (UCombatComponent* Opp = ClashOpponent.Get()) Opp->EndClash(!bWon);
			}
		}
		return;
	}

	// Release (L3+R3) and taunt are neutral-only actions.
	const bool bNeutralish = State == ECombatState::Neutral || State == ECombatState::Airborne || State == ECombatState::Guard;
	if (bNeutralish && Buffer.Consume(InputButton::Release, Now))
	{
		if (Release && Release->TryAdvanceStage())
		{
			const FReleaseStage* Stage = Release->GetCurrentStage();
			ForceState(ECombatState::Release, Stage ? Stage->TransformFrames : 45);
			return;
		}
	}
	if (State == ECombatState::Neutral && Buffer.Consume(InputButton::Taunt, Now))
	{
		if (IsPlayer())
		{
			if (UStyleRankSubsystem* Style = GetStyle())
			{
				if (Style->ReportEvent(EStyleEvent::Taunt) > 0.f && Release) Release->NotifyTaunt();
			}
		}
	}

	// Build cancel request from the buffer.
	CancelRequest Req;
	Req.Step = Buffer.Peek(InputButton::Movement, Now).has_value();
	Req.Jump = Buffer.Peek(InputButton::Jump, Now).has_value();
	Req.Attack = Buffer.Peek(InputButton::Light, Now) || Buffer.Peek(InputButton::Heavy, Now) || Buffer.Peek(InputButton::Special, Now);
	Req.FormSwitch = Buffer.Peek(InputButton::FormLeft, Now) || Buffer.Peek(InputButton::FormRight, Now);
	Req.Guard = bGuardHeld;
	if (Req.Jump) NearestEnemy(Req.NearestEnemyId, Req.NearestEnemyDistCm);

	const bool bInMove = State == ECombatState::Startup || State == ECombatState::Active || State == ECombatState::Recovery;
	if (!bInMove && !bNeutralish && State != ECombatState::JustBlock) return;

	CancelState CS = BuildCancelState();
	// Guard: holding guard from neutral is not a "cancel" — handle directly.
	if (!bInMove)
	{
		Req.Guard = false;
		if (bGuardHeld && !IsAirborne() && State != ECombatState::Guard && !Req.Attack && !Req.Step && !Req.Jump)
		{
			EnterState(ECombatState::Guard);
		}
		else if (!bGuardHeld && State == ECombatState::Guard)
		{
			EnterState(ECombatState::Neutral);
		}
	}

	const CancelDecision D = Cancels.Resolve(CS, Req);
	if (!D) return;

	switch (D.Kind)
	{
	case CancelKind::Step:
		if (auto In = Buffer.Consume(InputButton::Movement, Now))
		{
			Stamina -= D.Cost.Stamina;
			if (D.Cost.Stamina > 0.f) LastStaminaSpendFrame = Now;
			if (Release && D.Cost.Reiatsu > 0.f) Release->SpendResource(D.Cost.Reiatsu);
			Cancels.Commit(D, Now);
			StartDash(*In);
		}
		break;
	case CancelKind::JumpOnHit:
		Buffer.Consume(InputButton::Jump, Now);
		Cancels.Commit(D, Now);
		DoJump(false);
		break;
	case CancelKind::EnemyStep:
		Buffer.Consume(InputButton::Jump, Now);
		Cancels.Commit(D, Now);
		DoJump(true);
		break;
	case CancelKind::Attack:
		if (auto In = Buffer.ConsumeAny({ InputButton::Light, InputButton::Heavy, InputButton::Special }, Now))
		{
			TryStartAttack(*In, false);
		}
		break;
	case CancelKind::FormSwitch:
		if (auto In = Buffer.ConsumeAny({ InputButton::FormLeft, InputButton::FormRight }, Now))
		{
			SwitchForm(In->Button == InputButton::FormLeft ? -1 : 1);
		}
		break;
	case CancelKind::Guard:
		EndMove();
		EnterState(ECombatState::Guard);
		break;
	default:
		break;
	}
}

// =====================================================================================
// Moves
// =====================================================================================

UMoveDataAsset* UCombatComponent::FindMove(FName MoveId) const
{
	if (Release)
	{
		if (UMoveDataAsset* Override = Release->FindMoveOverride(MoveId)) return Override;
	}
	if (Forms.IsValidIndex(CurrentFormIndex))
	{
		if (const TObjectPtr<UMoveDataAsset>* Found = Forms[CurrentFormIndex].Moves.Find(MoveId)) return Found->Get();
	}
	if (Race)
	{
		if (const TObjectPtr<UMoveDataAsset>* Found = Race->BaseMoves.Find(MoveId)) return Found->Get();
	}
	return nullptr;
}

bool UCombatComponent::TryStartAttack(const BufferedInput& In, bool bKeepCombo)
{
	if (In.Button == InputButton::Special)
	{
		// Specials are routed to the ability executor by the owning character (see AConvergenceCharacter).
		return false;
	}
	Combo.Airborne = IsAirborne();
	Combo.LockHeld = In.LockHeld();
	Combo.Dir = In.Dir;
	Combo.Now = In.Frame;
	const std::optional<KatanaMove> Next = SelectKatanaMove(In.Button, Combo);
	if (!Next) return false;
	UMoveDataAsset* Move = FindMove(KatanaMoveName(*Next));
	if (!Move)
	{
		UE_LOG(LogConvergence, Warning, TEXT("%s: no move asset for %s"), *GetNameSafe(GetOwner()), *KatanaMoveName(*Next).ToString());
		return false;
	}
	if (!bKeepCombo) AdvanceComboContext(Combo, *Next, In.Frame);
	StartMove(Move);
	return true;
}

void UCombatComponent::StartMove(UMoveDataAsset* Move)
{
	CurrentMove = Move;
	FrameInMove = 0;
	bMoveHasHit = false;
	LastHitIndex = -1;
	HitActorsThisHit.Reset();
	PrevHitboxStart.Reset();
	PrevHitboxEnd.Reset();
	EnterState(ECombatState::Startup);

	if (ACharacter* C = OwnerCharacter.Get())
	{
		if (Move->Montage) C->PlayAnimMontage(Move->Montage);
		// Face the lock target on move start.
		if (const AActor* T = LockTarget.Get())
		{
			FVector To = T->GetActorLocation() - C->GetActorLocation();
			To.Z = 0.0;
			if (!To.IsNearlyZero()) C->SetActorRotation(To.Rotation());
		}
	}
	OnMoveStarted.Broadcast(Move);
}

void UCombatComponent::EndMove()
{
	if (ACharacter* C = OwnerCharacter.Get())
	{
		if (CurrentMove && CurrentMove->Montage) C->StopAnimMontage(CurrentMove->Montage);
	}
	CurrentMove = nullptr;
	FrameInMove = 0;
}

void UCombatComponent::StepMove()
{
	if (!CurrentMove)
	{
		EnterState(IsAirborne() ? ECombatState::Airborne : ECombatState::Neutral);
		return;
	}
	const MoveFrameData& M = CurrentMove->GetLogic();

	// Helm splitter: hold the active window until we land.
	const bool bHoldActive = M.Has(MoveFlag::UntilLand) && State == ECombatState::Active && IsAirborne();
	if (!bHoldActive) ++FrameInMove;

	ACharacter* C = OwnerCharacter.Get();
	if (bHoldActive && C)
	{
		C->GetCharacterMovement()->Velocity = FVector(0.0, 0.0, -2400.0);
	}

	switch (M.PhaseAt(FrameInMove))
	{
	case MovePhase::Startup:
		if (State != ECombatState::Startup) EnterState(ECombatState::Startup);
		break;
	case MovePhase::Active:
		if (State != ECombatState::Active)
		{
			EnterState(ECombatState::Active);
			if (M.Has(MoveFlag::Wave) && WaveProjectileClass && GetOwner())
			{
				FActorSpawnParameters P;
				P.Owner = GetOwner();
				P.Instigator = Cast<APawn>(GetOwner());
				GetWorld()->SpawnActor<AActor>(WaveProjectileClass, GetOwner()->GetActorTransform(), P);
			}
		}
		if (M.Has(MoveFlag::Travel) && C && M.Active > 0)
		{
			const FVector Step = C->GetActorForwardVector() * (M.TravelCm / static_cast<float>(M.Active));
			C->AddActorWorldOffset(Step, true);
		}
		SweepHitboxes();
		break;
	case MovePhase::Recovery:
		if (State != ECombatState::Recovery) EnterState(ECombatState::Recovery);
		break;
	case MovePhase::Finished:
		EndMove();
		EnterState(IsAirborne() ? ECombatState::Airborne : ECombatState::Neutral);
		break;
	}
}

void UCombatComponent::SweepHitboxes()
{
	UWorld* World = GetWorld();
	ACharacter* C = OwnerCharacter.Get();
	if (!World || !C || !CurrentMove) return;
	const MoveFrameData& M = CurrentMove->GetLogic();

	// Multi-hit moves re-open the victim set at every hit frame.
	int32 HitIndex = 0;
	for (int32 I = 0; I < M.Hits; ++I)
	{
		if (M.HitFrame(I) <= FrameInMove) HitIndex = I;
	}
	if (M.Has(MoveFlag::UntilLand)) HitIndex = 0;
	if (HitIndex != LastHitIndex)
	{
		HitActorsThisHit.Reset();
		LastHitIndex = HitIndex;
	}

	const TArray<FSocketCapsuleHitbox>& Boxes = CurrentMove->Hitboxes;
	if (PrevHitboxStart.Num() != Boxes.Num())
	{
		PrevHitboxStart.SetNumZeroed(Boxes.Num());
		PrevHitboxEnd.SetNumZeroed(Boxes.Num());
	}

	FCollisionQueryParams Params(SCENE_QUERY_STAT(ConvergenceHitbox), false, C);
	TArray<TPair<AActor*, FHitResult>> Victims;

	for (int32 B = 0; B < Boxes.Num(); ++B)
	{
		const FSocketCapsuleHitbox& Box = Boxes[B];
		const USceneComponent* Source = (Box.bUseWeaponMesh && WeaponComponent.IsValid()) ? WeaponComponent.Get() : C->GetMesh();
		if (!Source) continue;

		const FVector A = Source->GetSocketLocation(Box.StartSocket);
		const FVector E = Source->GetSocketLocation(Box.EndSocket);
		const bool bFirst = PrevHitboxStart[B].IsZero() && PrevHitboxEnd[B].IsZero();
		const FVector PrevA = bFirst ? A : PrevHitboxStart[B];
		const FVector PrevE = bFirst ? E : PrevHitboxEnd[B];
		PrevHitboxStart[B] = A;
		PrevHitboxEnd[B] = E;

		// Capsule aligned with the blade, swept from last frame's centre to this frame's.
		const FVector Axis = E - A;
		const float HalfHeight = FMath::Max(Box.RadiusCm, static_cast<float>(Axis.Size()) * 0.5f + Box.RadiusCm);
		const FQuat Rot = Axis.IsNearlyZero() ? FQuat::Identity : FRotationMatrix::MakeFromZ(Axis.GetSafeNormal()).ToQuat();
		const FVector From = (PrevA + PrevE) * 0.5;
		const FVector To = (A + E) * 0.5;

		TArray<FHitResult> Hits;
		World->SweepMultiByChannel(Hits, From, To, Rot, ConvergenceCollision::CombatHit,
			FCollisionShape::MakeCapsule(Box.RadiusCm, HalfHeight), Params);

		for (const FHitResult& H : Hits)
		{
			AActor* Victim = H.GetActor();
			if (!Victim || Victim == C || HitActorsThisHit.Contains(Victim)) continue;
			if (!Victim->FindComponentByClass<UCombatComponent>()) continue;
			if (Victims.ContainsByPredicate([Victim](const TPair<AActor*, FHitResult>& P) { return P.Key == Victim; })) continue;
			Victims.Emplace(Victim, H);
		}
	}

	for (const TPair<AActor*, FHitResult>& V : Victims)
	{
		HitActorsThisHit.Add(V.Key);
		ApplyHitTo(V.Key, V.Key->FindComponentByClass<UCombatComponent>(), V.Value, HitIndex, Victims.Num());
	}
}

float UCombatComponent::ComputeOutgoingDamage(const MoveFrameData& M, UCombatComponent* VictimCombat, bool& bOutCrit) const
{
	DamageInput In;
	In.Base = static_cast<float>(M.DamagePerHit);
	In.Stat = Power;
	In.FormMult = (Release ? Release->GetFormDamageMult() : 1.f) * (Forms.IsValidIndex(CurrentFormIndex) ? Forms[CurrentFormIndex].DamageMult : 1.f);
	if (IsPlayer())
	{
		if (const UStyleRankSubsystem* Style = GetStyle()) In.StyleMult = Style->GetDamageMult();
	}
	float Vow = 1.f;
	for (float V : VowMultipliers) Vow *= V;
	In.VowMult = Vow;
	In.Defense = VictimCombat ? VictimCombat->Defense * (VictimCombat->Release ? VictimCombat->Release->GetFormDefenseMult() : 1.f) : 0.f;
	In.Crit = bOutCrit = FMath::FRand() < CritChance;
	In.CounterMult = InCounterWindow(JustBlockFrame, CombatFrame) ? static_cast<float>(kJustBlockCounterMult) : 1.f;
	return ComputeDamage(In);
}

void UCombatComponent::ApplyHitTo(AActor* Victim, UCombatComponent* VictimCombat, const FHitResult& Hit, int32 HitIndex, int32 TargetsThisFrame)
{
	if (!VictimCombat || !CurrentMove) return;
	const MoveFrameData& M = CurrentMove->GetLogic();

	// OTG: downed targets can only be hit by OTG moves.
	if (VictimCombat->GetState() == ECombatState::Downed && !M.Has(MoveFlag::OTG)) return;

	bool bCrit = false;
	FCombatHitPayload P;
	P.Instigator = GetOwner();
	P.MoveId = CurrentMove->MoveId;
	P.Damage = ComputeOutgoingDamage(M, VictimCombat, bCrit);
	P.bCrit = bCrit;
	P.bCounter = InCounterWindow(JustBlockFrame, CombatFrame);
	P.Hitstop = M.Hitstop;
	P.MoveStun = M.MoveStun;
	P.AttackerComboHits = ComboHits;
	P.ClashWeight = M.ClashWeight;
	P.LaunchHeightCm = M.LaunchHeightCm;
	P.Flags = static_cast<uint8>(M.Flags & 0xFFu);
	P.HitLocation = Hit.ImpactPoint;
	P.HitDirection = (Victim->GetActorLocation() - GetOwner()->GetActorLocation()).GetSafeNormal2D();
	P.Element = CurrentMove->ElementTag;

	const bool bVictimAirborne = VictimCombat->IsAirborne();
	const EHitResponse Response = VictimCombat->ReceiveHit(P, this);

	if (Response == EHitResponse::Clash)
	{
		switch (ResolveClash(M.ClashWeight, VictimCombat->CurrentMove ? VictimCombat->CurrentMove->GetLogic().ClashWeight : 1))
		{
		case ClashOutcome::AttackerWins:
			VictimCombat->EndMove();
			VictimCombat->ForceState(ECombatState::HitStun, kClashRecoilStun);
			break;
		case ClashOutcome::DefenderWins:
			EndMove();
			ForceState(ECombatState::HitStun, kClashRecoilStun);
			break;
		case ClashOutcome::Minigame:
		{
			const bool bRunHere = IsPlayer() || !VictimCombat->IsPlayer();
			BeginClash(VictimCombat, bRunHere);
			VictimCombat->BeginClash(this, !bRunHere);
			break;
		}
		}
		OnHitLanded.Broadcast(P, Response);
		return;
	}

	OnHitLanded.Broadcast(P, Response);
	if (Response == EHitResponse::Invulnerable) return;

	ApplyHitstop(Response == EHitResponse::JustBlocked ? kJustBlockFreeze : M.Hitstop);
	if (Response != EHitResponse::Hit) return;

	bMoveHasHit = true;
	LastHitTarget = Victim;
	++ComboHits;
	LastComboHitFrame = CombatFrame;

	if (Release) Release->NotifyDamageDealt(P.Damage);

	if (CurrentMove->HitVfx)
	{
		UNiagaraFunctionLibrary::SpawnSystemAtLocation(this, CurrentMove->HitVfx, Hit.ImpactPoint, P.HitDirection.Rotation());
	}

	if (P.Element.IsValid())
	{
		if (UWorldElementSubsystem* Elements = GetWorld()->GetSubsystem<UWorldElementSubsystem>())
		{
			Elements->ApplyElementAt(Hit.ImpactPoint, P.Element, GetOwner());
		}
	}

	if (IsPlayer())
	{
		if (UStyleRankSubsystem* Style = GetStyle())
		{
			const int32 AirLevel = bVictimAirborne ? (IsAirborne() ? 2 : 1) : 0;
			Style->ReportHit(CurrentMove->MoveId, static_cast<float>(M.StyleBase), AirLevel, TargetsThisFrame, HitIndex, bFirstHitAfterSwitchOrStep);
			if (P.bCounter && HitIndex == 0) Style->ReportEvent(EStyleEvent::JustBlockCounter);
		}
	}
	bFirstHitAfterSwitchOrStep = false;
	if (P.bCounter) JustBlockFrame = -1; // one counter per Just Block
}

EHitResponse UCombatComponent::ReceiveHit(const FCombatHitPayload& P, UCombatComponent* Attacker)
{
	AActor* AttackerActor = P.Instigator.Get();

	if (IsInvulnerable())
	{
		if (State == ECombatState::Dash && !bPerfectDodgeAwarded && IsPlayer())
		{
			bPerfectDodgeAwarded = true;
			if (UStyleRankSubsystem* Style = GetStyle()) Style->ReportEvent(EStyleEvent::PerfectDodge);
		}
		OnHitReceived.Broadcast(P, EHitResponse::Invulnerable);
		return EHitResponse::Invulnerable;
	}

	// Clash: both sides swinging at each other on overlapping active frames.
	if (State == ECombatState::Active && Attacker && LastHitTarget.Get() == AttackerActor)
	{
		return EHitResponse::Clash;
	}
	if (State == ECombatState::Active && Attacker && LockTarget.Get() == AttackerActor && !bMoveHasHit)
	{
		return EHitResponse::Clash;
	}

	// Just Block: guard pressed within 4 frames before the hit.
	const int64 GuardPress = Buffer.LastPressFrame(InputButton::Guard);
	const bool bCanGuard = State == ECombatState::Guard || State == ECombatState::Neutral || State == ECombatState::Recovery;
	if (bCanGuard && IsJustBlock(GuardPress, CombatFrame))
	{
		JustBlockFrame = CombatFrame;
		ForceState(ECombatState::JustBlock, kJustBlockFreeze);
		if (Attacker) Attacker->ApplyHitstop(kJustBlockFreeze);
		if (Release) Release->NotifyJustBlock();
		if (IsPlayer())
		{
			if (UStyleRankSubsystem* Style = GetStyle()) Style->ReportEvent(EStyleEvent::JustBlock);
		}
		OnHitReceived.Broadcast(P, EHitResponse::JustBlocked);
		return EHitResponse::JustBlocked;
	}

	if (State == ECombatState::Guard && !P.HasFlag(EMoveFlags::Heavy))
	{
		ApplyHitstop(P.Hitstop);
		StateFramesLeft = FMath::Max(StateFramesLeft, ComputeHitstun(P.MoveStun, 0) / 2);
		OnHitReceived.Broadcast(P, EHitResponse::Blocked);
		return EHitResponse::Blocked;
	}

	// Take the hit.
	Health = FMath::Max(0.f, Health - P.Damage);
	if (Release) Release->NotifyDamageTaken(P.Damage, MaxHealth);
	if (IsPlayer())
	{
		if (UStyleRankSubsystem* Style = GetStyle()) Style->ReportHitTaken();
	}
	ApplyHitstop(P.Hitstop);
	EndMove();

	ACharacter* C = OwnerCharacter.Get();
	UCharacterMovementComponent* CMC = C ? C->GetCharacterMovement() : nullptr;
	const bool bAir = IsAirborne() || P.HasFlag(EMoveFlags::Launcher);
	if (bAir) ++AirHitsTaken;

	const int32 Stun = ComputeHitstun(P.MoveStun, P.AttackerComboHits);
	if (Health <= 0.f)
	{
		Die(AttackerActor);
	}
	else if (bAir && CMC)
	{
		if (IsForcedFall(AirHitsTaken))
		{
			CMC->Velocity = FVector(0.0, 0.0, -1200.0);
			ForceState(ECombatState::Launched, Stun);
		}
		else
		{
			const double Lift = P.HasFlag(EMoveFlags::Launcher) ? P.LaunchHeightCm : AirHitPopCm;
			const double Vz = LaunchVelocityForHeight(Lift * JuggleLiftScale(AirHitsTaken - 1), FMath::Abs(CMC->GetGravityZ()));
			C->LaunchCharacter(FVector(0.0, 0.0, Vz), false, true);
			ForceState(ECombatState::Launched, Stun);
		}
	}
	else
	{
		ForceState(ECombatState::HitStun, Stun);
	}

	if (P.HasFlag(EMoveFlags::WallBounce) && C && Health > 0.f)
	{
		C->LaunchCharacter(P.HitDirection * WallBounceSpeed + FVector(0.0, 0.0, 300.0), true, true);
		ForceState(ECombatState::Launched, Stun);
	}

	OnHitReceived.Broadcast(P, EHitResponse::Hit);
	return EHitResponse::Hit;
}

void UCombatComponent::Die(AActor* Killer)
{
	const bool bWasAirborne = IsAirborne();
	ForceState(ECombatState::Downed, 0);
	StateFramesLeft = TNumericLimits<int32>::Max();
	if (Killer)
	{
		if (UCombatComponent* K = Killer->FindComponentByClass<UCombatComponent>())
		{
			if (K->IsPlayer())
			{
				if (UStyleRankSubsystem* Style = K->GetStyle()) Style->ReportEvent(bWasAirborne ? EStyleEvent::AirKill : EStyleEvent::Kill);
			}
		}
	}
	OnDeath.Broadcast(Killer);
}

// =====================================================================================
// Movement tech / jump / forms
// =====================================================================================

void UCombatComponent::StartDash(const BufferedInput& /*In*/)
{
	EndMove();
	DashFrame = 0;
	bPerfectDodgeAwarded = false;
	bFirstHitAfterSwitchOrStep = true;
	DashReturnState = IsAirborne() ? ECombatState::Airborne : ECombatState::Neutral;
	EnterState(ECombatState::Dash);

	if (!Race) return;
	const FMovementTechDef& Tech = Race->MovementTech;
	ACharacter* C = OwnerCharacter.Get();
	if (!C) return;

	if (Tech.bSpawnsDecoy && Tech.DecoyClass)
	{
		FActorSpawnParameters SP;
		SP.Owner = C;
		SP.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
		if (AActor* Decoy = GetWorld()->SpawnActor<AActor>(Tech.DecoyClass, C->GetActorTransform(), SP))
		{
			Decoy->SetLifeSpan(Tech.DecoyLifetimeSeconds);
		}
	}
	if (Tech.Vfx)
	{
		UNiagaraFunctionLibrary::SpawnSystemAtLocation(this, Tech.Vfx, C->GetActorLocation(), DashDirection.Rotation());
	}
	if (Tech.bGlide && C->GetCharacterMovement())
	{
		C->GetCharacterMovement()->SetMovementMode(MOVE_Flying);
	}
}

void UCombatComponent::StepDash()
{
	++DashFrame;
	ACharacter* C = OwnerCharacter.Get();
	const int32 Frames = Race ? Race->MovementTech.Frames : 6;
	const float Distance = Race ? Race->MovementTech.DistanceCm : 750.f;
	if (C)
	{
		C->AddActorWorldOffset(DashDirection * (Distance / static_cast<float>(FMath::Max(1, Frames))), true);
	}
	if (DashFrame >= Frames)
	{
		if (C && Race && Race->MovementTech.bGlide && C->GetCharacterMovement())
		{
			C->GetCharacterMovement()->SetMovementMode(MOVE_Falling);
		}
		EnterState(IsAirborne() ? ECombatState::Airborne : DashReturnState);
	}
}

void UCombatComponent::DoJump(bool bEnemyStep)
{
	ACharacter* C = OwnerCharacter.Get();
	if (!C) return;
	EndMove();
	if (bEnemyStep)
	{
		AirActionsRemaining = 1;
		const float JumpZ = C->GetCharacterMovement() ? C->GetCharacterMovement()->JumpZVelocity : 700.f;
		C->LaunchCharacter(FVector(0.0, 0.0, JumpZ * 1.1f), false, true);
		Combo.AirLightCount = 0;
		if (IsPlayer())
		{
			if (UStyleRankSubsystem* Style = GetStyle()) Style->ReportEvent(EStyleEvent::EnemyStep);
		}
	}
	else if (IsAirborne())
	{
		--AirActionsRemaining;
		const float JumpZ = C->GetCharacterMovement() ? C->GetCharacterMovement()->JumpZVelocity : 700.f;
		C->LaunchCharacter(FVector(0.0, 0.0, JumpZ), false, true);
	}
	else
	{
		C->Jump();
	}
	EnterState(ECombatState::Airborne);
}

void UCombatComponent::SwitchForm(int32 Delta)
{
	if (Forms.Num() <= 1) return;
	CurrentFormIndex = (CurrentFormIndex + Delta + Forms.Num()) % Forms.Num();
	bFirstHitAfterSwitchOrStep = true;
	// Combo index (Combo.LightIndex) is intentionally preserved.
	if (CurrentMove)
	{
		// Re-route the in-flight string into the new form: the next attack input continues it.
		EndMove();
		EnterState(IsAirborne() ? ECombatState::Airborne : ECombatState::Neutral);
	}
}

FName UCombatComponent::GetCurrentFormId() const
{
	return Forms.IsValidIndex(CurrentFormIndex) ? Forms[CurrentFormIndex].FormId : NAME_None;
}

// =====================================================================================
// Reactions / states
// =====================================================================================

void UCombatComponent::StepReactions()
{
	const bool bAir = IsAirborne();
	++StateFrameCount;
	if (!bAir)
	{
		AirActionsRemaining = 1;
		Combo.AirLightCount = 0;
	}

	switch (State)
	{
	case ECombatState::HitStun:
	case ECombatState::JustBlock:
	case ECombatState::Release:
		if (--StateFramesLeft <= 0) EnterState(bAir ? ECombatState::Airborne : ECombatState::Neutral);
		break;
	case ECombatState::Guard:
		if (StateFramesLeft > 0) --StateFramesLeft; // blockstun
		break;
	case ECombatState::Launched:
		if (StateFramesLeft > 0) --StateFramesLeft;
		if (!bAir && StateFrameCount > 3) // landed (grace frames let the launch impulse lift us first)
		{
			AirHitsTaken = 0;
			ForceState(ECombatState::Downed, DownedFrames);
		}
		break;
	case ECombatState::Downed:
		if (StateFramesLeft != TNumericLimits<int32>::Max() && --StateFramesLeft <= 0) EnterState(ECombatState::Neutral);
		break;
	case ECombatState::Airborne:
		if (!bAir) EnterState(ECombatState::Neutral);
		break;
	case ECombatState::Neutral:
		if (bAir) EnterState(ECombatState::Airborne);
		break;
	default:
		break;
	}
}

void UCombatComponent::ForceState(ECombatState NewState, int32 Frames)
{
	StateFramesLeft = Frames;
	StateFrameCount = 0;
	EnterState(NewState);
}

void UCombatComponent::EnterState(ECombatState NewState)
{
	if (NewState == State) return;
	const ECombatState Old = State;
	State = NewState;
	StateFrameCount = 0;
	OnStateChanged.Broadcast(Old, NewState);
}

bool UCombatComponent::IsInvulnerable() const
{
	if (State == ECombatState::Release) return true;
	if (State == ECombatState::Dash && Race) return Race->MovementTech.IsInvulnerable(DashFrame);
	return false;
}

bool UCombatComponent::CanMoveFreely() const
{
	return State == ECombatState::Neutral || State == ECombatState::Airborne;
}

void UCombatComponent::ApplyHitstop(int32 Frames)
{
	if (Frames <= 0) return;
	HitstopFrames = FMath::Max(HitstopFrames, Frames);
	SetHitstopFreeze(true);
}

void UCombatComponent::SetHitstopFreeze(bool bFrozen)
{
	if (bFrozen == bHitstopFrozen) return;
	bHitstopFrozen = bFrozen;
	ACharacter* C = OwnerCharacter.Get();
	if (!C) return;
	if (USkeletalMeshComponent* Mesh = C->GetMesh())
	{
		Mesh->GlobalAnimRateScale = bFrozen ? 0.f : 1.f;
	}
	if (UCharacterMovementComponent* CMC = C->GetCharacterMovement())
	{
		if (bFrozen)
		{
			SavedVelocity = CMC->Velocity;
			CMC->SetComponentTickEnabled(false);
		}
		else
		{
			CMC->SetComponentTickEnabled(true);
			CMC->Velocity = SavedVelocity;
		}
	}
}

// =====================================================================================
// Clash
// =====================================================================================

void UCombatComponent::BeginClash(UCombatComponent* Opponent, bool bRunMinigame)
{
	EndMove();
	ClashOpponent = Opponent;
	ForceState(ECombatState::Clash, 0);
	if (bRunMinigame)
	{
		// The controlling side runs the minigame; if neither is a player, AI vs AI is a coin flip.
		if (IsPlayer())
		{
			ClashGame.Start(CombatFrame, ToLogic(ClashDifficulty), true);
		}
		else
		{
			const bool bWon = FMath::RandBool();
			EndClash(bWon);
			if (Opponent) Opponent->EndClash(!bWon);
		}
	}
}

void UCombatComponent::EndClash(bool bWon)
{
	ClashOpponent = nullptr;
	if (bWon)
	{
		EnterState(ECombatState::Neutral);
		if (IsPlayer())
		{
			if (UStyleRankSubsystem* Style = GetStyle()) Style->ReportEvent(EStyleEvent::ClashWon);
		}
	}
	else
	{
		ForceState(ECombatState::HitStun, kClashLoserStun);
	}
}

// =====================================================================================

UStyleRankSubsystem* UCombatComponent::GetStyle() const
{
	const UWorld* World = GetWorld();
	return World ? World->GetSubsystem<UStyleRankSubsystem>() : nullptr;
}

bool UCombatComponent::IsPlayer() const
{
	const APawn* Pawn = Cast<APawn>(GetOwner());
	return Pawn && Pawn->IsPlayerControlled();
}
