#include "Character/ConvergenceCharacter.h"

#include "Abilities/AbilityExecutorComponent.h"
#include "Camera/CameraComponent.h"
#include "Combat/CombatComponent.h"
#include "Combat/ReleaseComponent.h"
#include "Components/CapsuleComponent.h"
#include "Customization/CustomizationComponent.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/SpringArmComponent.h"
#include "World/WorldElementSubsystem.h"

AConvergenceCharacter::AConvergenceCharacter()
{
	PrimaryActorTick.bCanEverTick = true;

	Combat = CreateDefaultSubobject<UCombatComponent>(TEXT("Combat"));
	Release = CreateDefaultSubobject<UReleaseComponent>(TEXT("Release"));
	Customization = CreateDefaultSubobject<UCustomizationComponent>(TEXT("Customization"));
	Abilities = CreateDefaultSubobject<UAbilityExecutorComponent>(TEXT("Abilities"));

	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(RootComponent);
	CameraBoom->TargetArmLength = 450.f;
	CameraBoom->bUsePawnControlRotation = true;
	CameraBoom->bEnableCameraLag = true;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);

	bUseControllerRotationYaw = false;
	GetCharacterMovement()->bOrientRotationToMovement = true;
	GetCharacterMovement()->JumpZVelocity = 750.f;
	GetCharacterMovement()->AirControl = 0.5f;
	GetCharacterMovement()->GravityScale = 2.f; // snappier action-game arcs (LaunchVelocityForHeight assumes 2g)
	JumpMaxCount = 1; // air jumps are handled by UCombatComponent (air actions)
}

void AConvergenceCharacter::BeginPlay()
{
	Super::BeginPlay();
	if (const APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
		{
			if (DefaultMappingContext) Sub->AddMappingContext(DefaultMappingContext, MappingPriority);
		}
	}
	if (Release && Combat) Release->Race = Release->Race ? Release->Race : Combat->Race;
}

void AConvergenceCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	UEnhancedInputComponent* EIC = Cast<UEnhancedInputComponent>(PlayerInputComponent);
	if (!EIC) return;

	auto BindStarted = [EIC, this](UInputAction* Action, void (AConvergenceCharacter::*Fn)())
	{
		if (Action) EIC->BindAction(Action, ETriggerEvent::Started, this, Fn);
	};
	auto BindCompleted = [EIC, this](UInputAction* Action, void (AConvergenceCharacter::*Fn)())
	{
		if (Action) EIC->BindAction(Action, ETriggerEvent::Completed, this, Fn);
	};

	if (IA_Move)
	{
		EIC->BindAction(IA_Move, ETriggerEvent::Triggered, this, &AConvergenceCharacter::OnMove);
		EIC->BindAction(IA_Move, ETriggerEvent::Completed, this, &AConvergenceCharacter::OnMove);
	}
	if (IA_Look) EIC->BindAction(IA_Look, ETriggerEvent::Triggered, this, &AConvergenceCharacter::OnLook);

	BindStarted(IA_Light, &AConvergenceCharacter::OnLight);
	BindStarted(IA_Heavy, &AConvergenceCharacter::OnHeavy);
	BindStarted(IA_Special, &AConvergenceCharacter::OnSpecial);
	BindStarted(IA_Jump, &AConvergenceCharacter::OnJump);
	BindStarted(IA_Movement, &AConvergenceCharacter::OnMovement);
	BindStarted(IA_Guard, &AConvergenceCharacter::OnGuardStart);
	BindCompleted(IA_Guard, &AConvergenceCharacter::OnGuardEnd);
	BindStarted(IA_Lock, &AConvergenceCharacter::OnLockStart);
	BindCompleted(IA_Lock, &AConvergenceCharacter::OnLockEnd);
	BindStarted(IA_Radial, &AConvergenceCharacter::OnRadialStart);
	BindCompleted(IA_Radial, &AConvergenceCharacter::OnRadialEnd);
	BindStarted(IA_FormLeft, &AConvergenceCharacter::OnFormLeft);
	BindStarted(IA_FormRight, &AConvergenceCharacter::OnFormRight);
	BindStarted(IA_AssistUp, &AConvergenceCharacter::OnAssistUp);
	BindStarted(IA_AssistDown, &AConvergenceCharacter::OnAssistDown);
	BindStarted(IA_L3, &AConvergenceCharacter::OnL3);
	BindStarted(IA_R3, &AConvergenceCharacter::OnR3);
}

// -------------------------------------------------------------------------------------

FVector2D AConvergenceCharacter::StickWorld() const
{
	// Camera-relative stick -> world XY.
	const FRotator Yaw(0.0, GetControlRotation().Yaw, 0.0);
	const FVector Fwd = FRotationMatrix(Yaw).GetUnitAxis(EAxis::X);
	const FVector Right = FRotationMatrix(Yaw).GetUnitAxis(EAxis::Y);
	const FVector W = Fwd * LastMoveInput.Y + Right * LastMoveInput.X;
	return FVector2D(W.X, W.Y);
}

void AConvergenceCharacter::Press(EConvergenceButton Button)
{
	if (Combat) Combat->PushInput(Button, StickWorld());
}

void AConvergenceCharacter::OnMove(const FInputActionValue& Value)
{
	LastMoveInput = Value.Get<FVector2D>();
	if (!Combat || !Combat->CanMoveFreely() || bRadialOpen) return;
	const FVector2D W = StickWorld();
	AddMovementInput(FVector(W.X, W.Y, 0.0), 1.f);
}

