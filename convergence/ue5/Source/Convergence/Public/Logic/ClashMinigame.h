// Engine-free clash resolution + button-mash minigame.
#pragma once

#include <cstdint>

namespace Convergence::Logic
{
	enum class ClashOutcome : uint8_t { AttackerWins, DefenderWins, Minigame };

	// Higher clash weight wins outright (light 1, heavy 2, special 3); equal => minigame.
	constexpr ClashOutcome ResolveClash(int AttackerWeight, int DefenderWeight)
	{
		if (AttackerWeight > DefenderWeight) return ClashOutcome::AttackerWins;
		if (AttackerWeight < DefenderWeight) return ClashOutcome::DefenderWins;
		return ClashOutcome::Minigame;
	}

	enum class AiDifficulty : uint8_t { Easy, Normal, Hard };
	constexpr float AiPressesPerSecond(AiDifficulty D)
	{
		return D == AiDifficulty::Easy ? 6.f : D == AiDifficulty::Normal ? 9.f : 11.f;
	}

	enum class ClashSide : uint8_t { Player, Opponent };
	enum class ClashResult : uint8_t { Pending, PlayerWins, OpponentWins, Draw };

	class ClashMinigame
	{
	public:
		static constexpr int   kDurationFrames = 150;   // 2.5 s
		static constexpr float kPressValue     = 0.04f; // 4% of the bar per press
		static constexpr float kRingBonus      = 0.15f; // +15% on a well-timed press
		static constexpr int   kRingPeriod     = 30;    // ring closes every 0.5 s
		static constexpr int   kRingWindow     = 4;     // last 4 frames of each period are "perfect"

		// AiControlsOpponent=false for PvP (both sides pressed manually).
		void Start(int64_t Frame, AiDifficulty Difficulty, bool AiControlsOpponent = true);

		// Returns the amount the bar moved.
		float Press(ClashSide Side, int64_t Frame);
		void  Tick(int64_t Frame);

		static bool IsRingPerfect(int64_t FramesSinceStart);

		bool        Active() const { return bActive; }
		float       Balance() const { return BalanceValue; } // 0..1, 1 = player wins
		ClashResult Result() const { return CurrentResult; }
		int         FramesRemaining(int64_t Frame) const;

	private:
		void Finish(ClashResult R);

		int64_t      StartFrame    = 0;
		AiDifficulty Difficulty    = AiDifficulty::Normal;
		bool         bAi           = true;
		bool         bActive       = false;
		float        AiAccumulator = 0.f;
		float        BalanceValue  = 0.5f;
		ClashResult  CurrentResult = ClashResult::Pending;
	};
}
