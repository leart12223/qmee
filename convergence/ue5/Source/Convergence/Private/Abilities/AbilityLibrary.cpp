#include "Abilities/AbilityLibrary.h"

#include "Convergence.h"
#include "Dom/JsonObject.h"
#include "Misc/CommandLine.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"

namespace
{
	// JSON numbers may be null (helpers.py emits None for unused fields).
	float GetNumber(const TSharedPtr<FJsonObject>& Obj, const TCHAR* Field, float Default = 0.f)
	{
		double V = 0.0;
		return (Obj.IsValid() && Obj->TryGetNumberField(Field, V)) ? static_cast<float>(V) : Default;
	}

	FString GetString(const TSharedPtr<FJsonObject>& Obj, const TCHAR* Field, const FString& Default = FString())
	{
		FString V;
		return (Obj.IsValid() && Obj->TryGetStringField(Field, V)) ? V : Default;
	}

	TSharedPtr<FJsonObject> GetObject(const TSharedPtr<FJsonObject>& Obj, const TCHAR* Field)
	{
		const TSharedPtr<FJsonObject>* Out = nullptr;
		return (Obj.IsValid() && Obj->TryGetObjectField(Field, Out) && Out) ? *Out : nullptr;
	}

	FLinearColor ParseHexColor(const FString& Hex, const FLinearColor& Fallback)
	{
		if (Hex.IsEmpty()) return Fallback;
		return FLinearColor(FColor::FromHex(Hex)); // accepts "#rrggbb" / "rrggbb"
	}
}

void UAbilityLibrary::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);

	TArray<FString> Candidates;
	FString CmdPath;
	if (FParse::Value(FCommandLine::Get(), TEXT("AbilitiesJson="), CmdPath)) Candidates.Add(CmdPath);
	if (!AbilitiesJsonOverride.IsEmpty()) Candidates.Add(AbilitiesJsonOverride);
	Candidates.Add(FPaths::ConvertRelativePathToFull(FPaths::Combine(FPaths::ProjectDir(), TEXT(".."), TEXT("data"), TEXT("abilities.json"))));
	Candidates.Add(FPaths::Combine(FPaths::ProjectContentDir(), TEXT("Data"), TEXT("abilities.json")));

	for (const FString& Path : Candidates)
	{
		if (FPaths::FileExists(Path) && LoadFromFile(Path)) return;
	}
	UE_LOG(LogConvergence, Warning, TEXT("AbilityLibrary: abilities.json not found (looked in %d locations)."), Candidates.Num());
}

bool UAbilityLibrary::LoadFromFile(const FString& Path)
{
	FString Json;
	if (!FFileHelper::LoadFileToString(Json, *Path))
	{
		UE_LOG(LogConvergence, Error, TEXT("AbilityLibrary: cannot read %s"), *Path);
		return false;
	}
	FString Error;
	if (!LoadFromString(Json, &Error))
	{
		UE_LOG(LogConvergence, Error, TEXT("AbilityLibrary: %s: %s"), *Path, *Error);
		return false;
	}
	LoadedPath = Path;
	UE_LOG(LogConvergence, Log, TEXT("AbilityLibrary: loaded %d abilities from %s"), Abilities.Num(), *Path);
	return true;
}

bool UAbilityLibrary::LoadFromString(const FString& Json, FString* OutError)
{
	TSharedPtr<FJsonObject> Root;
	const TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(Json);
	if (!FJsonSerializer::Deserialize(Reader, Root) || !Root.IsValid())
	{
		if (OutError) *OutError = Reader->GetErrorMessage();
		return false;
	}
	const TArray<TSharedPtr<FJsonValue>>* List = nullptr;
	if (!Root->TryGetArrayField(TEXT("abilities"), List) || !List)
	{
		if (OutError) *OutError = TEXT("missing 'abilities' array");
		return false;
	}

	Abilities.Reset();
	int32 Skipped = 0;
	for (const TSharedPtr<FJsonValue>& Value : *List)
	{
		FAbilityDef Def;
		if (Value.IsValid() && ParseAbility(Value->AsObject(), Def))
		{
			if (Abilities.Contains(Def.Id))
			{
				UE_LOG(LogConvergence, Warning, TEXT("AbilityLibrary: duplicate id %s (later entry wins)"), *Def.Id.ToString());
			}
			Abilities.Add(Def.Id, MoveTemp(Def));
		}
		else
		{
			++Skipped;
		}
	}
	if (Skipped > 0) UE_LOG(LogConvergence, Warning, TEXT("AbilityLibrary: skipped %d malformed entries"), Skipped);
	return true;
}