void AConvergenceCharacter::OnLook(const FInputActionValue& Value)
{
	if (bRadialOpen) return; // right stick selects radial slot instead (UI handles it)
	const FVector2D V = Value.Get<FVector2D>();
	AddControllerYawInput(V.X);
	AddControllerPitchInput(V.Y);
}

void AConvergenceCharacter::OnSpecial()
{
	Press(EConvergenceButton::Special);
	if (Abilities) Abilities->TryActivateSelected(GetLockTarget());
}

void AConvergenceCharacter::OnGuardStart()
{
	if (!Combat) return;
	Combat->SetGuardHeld(true);
	Press(EConvergenceButton::Guard); // press timestamp feeds the 4 f Just Block window
}

void AConvergenceCharacter::OnGuardEnd()
{
	if (Combat) Combat->SetGuardHeld(false);
}

void AConvergenceCharacter::OnLockStart()
{
	if (Combat) Combat->SetLockHeld(true);
	ToggleLockOn();
}

void AConvergenceCharacter::OnLockEnd()
{
	if (Combat) Combat->SetLockHeld(false);
}

void AConvergenceCharacter::OnRadialStart()
{
	bRadialOpen = true;
	OnRadialMenu.Broadcast(true);
}

void AConvergenceCharacter::OnRadialEnd()
{
	bRadialOpen = false;
	OnRadialMenu.Broadcast(false);
}

void AConvergenceCharacter::OnAssistUp()
{
	Press(EConvergenceButton::AssistUp);
	OnAssistCalled.Broadcast(0);
}

void AConvergenceCharacter::OnAssistDown()
{
	Press(EConvergenceButton::AssistDown);
	OnAssistCalled.Broadcast(1);
}

void AConvergenceCharacter::OnL3()
{
	const double Now = GetWorld()->GetTimeSeconds();
	L3PressTime = Now;
	if (R3PressTime >= 0.0 && Now - R3PressTime <= ChordWindowSeconds)
	{
		bTauntPending = false;
		Press(EConvergenceButton::Release);
	}
}

void AConvergenceCharacter::OnR3()
{
	const double Now = GetWorld()->GetTimeSeconds();
	R3PressTime = Now;
	if (L3PressTime >= 0.0 && Now - L3PressTime <= ChordWindowSeconds)
	{
		bTauntPending = false;
		Press(EConvergenceButton::Release);
	}
	else
	{
		bTauntPending = true; // resolved in Tick once the chord window passes
	}
}

void AConvergenceCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);

	if (bTauntPending && GetWorld()->GetTimeSeconds() - R3PressTime > ChordWindowSeconds)
	{
		bTauntPending = false;
		Press(EConvergenceButton::Taunt);
	}

	// Keep the weapon mesh (with blade sockets) wired into the combat hitboxes.
	if (Combat && Customization)
	{
		Combat->SetWeaponComponent(Customization->GetSlotComponent(EPartSlot::Weapon));
	}

	// Surface effects from the element grid (mud slows, burning hurts, ...).
	if (UWorldElementSubsystem* Elements = GetWorld()->GetSubsystem<UWorldElementSubsystem>())
	{
		const FVector Feet = GetActorLocation() - FVector(0, 0, GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
		GetCharacterMovement()->MaxWalkSpeed = GetClass()->GetDefaultObject<AConvergenceCharacter>()->GetCharacterMovement()->MaxWalkSpeed
			* Elements->GetMoveSpeedMultAt(Feet);
		const float Dps = Elements->GetDamagePerSecondAt(Feet);
		if (Dps > 0.f && Combat) Combat->Heal(-Dps * DeltaSeconds);
	}

	// Release lock if the target died / went out of range.
	if (AActor* T = GetLockTarget())
	{
		const UCombatComponent* TC = T->FindComponentByClass<UCombatComponent>();
		if (FVector::Dist(T->GetActorLocation(), GetActorLocation()) > LockOnRangeCm * 1.2f || (TC && TC->GetHealth() <= 0.f))
		{
			Combat->SetLockTarget(nullptr);
		}
	}
}

// -------------------------------------------------------------------------------------

AActor* AConvergenceCharacter::GetLockTarget() const
{
	return Combat ? Combat->GetLockTarget() : nullptr;
}

void AConvergenceCharacter::ToggleLockOn()
{
	if (!Combat) return;
	if (Combat->GetLockTarget())
	{
		Combat->SetLockTarget(nullptr);
		return;
	}
	Combat->SetLockTarget(FindBestLockTarget());
}

AActor* AConvergenceCharacter::FindBestLockTarget() const
{
	// Score = distance weighted by angle from camera forward.
	const FVector CamFwd = GetControlRotation().Vector().GetSafeNormal2D();
	AActor* Best = nullptr;
	float BestScore = TNumericLimits<float>::Max();
	for (TActorIterator<AConvergenceCharacter> It(GetWorld()); It; ++It)
	{
		AConvergenceCharacter* Other = *It;
		if (Other == this || !Other->Combat || Other->Combat->GetHealth() <= 0.f) continue;
		const FVector To = Other->GetActorLocation() - GetActorLocation();
		const float Dist = static_cast<float>(To.Size());
		if (Dist > LockOnRangeCm) continue;
		const float Dot = static_cast<float>(FVector::DotProduct(CamFwd, To.GetSafeNormal2D()));
		const float Score = Dist * (2.f - Dot);
		if (Score < BestScore)
		{
			BestScore = Score;
			Best = Other;
		}
	}
	return Best;
}
