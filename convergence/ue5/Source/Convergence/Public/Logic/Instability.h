// Engine-free Hybrid Instability meter (0..100) for mixed-race builds.
#pragma once

#include <cstdint>

namespace Convergence::Logic
{
	enum class InstabilityLevel : uint8_t { Stable, Unsettled, Volatile, Critical, Breakdown };

	inline constexpr float kInstabilityThresholds[4] = { 40.f, 70.f, 90.f, 100.f };

	constexpr InstabilityLevel InstabilityLevelFor(float Value)
	{
		if (Value >= kInstabilityThresholds[3]) return InstabilityLevel::Breakdown;
		if (Value >= kInstabilityThresholds[2]) return InstabilityLevel::Critical;
		if (Value >= kInstabilityThresholds[1]) return InstabilityLevel::Volatile;
		if (Value >= kInstabilityThresholds[0]) return InstabilityLevel::Unsettled;
		return InstabilityLevel::Stable;
	}

	class Instability
	{
	public:
		static constexpr float kMax = 100.f;

		// Returns true if the level changed.
		bool Add(float Amount)
		{
			const InstabilityLevel Before = Level();
			Value += Amount;
			if (Value > kMax) Value = kMax;
			if (Value < 0.f) Value = 0.f;
			return Level() != Before;
		}

		// Per-frame passive decay (units per second at 60 Hz). Breakdown does not decay
		// until explicitly vented.
		bool Decay(float PerSecond)
		{
			if (Level() == InstabilityLevel::Breakdown) return false;
			return Add(-PerSecond / 60.f);
		}

		// Called after a breakdown burst resolves.
		void Vent(float ResetTo = 30.f) { Value = ResetTo; }

		float            Get() const { return Value; }
		InstabilityLevel Level() const { return InstabilityLevelFor(Value); }

		// Gameplay hooks per level (placeholders): damage bonus and self-damage per second.
		static constexpr float DamageBonus(InstabilityLevel L)
		{
			return L == InstabilityLevel::Unsettled ? 1.05f : L == InstabilityLevel::Volatile ? 1.12f
				: L == InstabilityLevel::Critical ? 1.20f : L == InstabilityLevel::Breakdown ? 1.30f : 1.f;
		}
		static constexpr float SelfDamagePerSecond(InstabilityLevel L)
		{
			return L == InstabilityLevel::Critical ? 1.f : L == InstabilityLevel::Breakdown ? 4.f : 0.f;
		}

	private:
		float Value = 0.f;
	};
}
