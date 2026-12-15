// Engine-free damage formula.
// Damage = Base * (1 + 0.04*Stat) * FormMult * StyleMult * VowMult * (1 - Def/(Def+400)), crit x1.5
#pragma once

#include <initializer_list>

namespace Convergence::Logic
{
	inline constexpr float kStatScale       = 0.04f;
	inline constexpr float kDefenseConstant = 400.f;
	inline constexpr float kCritMult        = 1.5f;
	inline constexpr float kVowCap          = 2.2f;

	struct DamageInput
	{
		float Base        = 0.f;
		float Stat        = 0.f;   // attacker's offensive stat
		float FormMult    = 1.f;   // release form (Shikai/Bankai/...) multiplier
		float StyleMult   = 1.f;   // style rank damage buff
		float VowMult     = 1.f;   // product of active vows (capped at 2.2)
		float Defense     = 0.f;
		bool  Crit        = false;
		float CounterMult = 1.f;   // Just Block counter window = 1.5
	};

	constexpr float ClampVow(float V) { return V < 0.f ? 0.f : (V > kVowCap ? kVowCap : V); }

	constexpr float CombineVows(std::initializer_list<float> Vows)
	{
		float P = 1.f;
		for (float V : Vows) P *= V;
		return ClampVow(P);
	}

	constexpr float DefenseFactor(float Defense)
	{
		const float D = Defense < 0.f ? 0.f : Defense;
		return 1.f - D / (D + kDefenseConstant);
	}

	constexpr float ComputeDamage(const DamageInput& In)
	{
		float Dmg = In.Base
			* (1.f + kStatScale * In.Stat)
			* In.FormMult
			* In.StyleMult
			* ClampVow(In.VowMult)
			* DefenseFactor(In.Defense)
			* In.CounterMult;
		if (In.Crit) Dmg *= kCritMult;
		return Dmg < 0.f ? 0.f : Dmg;
	}
}
