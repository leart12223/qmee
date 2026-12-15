// Bleach: Convergence of the Abyss - engine-free frame data.
// Everything in Convergence::Logic is plain C++20 with no Unreal includes so it can be
// unit tested with g++ (see Tests/LogicTests.cpp) and shared by the engine layer.
//
// NOTE: avoid identifiers that collide with Unreal macros (check, verify, PI, ...).
#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <string_view>

namespace Convergence::Logic
{
	// ---------------------------------------------------------------------------------
	// Fixed simulation rate
	// ---------------------------------------------------------------------------------
	inline constexpr int    kTickRate     = 60;
	inline constexpr double kFrameSeconds = 1.0 / kTickRate;

	constexpr int SecondsToFrames(double Seconds)
	{
		return static_cast<int>(Seconds * kTickRate + (Seconds >= 0.0 ? 0.5 : -0.5));
	}

	constexpr double FramesToSeconds(int Frames)
	{
		return static_cast<double>(Frames) / kTickRate;
	}

	// ---------------------------------------------------------------------------------
	// Move flags
	// ---------------------------------------------------------------------------------
	enum class MoveFlag : uint32_t
	{
		None       = 0,
		Heavy      = 1u << 0,
		Launcher   = 1u << 1,
		MultiHit   = 1u << 2,
		WallBounce = 1u << 3,
		OTG        = 1u << 4,  // can hit downed opponents
		Wave       = 1u << 5,  // spawns a travelling wave / projectile on active
		UntilLand  = 1u << 6,  // active phase lasts until the user lands (helm splitter)
		Travel     = 1u << 7,  // move carries the user forward (stinger)
		Air        = 1u << 8,  // only usable airborne
	};

	constexpr uint32_t operator|(MoveFlag A, MoveFlag B) { return static_cast<uint32_t>(A) | static_cast<uint32_t>(B); }
	constexpr uint32_t operator|(uint32_t A, MoveFlag B) { return A | static_cast<uint32_t>(B); }
	constexpr bool HasFlag(uint32_t Flags, MoveFlag F) { return (Flags & static_cast<uint32_t>(F)) != 0; }

	enum class MovePhase : uint8_t { Startup, Active, Recovery, Finished };

	// Clash weights: light 1, heavy 2, special 3.
	enum class ClashClass : uint8_t { None = 0, Light = 1, Heavy = 2, Special = 3 };

	// ---------------------------------------------------------------------------------
	// Move frame data. Frames are 1-based: frame 1 is the first frame of startup.
	// attackCancelFrame / stepCancelFrame are absolute frame numbers within the move
	// from which an attack / step cancel is accepted.
	// ---------------------------------------------------------------------------------
	struct MoveFrameData
	{
		std::string_view Id;
		int      Startup           = 0;
		int      Active            = 0;
		int      Recovery          = 0;
		int      AttackCancelFrame = 0;
		int      StepCancelFrame   = 0;
		int      Hits              = 1;
		int      DamagePerHit      = 0;
		int      Hitstop           = 0;
		int      StyleBase         = 0;  // SP base value per hit
		int      ClashWeight       = 1;
		int      MoveStun          = 0;  // base hitstun before combo scaling
		float    LaunchHeightCm    = 0.f;
		float    TravelCm          = 0.f;
		uint32_t Flags             = 0;

		constexpr int  Total() const { return Startup + Active + Recovery; }
		constexpr int  TotalDamage() const { return Hits * DamagePerHit; }
		constexpr int  FirstActiveFrame() const { return Startup + 1; }
		constexpr int  LastActiveFrame() const { return Startup + Active; }
		constexpr bool Has(MoveFlag F) const { return HasFlag(Flags, F); }

		constexpr MovePhase PhaseAt(int Frame) const
		{
			if (Frame <= Startup) return MovePhase::Startup;
			if (Frame <= Startup + Active) return MovePhase::Active;
			if (Frame <= Total()) return MovePhase::Recovery;
			return MovePhase::Finished;
		}

