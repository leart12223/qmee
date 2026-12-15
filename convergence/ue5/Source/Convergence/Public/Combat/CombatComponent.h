#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Combat/CombatTypes.h"
#include "Logic/CancelResolver.h"
#include "Logic/ClashMinigame.h"
#include "Logic/InputBuffer.h"
#include "CombatComponent.generated.h"

class ACharacter;
class UCharacterMovementComponent;
class UMoveDataAsset;
class UReleaseComponent;
class URaceDefinition;
class USceneComponent;
class UStyleRankSubsystem;

UENUM(BlueprintType)
enum class EClashAiDifficulty : uint8 { Easy, Normal, Hard };

// A weapon form the player can switch between with D-pad left/right (keeps combo index).
USTRUCT(BlueprintType)
struct FCombatForm
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Form") FName FormId = TEXT("Katana");
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Form") float DamageMult = 1.f;
	// Moves keyed by id (Light1..Light4, PauseA, PauseB, Heavy, Stinger, Launcher, AirLight, AirFinisher, HelmSplitter).
	// Missing ids fall back to URaceDefinition::BaseMoves.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Form") TMap<FName, TObjectPtr<UMoveDataAsset>> Moves;
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnCombatStateChanged, ECombatState, OldState, ECombatState, NewState);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnCombatHit, const FCombatHitPayload&, Payload, EHitResponse, Response);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnMoveStarted, UMoveDataAsset*, Move);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnCombatDeath, AActor*, Killer);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnClashUpdated, float, Balance, int32, FramesRemaining);

/**
 * Frame-accurate melee combat driven at a fixed 60 Hz from TickComponent.
 *
 *  - Inputs are stamped with the combat frame (which pauses during hitstop) and buffered
 *    with per-category windows (attacks 8 f, movement 6 f, Just Block 4 f).
 *  - Cancels follow Convergence::Logic::CancelResolver priority.
 *  - Active frames sweep socket-defined capsules from last frame's pose to this frame's pose.
 */
UCLASS(ClassGroup = (Convergence), meta = (BlueprintSpawnableComponent))
class CONVERGENCE_API UCombatComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UCombatComponent();

	// ---- configuration ---------------------------------------------------------------
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat") TObjectPtr<URaceDefinition> Race = nullptr;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat") TArray<FCombatForm> Forms;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat|Stats") float MaxHealth = 1000.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat|Stats") float Power = 10.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat|Stats") float Defense = 60.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat|Stats", meta = (ClampMin = "0", ClampMax = "1")) float CritChance = 0.05f;
	// Active vows; their product (capped at x2.2) multiplies outgoing damage.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat|Stats") TArray<float> VowMultipliers;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat") EClashAiDifficulty ClashDifficulty = EClashAiDifficulty::Normal;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat") int32 DownedFrames = 40;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat") float AirHitPopCm = 60.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat") float WallBounceSpeed = 1400.f;
	// Projectile spawned by moves flagged Wave (Pause combo B).
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Combat") TSubclassOf<AActor> WaveProjectileClass;

	// ---- runtime API -----------------------------------------------------------------
	// StickWorld: left stick in world XY (camera-relative already applied by the character).
	void PushInput(EConvergenceButton Button, FVector2D StickWorld);
	void SetGuardHeld(bool bHeld) { bGuardHeld = bHeld; }
	void SetLockHeld(bool bHeld) { bLockHeld = bHeld; }

	UFUNCTION(BlueprintCallable, Category = "Combat") void SetLockTarget(AActor* Target) { LockTarget = Target; }
	UFUNCTION(BlueprintPure, Category = "Combat") AActor* GetLockTarget() const { return LockTarget.Get(); }
	UFUNCTION(BlueprintPure, Category = "Combat") ECombatState GetState() const { return State; }
	UFUNCTION(BlueprintPure, Category = "Combat") float GetHealth() const { return Health; }
	UFUNCTION(BlueprintPure, Category = "Combat") float GetStamina() const { return Stamina; }
	UFUNCTION(BlueprintPure, Category = "Combat") int32 GetComboHits() const { return ComboHits; }
	UFUNCTION(BlueprintPure, Category = "Combat") bool IsInvulnerable() const;
	UFUNCTION(BlueprintPure, Category = "Combat") bool CanMoveFreely() const;
	UFUNCTION(BlueprintPure, Category = "Combat") FName GetCurrentFormId() const;
	UFUNCTION(BlueprintPure, Category = "Combat") bool IsInHitstop() const { return HitstopFrames > 0; }
	UFUNCTION(BlueprintCallable, Category = "Combat") void Heal(float Amount) { Health = FMath::Clamp(Health + Amount, 0.f, MaxHealth); }
	// True if the actor is falling / launched (used by abilities and style air level).
	bool IsAirborneNow() const { return IsAirborne(); }

	// Called by an attacker's combat component.
	EHitResponse ReceiveHit(const FCombatHitPayload& Payload, UCombatComponent* Attacker);
	void ApplyHitstop(int32 Frames);
	void ForceState(ECombatState NewState, int32 Frames = 0);

	// Clash handling (called on both participants).
	void BeginClash(UCombatComponent* Opponent, bool bRunMinigame);
	void EndClash(bool bWon);

	int64 GetCombatFrame() const { return CombatFrame; }
	void SetWeaponComponent(USceneComponent* InWeapon) { WeaponComponent = InWeapon; }

	UPROPERTY(BlueprintAssignable, Category = "Combat") FOnCombatStateChanged OnStateChanged;
	UPROPERTY(BlueprintAssignable, Category = "Combat") FOnCombatHit OnHitLanded;
	UPROPERTY(BlueprintAssignable, Category = "Combat") FOnCombatHit OnHitReceived;
	UPROPERTY(BlueprintAssignable, Category = "Combat") FOnMoveStarted OnMoveStarted;
	UPROPERTY(BlueprintAssignable, Category = "Combat") FOnCombatDeath OnDeath;
	UPROPERTY(BlueprintAssignable, Category = "Combat") FOnClashUpdated OnClashUpdated;

