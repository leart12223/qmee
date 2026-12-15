#include "Combat/MoveDataAsset.h"

using namespace Convergence::Logic;

namespace
{
	uint32 ToLogicFlags(uint8 F)
	{
		// EMoveFlags bit layout matches Logic::MoveFlag for the first 8 bits.
		static_assert(static_cast<uint32>(EMoveFlags::Heavy) == static_cast<uint32>(MoveFlag::Heavy));
		static_assert(static_cast<uint32>(EMoveFlags::Launcher) == static_cast<uint32>(MoveFlag::Launcher));
		static_assert(static_cast<uint32>(EMoveFlags::MultiHit) == static_cast<uint32>(MoveFlag::MultiHit));
		static_assert(static_cast<uint32>(EMoveFlags::WallBounce) == static_cast<uint32>(MoveFlag::WallBounce));
		static_assert(static_cast<uint32>(EMoveFlags::OTG) == static_cast<uint32>(MoveFlag::OTG));
		static_assert(static_cast<uint32>(EMoveFlags::Wave) == static_cast<uint32>(MoveFlag::Wave));
		static_assert(static_cast<uint32>(EMoveFlags::UntilLand) == static_cast<uint32>(MoveFlag::UntilLand));
		static_assert(static_cast<uint32>(EMoveFlags::Travel) == static_cast<uint32>(MoveFlag::Travel));
		return static_cast<uint32>(F);
	}
}

MoveFrameData FMoveFrameRow::ToLogic() const
{
	MoveFrameData Out;
	Out.Startup           = Startup;
	Out.Active            = Active;
	Out.Recovery          = Recovery;
	Out.AttackCancelFrame = AttackCancelFrame;
	Out.StepCancelFrame   = StepCancelFrame;
	Out.Hits              = Hits;
	Out.DamagePerHit      = Damage;
	Out.Hitstop           = Hitstop;
	Out.StyleBase         = StyleBase;
	Out.ClashWeight       = static_cast<int>(ClashWeight);
	Out.MoveStun          = MoveStun;
	Out.LaunchHeightCm    = LaunchHeightCm;
	Out.TravelCm          = TravelCm;
	Out.Flags             = ToLogicFlags(Flags);
	return Out;
}

FMoveFrameRow FMoveFrameRow::FromLogic(const MoveFrameData& In)
{
	FMoveFrameRow Row;
	Row.Startup           = In.Startup;
	Row.Active            = In.Active;
	Row.Recovery          = In.Recovery;
	Row.AttackCancelFrame = In.AttackCancelFrame;
	Row.StepCancelFrame   = In.StepCancelFrame;
	Row.Hits              = In.Hits;
	Row.Damage            = In.DamagePerHit;
	Row.Hitstop           = In.Hitstop;
	Row.MoveStun          = In.MoveStun;
	Row.StyleBase         = In.StyleBase;
	Row.ClashWeight       = static_cast<EClashClass>(FMath::Clamp(In.ClashWeight, 1, 3));
	Row.LaunchHeightCm    = In.LaunchHeightCm;
	Row.TravelCm          = In.TravelCm;
	Row.Flags             = static_cast<uint8>(In.Flags & 0xFFu);
	return Row;
}

FMoveFrameRow UMoveDataAsset::GetFrames() const
{
	if (!FrameRowOverride.IsNull())
	{
		if (const FMoveFrameRow* Row = FrameRowOverride.GetRow<FMoveFrameRow>(TEXT("UMoveDataAsset::GetFrames")))
		{
			return *Row;
		}
	}
	return Frames;
}

const MoveFrameData& UMoveDataAsset::GetLogic() const
{
	if (!bLogicCached)
	{
		MoveIdAnsi = TCHAR_TO_UTF8(*MoveId.ToString());
		CachedLogic = GetFrames().ToLogic();
		CachedLogic.Id = MoveIdAnsi;
		bLogicCached = true;
	}
	return CachedLogic;
}

#if WITH_EDITOR
void UMoveDataAsset::PostEditChangeProperty(FPropertyChangedEvent& PropertyChangedEvent)
{
	Super::PostEditChangeProperty(PropertyChangedEvent);
	bLogicCached = false;
}
#endif
