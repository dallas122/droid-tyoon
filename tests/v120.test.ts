import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createGame,
  rollQuests,
  DAILY_QUEST_ALL3_BONUS,
  buyShardPack,
  buyOfflineEfficiency,
  offlineEfficiencyLevelOf,
  offlineEarningsRate,
  OFFLINE_EFFICIENCY_COSTS,
  claimDaily,
  LOGIN_CALENDAR_REWARDS,
  reforge,
  reforgeRequirements,
  superRebirth,
  SUPER_REBIRTH_CREDITS,
  applyOffline,
  clearOfflineNotice,
  lineRates,
  startMiniGame,
  claimWeeklyGoal,
  syncWeeklyGoals,
  syncWeeklyEvent,
  claimWeeklyEventTier,
  claimPendingWeeklyEventRewards,
} from "../src/game/sim.ts";
import {
  WEEK_EPOCH_MS,
  WEEK_MS,
  WEEKLY_EVENTS,
  WEEKLY_EVENT_TIERS,
  getWeekIndex,
  getWeekBounds,
  getEventWindowBounds,
  getEventWeekIndex,
  getWeeklyEventForWeek,
  getCurrentWeeklyEvent,
  splitOfflineByWeek,
} from "../src/game/weeklyEvents.ts";
import { PULLABLE_COSMETICS, findCosmetic } from "../src/game/cosmetics.ts";
import { hydrateSave } from "../src/game/store.ts";
import { ALL_DROIDS } from "../src/game/catalog.ts";
import type { Droid, GameState, Variant } from "../src/game/types.ts";

function makeDroid(id: string, overrides: Partial<Droid> = {}): Droid {
  const def = ALL_DROIDS[0]!;
  return {
    id,
    name: def.name,
    type: def.type,
    rarity: def.rarity,
    variant: 1,
    condition: 100,
    duty: "floor",
    jobId: null,
    ...overrides,
  };
}

function readyForRebirth(base: GameState): GameState {
  const s = structuredClone(base);
  const req = reforgeRequirements(s);
  s.credits = Math.max(s.credits, req.creditNeed + 10_000);
  for (const need of s.rebirthNeed ?? []) {
    if (!s.droids.some((d) => d.name === need.name && d.variant >= need.variant)) {
      const def = ALL_DROIDS.find((x) => x.name === need.name) ?? ALL_DROIDS[0]!;
      s.droids.push(
        makeDroid("rb_" + s.droids.length + "_" + need.name.replace(/\W/g, ""), {
          name: def.name,
          type: def.type,
          rarity: def.rarity,
          variant: need.variant as Variant,
        }),
      );
    }
  }
  s.credits = Math.max(s.credits, reforgeRequirements(s).creditNeed + 10_000);
  assert.equal(reforgeRequirements(s).met, true);
  return s;
}

