// Engine-free world element interaction matrix (used by UWorldElementSubsystem).
// Surfaces live on a 2 m grid; applying an element to a cell may change its state.
#pragma once

#include <cstdint>
#include <string_view>

namespace Convergence::Logic
{
	inline constexpr float kElementCellSizeCm = 200.f;

	enum class SurfaceState : uint8_t { None, Wet, Frozen, Burning, Electrified, Mud, Toxic, Count };
	enum class ElementKind  : uint8_t { None, Water, Ice, Fire, Lightning, Earth, Poison, Count };

	enum class ReactionFx : uint8_t
	{
		None,
		Apply,        // plain state application
		Steam,        // fire + wet: vision-blocking steam, clears
		Melt,         // fire + frozen -> wet
		Extinguish,   // water + burning -> wet
		Conduct,      // lightning + wet -> electrified, spreads
		Freeze,       // ice + wet / electrified -> frozen
		Shatter,      // earth + frozen: burst damage, clears
		Quagmire,     // water + earth / earth + wet -> mud
		Explosion,    // fire + toxic: burst damage, clears
		Bake,         // fire + mud -> clears (hardens)
		Dilute,       // water + toxic -> wet
		Short,        // earth + electrified -> clears (grounded)
		Contaminate,  // poison + wet / mud -> toxic
	};

	struct ElementReaction
	{
		SurfaceState Result    = SurfaceState::None;
		ReactionFx   Fx        = ReactionFx::None;
		bool         Spreads   = false;  // propagate Result to 4-neighbours with the same source state
		float        BurstDamage = 0.f;  // instant damage to occupants (placeholder values)
	};

	constexpr float DefaultDurationSeconds(SurfaceState S)
	{
		switch (S)
		{
		case SurfaceState::Wet:         return 12.f;
		case SurfaceState::Frozen:      return 8.f;
		case SurfaceState::Burning:     return 6.f;
		case SurfaceState::Electrified: return 4.f;
		case SurfaceState::Mud:         return 15.f;
		case SurfaceState::Toxic:       return 10.f;
		default:                        return 0.f;
		}
	}

	constexpr SurfaceState NativeState(ElementKind E)
	{
		switch (E)
		{
		case ElementKind::Water:     return SurfaceState::Wet;
		case ElementKind::Ice:       return SurfaceState::Frozen;
		case ElementKind::Fire:      return SurfaceState::Burning;
		case ElementKind::Lightning: return SurfaceState::Electrified;
		case ElementKind::Earth:     return SurfaceState::Mud;
		case ElementKind::Poison:    return SurfaceState::Toxic;
		default:                     return SurfaceState::None;
		}
	}

	// Interaction matrix: what happens when Element is applied onto a cell in state Current.
	constexpr ElementReaction React(SurfaceState Current, ElementKind Element)
	{
		using S = SurfaceState;
		using E = ElementKind;
		using F = ReactionFx;
		if (Element == E::None || Element == E::Count) return { Current, F::None, false, 0.f };

		switch (Current)
		{
		case S::Wet:
			if (Element == E::Fire)      return { S::None,        F::Steam,       false, 0.f };
			if (Element == E::Lightning) return { S::Electrified, F::Conduct,     true,  25.f };
			if (Element == E::Ice)       return { S::Frozen,      F::Freeze,      true,  0.f };
			if (Element == E::Earth)     return { S::Mud,         F::Quagmire,    false, 0.f };
			if (Element == E::Poison)    return { S::Toxic,       F::Contaminate, true,  0.f };
			return { S::Wet, F::Apply, false, 0.f };
		case S::Frozen:
			if (Element == E::Fire)      return { S::Wet,         F::Melt,        false, 0.f };
			if (Element == E::Earth)     return { S::None,        F::Shatter,     false, 60.f };
			return { S::Frozen, F::None, false, 0.f };
		case S::Burning:
			if (Element == E::Water)     return { S::Wet,         F::Extinguish,  false, 0.f };
			if (Element == E::Ice)       return { S::Wet,         F::Melt,        false, 0.f };
			if (Element == E::Poison)    return { S::None,        F::Explosion,   false, 80.f };
			if (Element == E::Earth)     return { S::None,        F::Extinguish,  false, 0.f };
			return { S::Burning, F::Apply, false, 0.f };
		case S::Electrified:
			if (Element == E::Water)     return { S::Electrified, F::Conduct,     true,  25.f };
			if (Element == E::Ice)       return { S::Frozen,      F::Freeze,      false, 0.f };
			if (Element == E::Earth)     return { S::None,        F::Short,       false, 0.f };
			return { S::Electrified, F::Apply, false, 0.f };
		case S::Mud:
			if (Element == E::Fire)      return { S::None,        F::Bake,        false, 0.f };
			if (Element == E::Water)     return { S::Mud,         F::Quagmire,    false, 0.f };
			if (Element == E::Ice)       return { S::Frozen,      F::Freeze,      false, 0.f };
			if (Element == E::Poison)    return { S::Toxic,       F::Contaminate, false, 0.f };
			return { S::Mud, F::None, false, 0.f };
		case S::Toxic:
			if (Element == E::Fire)      return { S::None,        F::Explosion,   true,  80.f };
			if (Element == E::Water)     return { S::Wet,         F::Dilute,      false, 0.f };
			return { S::Toxic, F::Apply, false, 0.f };
		case S::None:
		default:
			return { NativeState(Element), F::Apply, false, 0.f };
		}
	}

	// Maps ability JSON element strings onto ElementKind (unknown / "spirit" => None).
	constexpr ElementKind ElementFromString(std::string_view S)
	{
		if (S == "water")                                       return ElementKind::Water;
		if (S == "ice" || S == "frost")                         return ElementKind::Ice;
		if (S == "fire" || S == "flame")                        return ElementKind::Fire;
		if (S == "lightning" || S == "electric" || S == "thunder") return ElementKind::Lightning;
		if (S == "earth" || S == "stone")                       return ElementKind::Earth;
		if (S == "poison" || S == "toxic")                      return ElementKind::Poison;
		return ElementKind::None;
	}
}
