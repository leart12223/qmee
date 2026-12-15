#pragma once

#include "CoreMinimal.h"
#include "Combat/CombatTypes.h"
#include "GameFramework/Character.h"
#include "InputActionValue.h"
#include "ConvergenceCharacter.generated.h"

class UAbilityExecutorComponent;
class UCameraComponent;
class UCombatComponent;
class UCustomizationComponent;
class UInputAction;
class UInputMappingContext;
class UReleaseComponent;
class USpringArmComponent;

DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnRadialMenu, bool, bOpen);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FOnAssistCalled, int32, AssistIndex);

/**
 * Player / NPC character. Gamepad layout:
 *  X Light, Y Heavy, B Special, A Jump, RT Movement tech, LT Guard, RB Lock-on, LB Radial,
 *  D-pad L/R form switch, D-pad U/D assists, L3+R3 Release, R3 Taunt.
 * All combat inputs are forwarded to UCombatComponent which buffers them at 60 Hz.
 */
UCLASS()
class CONVERGENCE_API AConvergenceCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	AConvergenceCharacter();

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components") TObjectPtr<UCombatComponent> Combat;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components") TObjectPtr<UReleaseComponent> Release;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components") TObjectPtr<UCustomizationComponent> Customization;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components") TObjectPtr<UAbilityExecutorComponent> Abilities;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components") TObjectPtr<USpringArmComponent> CameraBoom;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Components") TObjectPtr<UCameraComponent> FollowCamera;

	// ---- Enhanced Input assets (create in /Game/Input and assign in the BP subclass) ----
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputMappingContext> DefaultMappingContext;
	UPROPERTY(EditAnywhere, Category = "Input") int32 MappingPriority = 0;
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_Move;
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_Look;
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_Light;      // X
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_Heavy;      // Y
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_Special;    // B
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_Jump;       // A
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_Movement;   // RT
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_Guard;      // LT
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_Lock;       // RB
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_Radial;     // LB
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_FormLeft;   // D-pad L
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_FormRight;  // D-pad R
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_AssistUp;   // D-pad U
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_AssistDown; // D-pad D
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_L3;
	UPROPERTY(EditAnywhere, Category = "Input") TObjectPtr<UInputAction> IA_R3;

	// L3 and R3 pressed within this many seconds = Release; R3 alone after it = Taunt.
	UPROPERTY(EditAnywhere, Category = "Input") float ChordWindowSeconds = 0.1f;
	UPROPERTY(EditAnywhere, Category = "Lock-On") float LockOnRangeCm = 2500.f;

	UPROPERTY(BlueprintAssignable, Category = "Input") FOnRadialMenu OnRadialMenu;
	UPROPERTY(BlueprintAssignable, Category = "Input") FOnAssistCalled OnAssistCalled;

	UFUNCTION(BlueprintCallable, Category = "Lock-On") void ToggleLockOn();
	UFUNCTION(BlueprintPure, Category = "Lock-On") AActor* GetLockTarget() const;

	virtual void Tick(float DeltaSeconds) override;

protected:
	virtual void BeginPlay() override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;

private:
	void OnMove(const FInputActionValue& Value);
	void OnLook(const FInputActionValue& Value);
	void OnLight()      { Press(EConvergenceButton::Light); }
	void OnHeavy()      { Press(EConvergenceButton::Heavy); }
	void OnSpecial();
	void OnJump()       { Press(EConvergenceButton::Jump); }
	void OnMovement()   { Press(EConvergenceButton::Movement); }
	void OnGuardStart();
	void OnGuardEnd();
	void OnLockStart();
	void OnLockEnd();
	void OnRadialStart();
	void OnRadialEnd();
	void OnFormLeft()   { Press(EConvergenceButton::FormLeft); }
	void OnFormRight()  { Press(EConvergenceButton::FormRight); }
	void OnAssistUp();
	void OnAssistDown();
	void OnL3();
	void OnR3();

	void Press(EConvergenceButton Button);
	FVector2D StickWorld() const;
	AActor* FindBestLockTarget() const;

	FVector2D LastMoveInput = FVector2D::ZeroVector;
	double L3PressTime = -1.0;
	double R3PressTime = -1.0;
	bool bTauntPending = false;
	bool bRadialOpen = false;
};
