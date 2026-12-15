// Engine-free unit tests for Convergence::Logic. Build & run:  make -C Tests run
#include "Logic/AwakeningGauge.h"
#include "Logic/CancelResolver.h"
#include "Logic/ClashMinigame.h"
#include "Logic/CustomizationRules.h"
#include "Logic/DamageModel.h"
#include "Logic/ElementMatrix.h"
#include "Logic/FrameData.h"
#include "Logic/InputBuffer.h"
#include "Logic/Instability.h"
#include "Logic/StyleRank.h"

#include <cmath>
#include <cstdio>
#include <functional>
#include <string>
#include <vector>

using namespace Convergence::Logic;

namespace
{
	int g_Failures = 0;
	int g_Checks = 0;

	void Expect(bool Cond, const char* Expr, const char* File, int Line)
	{
		++g_Checks;
		if (!Cond)
		{
			++g_Failures;
			std::printf("    FAIL %s:%d  %s\n", File, Line, Expr);
		}
	}

	bool Near(double A, double B, double Eps = 1e-3) { return std::fabs(A - B) <= Eps; }

	struct TestCase { const char* Name; std::function<void()> Fn; };
	std::vector<TestCase>& Registry() { static std::vector<TestCase> R; return R; }
	struct Registrar { Registrar(const char* N, std::function<void()> F) { Registry().push_back({ N, std::move(F) }); } };
}

#define EXPECT(c) Expect((c), #c, __FILE__, __LINE__)
#define EXPECT_NEAR(a, b) Expect(Near((a), (b)), #a " ~= " #b, __FILE__, __LINE__)
#define TEST(name) static void name(); static Registrar reg_##name(#name, name); static void name()

// ------------------------------------------------------------------------------- FrameData
TEST(FrameData_KatanaSpecValues)
{
	const auto& L1 = Katana(KatanaMove::Light1);
	EXPECT(L1.Startup == 5 && L1.Active == 3 && L1.Recovery == 14);
	EXPECT(L1.AttackCancelFrame == 10 && L1.StepCancelFrame == 9 && L1.DamagePerHit == 42 && L1.Hitstop == 3);
	EXPECT(Katana(KatanaMove::Light2).Recovery == 15 && Katana(KatanaMove::Light2).DamagePerHit == 46);
	const auto& L3 = Katana(KatanaMove::Light3);
	EXPECT(L3.Startup == 7 && L3.Active == 4 && L3.Recovery == 18 && L3.AttackCancelFrame == 13 && L3.StepCancelFrame == 11 && L3.DamagePerHit == 58 && L3.Hitstop == 4);
	const auto& L4 = Katana(KatanaMove::Light4);
	EXPECT(L4.Total() == 44 && L4.DamagePerHit == 110 && L4.Hitstop == 6 && L4.Has(MoveFlag::WallBounce));
	const auto& PA = Katana(KatanaMove::PauseA);
	EXPECT(PA.Hits == 6 && PA.DamagePerHit == 22 && PA.TotalDamage() == 132 && PA.Active == 12 && PA.Has(MoveFlag::MultiHit));
	const auto& PB = Katana(KatanaMove::PauseB);
	EXPECT(PB.Startup == 12 && PB.DamagePerHit == 140 && PB.Has(MoveFlag::Wave));
	EXPECT(Katana(KatanaMove::Heavy).DamagePerHit == 120 && Katana(KatanaMove::Heavy).AttackCancelFrame == 18);
	EXPECT(Katana(KatanaMove::Stinger).TravelCm == 900.f && Katana(KatanaMove::Stinger).DamagePerHit == 95);
	EXPECT(Katana(KatanaMove::Launcher).LaunchHeightCm == 420.f && Katana(KatanaMove::Launcher).Has(MoveFlag::Launcher));
	EXPECT(Katana(KatanaMove::AirLight).Total() == 19 && Katana(KatanaMove::AirLight).DamagePerHit == 38);
	EXPECT(Katana(KatanaMove::AirFinisher).TotalDamage() == 108);
	EXPECT(Katana(KatanaMove::HelmSplitter).Has(MoveFlag::UntilLand));
}

