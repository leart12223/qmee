#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Customization/CharacterCustomizationTypes.h"
#include "CustomizationComponent.generated.h"

class UCustomizationCatalog;
class UMaterialInstanceDynamic;
class UMeshComponent;
class USkeletalMeshComponent;
class UStaticMeshComponent;

DECLARE_DYNAMIC_MULTICAST_DELEGATE(FOnCustomizationApplied);

/**
 * Builds a modular character from FCharacterCustomization:
 *  - skinned parts are USkeletalMeshComponents that follow the body via SetLeaderPoseComponent;
 *  - rigid parts are UStaticMeshComponents attached to sockets;
 *  - colours are pushed into dynamic material instances for every material slot whose name
 *    starts with a channel prefix (Skin_, Hair_, Eye_, ClothP_, ClothS_, ClothA_, Glow_).
 */
UCLASS(ClassGroup = (Convergence), meta = (BlueprintSpawnableComponent))
class CONVERGENCE_API UCustomizationComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UCustomizationComponent();

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Customization") TObjectPtr<UCustomizationCatalog> Catalog = nullptr;

	// Material slot-name prefix per colour channel.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Customization") TMap<EColorChannel, FString> SlotPrefixes;

	// Vector parameter names on the master toon material.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Customization") FName ColorParameter = TEXT("BaseColor");
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Customization") FName EmissiveParameter = TEXT("EmissiveColor");
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Customization") float GlowIntensity = 8.f;

	UFUNCTION(BlueprintCallable, Category = "Customization") void ApplyCustomization(const FCharacterCustomization& InData);
	UFUNCTION(BlueprintCallable, Category = "Customization") void SetColor(EColorChannel Channel, FColor Color);
	UFUNCTION(BlueprintCallable, Category = "Customization") void SetPart(EPartSlot Slot, FName PartId);
	UFUNCTION(BlueprintCallable, Category = "Customization") void SetAccessories(const TArray<FName>& PartIds);
	UFUNCTION(BlueprintCallable, Category = "Customization") void SetHeight(float Scale);

	UFUNCTION(BlueprintPure, Category = "Customization") FCharacterCustomization GetData() const { return Data; }
	UFUNCTION(BlueprintPure, Category = "Customization") UMeshComponent* GetSlotComponent(EPartSlot Slot) const;

	// Save / load through UConvergenceSaveGame.
	UFUNCTION(BlueprintCallable, Category = "Customization") bool SaveToSlot(const FString& SlotName, int32 UserIndex = 0) const;
	UFUNCTION(BlueprintCallable, Category = "Customization") bool LoadFromSlot(const FString& SlotName, int32 UserIndex = 0);

	UPROPERTY(BlueprintAssignable, Category = "Customization") FOnCustomizationApplied OnApplied;

protected:
	virtual void BeginPlay() override;

private:
	USkeletalMeshComponent* GetLeader() const;
	UMeshComponent* CreatePartComponent(FName PartId, FName DebugName);
	void DestroyPart(UMeshComponent* Comp);
	void ApplyColorsTo(UMeshComponent* Mesh);
	void ApplyAllColors();
	void Sanitize(FCharacterCustomization& InOut) const;

	UPROPERTY(EditAnywhere, Category = "Customization") FCharacterCustomization Data;

	UPROPERTY(Transient) TMap<EPartSlot, TObjectPtr<UMeshComponent>> SlotComponents;
	UPROPERTY(Transient) TArray<TObjectPtr<UMeshComponent>> AccessoryComponents;
	// MIDs keyed by (component, material index) so recolouring doesn't reallocate.
	UPROPERTY(Transient) TMap<FString, TObjectPtr<UMaterialInstanceDynamic>> Mids;
};
