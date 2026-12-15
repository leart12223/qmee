#include "Logic/ClashMinigame.h"

namespace Convergence::Logic
{
	void ClashMinigame::Start(int64_t Frame, AiDifficulty InDifficulty, bool AiControlsOpponent)
	{
		StartFrame    = Frame;
		Difficulty    = InDifficulty;
		bAi           = AiControlsOpponent;
		bActive       = true;
		AiAccumulator = 0.f;
		BalanceValue  = 0.5f;
		CurrentResult = ClashResult::Pending;
	}

	bool ClashMinigame::IsRingPerfect(int64_t FramesSinceStart)
	{
		if (FramesSinceStart < 0) return false;
		const int64_t Phase = FramesSinceStart % kRingPeriod;
		return Phase >= kRingPeriod - kRingWindow;
	}

	float ClashMinigame::Press(ClashSide Side, int64_t Frame)
	{
		if (!bActive) return 0.f;
		float Amount = kPressValue;
		// Ring timing applies to human presses only.
		const bool Human = Side == ClashSide::Player || !bAi;
		if (Human && IsRingPerfect(Frame - StartFrame))
		{
			Amount *= 1.f + kRingBonus;
		}
		BalanceValue += Side == ClashSide::Player ? Amount : -Amount;
		if (BalanceValue >= 1.f) { BalanceValue = 1.f; Finish(ClashResult::PlayerWins); }
		else if (BalanceValue <= 0.f) { BalanceValue = 0.f; Finish(ClashResult::OpponentWins); }
		return Amount;
	}

	void ClashMinigame::Tick(int64_t Frame)
	{
		if (!bActive) return;
		if (bAi)
		{
			AiAccumulator += AiPressesPerSecond(Difficulty) / 60.f;
			while (AiAccumulator >= 1.f && bActive)
			{
				AiAccumulator -= 1.f;
				Press(ClashSide::Opponent, Frame);
			}
		}
		if (bActive && Frame - StartFrame >= kDurationFrames)
		{
			const float Eps = 1e-4f;
			Finish(BalanceValue > 0.5f + Eps ? ClashResult::PlayerWins
				: BalanceValue < 0.5f - Eps ? ClashResult::OpponentWins : ClashResult::Draw);
		}
	}

	int ClashMinigame::FramesRemaining(int64_t Frame) const
	{
		if (!bActive) return 0;
		const int64_t R = kDurationFrames - (Frame - StartFrame);
		return R > 0 ? static_cast<int>(R) : 0;
	}

	void ClashMinigame::Finish(ClashResult R)
	{
		bActive = false;
		CurrentResult = R;
	}
}
