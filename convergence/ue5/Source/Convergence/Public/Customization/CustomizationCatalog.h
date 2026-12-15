#pragma once

#include "CoreMinimal.h"
#include "Customization/CharacterCustomizationTypes.h"
#include "Engine/DataAsset.h"
#include "CustomizationCatalog.generated.h"

class USkeletalMesh;
class UStaticMesh;

USTRUCT(BlueprintType)
struct FCustomizationPart
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Part") FName PartId;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Part") FText DisplayName;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Part") EPartSlot Slot = EPartSlot::Outfit;
	// Skinned parts follow the body via SetLeaderPoseComponent.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Part") TSoftObjectPtr<USkeletalMesh> SkeletalMesh;
	// Rigid parts (weapons, sheaths, some accessories) attach to AttachSocket instead.
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Part") TSoftObjectPtr<UStaticMesh> StaticMesh;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Part") FName AttachSocket;
	// Races allowed to equip this part (empty = all).
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Part") TArray<EConvergenceRace> AllowedRaces;
	// Body types this mesh is authored for (empty = all; otherwise a morph/variant is required).
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Part") TArray<EBodyType> BodyTypes;
};

UCLASS(BlueprintType)
class CONVERGENCE_API UCustomizationCatalog : public UPrimaryDataAsset
{
	GENERATED_BODY()

public:
	// Base body per body type (leader pose component mesh).
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Catalog") TMap<EBodyType, TSoftObjectPtr<USkeletalMesh>> BodyMeshes;
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Catalog") TArray<FCustomizationPart> Parts;

	const FCustomizationPart* FindPart(FName PartId) const
	{
		return Parts.FindByPredicate([PartId](const FCustomizationPart& P) { return P.PartId == PartId; });
	}

	bool IsAllowed(const FCustomizationPart& Part, EConvergenceRace Race) const
	{
		return Part.AllowedRaces.Num() == 0 || Part.AllowedRaces.Contains(Race);
	}

	virtual FPrimaryAssetId GetPrimaryAssetId() const override
	{
		return FPrimaryAssetId(TEXT("CustomizationCatalog"), GetFName());
	}
};
