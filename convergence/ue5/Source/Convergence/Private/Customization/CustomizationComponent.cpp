#include "Customization/CustomizationComponent.h"

#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Convergence.h"
#include "Customization/ConvergenceSaveGame.h"
#include "Customization/CustomizationCatalog.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/Actor.h"
#include "GameFramework/Character.h"
#include "Logic/CustomizationRules.h"
#include "Materials/MaterialInstanceDynamic.h"

FLinearColor FCharacterCustomization::GetLinearColor(EColorChannel Channel) const
{
	const FColor* C = Colors.Find(Channel);
	return C ? FLinearColor(*C) : FLinearColor::White; // FLinearColor(FColor) performs sRGB -> linear
}

UCustomizationComponent::UCustomizationComponent()
{
	PrimaryComponentTick.bCanEverTick = false;
	SlotPrefixes.Add(EColorChannel::Skin, TEXT("Skin_"));
	SlotPrefixes.Add(EColorChannel::Hair, TEXT("Hair_"));
	SlotPrefixes.Add(EColorChannel::Eye, TEXT("Eye_"));
	SlotPrefixes.Add(EColorChannel::ClothPrimary, TEXT("ClothP_"));
	SlotPrefixes.Add(EColorChannel::ClothSecondary, TEXT("ClothS_"));
	SlotPrefixes.Add(EColorChannel::ClothAccent, TEXT("ClothA_"));
	SlotPrefixes.Add(EColorChannel::Glow, TEXT("Glow_"));
}

void UCustomizationComponent::BeginPlay()
{
	Super::BeginPlay();
	ApplyCustomization(Data);
}

USkeletalMeshComponent* UCustomizationComponent::GetLeader() const
{
	if (const ACharacter* C = Cast<ACharacter>(GetOwner())) return C->GetMesh();
	return GetOwner() ? GetOwner()->FindComponentByClass<USkeletalMeshComponent>() : nullptr;
}

UMeshComponent* UCustomizationComponent::GetSlotComponent(EPartSlot Slot) const
{
	const TObjectPtr<UMeshComponent>* Found = SlotComponents.Find(Slot);
	return Found ? Found->Get() : nullptr;
}

void UCustomizationComponent::Sanitize(FCharacterCustomization& D) const
{
	using namespace Convergence::Logic;
	D.Height = ClampHeight(D.Height);
	const bool bHybridHollow = D.Power.bHybrid && D.Power.HybridSecondary == EConvergenceRace::Hollow;
	if (!MaskSlotAllowed(static_cast<Race>(D.Race), bHybridHollow))
	{
		D.Parts.Remove(EPartSlot::Mask);
	}
	if (D.Accessories.Num() > kMaxAccessories)
	{
		D.Accessories.SetNum(kMaxAccessories);
	}
	if (D.Power.Quincy.SchriftLetter.Len() != 1 || !FChar::IsAlpha(D.Power.Quincy.SchriftLetter[0]))
	{
		D.Power.Quincy.SchriftLetter = TEXT("A");
	}
	D.Power.Quincy.SchriftLetter = D.Power.Quincy.SchriftLetter.ToUpper();
	if (Catalog)
	{
		for (auto It = D.Parts.CreateIterator(); It; ++It)
		{
			const FCustomizationPart* Part = Catalog->FindPart(It.Value());
			if (It.Value() != NAME_None && (!Part || !Catalog->IsAllowed(*Part, D.Race) || Part->Slot != It.Key()))
			{
				UE_LOG(LogConvergence, Warning, TEXT("Customization: dropping invalid part %s"), *It.Value().ToString());
				It.RemoveCurrent();
			}
		}
		D.Accessories.RemoveAll([this, &D](FName Id)
		{
			const FCustomizationPart* Part = Catalog->FindPart(Id);
			return !Part || !Catalog->IsAllowed(*Part, D.Race);
		});
	}
}

void UCustomizationComponent::ApplyCustomization(const FCharacterCustomization& InData)
{
	Data = InData;
	Sanitize(Data);

	USkeletalMeshComponent* Leader = GetLeader();
	if (!Leader) return;

	// Body mesh per body type.
	if (Catalog)
	{
		if (const TSoftObjectPtr<USkeletalMesh>* Body = Catalog->BodyMeshes.Find(Data.BodyType))
		{
			if (USkeletalMesh* BodyMesh = Body->LoadSynchronous())
			{
				Leader->SetSkeletalMesh(BodyMesh);
			}
		}
	}
	SetHeight(Data.Height);

	// Rebuild slot parts.
	for (auto& Pair : SlotComponents) DestroyPart(Pair.Value);
	SlotComponents.Reset();
	for (const TPair<EPartSlot, FName>& Pair : Data.Parts)
	{
		if (UMeshComponent* Comp = CreatePartComponent(Pair.Value, *UEnum::GetValueAsString(Pair.Key)))
		{
			SlotComponents.Add(Pair.Key, Comp);
		}
	}
	SetAccessories(Data.Accessories);
	ApplyAllColors();
	OnApplied.Broadcast();
}