describe("v1.2.0 Daily Quest Pool, Scaling, and All-3 Bonus", () => {
  it("draws varied daily quests across days and scales credit rewards modestly with income/sec", () => {
    const s = createGame(12345);
    s.tutorialDone = true;
    s.rebirth = 2;
    s.prisms = 5;
    s.droids = [
      makeDroid("q1", { variant: 5 }),
      makeDroid("q2", { variant: 6 }),
      makeDroid("q3", { variant: 7 }),
    ];

    const seenEasy = new Set<string>();
    const seenMed = new Set<string>();
    const seenHard = new Set<string>();

    for (let day = 1; day <= 14; day += 1) {
      const dt = new Date(Date.UTC(2026, 11, day, 12, 0, 0));
      rollQuests(s, dt);
      assert.ok(s.quests);
      seenEasy.add(s.quests.easy.kind ?? "");
      seenMed.add(s.quests.medium.kind ?? "");
      seenHard.add(s.quests.hard.kind ?? "");

      // Scaling & pacing guard: easy = 45s of live income (min 200), medium = 120s (min 2000)
      const ips = lineRates(s, dt.getTime());
      assert.equal(s.quests.easy.rewardAmount, Math.max(200, Math.floor(ips * 45)));
      assert.equal(s.quests.medium.rewardAmount, Math.max(2000, Math.floor(ips * 120)));
      // Anti-inflation bound: easy <= 60s of income (above floor), medium <= 180s
      if (ips > 100) {
        assert.ok((s.quests.easy.rewardAmount ?? 0) <= ips * 60);
        assert.ok((s.quests.medium.rewardAmount ?? 0) <= ips * 180);
      }
    }

    assert.ok(seenEasy.size >= 2, "Easy quests should vary across days");
    assert.ok(seenMed.size >= 2, "Medium quests should vary across days");
    assert.ok(seenHard.size >= 2, "Hard quests should vary across days");
  });

  it("pays the All-3 daily quest bonus exactly once", () => {
    const s = createGame(777);
    s.tutorialDone = true;
    const now = new Date(Date.UTC(2026, 11, 20, 12, 0, 0));
    rollQuests(s, now);
    const shardsBefore = s.shards;
    const prismsBefore = s.prisms ?? 0;

    // Mark all 3 quests at goal and settle via applyOffline(s, 0)
    s.quests!.easy.progress = s.quests!.easy.goal;
    s.quests!.medium.progress = s.quests!.medium.goal;
    s.quests!.hard.progress = s.quests!.hard.goal;

    const settled = applyOffline(s, 0, now.getTime());
    assert.equal(settled.quests!.bonusPaid, true);
    const hardShards = settled.quests!.hard.rewardAmount ?? 8;
    assert.equal(settled.shards, shardsBefore + hardShards + DAILY_QUEST_ALL3_BONUS.shards);
    assert.equal(settled.prisms, prismsBefore + DAILY_QUEST_ALL3_BONUS.prisms);

    // Settling again must not double-pay
    const settledAgain = applyOffline(settled, 0, now.getTime());
    assert.equal(settledAgain.shards, settled.shards);
    assert.equal(settledAgain.prisms, settled.prisms);
  });
});

describe("v1.2.0 Offline Upgrades (Cap & Efficiency 25% -> 35% -> 50%)", () => {
  it("upgrades efficiency 25% -> 35% -> 50%, refuses when shards are short, never goes negative, and survives rebirth", () => {
    let s = createGame(888);
    s.tutorialDone = true;
    s.shards = 10;

    assert.equal(offlineEfficiencyLevelOf(s), 0);
    assert.equal(offlineEarningsRate(s), 0.25);

    // Insufficient shards: refuses and shards stay 10 (never negative)
    const refusedEff = buyOfflineEfficiency(s);
    assert.strictEqual(refusedEff, s);
    assert.equal(refusedEff.shards, 10);

    const refusedCap = buyShardPack(s, "offline");
    assert.strictEqual(refusedCap, s);
    assert.equal(refusedCap.shards, 10);

    // Buy step 1 (60 shards) -> 35%
    s.shards = OFFLINE_EFFICIENCY_COSTS[0] + OFFLINE_EFFICIENCY_COSTS[1] + 50;
    s = buyOfflineEfficiency(s);
    assert.equal(offlineEfficiencyLevelOf(s), 1);
    assert.equal(offlineEarningsRate(s), 0.35);

    // Buy step 2 (120 shards) -> 50%
    s = buyOfflineEfficiency(s);
    assert.equal(offlineEfficiencyLevelOf(s), 2);
    assert.equal(offlineEarningsRate(s), 0.5);

    // Buy +1h cap (50 shards) -> 7h
    s = buyShardPack(s, "offline");
    assert.equal(s.offlineCap, 21600 + 3600);
    assert.equal(s.shards, 0);

    // Step 3 refused at max
    s.shards = 500;
    const maxed = buyOfflineEfficiency(s);
    assert.strictEqual(maxed, s);
    assert.equal(maxed.shards, 500);

    // Survives Rebirth & Super Rebirth
    s = readyForRebirth(s);
    const afterRb = reforge(s);
    assert.equal(offlineEfficiencyLevelOf(afterRb), 2);
    assert.equal(afterRb.offlineCap, 21600 + 3600);

    afterRb.rebirth = 9;
    afterRb.credits = SUPER_REBIRTH_CREDITS + 1000;
    const afterSr = superRebirth(afterRb);
    assert.equal(offlineEfficiencyLevelOf(afterSr), 2);
    assert.equal(afterSr.offlineCap, 21600 + 3600);
  });
});