protected:
	virtual void BeginPlay() override;
	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

private:
	// ---- fixed step ------------------------------------------------------------------
	void StepFrame();
	void ProcessInputs();
	void StepMove();
	void StepDash();
	void StepReactions();
	void SweepHitboxes();
	void RegenResources();

	// ---- actions ---------------------------------------------------------------------
	bool TryStartAttack(const Convergence::Logic::BufferedInput& In, bool bKeepCombo);
	void StartMove(UMoveDataAsset* Move);
	void StartDash(const Convergence::Logic::BufferedInput& In);
	void DoJump(bool bEnemyStep);
	void SwitchForm(int32 Delta);
	void EndMove();
	void ApplyHitTo(AActor* Victim, UCombatComponent* VictimCombat, const FHitResult& Hit, int32 HitIndex, int32 TargetsThisFrame);
	void Die(AActor* Killer);

	void EnterState(ECombatState NewState);
	void SetHitstopFreeze(bool bFrozen);

	UMoveDataAsset* FindMove(FName MoveId) const;
	Convergence::Logic::CancelState BuildCancelState() const;
	Convergence::Logic::Vec2 ToTargetXY() const;
	bool IsAirborne() const;
	float ComputeOutgoingDamage(const Convergence::Logic::MoveFrameData& M, UCombatComponent* VictimCombat, bool& bOutCrit) const;
	UStyleRankSubsystem* GetStyle() const;
	bool IsPlayer() const;
	void NearestEnemy(int32& OutId, float& OutDistCm) const;

	// ---- state -----------------------------------------------------------------------
	UPROPERTY(Transient) TObjectPtr<UMoveDataAsset> CurrentMove = nullptr;
	UPROPERTY(Transient) TObjectPtr<UReleaseComponent> Release = nullptr;

	TWeakObjectPtr<ACharacter> OwnerCharacter;
	TWeakObjectPtr<AActor> LockTarget;
	TWeakObjectPtr<USceneComponent> WeaponComponent;
	TWeakObjectPtr<UCombatComponent> ClashOpponent;
	TWeakObjectPtr<AActor> LastHitTarget;

	Convergence::Logic::InputBuffer Buffer;
	Convergence::Logic::CancelResolver Cancels;
	Convergence::Logic::ComboContext Combo;
	Convergence::Logic::ClashMinigame ClashGame;

	ECombatState State = ECombatState::Neutral;
	double Accumulator = 0.0;
	int64 CombatFrame = 0;
	int32 HitstopFrames = 0;
	bool bHitstopFrozen = false;
	FVector SavedVelocity = FVector::ZeroVector;

	int32 FrameInMove = 0;
	int32 StateFramesLeft = 0;
	int32 StateFrameCount = 0;
	bool bMoveHasHit = false;
	int32 LastHitIndex = -1;
	TSet<TWeakObjectPtr<AActor>> HitActorsThisHit;
	TArray<FVector> PrevHitboxStart;
	TArray<FVector> PrevHitboxEnd;

	int32 DashFrame = 0;
	FVector DashDirection = FVector::ForwardVector;
	bool bPerfectDodgeAwarded = false;
	ECombatState DashReturnState = ECombatState::Neutral;

	int32 CurrentFormIndex = 0;
	bool bFirstHitAfterSwitchOrStep = false;
	int32 AirActionsRemaining = 1;
	int32 ComboHits = 0;
	int64 LastComboHitFrame = -1000;
	int32 AirHitsTaken = 0;
	int64 JustBlockFrame = -1;

	float Health = 0.f;
	float Stamina = 100.f;
	bool bGuardHeld = false;
	bool bLockHeld = false;
	int64 LastStaminaSpendFrame = -1000;
};