UMeshComponent* UCustomizationComponent::CreatePartComponent(FName PartId, FName DebugName)
{
	if (!Catalog || PartId == NAME_None) return nullptr;
	const FCustomizationPart* Part = Catalog->FindPart(PartId);
	USkeletalMeshComponent* Leader = GetLeader();
	AActor* Owner = GetOwner();
	if (!Part || !Leader || !Owner) return nullptr;

	const FName CompName = MakeUniqueObjectName(Owner, UMeshComponent::StaticClass(), FName(*FString::Printf(TEXT("Part_%s_%s"), *DebugName.ToString(), *PartId.ToString())));

	if (USkeletalMesh* SkMesh = Part->SkeletalMesh.LoadSynchronous())
	{
		USkeletalMeshComponent* Comp = NewObject<USkeletalMeshComponent>(Owner, CompName);
		Comp->SetupAttachment(Leader);
		Comp->SetSkeletalMesh(SkMesh);
		Comp->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Comp->RegisterComponent();
		// Follow the body's pose; no own animation evaluation.
		Comp->SetLeaderPoseComponent(Leader, /*bForceUpdate*/ true);
		Owner->AddInstanceComponent(Comp);
		ApplyColorsTo(Comp);
		return Comp;
	}
	if (UStaticMesh* StMesh = Part->StaticMesh.LoadSynchronous())
	{
		UStaticMeshComponent* Comp = NewObject<UStaticMeshComponent>(Owner, CompName);
		Comp->SetupAttachment(Leader, Part->AttachSocket);
		Comp->SetStaticMesh(StMesh);
		Comp->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		Comp->RegisterComponent();
		Owner->AddInstanceComponent(Comp);
		ApplyColorsTo(Comp);
		return Comp;
	}
	return nullptr;
}

void UCustomizationComponent::DestroyPart(UMeshComponent* Comp)
{
	if (!Comp) return;
	for (auto It = Mids.CreateIterator(); It; ++It)
	{
		if (It.Key().StartsWith(Comp->GetName() + TEXT("#"))) It.RemoveCurrent();
	}
	if (AActor* Owner = GetOwner()) Owner->RemoveInstanceComponent(Comp);
	Comp->DestroyComponent();
}

void UCustomizationComponent::SetPart(EPartSlot Slot, FName PartId)
{
	if (TObjectPtr<UMeshComponent>* Existing = SlotComponents.Find(Slot))
	{
		DestroyPart(*Existing);
		SlotComponents.Remove(Slot);
	}
	Data.Parts.Add(Slot, PartId);
	Sanitize(Data);
	if (const FName* Valid = Data.Parts.Find(Slot))
	{
		if (UMeshComponent* Comp = CreatePartComponent(*Valid, *UEnum::GetValueAsString(Slot)))
		{
			SlotComponents.Add(Slot, Comp);
		}
	}
	OnApplied.Broadcast();
}

void UCustomizationComponent::SetAccessories(const TArray<FName>& PartIds)
{
	for (UMeshComponent* Comp : AccessoryComponents) DestroyPart(Comp);
	AccessoryComponents.Reset();
	Data.Accessories = PartIds;
	Sanitize(Data);
	for (const FName& Id : Data.Accessories)
	{
		if (UMeshComponent* Comp = CreatePartComponent(Id, TEXT("Accessory")))
		{
			AccessoryComponents.Add(Comp);
		}
	}
}

void UCustomizationComponent::SetHeight(float Scale)
{
	Data.Height = Convergence::Logic::ClampHeight(Scale);
	if (USkeletalMeshComponent* Leader = GetLeader())
	{
		// Uniform scale on the body; capsule scaling is left to the character (see README).
		Leader->SetRelativeScale3D(FVector(Data.Height));
	}
}

void UCustomizationComponent::SetColor(EColorChannel Channel, FColor Color)
{
	Data.Colors.Add(Channel, Color);
	ApplyAllColors();
}

void UCustomizationComponent::ApplyAllColors()
{
	if (USkeletalMeshComponent* Leader = GetLeader()) ApplyColorsTo(Leader);
	for (auto& Pair : SlotComponents) ApplyColorsTo(Pair.Value);
	for (UMeshComponent* Comp : AccessoryComponents) ApplyColorsTo(Comp);
}

void UCustomizationComponent::ApplyColorsTo(UMeshComponent* Mesh)
{
	if (!Mesh) return;
	const TArray<FName> SlotNames = Mesh->GetMaterialSlotNames();
	for (const FName& SlotName : SlotNames)
	{
		const FString SlotStr = SlotName.ToString();
		for (const TPair<EColorChannel, FString>& Prefix : SlotPrefixes)
		{
			if (!SlotStr.StartsWith(Prefix.Value, ESearchCase::IgnoreCase)) continue;

			const int32 Index = Mesh->GetMaterialIndex(SlotName);
			if (Index == INDEX_NONE) break;

			const FString Key = FString::Printf(TEXT("%s#%d"), *Mesh->GetName(), Index);
			UMaterialInstanceDynamic* Mid = nullptr;
			if (TObjectPtr<UMaterialInstanceDynamic>* Found = Mids.Find(Key))
			{
				Mid = *Found;
			}
			if (!Mid)
			{
				Mid = Mesh->CreateDynamicMaterialInstance(Index);
				if (!Mid) break;
				Mids.Add(Key, Mid);
			}

			const FLinearColor Color = Data.GetLinearColor(Prefix.Key);
			if (Prefix.Key == EColorChannel::Glow)
			{
				Mid->SetVectorParameterValue(EmissiveParameter, Color * GlowIntensity);
			}
			Mid->SetVectorParameterValue(ColorParameter, Color);
			break;
		}
	}
}

bool UCustomizationComponent::SaveToSlot(const FString& SlotName, int32 UserIndex) const
{
	return UConvergenceSaveGame::Save(Data, SlotName, UserIndex);
}

bool UCustomizationComponent::LoadFromSlot(const FString& SlotName, int32 UserIndex)
{
	FCharacterCustomization Loaded;
	if (!UConvergenceSaveGame::Load(SlotName, UserIndex, Loaded)) return false;
	ApplyCustomization(Loaded);
	return true;
}