TEST(FrameData_Phases)
{
	const auto& L1 = Katana(KatanaMove::Light1);
	EXPECT(L1.PhaseAt(1) == MovePhase::Startup);
	EXPECT(L1.PhaseAt(5) == MovePhase::Startup);
	EXPECT(L1.PhaseAt(6) == MovePhase::Active);
	EXPECT(L1.PhaseAt(8) == MovePhase::Active);
	EXPECT(L1.PhaseAt(9) == MovePhase::Recovery);
	EXPECT(L1.PhaseAt(22) == MovePhase::Recovery);
	EXPECT(L1.PhaseAt(23) == MovePhase::Finished);
	const auto& PA = Katana(KatanaMove::PauseA);
	EXPECT(PA.HitFrame(0) == 10 && PA.HitFrame(1) == 12 && PA.HitFrame(5) == 20);
	EXPECT(PA.HitIndexAt(12) == 1 && PA.HitIndexAt(11) == -1);
	EXPECT(SecondsToFrames(2.5) == 150 && Near(FramesToSeconds(30), 0.5));
}

TEST(FrameData_HitstunAndJuggle)
{
	EXPECT(ComputeHitstun(20, 0) == 20);
	EXPECT(ComputeHitstun(20, 10) == 14);   // 20 * 0.7
	EXPECT(ComputeHitstun(20, 30) == 10);   // floor
	EXPECT(ComputeHitstun(40, 100) == 10);
	EXPECT_NEAR(JuggleLiftScale(0), 1.0);
	EXPECT_NEAR(JuggleLiftScale(1), 0.94);
	EXPECT_NEAR(JuggleLiftScale(2), 0.8836);
	EXPECT(JuggleLiftScale(39) > 0.0);
	EXPECT(JuggleLiftScale(40) == 0.0 && IsForcedFall(40) && !IsForcedFall(39));
	EXPECT(LaunchVelocityForHeight(420.0) > 0.0);
}

TEST(FrameData_JustBlockAndMovementTech)
{
	EXPECT(IsJustBlock(100, 100));
	EXPECT(IsJustBlock(100, 103));
	EXPECT(!IsJustBlock(100, 104));
	EXPECT(!IsJustBlock(100, 99));
	EXPECT(!IsJustBlock(-1, 5));
	EXPECT(InCounterWindow(50, 62) && !InCounterWindow(50, 63));
	EXPECT(kJustBlockFreeze == 6);
	EXPECT(kShunpo.DistanceCm == 750.f && kShunpo.Frames == 6);
	EXPECT(kShunpo.IsInvulnerable(1) && kShunpo.IsInvulnerable(4) && !kShunpo.IsInvulnerable(5));
	EXPECT(kHirenkyaku.DistanceCm == 900.f && kHirenkyaku.Glide);
	EXPECT(kSonido.DistanceCm == 650.f && kSonido.SpawnsDecoy);
	EXPECT_NEAR(kShunpo.DistancePerFrame(), 125.0);
}

// ------------------------------------------------------------------------------- Input buffer
TEST(Input_Windows)
{
	InputBuffer B;
	B.Press(InputButton::Light, StickDir::Neutral, ModNone, 100);
	EXPECT(B.Peek(InputButton::Light, 107).has_value());
	EXPECT(!B.Peek(InputButton::Light, 108).has_value());  // 8 f window
	B.Press(InputButton::Movement, StickDir::Forward, ModNone, 200);
	EXPECT(B.Peek(InputButton::Movement, 205).has_value());
	EXPECT(!B.Peek(InputButton::Movement, 206).has_value()); // 6 f window
	B.Press(InputButton::Jump, StickDir::Neutral, ModNone, 300);
	EXPECT(!B.Peek(InputButton::Jump, 306).has_value());
	B.Press(InputButton::Guard, StickDir::Neutral, ModNone, 400);
	EXPECT(B.HasJustBlockPress(403));
	EXPECT(!B.HasJustBlockPress(404));                       // 4 f window
	EXPECT(BufferWindow(InputButton::Heavy) == 8 && BufferWindow(InputButton::Special) == 8);
}

