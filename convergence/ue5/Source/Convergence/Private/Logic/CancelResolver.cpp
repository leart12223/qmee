#include "Logic/CancelResolver.h"

namespace Convergence::Logic
{
	int CancelResolver::RecentStepCount(int64_t Now) const
	{
		int N = 0;
		for (int64_t F : StepFrames)
		{
			if (Now - F < kStepSpamWindow && Now >= F) ++N;
		}
		return N;
	}

	StepCost CancelResolver::QueryStepCost(int64_t Now, float Stamina, float Reiatsu) const
	{
		StepCost Cost;
		Cost.Doubled = RecentStepCount(Now) >= kStepSpamThreshold;
		const float Mult = Cost.Doubled ? 2.f : 1.f;
		const float NeedStamina = kStepStaminaCost * Mult;
		const float NeedReiatsu = kStepReiatsuCost * Mult;
		if (Stamina >= NeedStamina)
		{
			Cost.Affordable = true;
			Cost.Stamina = NeedStamina;
		}
		else if (Reiatsu >= NeedReiatsu)
		{
			Cost.Affordable = true;
			Cost.Reiatsu = NeedReiatsu;
		}
		return Cost;
	}

	bool CancelResolver::CanEnemyStep(int EnemyId, float DistanceCm, int64_t Now) const
	{
		if (EnemyId < 0 || DistanceCm > kEnemyStepRangeCm) return false;
		const auto It = LastEnemyStep.find(EnemyId);
		return It == LastEnemyStep.end() || (Now - It->second) >= kEnemyStepCooldown;
	}

	bool CancelResolver::Allows(CancelKind Kind, const CancelState& S) const
	{
		if (S.InHitstun) return false;
		const MoveFrameData* M = S.Move;
		const MovePhase Phase = M ? M->PhaseAt(S.FrameInMove) : MovePhase::Finished;
		const bool Free = (M == nullptr) || Phase == MovePhase::Finished;

		switch (Kind)
		{
		case CancelKind::Step:
			return Free || S.FrameInMove >= M->StepCancelFrame;
		case CancelKind::JumpOnHit:
			if (S.Airborne && S.AirActionsRemaining <= 0) return false;
			if (Free) return true; // plain jump from neutral reuses the same path
			return S.MoveHasHit && Phase != MovePhase::Startup;
		case CancelKind::EnemyStep:
			return true; // range/cooldown checked separately; usable mid-move
		case CancelKind::Attack:
			return Free || S.FrameInMove >= M->AttackCancelFrame;
		case CancelKind::FormSwitch:
			return Free || S.FrameInMove >= M->AttackCancelFrame;
		case CancelKind::Guard:
			if (S.Airborne) return false;
			return Free || Phase == MovePhase::Recovery;
		default:
			return false;
		}
	}

	CancelDecision CancelResolver::Resolve(const CancelState& S, const CancelRequest& R) const
	{
		CancelDecision D;
		if (S.InHitstun) return D;

		if (R.Step && Allows(CancelKind::Step, S))
		{
			const StepCost Cost = QueryStepCost(S.Now, S.Stamina, S.Reiatsu);
			if (Cost.Affordable)
			{
				D.Kind = CancelKind::Step;
				D.Cost = Cost;
				return D;
			}
		}
		if (R.Jump && Allows(CancelKind::JumpOnHit, S))
		{
			D.Kind = CancelKind::JumpOnHit;
			return D;
		}
		if (R.Jump && Allows(CancelKind::EnemyStep, S) && CanEnemyStep(R.NearestEnemyId, R.NearestEnemyDistCm, S.Now))
		{
			D.Kind = CancelKind::EnemyStep;
			D.ResetsAirActions = true;
			D.EnemyId = R.NearestEnemyId;
			return D;
		}
		if (R.Attack && Allows(CancelKind::Attack, S))
		{
			D.Kind = CancelKind::Attack;
			return D;
		}
		if (R.FormSwitch && Allows(CancelKind::FormSwitch, S))
		{
			D.Kind = CancelKind::FormSwitch;
			D.KeepsComboIndex = true;
			return D;
		}
		if (R.Guard && Allows(CancelKind::Guard, S))
		{
			D.Kind = CancelKind::Guard;
			return D;
		}
		return D;
	}

	void CancelResolver::Commit(const CancelDecision& D, int64_t Now)
	{
		if (D.Kind == CancelKind::Step)
		{
			StepFrames[StepHead] = Now;
			StepHead = (StepHead + 1) % StepFrames.size();
		}
		else if (D.Kind == CancelKind::EnemyStep && D.EnemyId >= 0)
		{
			LastEnemyStep[D.EnemyId] = Now;
		}
	}

	void CancelResolver::Reset()
	{
		StepFrames.fill(-100000);
		StepHead = 0;
		LastEnemyStep.clear();
	}

	// ---------------------------------------------------------------------------------

	std::optional<KatanaMove> SelectKatanaMove(InputButton Button, const ComboContext& Ctx)
	{
		if (Ctx.Airborne)
		{
			if (Button == InputButton::Light)
			{
				return Ctx.AirLightCount < kAirLightsBeforeFinisher ? KatanaMove::AirLight : KatanaMove::AirFinisher;
			}
			if (Button == InputButton::Heavy) return KatanaMove::HelmSplitter;
			return std::nullopt;
		}

		if (Button == InputButton::Heavy)
		{
			if (Ctx.LockHeld && Ctx.Dir == StickDir::Back) return KatanaMove::Launcher;
			return KatanaMove::Heavy;
		}
		if (Button != InputButton::Light) return std::nullopt;

		if (Ctx.LockHeld && Ctx.Dir == StickDir::Forward) return KatanaMove::Stinger;

		const int64_t Gap = Ctx.Now - Ctx.LastLightFrame;
		if (Ctx.LightIndex <= 0 || Ctx.LightIndex >= 4 || Gap > kPauseWindowMax)
		{
			return KatanaMove::Light1;
		}
		const bool Paused = Gap >= kPauseWindowMin && Gap <= kPauseWindowMax;
		if (Paused && Ctx.LightIndex == 2) return KatanaMove::PauseA;
		if (Paused && Ctx.LightIndex == 3) return KatanaMove::PauseB;
		if (Paused) return KatanaMove::Light1; // pause after L1 just restarts
		return static_cast<KatanaMove>(static_cast<int>(KatanaMove::Light1) + Ctx.LightIndex);
	}

	void AdvanceComboContext(ComboContext& Ctx, KatanaMove Started, int64_t Now)
	{
		switch (Started)
		{
		case KatanaMove::Light1: Ctx.LightIndex = 1; Ctx.LastLightFrame = Now; break;
		case KatanaMove::Light2: Ctx.LightIndex = 2; Ctx.LastLightFrame = Now; break;
		case KatanaMove::Light3: Ctx.LightIndex = 3; Ctx.LastLightFrame = Now; break;
		case KatanaMove::Light4:
		case KatanaMove::PauseA:
		case KatanaMove::PauseB:  Ctx.LightIndex = 0; Ctx.LastLightFrame = -1000; break; // string ender
		case KatanaMove::AirLight:    ++Ctx.AirLightCount; break;
		case KatanaMove::AirFinisher: Ctx.AirLightCount = 0; break;
		case KatanaMove::Stinger:
		case KatanaMove::Heavy:
		case KatanaMove::Launcher:    Ctx.LightIndex = 0; break;
		default: break;
		}
	}
}
