#include "Combat/RaceDefinition.h"

#include "Logic/FrameData.h"

namespace
{
	FMovementTechDef FromLogic(const Convergence::Logic::MovementTech& T)
	{
		FMovementTechDef Def;
		Def.Name             = FName(FString(static_cast<int32>(T.Name.size()), T.Name.data()));
		Def.DistanceCm       = T.DistanceCm;
		Def.Frames           = T.Frames;
		Def.InvulnFirstFrame = T.InvulnFirst;
		Def.InvulnLastFrame  = T.InvulnLast;
		Def.bGlide           = T.Glide;
		Def.bSpawnsDecoy     = T.SpawnsDecoy;
		return Def;
	}

	FReleaseStage MakeStage(const TCHAR* Id, const TCHAR* Display, float Cost, float Dmg, float Speed, float Drain)
	{
		FReleaseStage S;
		S.StageId = FName(Id);
		S.DisplayName = FText::FromString(Display);
		S.AwakeningCost = Cost;
		S.DamageMult = Dmg;
		S.SpeedMult = Speed;
		S.ResourceDrainPerSecond = Drain;
		return S;
	}
}

void URaceDefinition::ApplySpecDefaults()
{
	using namespace Convergence::Logic;
	ReleaseLadder.Reset();
	switch (Race)
	{
	case EConvergenceRace::SoulReaper:
		ResourceName = TEXT("Reiatsu");
		MovementTech = FromLogic(kShunpo);
		ReleaseLadder.Add(MakeStage(TEXT("Shikai"), TEXT("Shikai"), 50.f, 1.25f, 1.10f, 3.f));
		ReleaseLadder.Add(MakeStage(TEXT("Bankai"), TEXT("Bankai"), 100.f, 1.60f, 1.20f, 8.f));
		break;
	case EConvergenceRace::Quincy:
		ResourceName = TEXT("Reishi");
		MovementTech = FromLogic(kHirenkyaku);
		ReleaseLadder.Add(MakeStage(TEXT("LetztStil"), TEXT("Letzt Stil"), 50.f, 1.30f, 1.05f, 4.f));
		ReleaseLadder.Add(MakeStage(TEXT("Vollstandig"), TEXT("Vollstandig"), 100.f, 1.60f, 1.20f, 8.f));
		break;
	case EConvergenceRace::Hollow:
		ResourceName = TEXT("Hunger");
		ResourceRegenPerSecond = 0.f;
		ResourcePerDamageDealt = 0.05f;
		MovementTech = FromLogic(kSonido);
		ReleaseLadder.Add(MakeStage(TEXT("Resurreccion"), TEXT("Resurreccion"), 50.f, 1.30f, 1.10f, 3.f));
		ReleaseLadder.Add(MakeStage(TEXT("SegundaEtapa"), TEXT("Segunda Etapa"), 100.f, 1.65f, 1.20f, 9.f));
		break;
	}
}
