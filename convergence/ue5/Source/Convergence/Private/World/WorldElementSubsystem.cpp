#include "World/WorldElementSubsystem.h"

#include "DrawDebugHelpers.h"
#include "Engine/World.h"
#include "NiagaraFunctionLibrary.h"

using namespace Convergence::Logic;

static_assert(static_cast<uint8>(ESurfaceState::Toxic) == static_cast<uint8>(SurfaceState::Toxic));
static_assert(static_cast<uint8>(EElementKind::Poison) == static_cast<uint8>(ElementKind::Poison));

namespace
{
	constexpr int32 kMaxSpreadDepth = 3;
}

FIntPoint UWorldElementSubsystem::WorldToCell(const FVector& Location)
{
	return FIntPoint(FMath::FloorToInt(Location.X / kElementCellSizeCm), FMath::FloorToInt(Location.Y / kElementCellSizeCm));
}

FVector UWorldElementSubsystem::CellToWorld(FIntPoint Cell, float Z)
{
	return FVector((Cell.X + 0.5f) * kElementCellSizeCm, (Cell.Y + 0.5f) * kElementCellSizeCm, Z);
}

EElementKind UWorldElementSubsystem::ElementFromName(const FString& Name)
{
	const FTCHARToUTF8 Utf8(*Name.ToLower());
	return static_cast<EElementKind>(ElementFromString(std::string_view(Utf8.Get(), Utf8.Length())));
}

ESurfaceState UWorldElementSubsystem::ApplyElementAt(const FVector& Location, const FGameplayTag& ElementTag, AActor* Source)
{
	// "Element.Fire" -> "fire"
	FString Leaf = ElementTag.ToString();
	int32 Dot = INDEX_NONE;
	if (Leaf.FindLastChar(TEXT('.'), Dot)) Leaf = Leaf.Mid(Dot + 1);
	return ApplyElement(Location, ElementFromName(Leaf), 0.f, Source);
}

ESurfaceState UWorldElementSubsystem::ApplyElement(const FVector& Location, EElementKind Element, float RadiusCm, AActor* /*Source*/)
{
	if (Element == EElementKind::None) return QueryAt(Location);
	const ElementKind E = static_cast<ElementKind>(Element);
	const FIntPoint Centre = WorldToCell(Location);
	const int32 R = FMath::Max(0, FMath::CeilToInt(RadiusCm / kElementCellSizeCm));
	for (int32 Y = -R; Y <= R; ++Y)
	{
		for (int32 X = -R; X <= R; ++X)
		{
			if (R > 0 && FVector2D(X, Y).Size() * kElementCellSizeCm > RadiusCm + kElementCellSizeCm * 0.5f) continue;
			ApplyToCell(Centre + FIntPoint(X, Y), E, static_cast<float>(Location.Z), 0);
		}
	}
	return QueryAt(Location);
}

void UWorldElementSubsystem::ApplyToCell(FIntPoint Cell, ElementKind Element, float Z, int32 SpreadDepth)
{
	const FElementCell* Existing = Cells.Find(Cell);
	const SurfaceState Current = Existing ? static_cast<SurfaceState>(Existing->State) : SurfaceState::None;
	const ElementReaction Reaction = React(Current, Element);
	if (Reaction.Fx == ReactionFx::None && Reaction.Result == Current) return;

	SetCell(Cell, Reaction.Result, Z);
	OnReaction.Broadcast(Cell, static_cast<ESurfaceState>(Reaction.Result), static_cast<uint8>(Reaction.Fx), Reaction.BurstDamage);

	// Spreading reactions (conduct through water, chain explosions...) propagate to neighbours
	// that were in the same source state.
	if (Reaction.Spreads && SpreadDepth < kMaxSpreadDepth)
	{
		static const FIntPoint Dirs[4] = { { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } };
		for (const FIntPoint& D : Dirs)
		{
			const FElementCell* N = Cells.Find(Cell + D);
			if (N && static_cast<SurfaceState>(N->State) == Current && Current != SurfaceState::None)
			{
				ApplyToCell(Cell + D, Element, N->GroundZ, SpreadDepth + 1);
			}
		}
	}
}

void UWorldElementSubsystem::SetCell(FIntPoint Cell, SurfaceState NewState, float Z)
{
	if (NewState == SurfaceState::None)
	{
		Cells.Remove(Cell);
		return;
	}
	FElementCell& C = Cells.FindOrAdd(Cell);
	const bool bChanged = static_cast<SurfaceState>(C.State) != NewState;
	C.State = static_cast<ESurfaceState>(NewState);
	C.RemainingSeconds = DefaultDurationSeconds(NewState);
	C.GroundZ = Z;
	if (bChanged)
	{
		if (const TObjectPtr<UNiagaraSystem>* Vfx = StateVfx.Find(C.State))
		{
			if (*Vfx)
			{
				UNiagaraFunctionLibrary::SpawnSystemAtLocation(GetWorld(), *Vfx, CellToWorld(Cell, Z));
			}
		}
	}
}

ESurfaceState UWorldElementSubsystem::QueryAt(const FVector& Location) const
{
	const FElementCell* C = Cells.Find(WorldToCell(Location));
	return C ? C->State : ESurfaceState::None;
}

float UWorldElementSubsystem::GetMoveSpeedMultAt(const FVector& Location) const
{
	switch (QueryAt(Location))
	{
	case ESurfaceState::Mud:    return 0.6f;
	case ESurfaceState::Frozen: return 1.15f; // slippery: faster but low friction (set by character)
	case ESurfaceState::Wet:    return 0.95f;
	default:                    return 1.f;
	}
}

float UWorldElementSubsystem::GetDamagePerSecondAt(const FVector& Location) const
{
	switch (QueryAt(Location))
	{
	case ESurfaceState::Burning:     return 12.f;
	case ESurfaceState::Electrified: return 8.f;
	case ESurfaceState::Toxic:       return 6.f;
	default:                         return 0.f;
	}
}

void UWorldElementSubsystem::Tick(float DeltaTime)
{
	for (auto It = Cells.CreateIterator(); It; ++It)
	{
		FElementCell& C = It.Value();
		C.RemainingSeconds -= DeltaTime;
		if (C.RemainingSeconds <= 0.f)
		{
			// Burning leaves nothing; Frozen thaws to Wet; others simply expire.
			if (C.State == ESurfaceState::Frozen)
			{
				C.State = ESurfaceState::Wet;
				C.RemainingSeconds = DefaultDurationSeconds(SurfaceState::Wet);
			}
			else
			{
				It.RemoveCurrent();
				continue;
			}
		}
#if ENABLE_DRAW_DEBUG
		if (bDebugDraw)
		{
			static const FColor Colors[] = { FColor::White, FColor::Blue, FColor::Cyan, FColor::Red, FColor::Yellow, FColor(110, 80, 40), FColor::Green };
			DrawDebugBox(GetWorld(), CellToWorld(It.Key(), C.GroundZ), FVector(kElementCellSizeCm * 0.5f, kElementCellSizeCm * 0.5f, 5.f),
				Colors[static_cast<uint8>(C.State)], false, -1.f, 0, 2.f);
		}
#endif
	}
}