TEST(Input_ConsumeOnce)
{
	InputBuffer B;
	B.Press(InputButton::Light, StickDir::Neutral, ModNone, 10);
	B.Press(InputButton::Light, StickDir::Neutral, ModNone, 11);
	auto C = B.Consume(InputButton::Light, 12);
	EXPECT(C.has_value() && C->Frame == 11);
	EXPECT(!B.Consume(InputButton::Light, 12).has_value()); // mash collapses
	B.Press(InputButton::Heavy, StickDir::Back, ModLockHeld, 20);
	B.Press(InputButton::Light, StickDir::Neutral, ModNone, 21);
	auto Any = B.ConsumeAny({ InputButton::Heavy, InputButton::Light }, 22);
	EXPECT(Any.has_value() && Any->Button == InputButton::Light);
	auto H = B.Consume(InputButton::Heavy, 22);
	EXPECT(H.has_value() && H->LockHeld() && H->Dir == StickDir::Back);
	// ring overflow is safe
	for (int I = 0; I < 100; ++I) B.Press(InputButton::Taunt, StickDir::Neutral, ModNone, 30 + I);
	EXPECT(B.Size() == InputBuffer::kCapacity);
	EXPECT(B.LastPressFrame(InputButton::Taunt) == 129);
}

TEST(Input_LockRelativeDirections)
{
	const Vec2 ToTarget{ 0.f, 1.f }; // target is to our +Y
	EXPECT(ResolveStickDirection({ 0.f, 1.f }, ToTarget) == StickDir::Forward);
	EXPECT(ResolveStickDirection({ 0.7071f, 0.7071f }, ToTarget) == StickDir::Forward); // exactly 45
	EXPECT(ResolveStickDirection({ 0.8f, 0.5f }, ToTarget) != StickDir::Forward);       // ~58 deg
	EXPECT(ResolveStickDirection({ 0.f, -1.f }, ToTarget) == StickDir::Back);
	EXPECT(ResolveStickDirection({ -0.6f, -0.8f }, ToTarget) == StickDir::Back);
	EXPECT(ResolveStickDirection({ 0.1f, 0.1f }, ToTarget) == StickDir::Neutral);
	// Unreal: +X forward, +Y right. Target ahead (+X), stick +Y => Right.
	EXPECT(ResolveStickDirection({ 0.f, 1.f }, { 1.f, 0.f }) == StickDir::Right);
	EXPECT(ResolveStickDirection({ 0.f, -1.f }, { 1.f, 0.f }) == StickDir::Left);
	EXPECT(ResolveStickDirection({ 1.f, 0.f }, { 0.f, 0.f }) == StickDir::Forward); // no target => +X
}

// ------------------------------------------------------------------------------- Cancels
TEST(Cancel_PriorityOrder)
{
	CancelResolver R;
	CancelState S;
	S.Move = &Katana(KatanaMove::Light1);
	S.FrameInMove = 12;
	S.MoveHasHit = true;
	S.Stamina = 100.f;
	S.Now = 1000;
	CancelRequest Q;
	Q.Step = Q.Jump = Q.Attack = Q.FormSwitch = Q.Guard = true;
	Q.NearestEnemyId = 7;
	Q.NearestEnemyDistCm = 100.f;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::Step);
	Q.Step = false;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::JumpOnHit);
	S.MoveHasHit = false;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::EnemyStep);
	Q.Jump = false;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::Attack);
	Q.Attack = false;
	auto F = R.Resolve(S, Q);
	EXPECT(F.Kind == CancelKind::FormSwitch && F.KeepsComboIndex);
	Q.FormSwitch = false;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::Guard);
	S.InHitstun = true;
	Q.Step = true;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::None);
}

TEST(Cancel_FrameGates)
{
	CancelResolver R;
	CancelState S;
	S.Move = &Katana(KatanaMove::Light1); // atk 10, step 9
	S.Stamina = 100.f;
	CancelRequest Q;
	Q.Attack = true;
	S.FrameInMove = 9;
	EXPECT(!R.Resolve(S, Q));
	S.FrameInMove = 10;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::Attack);
	Q = {};
	Q.Step = true;
	S.FrameInMove = 8;
	EXPECT(!R.Resolve(S, Q));
	S.FrameInMove = 9;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::Step);
	// jump-cancel requires a hit and not startup
	Q = {};
	Q.Jump = true;
	S.FrameInMove = 7;
	S.MoveHasHit = false;
	EXPECT(!R.Resolve(S, Q));
	S.MoveHasHit = true;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::JumpOnHit);
	// guard only in recovery, not airborne
	Q = {};
	Q.Guard = true;
	S.FrameInMove = 6;
	EXPECT(!R.Resolve(S, Q));
	S.FrameInMove = 9;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::Guard);
	S.Airborne = true;
	EXPECT(!R.Resolve(S, Q));
	// neutral: everything free
	CancelState N;
	N.Stamina = 50.f;
	Q = {};
	Q.Attack = true;
	EXPECT(R.Resolve(N, Q).Kind == CancelKind::Attack);
}

