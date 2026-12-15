#pragma once

#include "CoreMinimal.h"

DECLARE_LOG_CATEGORY_EXTERN(LogConvergence, Log, All);

namespace ConvergenceCollision
{
	// Project → Settings → Collision: add a trace channel "CombatHit" (GameTraceChannel1).
	static constexpr ECollisionChannel CombatHit = ECC_GameTraceChannel1;
}
