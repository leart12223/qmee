// Engine-free customization validation shared by UCustomizationComponent and tests.
#pragma once

#include <cmath>
#include <cstdint>

namespace Convergence::Logic
{
	enum class Race : uint8_t { SoulReaper, Quincy, Hollow, Count };

	inline constexpr float kMinHeightScale = 0.85f;
	inline constexpr float kMaxHeightScale = 1.15f;
	inline constexpr int   kMaxAccessories = 6;

	constexpr float ClampHeight(float Scale)
	{
		return Scale < kMinHeightScale ? kMinHeightScale : (Scale > kMaxHeightScale ? kMaxHeightScale : Scale);
	}

	// Which power-build blocks a race uses. Hybrids (later unlock) may enable two blocks and
	// accrue Hybrid Instability.
	struct PowerBlocks
	{
		bool Zanpakuto = false;
		bool Quincy    = false;
		bool Hollow    = false;
	};

	constexpr PowerBlocks RequiredBlocks(Race R)
	{
		switch (R)
		{
		case Race::SoulReaper: return { true, false, false };
		case Race::Quincy:     return { false, true, false };
		case Race::Hollow:     return { false, false, true };
		default:               return {};
		}
	}

	// Mask slot only meaningful for Hollows (or hybrids with a hollow block).
	constexpr bool MaskSlotAllowed(Race R, bool HybridHollow) { return R == Race::Hollow || HybridHollow; }

	// Resource name per race.
	constexpr const char* ResourceName(Race R)
	{
		return R == Race::SoulReaper ? "Reiatsu" : R == Race::Quincy ? "Reishi" : "Hunger";
	}

	// Simple sRGB->linear for colour channels (IEC 61966-2-1 transfer curve).
	inline float SrgbToLinear(float C)
	{
		return C <= 0.04045f ? C / 12.92f : static_cast<float>(std::pow((C + 0.055) / 1.055, 2.4));
	}
}