TEST(Cancel_StepCostAndSpam)
{
	CancelResolver R;
	StepCost C = R.QueryStepCost(0, 100.f, 0.f);
	EXPECT(C.Affordable && C.Stamina == 12.f && C.Reiatsu == 0.f && !C.Doubled);
	C = R.QueryStepCost(0, 5.f, 50.f);
	EXPECT(C.Affordable && C.Reiatsu == 8.f && C.Stamina == 0.f);
	C = R.QueryStepCost(0, 5.f, 5.f);
	EXPECT(!C.Affordable);

	CancelDecision Step;
	Step.Kind = CancelKind::Step;
	R.Commit(Step, 100);
	R.Commit(Step, 120);
	R.Commit(Step, 140);
	C = R.QueryStepCost(150, 100.f, 0.f);
	EXPECT(C.Doubled && C.Stamina == 24.f);         // 4th within 60 f
	C = R.QueryStepCost(150, 20.f, 30.f);
	EXPECT(C.Affordable && C.Reiatsu == 16.f);
	C = R.QueryStepCost(160, 100.f, 0.f);           // step @100 has aged out (60 f)
	EXPECT(!C.Doubled && C.Stamina == 12.f);
}

TEST(Cancel_EnemyStep)
{
	CancelResolver R;
	EXPECT(R.CanEnemyStep(1, 180.f, 0));
	EXPECT(!R.CanEnemyStep(1, 181.f, 0));
	EXPECT(!R.CanEnemyStep(-1, 10.f, 0));
	CancelState S;
	S.Airborne = true;
	S.AirActionsRemaining = 0;
	S.Now = 500;
	CancelRequest Q;
	Q.Jump = true;
	Q.NearestEnemyId = 3;
	Q.NearestEnemyDistCm = 150.f;
	CancelDecision D = R.Resolve(S, Q);
	EXPECT(D.Kind == CancelKind::EnemyStep && D.ResetsAirActions && D.EnemyId == 3);
	R.Commit(D, 500);
	S.Now = 529;
	EXPECT(!R.Resolve(S, Q));                         // same enemy within 30 f
	Q.NearestEnemyId = 4;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::EnemyStep); // different enemy OK
	Q.NearestEnemyId = 3;
	S.Now = 530;
	EXPECT(R.Resolve(S, Q).Kind == CancelKind::EnemyStep);
}

TEST(Combo_KatanaString)
{
	ComboContext C;
	C.Now = 0;
	auto M = SelectKatanaMove(InputButton::Light, C);
	EXPECT(M == KatanaMove::Light1);
	AdvanceComboContext(C, *M, C.Now);
	C.Now = 10;
	M = SelectKatanaMove(InputButton::Light, C);
	EXPECT(M == KatanaMove::Light2);
	AdvanceComboContext(C, *M, C.Now);
	C.Now = 20;
	M = SelectKatanaMove(InputButton::Light, C);
	EXPECT(M == KatanaMove::Light3);
	AdvanceComboContext(C, *M, C.Now);
	C.Now = 33;
	M = SelectKatanaMove(InputButton::Light, C);
	EXPECT(M == KatanaMove::Light4);
	AdvanceComboContext(C, *M, C.Now);
	C.Now = 60;
	EXPECT(SelectKatanaMove(InputButton::Light, C) == KatanaMove::Light1);
}

