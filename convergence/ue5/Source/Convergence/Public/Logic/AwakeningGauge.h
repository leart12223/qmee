// Engine-free awakening gauge (0..100%).
#pragma once

namespace Convergence::Logic
{
	class AwakeningGauge
	{
	public:
		static constexpr float kMax              = 100.f;
		static constexpr float kDamagePerPercent = 150.f; // 1% per 150 damage dealt
		static constexpr float kHpPercentPerPct  = 2.f;   // 1% per 2% HP lost
		static constexpr float kJustBlockGain    = 4.f;
		static constexpr float kTauntGain        = 5.f;

		void OnDamageDealt(float Damage) { Add(Damage / kDamagePerPercent); }
		// HpLostFraction: 0..1 fraction of max HP lost from a hit.
		void OnHpLost(float HpLostFraction) { Add((HpLostFraction * 100.f) / kHpPercentPerPct); }
		void OnJustBlock() { Add(kJustBlockGain); }
		void OnTaunt() { Add(kTauntGain); }

		void Add(float Percent)
		{
			Value += Percent;
			if (Value > kMax) Value = kMax;
			if (Value < 0.f) Value = 0.f;
		}

		bool  IsFull() const { return Value >= kMax; }
		float Percent() const { return Value; }
		bool  TryConsume(float Amount)
		{
			if (Value + 1e-4f < Amount) return false;
			Value -= Amount;
			if (Value < 0.f) Value = 0.f;
			return true;
		}
		void Reset() { Value = 0.f; }

	private:
		float Value = 0.f;
	};
}
