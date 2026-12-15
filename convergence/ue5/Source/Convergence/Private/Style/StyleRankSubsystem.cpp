#include "Style/StyleRankSubsystem.h"

using namespace Convergence::Logic;

static_assert(static_cast<uint8>(EStyleRank::SSS) == static_cast<uint8>(StyleRank::SSS));
static_assert(static_cast<uint8>(EStyleEvent::EnvironmentKill) == static_cast<uint8>(StyleEvent::EnvironmentKill));

void UStyleRankSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);
	Meter.Reset();
	Meter.OnRankChanged = [this](StyleRank Old, StyleRank New)
	{
		OnRankChanged.Broadcast(static_cast<EStyleRank>(Old), static_cast<EStyleRank>(New));
	};
}

void UStyleRankSubsystem::Tick(float DeltaTime)
{
	Accumulator += DeltaTime;
	// Clamp catch-up to avoid spiral of death after hitches.
	Accumulator = FMath::Min(Accumulator, 0.25);
	while (Accumulator >= kFrameSeconds)
	{
		Accumulator -= kFrameSeconds;
		++Frame;
		Meter.Tick(Frame);
	}
}

float UStyleRankSubsystem::ReportHit(FName MoveId, float BaseSP, int32 AirLevel, int32 TargetsHit, int32 HitIndexInMove, bool bFirstAfterSwitchOrStep)
{
	StyleHit Hit;
	Hit.MoveId = GetTypeHash(MoveId);
	Hit.BaseSP = BaseSP;
	Hit.AirLevel = AirLevel;
	Hit.TargetsHit = TargetsHit;
	Hit.HitIndexInMove = HitIndexInMove;
	Hit.FirstAfterSwitchOrStep = bFirstAfterSwitchOrStep;
	const float SP = Meter.AddHit(Hit, Frame);
	OnStyleGained.Broadcast(SP, MoveId);
	return SP;
}

float UStyleRankSubsystem::ReportEvent(EStyleEvent Event)
{
	const float SP = Meter.AddEvent(static_cast<StyleEvent>(Event), Frame);
	if (SP > 0.f)
	{
		OnStyleGained.Broadcast(SP, FName(*UEnum::GetValueAsString(Event)));
	}
	return SP;
}

void UStyleRankSubsystem::ReportHitTaken()
{
	Meter.OnHitTaken(Frame);
}