TEST(Combo_PauseCombos)
{
	ComboContext C;
	C.Now = 0;  AdvanceComboContext(C, KatanaMove::Light1, C.Now);
	C.Now = 10; AdvanceComboContext(C, KatanaMove::Light2, C.Now);
	C.Now = 10 + 17;
	EXPECT(SelectKatanaMove(InputButton::Light, C) == KatanaMove::Light3);
	C.Now = 10 + 18;
	EXPECT(SelectKatanaMove(InputButton::Light, C) == KatanaMove::PauseA);
	C.Now = 10 + 30;
	EXPECT(SelectKatanaMove(InputButton::Light, C) == KatanaMove::PauseA);
	C.Now = 10 + 31;
	EXPECT(SelectKatanaMove(InputButton::Light, C) == KatanaMove::Light1);

	ComboContext B;
	B.Now = 0;  AdvanceComboContext(B, KatanaMove::Light1, 0);
	B.Now = 10; AdvanceComboContext(B, KatanaMove::Light2, 10);
	B.Now = 20; AdvanceComboContext(B, KatanaMove::Light3, 20);
	B.Now = 45;
	EXPECT(SelectKatanaMove(InputButton::Light, B) == KatanaMove::PauseB);
}

TEST(Combo_DirectionalAndAir)
{
	ComboContext C;
	C.LockHeld = true;
	C.Dir = StickDir::Forward;
	EXPECT(SelectKatanaMove(InputButton::Light, C) == KatanaMove::Stinger);
	C.Dir = StickDir::Back;
	EXPECT(SelectKatanaMove(InputButton::Heavy, C) == KatanaMove::Launcher);
	C.LockHeld = false;
	EXPECT(SelectKatanaMove(InputButton::Heavy, C) == KatanaMove::Heavy);
	EXPECT(!SelectKatanaMove(InputButton::Special, C).has_value());
	C.Airborne = true;
	for (int I = 0; I < 3; ++I)
	{
		EXPECT(SelectKatanaMove(InputButton::Light, C) == KatanaMove::AirLight);
		AdvanceComboContext(C, KatanaMove::AirLight, I);
	}
	EXPECT(SelectKatanaMove(InputButton::Light, C) == KatanaMove::AirFinisher);
	EXPECT(SelectKatanaMove(InputButton::Heavy, C) == KatanaMove::HelmSplitter);
}

// ------------------------------------------------------------------------------- Style
TEST(Style_RankUpAndReset)
{
	StyleRankMeter M;
	std::vector<std::pair<StyleRank, StyleRank>> Changes;
	M.OnRankChanged = [&](StyleRank O, StyleRank N) { Changes.push_back({ O, N }); };
	EXPECT(M.AddEvent(StyleEvent::ClashWon, 0) == 60.f);
	EXPECT(M.Rank() == StyleRank::D);
	M.AddEvent(StyleEvent::JustBlock, 1);                // 100 => rank up to C
	EXPECT(M.Rank() == StyleRank::C);
	EXPECT_NEAR(M.Meter(), 0.35 * 150.0);
	EXPECT(Changes.size() == 1 && Changes[0].second == StyleRank::C);
	// climb to SSS and cap
	for (int I = 0; I < 200; ++I) M.AddEvent(StyleEvent::ClashWon, 2 + I);
	EXPECT(M.Rank() == StyleRank::SSS);
	EXPECT(M.Meter() <= 650.f);
	EXPECT(std::string(RankName(StyleRank::SS)) == "SS");
}

TEST(Style_HitFormula)
{
	StyleRankMeter M;
	StyleHit H;
	H.MoveId = 1;
	H.BaseSP = 10.f;
	EXPECT_NEAR(M.AddHit(H, 0), 10.0);              // fresh, ground, D
	EXPECT_NEAR(M.AddHit(H, 1), 7.0);               // used once
	EXPECT_NEAR(M.AddHit(H, 2), 4.0);
	EXPECT_NEAR(M.AddHit(H, 3), 1.0);
	EXPECT_NEAR(M.AddHit(H, 4), 1.0);
	// different move is fresh; air 1.5; 3 targets => 1.5; form 1.2
	StyleRankMeter M2;
	StyleHit H2;
	H2.MoveId = 9;
	H2.BaseSP = 10.f;
	H2.AirLevel = 2;
	H2.TargetsHit = 3;
	H2.FirstAfterSwitchOrStep = true;
	EXPECT_NEAR(M2.AddHit(H2, 0), 10.0 * 1.5 * 1.5 * 1.2);
	EXPECT_NEAR(MultiFactor(10), 2.0);
	EXPECT_NEAR(AirFactor(1), 1.3);
	// multi-hit: later hits reuse freshness and do not pollute history
	StyleRankMeter M3;
	StyleHit P;
	P.MoveId = 5;
	P.BaseSP = 6.f;
	for (int I = 0; I < 6; ++I) { P.HitIndexInMove = I; EXPECT_NEAR(M3.AddHit(P, I), 6.0); }
	EXPECT(M3.TimesInHistory(5) == 1);
	// rank multiplier
	StyleRankMeter M4;
	M4.AddEvent(StyleEvent::JustBlock, 0);
	M4.AddEvent(StyleEvent::ClashWon, 0); // -> C
	StyleHit Q;
	Q.MoveId = 77;
	Q.BaseSP = 100.f;
	EXPECT(M4.Rank() == StyleRank::C);
	EXPECT_NEAR(M4.AddHit(Q, 1), 95.0);
}