EAbilityGameplayType UAbilityLibrary::ParseType(const FString& Type)
{
	static const TMap<FString, EAbilityGameplayType> Map = {
		{ TEXT("projectile"), EAbilityGameplayType::Projectile },
		{ TEXT("beam"), EAbilityGameplayType::Beam },
		{ TEXT("melee"), EAbilityGameplayType::Melee },
		{ TEXT("aoe"), EAbilityGameplayType::Aoe },
		{ TEXT("buff"), EAbilityGameplayType::Buff },
		{ TEXT("debuff"), EAbilityGameplayType::Debuff },
		{ TEXT("bind"), EAbilityGameplayType::Bind },
		{ TEXT("movement"), EAbilityGameplayType::Movement },
		{ TEXT("heal"), EAbilityGameplayType::Heal },
		{ TEXT("summon"), EAbilityGameplayType::Summon },
		{ TEXT("barrier"), EAbilityGameplayType::Barrier },
		{ TEXT("transform"), EAbilityGameplayType::Transform },
		{ TEXT("passive"), EAbilityGameplayType::Passive },
	};
	const EAbilityGameplayType* Found = Map.Find(Type.ToLower());
	return Found ? *Found : EAbilityGameplayType::Unknown;
}

bool UAbilityLibrary::ParseAbility(const TSharedPtr<FJsonObject>& Obj, FAbilityDef& Out)
{
	if (!Obj.IsValid()) return false;
	const FString Id = GetString(Obj, TEXT("id"));
	if (Id.IsEmpty()) return false;

	Out.Id = FName(*Id);
	Out.Name = FText::FromString(GetString(Obj, TEXT("name"), Id));
	Out.Race = FName(*GetString(Obj, TEXT("race"), TEXT("shared")));
	Out.Tree = FName(*GetString(Obj, TEXT("tree")));
	Out.Cooldown = GetNumber(Obj, TEXT("cooldown"));

	if (const TSharedPtr<FJsonObject> Cost = GetObject(Obj, TEXT("cost")))
	{
		Out.Cost.Resource = FName(*GetString(Cost, TEXT("resource"), TEXT("none")).ToLower());
		Out.Cost.Amount = GetNumber(Cost, TEXT("amount"));
	}

	const TSharedPtr<FJsonObject> G = GetObject(Obj, TEXT("gameplay"));
	if (!G.IsValid()) return false;
	const FString TypeStr = GetString(G, TEXT("type"));
	Out.Gameplay.TypeName = FName(*TypeStr);
	Out.Gameplay.Type = ParseType(TypeStr);
	Out.Gameplay.Damage = GetNumber(G, TEXT("damage"));
	Out.Gameplay.Speed = GetNumber(G, TEXT("speed"));
	Out.Gameplay.Range = GetNumber(G, TEXT("range"));
	Out.Gameplay.Radius = GetNumber(G, TEXT("radius"));
	Out.Gameplay.Duration = GetNumber(G, TEXT("duration"));
	Out.Gameplay.Hits = FMath::Max(1, static_cast<int32>(GetNumber(G, TEXT("hits"), 1.f)));
	Out.Gameplay.Element = FName(*GetString(G, TEXT("element"), TEXT("spirit")).ToLower());
	Out.Gameplay.Status = FName(*GetString(G, TEXT("status"), TEXT("none")).ToLower());
	Out.Gameplay.CastTime = GetNumber(G, TEXT("castTime"));

	if (const TSharedPtr<FJsonObject> V = GetObject(Obj, TEXT("vfx")))
	{
		Out.Vfx.Color = ParseHexColor(GetString(V, TEXT("color")), FLinearColor::White);
		Out.Vfx.Color2 = ParseHexColor(GetString(V, TEXT("color2")), Out.Vfx.Color);
		Out.Vfx.Shape = FName(*GetString(V, TEXT("shape"), TEXT("orb")));
	}
	return true;
}

bool UAbilityLibrary::FindAbility(FName Id, FAbilityDef& OutDef) const
{
	if (const FAbilityDef* D = Abilities.Find(Id))
	{
		OutDef = *D;
		return true;
	}
	return false;
}

TArray<FAbilityDef> UAbilityLibrary::GetAbilitiesForRace(FName Race) const
{
	TArray<FAbilityDef> Out;
	for (const TPair<FName, FAbilityDef>& Pair : Abilities)
	{
		if (Pair.Value.Race == Race || Pair.Value.Race == TEXT("shared")) Out.Add(Pair.Value);
	}
	return Out;
}