		// Frame on which hit #HitIndex (0-based) lands. Hits are spread evenly over active frames.
		constexpr int HitFrame(int HitIndex) const
		{
			if (Hits <= 1 || Active <= 1) return FirstActiveFrame();
			return FirstActiveFrame() + (HitIndex * Active) / Hits;
		}

		// Returns the hit index that lands on Frame, or -1.
		constexpr int HitIndexAt(int Frame) const
		{
			for (int I = 0; I < Hits; ++I)
			{
				if (HitFrame(I) == Frame) return I;
			}
			return -1;
		}
	};

	// ---------------------------------------------------------------------------------
	// Katana moveset (default sword form). Values from the design spec; hitstun (MoveStun),
	// StyleBase and helm splitter numbers are designer placeholders.
	// ---------------------------------------------------------------------------------
	enum class KatanaMove : uint8_t
	{
		Light1, Light2, Light3, Light4,
		PauseA, PauseB,
		Heavy, Stinger, Launcher,
		AirLight, AirFinisher, HelmSplitter,
		Count
	};

	inline constexpr std::array<MoveFrameData, static_cast<size_t>(KatanaMove::Count)> kKatanaMoves = {{
		//  Id              Su  Ac  Re  AtkC StpC Hits Dmg  HS  SP  Clash Stun  Lift   Travel  Flags
		{ "Light1",          5,  3, 14, 10,  9,   1,  42,  3, 10, 1,   20,   0.f,    0.f,   0 },
		{ "Light2",          5,  3, 15, 10,  9,   1,  46,  3, 11, 1,   21,   0.f,    0.f,   0 },
		{ "Light3",          7,  4, 18, 13, 11,   1,  58,  4, 13, 1,   24,   0.f,    0.f,   0 },
		{ "Light4",         10,  6, 28, 22, 18,   1, 110,  6, 22, 2,   34,   0.f,    0.f,   0 | MoveFlag::WallBounce },
		{ "PauseA",          9, 12, 22, 18, 16,   6,  22,  2,  6, 1,   26,   0.f,    0.f,   0 | MoveFlag::MultiHit },
		{ "PauseB",         12,  5, 30, 24, 20,   1, 140,  6, 28, 2,   36,   0.f,    0.f,   MoveFlag::Wave | MoveFlag::Heavy },
		{ "Heavy",          12,  5, 24, 18, 15,   1, 120,  5, 20, 2,   32,   0.f,    0.f,   0 | MoveFlag::Heavy },
		{ "Stinger",         8, 10, 20, 16, 14,   1,  95,  5, 18, 2,   28,   0.f,  900.f,   MoveFlag::Travel | MoveFlag::Heavy },
		{ "Launcher",        9,  4, 18, 12, 12,   1,  70,  4, 16, 2,   40, 420.f,    0.f,   MoveFlag::Launcher | MoveFlag::Heavy },
		{ "AirLight",        4,  3, 12,  8,  7,   1,  38,  3, 10, 1,   18,   0.f,    0.f,   0 | MoveFlag::Air },
		{ "AirFinisher",     8,  8, 20, 16, 12,   6,  18,  2,  6, 1,   30,   0.f,    0.f,   MoveFlag::Air | MoveFlag::MultiHit },
		{ "HelmSplitter",    6,  1, 18, 14, 12,   1, 130,  6, 24, 2,   40,   0.f,    0.f,   MoveFlag::Air | MoveFlag::UntilLand | MoveFlag::Heavy | MoveFlag::OTG },
	}};

	constexpr const MoveFrameData& Katana(KatanaMove M) { return kKatanaMoves[static_cast<size_t>(M)]; }

	// Pause-combo wait window (frames between the previous light press and the next one).
	inline constexpr int kPauseWindowMin = 18;
	inline constexpr int kPauseWindowMax = 30;
	inline constexpr int kAirLightsBeforeFinisher = 3;

