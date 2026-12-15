#include "Logic/StyleRank.h"

namespace Convergence::Logic
{
	const char* RankName(StyleRank R)
	{
		static constexpr const char* Names[] = { "D", "C", "B", "A", "S", "SS", "SSS" };
		const size_t I = static_cast<size_t>(R);
		return I < 7 ? Names[I] : "?";
	}

	int StyleRankMeter::TimesInHistory(uint32_t MoveId) const
	{
		int N = 0;
		for (int I = 0; I < HistoryCount; ++I)
		{
			if (History[static_cast<size_t>(I)] == MoveId) ++N;
		}
		return N;
	}

	float StyleRankMeter::AddHit(const StyleHit& Hit, int64_t Now)
	{
		float Fresh = LastFreshness;
		if (Hit.HitIndexInMove <= 0)
		{
			Fresh = FreshnessFor(TimesInHistory(Hit.MoveId));
			LastFreshness = Fresh;
			History[static_cast<size_t>(HistoryHead)] = Hit.MoveId;
			HistoryHead = (HistoryHead + 1) % kFreshnessHistory;
			if (HistoryCount < kFreshnessHistory) ++HistoryCount;
		}
		const float Form = Hit.FirstAfterSwitchOrStep ? 1.2f : 1.0f;
		const float SP = Hit.BaseSP * Fresh * AirFactor(Hit.AirLevel) * MultiFactor(Hit.TargetsHit) * Form * RankGainMult(CurrentRank);
		AddSP(SP, Now);
		return SP;
	}

	float StyleRankMeter::AddEvent(StyleEvent Event, int64_t Now)
	{
		if (Event == StyleEvent::Taunt)
		{
			if (Now - LastTauntFrame < kTauntCooldownFrames) return 0.f;
			LastTauntFrame = Now;
		}
		const float SP = FlatSP(Event);
		AddSP(SP, Now);
		return SP;
	}

	void StyleRankMeter::AddSP(float SP, int64_t Now)
	{
		if (SP <= 0.f) return;
		LastGainFrame = Now;
		MeterSP += SP;
		if (MeterSP >= RankThreshold(CurrentRank))
		{
			if (CurrentRank == StyleRank::SSS)
			{
				MeterSP = RankThreshold(StyleRank::SSS);
			}
			else
			{
				// Rank-up resets the meter to 35% of the new rank (no overflow carry).
				SetRank(static_cast<StyleRank>(static_cast<int>(CurrentRank) + 1));
				MeterSP = kRankUpMeterFraction * RankThreshold(CurrentRank);
			}
		}
	}

	void StyleRankMeter::OnHitTaken(int64_t /*Now*/)
	{
		const float Fraction = (MeterSP / RankThreshold(CurrentRank)) * kHitTakenKeep;
		if (CurrentRank >= StyleRank::S)
		{
			SetRank(static_cast<StyleRank>(static_cast<int>(CurrentRank) - 1));
		}
		MeterSP = Fraction * RankThreshold(CurrentRank);
	}

	void StyleRankMeter::Tick(int64_t Now)
	{
		if (Now - LastGainFrame <= kDecayDelayFrames) return;
		const float Rate = CurrentRank >= StyleRank::A ? kDecayPerSecondHigh : kDecayPerSecond;
		MeterSP -= Rate / 60.f;
		if (MeterSP <= 0.f)
		{
			if (CurrentRank > StyleRank::D)
			{
				SetRank(static_cast<StyleRank>(static_cast<int>(CurrentRank) - 1));
				MeterSP = kRankDownMeterFraction * RankThreshold(CurrentRank);
			}
			else
			{
				MeterSP = 0.f;
			}
		}
	}

	void StyleRankMeter::SetRank(StyleRank NewRank)
	{
		if (NewRank == CurrentRank) return;
		const StyleRank Old = CurrentRank;
		CurrentRank = NewRank;
		if (OnRankChanged) OnRankChanged(Old, NewRank);
	}

	void StyleRankMeter::Reset()
	{
		CurrentRank = StyleRank::D;
		MeterSP = 0.f;
		LastGainFrame = -100000;
		LastTauntFrame = -100000;
		LastFreshness = 1.f;
		History.fill(0);
		HistoryHead = 0;
		HistoryCount = 0;
	}
}