describe("v1.2.0 7-Day Login Calendar", () => {
  it("advances once per day, refuses duplicate same-day claims, wraps after Day 7, and resets after a missed day", () => {
    let s = createGame(999);
    const dayMs = 24 * 60 * 60 * 1000;
    const baseMs = Date.UTC(2026, 11, 1, 15, 0, 0);

    // Claim Day 1
    s = claimDaily(s, baseMs);
    assert.equal(s.daily.calendarDay, 1);
    assert.equal(s.daily.streak, 1);
    assert.equal(s.shards, LOGIN_CALENDAR_REWARDS[0]!.shards);

    // Same-day second claim refused
    const dup = claimDaily(s, baseMs + 2 * 60 * 60 * 1000);
    assert.strictEqual(dup, s);

    // Advance consecutive days 2..7
    for (let d = 2; d <= 7; d += 1) {
      const prevShards = s.shards;
      const prevPrisms = s.prisms ?? 0;
      s = claimDaily(s, baseMs + (d - 1) * dayMs);
      assert.equal(s.daily.calendarDay, d);
      assert.equal(s.daily.streak, d);
      const expected = LOGIN_CALENDAR_REWARDS[d - 1]!;
      assert.equal(s.shards, prevShards + expected.shards);
      assert.equal(s.prisms ?? 0, prevPrisms + expected.prisms);
    }

    // Day 8 wraps calendarDay back to 1 while streak continues to 8
    s = claimDaily(s, baseMs + 7 * dayMs);
    assert.equal(s.daily.calendarDay, 1);
    assert.equal(s.daily.streak, 8);

    // Miss a day (+3 days later -> >48h after last claim) resets calendarDay and streak to 1
    s = claimDaily(s, baseMs + 10 * dayMs);
    assert.equal(s.daily.calendarDay, 1);
    assert.equal(s.daily.streak, 1);
  });
});

