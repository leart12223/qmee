// Engine-free style rank meter (D..SSS).
#pragma once

#include <array>
#include <cstdint>
#include <functional>

namespace Convergence::Logic
{
	enum class StyleRank : uint8_t { D, C, B, A, S, SS, SSS, Count };

	// SP required to fill each rank's meter.
	inline constexpr std::array<float, 7> kRankThresholds{ 100.f, 150.f, 220.f, 300.f, 400.f, 520.f, 650.f };
	inline constexpr std::array<float, 7> kRankGainMult  { 1.0f, 0.95f, 0.90f, 0.85f, 0.80f, 0.75f, 0.70f };

	inline constexpr float kRankUpMeterFraction   = 0.35f;
	inline constexpr float kRankDownMeterFraction = 0.50f;  // meter after decaying through 0 (placeholder)
	inline constexpr int   kDecayDelayFrames      = 120;    // 2 s idle
	inline constexpr float kDecayPerSecond        = 18.f;
	inline constexpr float kDecayPerSecondHigh    = 26.f;   // A and above
	inline constexpr float kHitTakenKeep          = 0.40f;  // lose 60%
	inline constexpr int   kTauntCooldownFrames   = 300;    // 5 s
	inline constexpr int   kFreshnessHistory      = 8;

	constexpr float RankThreshold(StyleRank R) { return kRankThresholds[static_cast<size_t>(R)]; }
	constexpr float RankGainMult(StyleRank R)  { return kRankGainMult[static_cast<size_t>(R)]; }
	const char* RankName(StyleRank R);

	struct RankBuff
	{
		float RegenMult  = 1.f;
		float DamageMult = 1.f;
		float ArcsBonus  = 0.f;  // +% arc (special gauge) gain
	};

	constexpr RankBuff RankBuffFor(StyleRank R)
	{
		switch (R)
		{
		case StyleRank::B:   return { 1.15f, 1.03f, 0.00f };
		case StyleRank::A:   return { 1.30f, 1.06f, 0.00f };
		case StyleRank::S:   return { 1.50f, 1.10f, 0.15f };
		case StyleRank::SS:  return { 1.75f, 1.15f, 0.15f };
		case StyleRank::SSS: return { 2.00f, 1.20f, 0.25f };
		default:             return {};
		}
	}

	enum class StyleEvent : uint8_t
	{
		JustBlock, JustBlockCounter, EnemyStep, PerfectDodge,
		Kill, AirKill, Taunt, ClashWon, EnvironmentKill
	};

	constexpr float FlatSP(StyleEvent E)
	{
		switch (E)
		{
		case StyleEvent::JustBlock:        return 40.f;
		case StyleEvent::JustBlockCounter: return 30.f;
		case StyleEvent::EnemyStep:        return 10.f;
		case StyleEvent::PerfectDodge:     return 25.f;
		case StyleEvent::Kill:             return 20.f;
		case StyleEvent::AirKill:          return 35.f;
		case StyleEvent::Taunt:            return 15.f;
		case StyleEvent::ClashWon:         return 60.f;
		case StyleEvent::EnvironmentKill:  return 30.f;
		}
		return 0.f;
	}

	// Freshness from how many times the move appears in the last 8 moves.
	constexpr float FreshnessFor(int TimesRecentlyUsed)
	{
		return TimesRecentlyUsed <= 0 ? 1.0f : TimesRecentlyUsed == 1 ? 0.7f : TimesRecentlyUsed == 2 ? 0.4f : 0.1f;
	}

	// Air level: 0 grounded, 1 target airborne, 2 attacker and target airborne.
	constexpr float AirFactor(int AirLevel) { return AirLevel <= 0 ? 1.0f : AirLevel == 1 ? 1.3f : 1.5f; }

	// 1 + 0.25 per extra target, max 2.
	constexpr float MultiFactor(int TargetsHit)
	{
		const float V = 1.f + 0.25f * static_cast<float>(TargetsHit > 1 ? TargetsHit - 1 : 0);
		return V > 2.f ? 2.f : V;
	}

	struct StyleHit
	{
		uint32_t MoveId          = 0;
		float    BaseSP          = 0.f;
		int      AirLevel        = 0;
		int      TargetsHit      = 1;
		int      HitIndexInMove  = 0;     // >0 for the 2nd.. hit of a multi-hit move
		bool     FirstAfterSwitchOrStep = false;
	};

	class StyleRankMeter
	{
	public:
		using RankChangedFn = std::function<void(StyleRank Old, StyleRank New)>;

		float AddHit(const StyleHit& Hit, int64_t Now);
		float AddEvent(StyleEvent Event, int64_t Now);
		void  OnHitTaken(int64_t Now);
		void  Tick(int64_t Now);  // call once per 60 Hz frame

		StyleRank Rank() const { return CurrentRank; }
		float Meter() const { return MeterSP; }
		float Normalized() const { return MeterSP / RankThreshold(CurrentRank); }
		RankBuff Buff() const { return RankBuffFor(CurrentRank); }
		int TimesInHistory(uint32_t MoveId) const;

		void Reset();
		RankChangedFn OnRankChanged;

	private:
		void AddSP(float SP, int64_t Now);
		void SetRank(StyleRank NewRank);

		StyleRank CurrentRank = StyleRank::D;
		float     MeterSP     = 0.f;
		int64_t   LastGainFrame  = -100000;
		int64_t   LastTauntFrame = -100000;
		float     LastFreshness  = 1.f;

		std::array<uint32_t, kFreshnessHistory> History{};
		int HistoryHead  = 0;
		int HistoryCount = 0;
	};
}
