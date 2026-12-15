// Engine-free cancel priority resolution + katana string routing.
#pragma once

#include "Logic/FrameData.h"
#include "Logic/InputBuffer.h"

#include <array>
#include <cstdint>
#include <optional>
#include <unordered_map>

namespace Convergence::Logic
{
	// Ordered by priority (lower value = higher priority).
	enum class CancelKind : uint8_t
	{
		None,
		Step,        // step-cancel (12 stamina or 8 reiatsu)
		JumpOnHit,   // jump-cancel, only after the move connected
		EnemyStep,   // jump off an enemy within 180 cm, resets air actions
		Attack,      // attack -> attack
		FormSwitch,  // weapon form switch, keeps combo index
		Guard,       // guard cancel during recovery
	};

	inline constexpr float kStepStaminaCost   = 12.f;
	inline constexpr float kStepReiatsuCost   = 8.f;
	inline constexpr int   kStepSpamWindow    = 60;  // frames
	inline constexpr int   kStepSpamThreshold = 3;   // 3 steps within 60 f doubles the 4th
	inline constexpr float kEnemyStepRangeCm  = 180.f;
	inline constexpr int   kEnemyStepCooldown = 30;  // per enemy

	struct CancelState
	{
		const MoveFrameData* Move = nullptr;  // nullptr => not in a move (neutral / airborne idle)
		int     FrameInMove        = 0;        // 1-based
		bool    MoveHasHit         = false;
		bool    Airborne           = false;
		bool    InHitstun          = false;    // hitstun / launched / downed / clash => no cancels
		int     AirActionsRemaining = 1;
		float   Stamina            = 0.f;
		float   Reiatsu            = 0.f;
		int64_t Now                = 0;
	};

	struct CancelRequest
	{
		bool  Step       = false;
		bool  Jump       = false;
		bool  Attack     = false;
		bool  FormSwitch = false;
		bool  Guard      = false;
		int   NearestEnemyId     = -1;
		float NearestEnemyDistCm = 1e9f;
	};

	struct StepCost
	{
		bool  Affordable = false;
		float Stamina    = 0.f;
		float Reiatsu    = 0.f;
		bool  Doubled    = false;
	};

	struct CancelDecision
	{
		CancelKind Kind              = CancelKind::None;
		StepCost   Cost{};
		bool       ResetsAirActions  = false;
		bool       KeepsComboIndex   = false;
		int        EnemyId           = -1;

		explicit operator bool() const { return Kind != CancelKind::None; }
	};

	class CancelResolver
	{
	public:
		// Pure query: which cancel (if any) the requests produce this frame. Does not mutate.
		CancelDecision Resolve(const CancelState& State, const CancelRequest& Request) const;

		// Must be called when a decision is executed (records step spam / enemy-step cooldown).
		void Commit(const CancelDecision& Decision, int64_t Now);

		StepCost QueryStepCost(int64_t Now, float Stamina, float Reiatsu) const;
		bool CanEnemyStep(int EnemyId, float DistanceCm, int64_t Now) const;
		int RecentStepCount(int64_t Now) const;

		void Reset();

	private:
		bool Allows(CancelKind Kind, const CancelState& State) const;

		std::array<int64_t, 8> StepFrames{ -100000, -100000, -100000, -100000, -100000, -100000, -100000, -100000 };
		size_t StepHead = 0;
		std::unordered_map<int, int64_t> LastEnemyStep;
	};

	// ---------------------------------------------------------------------------------
	// Katana string router
	// ---------------------------------------------------------------------------------
	struct ComboContext
	{
		bool     Airborne        = false;
		bool     LockHeld        = false;
		StickDir Dir             = StickDir::Neutral;
		int      LightIndex      = 0;   // lights performed in the current ground string (0..4)
		int      AirLightCount   = 0;   // air lights since leaving the ground
		int64_t  LastLightFrame  = -1000;
		int64_t  Now             = 0;
	};

	// Picks the next katana move for a button press, or nullopt if the button has no move.
	std::optional<KatanaMove> SelectKatanaMove(InputButton Button, const ComboContext& Ctx);

	// Updates combo bookkeeping after a move was started.
	void AdvanceComboContext(ComboContext& Ctx, KatanaMove Started, int64_t Now);
}