TEST(Style_FreshnessRingIsLast8)
{
	StyleRankMeter M;
	StyleHit H;
	H.BaseSP = 1.f;
	H.MoveId = 1;
	M.AddHit(H, 0);
	for (uint32_t I = 0; I < 8; ++I) { H.MoveId = 100 + I; M.AddHit(H, 1); }
	EXPECT(M.TimesInHistory(1) == 0);  // pushed out of last-8 ring
}

TEST(Style_DecayAndHitTaken)
{
	StyleRankMeter M;
	M.AddEvent(StyleEvent::ClashWon, 0); // 60 SP at D
	for (int64_t F = 1; F <= 120; ++F) M.Tick(F);
	EXPECT_NEAR(M.Meter(), 60.0);         // no decay within 2 s
	for (int64_t F = 121; F <= 180; ++F) M.Tick(F);
	EXPECT_NEAR(M.Meter(), 60.0 - 18.0);       // frames 121..180 = 1 s of 18 SP/s decay
	M.OnHitTaken(200);
	EXPECT(M.Rank() == StyleRank::D);

	// At S: hit taken drops a rank and keeps 40% of the fill fraction.
	StyleRankMeter S;
	while (S.Rank() < StyleRank::S) S.AddEvent(StyleEvent::ClashWon, 0);
	const float Frac = S.Normalized();
	S.OnHitTaken(1);
	EXPECT(S.Rank() == StyleRank::A);
	EXPECT_NEAR(S.Normalized(), Frac * 0.4);
	// At A+: decay is 26/s
	const float Before = S.Meter();
	S.Tick(1000);
	EXPECT_NEAR(Before - S.Meter(), 26.0 / 60.0);
	// Decay through zero drops a rank
	StyleRankMeter Z;
	Z.AddEvent(StyleEvent::ClashWon, 0);
	Z.AddEvent(StyleEvent::JustBlock, 0); // C @ 52.5
	for (int64_t F = 121; F < 121 + 60 * 10; ++F) Z.Tick(F);
	EXPECT(Z.Rank() == StyleRank::D);
}

TEST(Style_TauntCooldownAndBuffs)
{
	StyleRankMeter M;
	EXPECT(M.AddEvent(StyleEvent::Taunt, 0) == 15.f);
	EXPECT(M.AddEvent(StyleEvent::Taunt, 299) == 0.f);
	EXPECT(M.AddEvent(StyleEvent::Taunt, 300) == 15.f);
	EXPECT(FlatSP(StyleEvent::AirKill) == 35.f && FlatSP(StyleEvent::EnvironmentKill) == 30.f);
	EXPECT(RankBuffFor(StyleRank::D).DamageMult == 1.f);
	EXPECT(RankBuffFor(StyleRank::B).RegenMult == 1.15f && RankBuffFor(StyleRank::B).DamageMult == 1.03f);
	EXPECT(RankBuffFor(StyleRank::S).ArcsBonus == 0.15f && RankBuffFor(StyleRank::SSS).ArcsBonus == 0.25f);
	EXPECT(RankBuffFor(StyleRank::SSS).DamageMult == 1.20f && RankBuffFor(StyleRank::SS).RegenMult == 1.75f);
}