	// ---------------------------------------------------------------------------------
	// Hitstun & juggle
	// ---------------------------------------------------------------------------------
	inline constexpr int    kMinHitstun          = 10;
	inline constexpr double kHitstunDecayPerHit  = 0.03;
	inline constexpr double kJuggleDecayPerHit   = 0.06;  // multiplicative: lift *= 0.94^airHits
	inline constexpr int    kForcedFallAirHits   = 40;

	// Hitstun = MoveStun * (1 - 0.03 * ComboHits), floored at 10 frames.
	constexpr int ComputeHitstun(int MoveStun, int ComboHits)
	{
		const double Scaled = MoveStun * (1.0 - kHitstunDecayPerHit * ComboHits);
		const int Rounded = static_cast<int>(Scaled + 0.5);
		return Rounded < kMinHitstun ? kMinHitstun : Rounded;
	}

	// Lift multiplier applied to launch / air-hit pop. 0 => forced fall.
	inline double JuggleLiftScale(int AirHits)
	{
		if (AirHits >= kForcedFallAirHits) return 0.0;
		return std::pow(1.0 - kJuggleDecayPerHit, static_cast<double>(AirHits));
	}

	inline bool IsForcedFall(int AirHits) { return AirHits >= kForcedFallAirHits; }

	// Initial upward speed (cm/s) needed to reach HeightCm under GravityCmPerS2 (positive).
	inline double LaunchVelocityForHeight(double HeightCm, double GravityCmPerS2 = 980.0 * 2.0)
	{
		return HeightCm <= 0.0 ? 0.0 : std::sqrt(2.0 * GravityCmPerS2 * HeightCm);
	}

	// ---------------------------------------------------------------------------------
	// Just Block
	// ---------------------------------------------------------------------------------
	inline constexpr int    kJustBlockWindow     = 4;   // guard pressed <= 4 f before the hit lands
	inline constexpr int    kJustBlockFreeze     = 6;   // attacker frozen for 6 f
	inline constexpr int    kJustBlockCounterWin = 12;  // defender counter window
	inline constexpr double kJustBlockCounterMult = 1.5;

	// GuardPressFrame / HitFrame are absolute combat frames.
	constexpr bool IsJustBlock(int64_t GuardPressFrame, int64_t HitFrame)
	{
		const int64_t Delta = HitFrame - GuardPressFrame;
		return GuardPressFrame >= 0 && Delta >= 0 && Delta < kJustBlockWindow;
	}

	constexpr bool InCounterWindow(int64_t JustBlockFrame, int64_t Now)
	{
		return JustBlockFrame >= 0 && Now >= JustBlockFrame && (Now - JustBlockFrame) <= kJustBlockCounterWin;
	}

	// ---------------------------------------------------------------------------------
	// Race movement tech
	// ---------------------------------------------------------------------------------
	struct MovementTech
	{
		std::string_view Name;
		float DistanceCm     = 0.f;
		int   Frames         = 0;
		int   InvulnFirst    = 0;   // inclusive, 1-based; 0 => none
		int   InvulnLast     = 0;
		bool  Glide          = false;
		bool  SpawnsDecoy    = false;

		constexpr bool IsInvulnerable(int Frame) const { return InvulnFirst > 0 && Frame >= InvulnFirst && Frame <= InvulnLast; }
		constexpr float DistancePerFrame() const { return Frames > 0 ? DistanceCm / static_cast<float>(Frames) : 0.f; }
	};

	// Soul Reaper Shunpo, Quincy Hirenkyaku, Hollow Sonido. Frame counts / invuln for
	// Hirenkyaku and Sonido are placeholders (spec only gives distances).
	inline constexpr MovementTech kShunpo      { "Shunpo",      750.f,  6, 1, 4, false, false };
	inline constexpr MovementTech kHirenkyaku  { "Hirenkyaku",  900.f, 12, 1, 3, true,  false };
	inline constexpr MovementTech kSonido      { "Sonido",      650.f,  5, 1, 3, false, true  };
}
