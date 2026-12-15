// Engine-free input buffer with per-category windows and lock-on relative directions.
#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <initializer_list>
#include <optional>

namespace Convergence::Logic
{
	enum class InputButton : uint8_t
	{
		Light,      // X
		Heavy,      // Y
		Special,    // B
		Jump,       // A
		Movement,   // RT  (Shunpo / Hirenkyaku / Sonido step)
		Guard,      // LT
		Lock,       // RB
		Radial,     // LB
		FormLeft,   // D-pad left
		FormRight,  // D-pad right
		AssistUp,   // D-pad up
		AssistDown, // D-pad down
		Release,    // L3 + R3
		Taunt,      // R3
		Count
	};

	enum class InputCategory : uint8_t { Attack, Movement, JustBlock, Other };

	inline constexpr int kAttackBufferFrames    = 8;
	inline constexpr int kMovementBufferFrames  = 6;
	inline constexpr int kJustBlockBufferFrames = 4;
	inline constexpr int kOtherBufferFrames     = 8;

	constexpr InputCategory CategoryOf(InputButton B)
	{
		switch (B)
		{
		case InputButton::Light:
		case InputButton::Heavy:
		case InputButton::Special:  return InputCategory::Attack;
		case InputButton::Jump:
		case InputButton::Movement: return InputCategory::Movement;
		case InputButton::Guard:    return InputCategory::JustBlock;
		default:                    return InputCategory::Other;
		}
	}

	constexpr int BufferWindow(InputCategory C)
	{
		switch (C)
		{
		case InputCategory::Attack:    return kAttackBufferFrames;
		case InputCategory::Movement:  return kMovementBufferFrames;
		case InputCategory::JustBlock: return kJustBlockBufferFrames;
		default:                       return kOtherBufferFrames;
		}
	}

	constexpr int BufferWindow(InputButton B) { return BufferWindow(CategoryOf(B)); }

	// Stick direction relative to the lock-on target (or facing when not locked).
	enum class StickDir : uint8_t { Neutral, Forward, Back, Left, Right };

	struct Vec2
	{
		float X = 0.f;
		float Y = 0.f;
	};

	// Resolves a world-space stick vector against the direction to the target.
	// Forward / Back are within ConeDegrees (default 45) of the target axis. Uses Unreal's
	// convention (+X forward, +Y right) for Left / Right.
	StickDir ResolveStickDirection(Vec2 StickWorld, Vec2 ToTarget, float Deadzone = 0.25f, float ConeDegrees = 45.f);

	enum InputModifier : uint8_t
	{
		ModNone      = 0,
		ModLockHeld  = 1 << 0,
		ModGuardHeld = 1 << 1,
	};

	struct BufferedInput
	{
		InputButton Button    = InputButton::Count;
		StickDir    Dir       = StickDir::Neutral;
		uint8_t     Modifiers = ModNone;
		int64_t     Frame     = -1;
		bool        Consumed  = true;

		bool LockHeld() const { return (Modifiers & ModLockHeld) != 0; }
	};

	class InputBuffer
	{
	public:
		static constexpr size_t kCapacity = 32;

		void Press(InputButton Button, StickDir Dir, uint8_t Modifiers, int64_t Frame);

		// Most recent unconsumed press of Button still inside its window at Now.
		std::optional<BufferedInput> Peek(InputButton Button, int64_t Now) const;
		std::optional<BufferedInput> Consume(InputButton Button, int64_t Now);

		// Most recent unconsumed press among Buttons (ties resolved by list order).
		std::optional<BufferedInput> ConsumeAny(std::initializer_list<InputButton> Buttons, int64_t Now);

		// Guard pressed within the 4-frame Just Block window.
		bool HasJustBlockPress(int64_t Now) const { return Peek(InputButton::Guard, Now).has_value(); }

		// Frame of the latest Guard press (consumed or not), or -1.
		int64_t LastPressFrame(InputButton Button) const;

		void Clear();
		size_t Size() const { return Count; }

	private:
		static bool IsLive(const BufferedInput& In, int64_t Now)
		{
			if (In.Consumed || In.Frame < 0) return false;
			const int64_t Age = Now - In.Frame;
			return Age >= 0 && Age < BufferWindow(In.Button);
		}

		int FindLatest(InputButton Button, int64_t Now) const;

		std::array<BufferedInput, kCapacity> Ring{};
		size_t Head  = 0;  // next write index
		size_t Count = 0;
	};
}