// ------------------------------------------------------------------------------- Damage
TEST(Damage_Formula)
{
	DamageInput In;
	In.Base = 100.f;
	EXPECT_NEAR(ComputeDamage(In), 100.0);
	In.Stat = 25.f;                      // x2
	EXPECT_NEAR(ComputeDamage(In), 200.0);
	In.Defense = 400.f;                  // x0.5
	EXPECT_NEAR(ComputeDamage(In), 100.0);
	In.Crit = true;
	EXPECT_NEAR(ComputeDamage(In), 150.0);
	In.FormMult = 1.5f;
	In.StyleMult = 1.2f;
	In.VowMult = 5.f;                    // capped at 2.2
	EXPECT_NEAR(ComputeDamage(In), 150.0 * 1.5 * 1.2 * 2.2);
	EXPECT_NEAR(CombineVows({ 1.3f, 1.4f, 1.5f }), 2.2);
	EXPECT_NEAR(CombineVows({ 1.2f, 1.5f }), 1.8);
	DamageInput C;
	C.Base = 42.f;
	C.CounterMult = static_cast<float>(kJustBlockCounterMult);
	EXPECT_NEAR(ComputeDamage(C), 63.0);
}

// ------------------------------------------------------------------------------- Clash
TEST(Clash_Resolve)
{
	EXPECT(ResolveClash(2, 1) == ClashOutcome::AttackerWins);
	EXPECT(ResolveClash(1, 3) == ClashOutcome::DefenderWins);
	EXPECT(ResolveClash(2, 2) == ClashOutcome::Minigame);
	EXPECT(static_cast<int>(ClashClass::Special) == 3);
}

TEST(Clash_MinigameAiOnly)
{
	ClashMinigame G;
	G.Start(0, AiDifficulty::Hard);
	for (int64_t F = 1; F <= 200 && G.Active(); ++F) G.Tick(F);
	EXPECT(!G.Active());
	EXPECT(G.Result() == ClashResult::OpponentWins); // 11 presses/s * 4% reaches 0 before 2.5 s
	EXPECT(AiPressesPerSecond(AiDifficulty::Easy) == 6.f && AiPressesPerSecond(AiDifficulty::Normal) == 9.f);
}

TEST(Clash_MinigamePlayerMashes)
{
	ClashMinigame G;
	G.Start(0, AiDifficulty::Easy);
	// Player presses 10/s (every 6 frames) vs AI 6/s.
	for (int64_t F = 1; F <= 200 && G.Active(); ++F)
	{
		if (F % 6 == 0) G.Press(ClashSide::Player, F);
		G.Tick(F);
	}
	EXPECT(G.Result() == ClashResult::PlayerWins);
	EXPECT(ClashMinigame::IsRingPerfect(26) && ClashMinigame::IsRingPerfect(29) && !ClashMinigame::IsRingPerfect(25) && !ClashMinigame::IsRingPerfect(30));
	ClashMinigame R;
	R.Start(0, AiDifficulty::Normal, false);
	EXPECT_NEAR(R.Press(ClashSide::Player, 27), 0.046);
	EXPECT_NEAR(R.Press(ClashSide::Player, 5), 0.04);
	EXPECT(R.FramesRemaining(50) == 100);
}

TEST(Clash_TimeoutDraw)
{
	ClashMinigame G;
	G.Start(0, AiDifficulty::Easy, false);
	for (int64_t F = 1; F <= 150; ++F) G.Tick(F);
	EXPECT(G.Result() == ClashResult::Draw && !G.Active());
}

// ------------------------------------------------------------------------------- Awakening / instability
TEST(Awakening_Gains)
{
	AwakeningGauge A;
	A.OnDamageDealt(1500.f);
	EXPECT_NEAR(A.Percent(), 10.0);
	A.OnHpLost(0.10f);                 // 10% HP => 5%
	EXPECT_NEAR(A.Percent(), 15.0);
	A.OnJustBlock();
	A.OnTaunt();
	EXPECT_NEAR(A.Percent(), 24.0);
	A.Add(500.f);
	EXPECT(A.IsFull() && A.Percent() == 100.f);
	EXPECT(A.TryConsume(100.f) && A.Percent() == 0.f);
	EXPECT(!A.TryConsume(1.f));
}

