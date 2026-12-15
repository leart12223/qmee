#pragma once

#include "CoreMinimal.h"
#include "Abilities/AbilityTypes.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "AbilityLibrary.generated.h"

class FJsonObject;

/**
 * Loads convergence/data/abilities.json (shared with the web prototype) on startup.
 * Search order: AbilitiesJsonOverride, <Project>/../data/abilities.json (repo layout),
 * <Project>/Content/Data/abilities.json (packaged builds: add Content/Data to
 * "Additional Non-Asset Directories to Package").
 */
UCLASS(Config = Game)
class CONVERGENCE_API UAbilityLibrary : public UGameInstanceSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;

	UFUNCTION(BlueprintCallable, Category = "Abilities") bool LoadFromFile(const FString& Path);
	bool LoadFromString(const FString& Json, FString* OutError = nullptr);

	UFUNCTION(BlueprintPure, Category = "Abilities") bool FindAbility(FName Id, FAbilityDef& OutDef) const;
	const FAbilityDef* Find(FName Id) const { return Abilities.Find(Id); }

	UFUNCTION(BlueprintPure, Category = "Abilities") TArray<FAbilityDef> GetAbilitiesForRace(FName Race) const;
	UFUNCTION(BlueprintPure, Category = "Abilities") int32 Num() const { return Abilities.Num(); }
	UFUNCTION(BlueprintPure, Category = "Abilities") FString GetLoadedPath() const { return LoadedPath; }

	static EAbilityGameplayType ParseType(const FString& Type);
	static bool ParseAbility(const TSharedPtr<FJsonObject>& Obj, FAbilityDef& Out);

	// Optional explicit path (e.g. from a config or command line -AbilitiesJson=...).
	UPROPERTY(Config) FString AbilitiesJsonOverride;

private:
	TMap<FName, FAbilityDef> Abilities;
	FString LoadedPath;
};