describe("v1.2.0 Weekly Events, Track, Rollover, and Offline Boundary Splitting", () => {
  it("selects events deterministically per week and rotates all event types", () => {
    const ids = new Set<string>();
    for (let w = 0; w < WEEKLY_EVENTS.length; w += 1) {
      const evA = getWeeklyEventForWeek(w);
      const evB = getWeeklyEventForWeek(w);
      assert.deepEqual(evA, evB);
      // Mid-week timestamp agrees with week start
      const { startMs } = getEventWindowBounds(w);
      assert.equal(getCurrentWeeklyEvent(startMs + 1 * 24 * 3600 * 1000).id, evA.id);
      ids.add(evA.id);
    }
    assert.equal(ids.size, WEEKLY_EVENTS.length);

    // Event-exclusive cosmetics are NOT pullable
    const pullableIds = new Set(PULLABLE_COSMETICS.map((c) => c.id));
    assert.equal(pullableIds.has("frame-chrono-circuit"), false);
    assert.equal(pullableIds.has("theme-aurora-foundry"), false);
    assert.ok(findCosmetic("frame-chrono-circuit"));
    assert.ok(findCosmetic("theme-aurora-foundry"));
  });

  it("allows claiming each event track tier exactly once and unlocks the exclusive cosmetic at Tier 4", () => {
    let s = createGame(1201);
    const week0Ms = WEEK_EPOCH_MS + WEEK_MS + 3600 * 1000; // v1.5.1: points track applies to Expedition/Arena weeks
    syncWeeklyEvent(s, week0Ms);
    s.weeklyEvent!.points = 150;

    // Claim Tier 1
    const shardsBefore = s.shards;
    s = claimWeeklyEventTier(s, "t1", week0Ms);
    assert.equal(s.shards, shardsBefore + WEEKLY_EVENT_TIERS[0]!.shards);
    assert.ok(s.weeklyEvent!.claimedTiers.includes("t1"));

    // Second claim of Tier 1 is a no-op
    const again = claimWeeklyEventTier(s, "t1", week0Ms);
    assert.strictEqual(again, s);

    // Claim Tier 4 -> unlocks exclusive cosmetic for week 0 (Expedition -> theme-frontier-chart)
    s = claimWeeklyEventTier(s, "t4", week0Ms);
    assert.ok(s.unlockedCosmetics?.includes("theme-frontier-chart"));
    const dupT4 = claimWeeklyEventTier(s, "t4", week0Ms);
    assert.strictEqual(dupT4, s);
  });

  it("handles week rollover with the app closed and provides one last-claim prompt for unclaimed tiers", () => {
    let s = createGame(1202);
    const week0Ms = new Date(2026, 0, 12, 12, 0, 0).getTime(); // Monday of Expedition window (Sun Jan 11 – Tue Jan 13, local)
    syncWeeklyEvent(s, week0Ms);
    s.weeklyEvent!.points = 50; // earned t1 (15) and t2 (40), neither claimed
    s.weeklyEvent!.claimedTiers = [];

    // Reopen 2 days later, after the window ended (Wednesday Jan 14, local)
    const week1Ms = week0Ms + 2 * 24 * 3600 * 1000;
    s = applyOffline(s, 2 * 24 * 3600, week1Ms);

    assert.equal(s.weeklyEvent!.weekIndex, getEventWeekIndex(week1Ms));
    assert.equal(s.weeklyEvent!.points, 0);
    assert.equal(s.weeklyEvent!.claimedTiers.length, 0);
    assert.ok(s.weeklyEvent!.pendingClaim, "Unclaimed rewards from ended week should be queued");
    assert.deepEqual(s.weeklyEvent!.pendingClaim!.tierIds, ["t1", "t2"]);

    const shardsBefore = s.shards;
    const prismsBefore = s.prisms ?? 0;
    s = claimPendingWeeklyEventRewards(s);
    assert.equal(s.weeklyEvent!.pendingClaim, null);
    assert.equal(s.shards, shardsBefore + WEEKLY_EVENT_TIERS[0]!.shards);
    assert.equal(s.prisms, prismsBefore + WEEKLY_EVENT_TIERS[1]!.prisms);

    // Cannot claim pending rewards a second time
    const again = claimPendingWeeklyEventRewards(s);
    assert.strictEqual(again, s);
  });

  it("applies weekly event modifiers offline strictly to the portion of time the event was active", () => {
    // Week 3 is corruption (incomeMult: 1.10); Week 4 is expedition (incomeMult: 1.0)
    assert.equal(getWeeklyEventForWeek(3).id, "corruption");
    assert.equal(getWeeklyEventForWeek(3).modifiers.incomeMult, 1.1);
    assert.equal(getWeeklyEventForWeek(4).id, "expedition");
    assert.equal(getWeeklyEventForWeek(4).modifiers.incomeMult, 1.0);

    const boundaryMs = new Date(2026, 0, 28, 0, 0, 0).getTime(); // Wednesday 00:00 local: end of Corruption window (week 3)
    const twoHoursSec = 7200;
    const endMs = boundaryMs + twoHoursSec * 1000; // 2h into week 4
    const totalSec = twoHoursSec * 2; // 4h total: 2h in week 3 + 2h in week 4

    const segs = splitOfflineByWeek(endMs - totalSec * 1000, endMs);
    assert.equal(segs.length, 2);
    assert.equal(segs[0]!.weekIndex, 3);
    assert.equal(segs[0]!.seconds, twoHoursSec);
    assert.equal(segs[1]!.weekIndex, 3);
    assert.equal(segs[1]!.windowOpen, false);
    assert.equal(segs[1]!.seconds, twoHoursSec);

    const base = createGame(1203);
    base.tutorialDone = true;
    base.credits = 0;
    base.droids = [makeDroid("split_1", { variant: 4 })];
    // Event-free rate in week 4 (incomeMult = 1.0)
    const baseRate = lineRates(base, endMs);
    const offRate = offlineEarningsRate(base); // 0.25

    const after = applyOffline(base, totalSec, endMs);
    const expected = Math.floor(baseRate * offRate * (twoHoursSec * 1.1 + twoHoursSec * 1.0));
    const allNormal = Math.floor(baseRate * offRate * totalSec * 1.0);
    const allBoosted = Math.floor(baseRate * offRate * totalSec * 1.1);

    assert.ok(Math.abs(after.offlineEarned - expected) <= 1, `Expected ~${expected}, got ${after.offlineEarned}`);
    assert.ok(after.offlineEarned > allNormal, "Must include 2h of 1.10x bonus");
    assert.ok(after.offlineEarned < allBoosted, "Must not apply 1.10x to the 2h in week 4");
  });

  it("populates expanded welcome-back summary and clears it cleanly", () => {
    let s = createGame(1204);
    s.tutorialDone = true;
    s.variantBoostCooldown = 600;
    const d = makeDroid("wb_1", { variant: 3 });
    s.droids = [d];
    s = startMiniGame(s, d.type, d.id, "easy");

    const after = applyOffline(s, 7200);
    assert.ok(after.offlineSummary, "offlineSummary should be populated");
    assert.equal(after.offlineSummary!.awaySec, 7200);
    assert.equal(after.offlineSummary!.cappedSec, 7200);
    assert.equal(after.offlineSummary!.missionsWon + after.offlineSummary!.missionsFailed, 1);
    assert.ok(after.offlineSummary!.surgesMissed >= 1, "Should count missed surges over 2h");

    const cleared = clearOfflineNotice(after);
    assert.equal(cleared.offlineEarned, 0);
    assert.equal(cleared.offlineSummary, null);
  });

  it("claims weekly goals exactly once and preserves them across rebirth", () => {
    let s = createGame(1205);
    s.tutorialDone = true;
    syncWeeklyGoals(s);
    const g = s.weeklyGoals!.goals[0]!;
    g.progress = g.goal;

    const beforeShards = s.shards;
    const beforePrisms = s.prisms ?? 0;
    s = claimWeeklyGoal(s, g.id);
    assert.equal(s.weeklyGoals!.goals[0]!.claimed, true);
    if (g.rewardKind === "prisms") {
      assert.equal(s.prisms, beforePrisms + g.rewardAmount);
    } else {
      assert.equal(s.shards, beforeShards + g.rewardAmount);
    }

    // Cannot claim twice
    const dup = claimWeeklyGoal(s, g.id);
    assert.strictEqual(dup, s);

    // Survives rebirth
    s = readyForRebirth(s);
    const afterRb = reforge(s);
    assert.equal(afterRb.weeklyGoals?.goals[0]?.claimed, true);
  });
});