TEST(Instability_Thresholds)
{
	EXPECT(InstabilityLevelFor(39.9f) == InstabilityLevel::Stable);
	EXPECT(InstabilityLevelFor(40.f) == InstabilityLevel::Unsettled);
	EXPECT(InstabilityLevelFor(70.f) == InstabilityLevel::Volatile);
	EXPECT(InstabilityLevelFor(90.f) == InstabilityLevel::Critical);
	EXPECT(InstabilityLevelFor(100.f) == InstabilityLevel::Breakdown);
	Instability I;
	EXPECT(!I.Add(10.f));
	EXPECT(I.Add(35.f));            // crosses 40
	EXPECT(I.Level() == InstabilityLevel::Unsettled);
	I.Add(1000.f);
	EXPECT(I.Get() == 100.f && I.Level() == InstabilityLevel::Breakdown);
	EXPECT(!I.Decay(60.f));         // breakdown doesn't decay
	I.Vent();
	EXPECT(I.Level() == InstabilityLevel::Stable);
	EXPECT(Instability::DamageBonus(InstabilityLevel::Critical) > Instability::DamageBonus(InstabilityLevel::Volatile));
}

// ------------------------------------------------------------------------------- Elements / customization
TEST(Elements_Matrix)
{
	EXPECT(React(SurfaceState::None, ElementKind::Water).Result == SurfaceState::Wet);
	EXPECT(React(SurfaceState::Wet, ElementKind::Lightning).Result == SurfaceState::Electrified);
	EXPECT(React(SurfaceState::Wet, ElementKind::Lightning).Spreads);
	EXPECT(React(SurfaceState::Wet, ElementKind::Ice).Result == SurfaceState::Frozen);
	EXPECT(React(SurfaceState::Wet, ElementKind::Fire).Fx == ReactionFx::Steam);
	EXPECT(React(SurfaceState::Frozen, ElementKind::Fire).Result == SurfaceState::Wet);
	EXPECT(React(SurfaceState::Frozen, ElementKind::Earth).Fx == ReactionFx::Shatter);
	EXPECT(React(SurfaceState::Burning, ElementKind::Water).Fx == ReactionFx::Extinguish);
	EXPECT(React(SurfaceState::Toxic, ElementKind::Fire).Fx == ReactionFx::Explosion);
	EXPECT(React(SurfaceState::Toxic, ElementKind::Fire).BurstDamage > 0.f);
	EXPECT(React(SurfaceState::Mud, ElementKind::Fire).Result == SurfaceState::None);
	EXPECT(React(SurfaceState::Burning, ElementKind::None).Result == SurfaceState::Burning);
	EXPECT(ElementFromString("lightning") == ElementKind::Lightning);
	EXPECT(ElementFromString("spirit") == ElementKind::None);
	EXPECT(kElementCellSizeCm == 200.f);
	EXPECT(DefaultDurationSeconds(SurfaceState::Electrified) > 0.f);
}

TEST(Customization_Rules)
{
	EXPECT(ClampHeight(0.5f) == kMinHeightScale && ClampHeight(2.f) == kMaxHeightScale && ClampHeight(1.f) == 1.f);
	EXPECT(RequiredBlocks(Race::SoulReaper).Zanpakuto && !RequiredBlocks(Race::SoulReaper).Hollow);
	EXPECT(RequiredBlocks(Race::Quincy).Quincy);
	EXPECT(RequiredBlocks(Race::Hollow).Hollow);
	EXPECT(MaskSlotAllowed(Race::Hollow, false) && !MaskSlotAllowed(Race::Quincy, false) && MaskSlotAllowed(Race::Quincy, true));
	EXPECT(std::string(ResourceName(Race::Quincy)) == "Reishi");
	EXPECT_NEAR(SrgbToLinear(1.f), 1.0);
	EXPECT_NEAR(SrgbToLinear(0.5f), 0.2140);
}

int main()
{
	int FailedTests = 0;
	for (const TestCase& T : Registry())
	{
		const int Before = g_Failures;
		T.Fn();
		const bool Ok = g_Failures == Before;
		if (!Ok) ++FailedTests;
		std::printf("[%s] %s\n", Ok ? " OK " : "FAIL", T.Name);
	}
	std::printf("\n%zu tests, %d checks, %d failed checks, %d failed tests\n", Registry().size(), g_Checks, g_Failures, FailedTests);
	return g_Failures == 0 ? 0 : 1;
}
