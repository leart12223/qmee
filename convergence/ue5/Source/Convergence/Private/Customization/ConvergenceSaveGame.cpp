#include "Customization/ConvergenceSaveGame.h"

#include "Convergence.h"
#include "JsonObjectConverter.h"
#include "Kismet/GameplayStatics.h"

bool UConvergenceSaveGame::Save(const FCharacterCustomization& InCharacter, const FString& SlotName, int32 UserIndex)
{
	UConvergenceSaveGame* SaveObj = Cast<UConvergenceSaveGame>(UGameplayStatics::CreateSaveGameObject(UConvergenceSaveGame::StaticClass()));
	if (!SaveObj) return false;
	if (UGameplayStatics::DoesSaveGameExist(SlotName, UserIndex))
	{
		// Preserve progression already in the slot.
		if (UConvergenceSaveGame* Existing = Cast<UConvergenceSaveGame>(UGameplayStatics::LoadGameFromSlot(SlotName, UserIndex)))
		{
			SaveObj->UnlockedAbilities = Existing->UnlockedAbilities;
			SaveObj->Level = Existing->Level;
		}
	}
	SaveObj->Version = CurrentVersion;
	SaveObj->Character = InCharacter;
	SaveObj->SavedAt = FDateTime::UtcNow();
	const bool bOk = UGameplayStatics::SaveGameToSlot(SaveObj, SlotName, UserIndex);
	UE_LOG(LogConvergence, Log, TEXT("Saved character '%s' to slot %s: %s"), *InCharacter.CharacterName, *SlotName, bOk ? TEXT("ok") : TEXT("FAILED"));
	return bOk;
}

bool UConvergenceSaveGame::Load(const FString& SlotName, int32 UserIndex, FCharacterCustomization& OutCharacter)
{
	if (!UGameplayStatics::DoesSaveGameExist(SlotName, UserIndex)) return false;
	const UConvergenceSaveGame* SaveObj = Cast<UConvergenceSaveGame>(UGameplayStatics::LoadGameFromSlot(SlotName, UserIndex));
	if (!SaveObj) return false;
	if (SaveObj->Version > CurrentVersion)
	{
		UE_LOG(LogConvergence, Warning, TEXT("Save slot %s has newer version %d (current %d)"), *SlotName, SaveObj->Version, CurrentVersion);
		return false;
	}
	OutCharacter = SaveObj->Character;
	return true;
}

FString UConvergenceSaveGame::ToJson(const FCharacterCustomization& InCharacter)
{
	FString Out;
	FJsonObjectConverter::UStructToJsonObjectString(InCharacter, Out);
	return Out;
}

bool UConvergenceSaveGame::FromJson(const FString& Json, FCharacterCustomization& OutCharacter)
{
	return FJsonObjectConverter::JsonObjectStringToUStruct(Json, &OutCharacter);
}
