#include "Logic/InputBuffer.h"

#include <cmath>

namespace Convergence::Logic
{
	StickDir ResolveStickDirection(Vec2 StickWorld, Vec2 ToTarget, float Deadzone, float ConeDegrees)
	{
		const float StickLen = std::sqrt(StickWorld.X * StickWorld.X + StickWorld.Y * StickWorld.Y);
		if (StickLen < Deadzone)
		{
			return StickDir::Neutral;
		}
		const float TargetLen = std::sqrt(ToTarget.X * ToTarget.X + ToTarget.Y * ToTarget.Y);
		if (TargetLen < 1e-4f)
		{
			// No target / degenerate: treat +X as forward.
			ToTarget = Vec2{ 1.f, 0.f };
		}
		else
		{
			ToTarget = Vec2{ ToTarget.X / TargetLen, ToTarget.Y / TargetLen };
		}
		const Vec2 S{ StickWorld.X / StickLen, StickWorld.Y / StickLen };

		const float Dot   = S.X * ToTarget.X + S.Y * ToTarget.Y;
		const float Cross = ToTarget.X * S.Y - ToTarget.Y * S.X;
		const float ConeCos = std::cos(ConeDegrees * 3.14159265358979f / 180.f);

		// Small epsilon so exactly-45-degree inputs count as Forward/Back.
		if (Dot >= ConeCos - 1e-5f)  return StickDir::Forward;
		if (Dot <= -ConeCos + 1e-5f) return StickDir::Back;
		return Cross > 0.f ? StickDir::Right : StickDir::Left;
	}

	void InputBuffer::Press(InputButton Button, StickDir Dir, uint8_t Modifiers, int64_t Frame)
	{
		BufferedInput& Slot = Ring[Head];
		Slot.Button    = Button;
		Slot.Dir       = Dir;
		Slot.Modifiers = Modifiers;
		Slot.Frame     = Frame;
		Slot.Consumed  = false;
		Head = (Head + 1) % kCapacity;
		if (Count < kCapacity) ++Count;
	}

	int InputBuffer::FindLatest(InputButton Button, int64_t Now) const
	{
		for (size_t I = 0; I < Count; ++I)
		{
			const size_t Idx = (Head + kCapacity - 1 - I) % kCapacity;
			const BufferedInput& In = Ring[Idx];
			if (In.Button == Button && IsLive(In, Now))
			{
				return static_cast<int>(Idx);
			}
		}
		return -1;
	}

	std::optional<BufferedInput> InputBuffer::Peek(InputButton Button, int64_t Now) const
	{
		const int Idx = FindLatest(Button, Now);
		if (Idx < 0) return std::nullopt;
		return Ring[static_cast<size_t>(Idx)];
	}

	std::optional<BufferedInput> InputBuffer::Consume(InputButton Button, int64_t Now)
	{
		const int Idx = FindLatest(Button, Now);
		if (Idx < 0) return std::nullopt;
		BufferedInput& In = Ring[static_cast<size_t>(Idx)];
		BufferedInput Copy = In;
		// Consuming a press also consumes older duplicates so mashing does not double fire.
		for (size_t I = 0; I < Count; ++I)
		{
			BufferedInput& Other = Ring[(Head + kCapacity - 1 - I) % kCapacity];
			if (Other.Button == Button && Other.Frame <= Copy.Frame) Other.Consumed = true;
		}
		return Copy;
	}

	std::optional<BufferedInput> InputBuffer::ConsumeAny(std::initializer_list<InputButton> Buttons, int64_t Now)
	{
		int BestIdx = -1;
		int64_t BestFrame = -1;
		for (InputButton B : Buttons)
		{
			const int Idx = FindLatest(B, Now);
			if (Idx >= 0 && Ring[static_cast<size_t>(Idx)].Frame > BestFrame)
			{
				BestIdx = Idx;
				BestFrame = Ring[static_cast<size_t>(Idx)].Frame;
			}
		}
		if (BestIdx < 0) return std::nullopt;
		return Consume(Ring[static_cast<size_t>(BestIdx)].Button, Now);
	}

	int64_t InputBuffer::LastPressFrame(InputButton Button) const
	{
		for (size_t I = 0; I < Count; ++I)
		{
			const BufferedInput& In = Ring[(Head + kCapacity - 1 - I) % kCapacity];
			if (In.Button == Button) return In.Frame;
		}
		return -1;
	}

	void InputBuffer::Clear()
	{
		Ring = {};
		Head = 0;
		Count = 0;
	}
}