describe("v1.2.0 Backward Compatibility (v1.1.0 Save Fixture)", () => {
  it("hydrates a realistic v1.1.0 save unchanged with safe v1.2.0 defaults", () => {
    const v110Fixture = {
      version: 5,
      company: "Ahi Robotics",
      seed: 4242,
      rng: 98765,
      serial: 44,
      seenIntro: true,
      lastSeenVersion: "1.1.0",
      tutorialDone: true,
      credits: 185000,
      shards: 74,
      chips: 120,
      prisms: 9,
      archive: 1,
      rebirth: 3,
      tick: 5000,
      speed: 1,
      sound: true,
      droids: [makeDroid("d10", { variant: 4 }), makeDroid("d11", { variant: 5 })],
      storage: [],
      shop: { offers: [], nextRefresh: 3, iconic: null, iconicUntil: 0 },
      builds: [],
      fusionBuilds: [],
      rebirthNeed: [],
      upgrades: { tap: 4, money: 3, shop: 2, slots: 3, fusionSlots: 2 },
      tapLevel: 12,
      seen: { "battle:GNK Power Droid": [1, 2, 3, 4] },
      daily: { day: "2026-12-27T12:00:00.000Z", done: true, streak: 5, cycle: 0, nextAt: Date.now() + 3600_000 },
      jobs: [],
      goals: [],
      combo: 0,
      comboTimer: 0,
      milestones: [],
      event: null,
      challenge: { text: "", progress: 0, goal: 0, done: false },
      comeBack: 0,
      offlineEarned: 0,
      lastWall: Date.now() - 10_000,
      lesson: 0,
      maxDroids: 16,
      offlineCap: 28800,
      notifiedIconic: false,
      feedback: [],
      eventCooldown: 300,
      unlockedCosmetics: ["workshop", "midnight", "amber-bay", "belt-classic", "frame-standard", "tap-classic", "neon-grid"],
      equippedCosmetics: { theme: "neon-grid", belt: "belt-classic", frame: "frame-standard", tap: "tap-classic" },
    };

    const hydrated = hydrateSave(v110Fixture);
    assert.ok(hydrated, "v1.1.0 save must hydrate cleanly");
    assert.equal(hydrated.credits, 185000);
    assert.equal(hydrated.shards, 74);
    assert.equal(hydrated.prisms, 9);
    assert.equal(hydrated.rebirth, 3);
    assert.equal(hydrated.archive, 1);
    assert.equal(hydrated.offlineCap, 28800);
    assert.equal(hydrated.offlineEfficiencyLevel, 0);
    assert.equal(hydrated.offlineSummary, null);
    assert.equal(hydrated.equippedCosmetics?.theme, "neon-grid");
    assert.ok(hydrated.weeklyGoals && hydrated.weeklyGoals.goals.length === 3);
    assert.ok(hydrated.weeklyEvent && typeof hydrated.weeklyEvent.weekIndex === "number");
  });
});
