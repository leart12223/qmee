#pragma once

#include "CoreMinimal.h"
#include "Customization/CharacterCustomizationTypes.h"
#include "GameFramework/SaveGame.h"
#include "ConvergenceSaveGame.generated.h"

UCLASS()
class CONVERGENCE_API UConvergenceSaveGame : public USaveGame
{
	GENERATED_BODY()

public:
	static constexpr int32 CurrentVersion = 1;

	UPROPERTY(SaveGame) int32 Version = CurrentVersion;
	UPROPERTY(SaveGame) FCharacterCustomization Character;
	UPROPERTY(SaveGame) FDateTime SavedAt;
	// Unlock / progression placeholders.
	UPROPERTY(SaveGame) TArray<FName> UnlockedAbilities;
	UPROPERTY(SaveGame) int32 Level = 1;

	static bool Save(const FCharacterCustomization& InCharacter, const FString& SlotName, int32 UserIndex);
	static bool Load(const FString& SlotName, int32 UserIndex, FCharacterCustomization& OutCharacter);

	// JSON export / import for sharing builds outside the save system.
	static FString ToJson(const FCharacterCustomization& InCharacter);
	static bool FromJson(const FString& Json, FCharacterCustomization& OutCharacter);
};
