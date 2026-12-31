import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ARENA_ATTEMPT_REGEN_SEC,
  ARENA_BOSSES,
  ARENA_MAX_ATTEMPTS,
  ARENA_MAX_ROUNDS,
  actInArenaBattle,
  advanceArenaRegen,
  applyOffline,
  claimWeeklyEventTier,
  computeArenaUnitStats,
  createGame,
  getQualifyingArenaDroids,
  isArenaBossUnlocked,
  leaveArenaBattle,
  reforge,
  startArenaBattle,
  startExpedition,
  superRebirth,
  syncWeeklyEvent,
} from "../src/game/sim.ts";
import {
  WEEK_EPOCH_MS,
  WEEK_MS,
  getWeeklyEventForWeek,
} from "../src/game/weeklyEvents.ts";
import { findCosmetic, PULLABLE_COSMETICS } from "../src/game/cosmetics.ts";
import { hydrateSave } from "../src/game/store.ts";
import type { Droid, GameState } from "../src/game/types.ts";

const CORRUPTION_MS = WEEK_EPOCH_MS + 3600_000;
const EXPEDITION_MS = WEEK_EPOCH_MS + WEEK_MS + 3600_000;
const ARENA_MS = WEEK_EPOCH_MS + 2 * WEEK_MS + 3600_000;
const NEXT_CORRUPTION_MS = WEEK_EPOCH_MS + 3 * WEEK_MS + 3600_000;

function makeBattleDroid(overrides: Partial<Droid> & { id: string; name: string }): Droid {
  return {
    type: "battle",
    variant: 1,
    rarity: "common",
    condition: 100,
    duty: "floor",
    jobId: null,
    ...overrides,
  };
}

function playToFinish(
  state: GameState,
  nowMs: number,
  pattern: Array<"attack" | "guard" | "special"> = ["special", "attack", "attack"]
): { state: GameState; steps: number } {
  let s = state;
  let steps = 0;
  while (s.eventData?.arena?.activeBattle?.status === "ongoing" && steps < 300) {
    const act = pattern[steps % pattern.length]!;
    s = actInArenaBattle(s, act, nowMs);
    steps++;
  }
  return { state: s, steps };
}

describe("v1.5.0 Arena Weekly Event", () => {
  it("rotation stays Corruption -> Expedition -> Arena and all 3 are implemented", () => {
    const e0 = getWeeklyEventForWeek(0);
    const e1 = getWeeklyEventForWeek(1);
    const e2 = getWeeklyEventForWeek(2);
    assert.deepEqual([e0.id, e1.id, e2.id], ["corruption", "expedition", "arena"]);
    assert.equal(e0.implemented, true);
    assert.equal(e1.implemented, true);
    assert.equal(e2.implemented, true);
    assert.equal(e2.exclusiveCosmeticId, "theme-colosseum-gold");
  });

  it("Arena is only playable during Arena weeks and does not lock floor droids", () => {
    const s = createGame(150, "ArenaCo");
    s.droids = [makeBattleDroid({ id: "b1", name: "B1 Battle", rarity: "rare", variant: 4 })];
    assert.equal(startArenaBattle(s, "boss_1", ["b1"], CORRUPTION_MS, 777), s);
    assert.equal(startArenaBattle(s, "boss_1", ["b1"], EXPEDITION_MS, 777), s);
    const started = startArenaBattle(s, "boss_1", ["b1"], ARENA_MS, 777);
    assert.ok(started.eventData?.arena?.activeBattle);
    assert.equal(started.eventData!.arena!.activeBattle!.status, "ongoing");
    assert.equal(started.droids[0]!.duty, "floor");
  });

  it("only battle droids qualify (incl. Iconic, Corrupted, Prism, Shiny, Relic, pull-only, expedition-only) and on-expedition droids are excluded", () => {
    const s = createGame(151, "QualCo");
    const std = makeBattleDroid({ id: "b_std", name: "B1 Battle", rarity: "common", variant: 1 });
    const iconic = makeBattleDroid({ id: "b_ico", name: "IG-88", rarity: "iconic", iconic: true, variant: 3 });
    const corrupted = makeBattleDroid({ id: "b_cor", name: "VOID-WEAVER", rarity: "legendary", variant: 11 });
    const prism = makeBattleDroid({ id: "b_pri", name: "BX Commando", rarity: "epic", variant: 9, mutated: true });
    const relicExp = makeBattleDroid({ id: "b_rel", name: "HORIZON-X", rarity: "legendary", variant: 4, expeditionMutation: "relic" });
    const astro: Droid = { id: "a1", name: "R2", type: "astro", variant: 5, rarity: "rare", condition: 100, duty: "floor", jobId: null };
    const worker: Droid = { id: "w1", name: "ROVER-K2", type: "building", variant: 3, rarity: "rare", condition: 100, duty: "floor", jobId: null };
    s.droids = [std, iconic, corrupted, prism, relicExp, astro, worker];

    const qualIds = getQualifyingArenaDroids(s).map((d) => d.id);
    assert.deepEqual(qualIds, ["b_std", "b_ico", "b_cor", "b_pri", "b_rel"]);
    assert.equal(startArenaBattle(s, "boss_1", ["a1"], ARENA_MS, 10), s);
    assert.equal(startArenaBattle(s, "boss_1", ["w1"], ARENA_MS, 10), s);

    const onExp = startExpedition(s, "outer_rim", ["b_std"], EXPEDITION_MS);
    assert.ok(!getQualifyingArenaDroids(onExp).some((d) => d.id === "b_std"));

    const baseSt = computeArenaUnitStats(std, { tap: 0, money: 0 });
    const upgSt = computeArenaUnitStats(std, { tap: 5, money: 5 });
    const relicSt = computeArenaUnitStats(relicExp, { tap: 0, money: 0 });
    const corSt = computeArenaUnitStats(corrupted, { tap: 0, money: 0 });
    assert.ok(upgSt.maxHp > baseSt.maxHp && upgSt.atk > baseSt.atk);
    assert.ok(relicSt.maxHp > baseSt.maxHp && relicSt.atk > baseSt.atk);
    assert.ok(corSt.maxHp > baseSt.maxHp && corSt.spd > baseSt.spd);
  });

  it("combat is deterministic with a seed and always resolves (no infinite loops)", () => {
    const s = createGame(152, "DetCo");
    s.droids = [
      makeBattleDroid({ id: "b1", name: "HORIZON-X", rarity: "legendary", variant: 8, expeditionMutation: "relic" }),
      makeBattleDroid({ id: "b2", name: "VOID-WEAVER", rarity: "legendary", variant: 11, mutated: true }),
    ];
    const runA = playToFinish(startArenaBattle(s, "boss_1", ["b1", "b2"], ARENA_MS, 99991), ARENA_MS);
    const runB = playToFinish(startArenaBattle(s, "boss_1", ["b1", "b2"], ARENA_MS, 99991), ARENA_MS);
    assert.equal(runA.steps, runB.steps);
    assert.deepEqual(runA.state.eventData!.arena!.activeBattle, runB.state.eventData!.arena!.activeBattle);
    assert.equal(runA.state.eventData!.arena!.activeBattle!.status, "win");

    const weak = createGame(153, "WeakCo");
    weak.droids = [makeBattleDroid({ id: "w", name: "B1 Battle", rarity: "common", variant: 1 })];
    const weakRun = playToFinish(startArenaBattle(weak, "boss_1", ["w"], ARENA_MS, 1234), ARENA_MS, ["guard"]);
    assert.notEqual(weakRun.state.eventData!.arena!.activeBattle!.status, "ongoing");
    assert.ok(weakRun.state.eventData!.arena!.activeBattle!.round <= ARENA_MAX_ROUNDS + 1);
  });

  it("boss difficulty and rewards increase up the 5-boss ladder; rewards claimable once per week", () => {
    assert.equal(ARENA_BOSSES.length, 5);
    for (let i = 1; i < ARENA_BOSSES.length; i++) {
      const prev = ARENA_BOSSES[i - 1]!;
      const cur = ARENA_BOSSES[i]!;
      assert.ok(cur.maxHp > prev.maxHp);
      assert.ok(cur.atk > prev.atk);
      assert.ok(cur.def > prev.def);
      assert.ok(cur.rewardShards > prev.rewardShards);
      assert.ok(cur.rewardPrisms >= prev.rewardPrisms);
      assert.ok(cur.rewardPoints > prev.rewardPoints);
    }

    let s = createGame(154, "LadderCo");
    s.upgrades = { tap: 10, money: 10, shop: 2, slots: 2, fusionSlots: 1 };
    s.droids = [
      makeBattleDroid({ id: "b1", name: "HORIZON-X", rarity: "legendary", variant: 9, mutated: true, expeditionMutation: "relic" }),
      makeBattleDroid({ id: "b2", name: "VOID-WEAVER", rarity: "legendary", variant: 11, mutated: true }),
      makeBattleDroid({ id: "b3", name: "IG-88", rarity: "iconic", iconic: true, variant: 8, mutated: true }),
    ];

    assert.equal(isArenaBossUnlocked(s, "boss_1", ARENA_MS), true);
    assert.equal(isArenaBossUnlocked(s, "boss_2", ARENA_MS), false);
    assert.equal(startArenaBattle(s, "boss_2", ["b1"], ARENA_MS, 5), s);

    const shards0 = s.shards;
    const pts0 = s.weeklyEvent?.points ?? 0;
    s = playToFinish(startArenaBattle(s, "boss_1", ["b1", "b2", "b3"], ARENA_MS, 42), ARENA_MS).state;
    assert.equal(s.eventData!.arena!.activeBattle!.status, "win");
    assert.equal(s.shards, shards0 + ARENA_BOSSES[0]!.rewardShards);
    assert.equal(s.weeklyEvent!.points, pts0 + ARENA_BOSSES[0]!.rewardPoints);
    assert.equal(isArenaBossUnlocked(s, "boss_2", ARENA_MS), true);

    s = leaveArenaBattle(s, ARENA_MS);
    const shardsAfter1 = s.shards;
    const ptsAfter1 = s.weeklyEvent!.points;
    s = playToFinish(startArenaBattle(s, "boss_1", ["b1", "b2", "b3"], ARENA_MS, 43), ARENA_MS).state;
    assert.equal(s.eventData!.arena!.activeBattle!.status, "win");
    assert.equal(s.shards, shardsAfter1);
    assert.equal(s.weeklyEvent!.points, ptsAfter1);
    assert.ok(s.shards >= 0);
  });

  it("attempt limits enforced and regenerate over time; ladder resets at weekly rollover", () => {
    let s = createGame(155, "AttemptCo");
    s.droids = [makeBattleDroid({ id: "b1", name: "B1 Battle", rarity: "rare", variant: 4 })];
    syncWeeklyEvent(s, ARENA_MS);

    for (let i = 0; i < ARENA_MAX_ATTEMPTS; i++) {
      s = startArenaBattle(s, "boss_1", ["b1"], ARENA_MS, 100 + i);
      s = leaveArenaBattle(s, ARENA_MS);
    }
    assert.equal(s.eventData!.arena!.attempts, 0);
    assert.equal(startArenaBattle(s, "boss_1", ["b1"], ARENA_MS, 999), s);

    advanceArenaRegen(s, ARENA_ATTEMPT_REGEN_SEC, ARENA_MS);
    assert.equal(s.eventData!.arena!.attempts, 1);

    s.droids = [makeBattleDroid({ id: "b1", name: "HORIZON-X", rarity: "legendary", variant: 9, expeditionMutation: "relic" })];
    s = playToFinish(startArenaBattle(s, "boss_1", ["b1"], ARENA_MS, 55), ARENA_MS).state;
    assert.equal(s.eventData!.arena!.clearedBossIds.includes("boss_1"), true);
    assert.equal(s.eventData!.arena!.totalWins, 1);

    syncWeeklyEvent(s, NEXT_CORRUPTION_MS);
    assert.deepEqual(s.eventData!.arena!.clearedBossIds, []);
    assert.deepEqual(s.eventData!.arena!.claimedBossIds, []);
    assert.equal(s.eventData!.arena!.attempts, ARENA_MAX_ATTEMPTS);
    assert.equal(s.eventData!.arena!.totalWins, 1);
    assert.equal(s.eventData!.arena!.highestBossCleared, 1);
  });

  it("exclusive Colosseum Gold theme is non-pullable and granted once at Tier 4", () => {
    const def = findCosmetic("theme-colosseum-gold");
    assert.ok(def);
    assert.equal(def!.exclusive, "weekly_event");
    assert.ok(!PULLABLE_COSMETICS.some((c) => c.id === "theme-colosseum-gold"));

    let s = createGame(156, "ThemeCo");
    syncWeeklyEvent(s, ARENA_MS);
    s.weeklyEvent!.points = 130;
    s = claimWeeklyEventTier(s, "t4", ARENA_MS);
    assert.ok((s.unlockedCosmetics ?? []).includes("theme-colosseum-gold"));
    assert.equal((s.unlockedCosmetics ?? []).filter((id) => id === "theme-colosseum-gold").length, 1);
    assert.ok(s.shards >= 0);
  });

  it("v1.4.0 save fixture (in-flight expedition + Relic droid) hydrates cleanly and survives offline + rebirth", () => {
    const v140Fixture = {
      version: 5,
      company: "Legacy140",
      seed: 140,
      rng: 4242,
      serial: 50,
      seenIntro: true,
      lastSeenVersion: "1.4.0",
      credits: 1e15,
      shards: 100,
      chips: 200,
      prisms: 20,
      archive: 0,
      rebirth: 5,
      tick: 500,
      speed: 1,
      sound: false,
      droids: [
        { id: "d1", name: "HORIZON-X", type: "battle", variant: 4, rarity: "legendary", condition: 100, duty: "floor", jobId: null, expeditionMutation: "relic" },
        { id: "d2", name: "ATLAS-7", type: "astro", variant: 2, rarity: "rare", condition: 100, duty: "job", jobId: "exp1" },
      ],
      storage: [],
      shop: { offers: [], nextRefresh: 3, iconic: null, iconicUntil: 0 },
      builds: [],
      fusionBuilds: [],
      rebirthNeed: [],
      upgrades: { tap: 3, money: 3, shop: 2, slots: 2, fusionSlots: 1 },
      tapLevel: 5,
      seen: {},
      daily: { day: "2026-12-28", done: false, streak: 2, cycle: 0, nextAt: 0 },
      jobs: [],
      goals: [],
      combo: 0,
      comboTimer: 0,
      milestones: [],
      event: null,
      challenge: { text: "", progress: 0, goal: 0, done: false },
      comeBack: 0,
      offlineEarned: 0,
      lastWall: EXPEDITION_MS,
      lesson: 0,
      maxDroids: 12,
      offlineCap: 25200,
      notifiedRebirth: false,
      notifiedIconic: false,
      feedback: [],
      eventCooldown: 600,
      eventData: {
        expedition: {
          active: {
            id: "exp1",
            routeId: "outer_rim",
            droidIds: ["d2"],
            left: 600,
            total: 1200,
            startedAt: EXPEDITION_MS - 600_000,
            startedWeekIndex: 1,
            boostsUsed: 0,
            boostCooldownLeft: 0,
          },
          completed: 2,
          discoveredDroids: ["HORIZON-X", "ATLAS-7"],
          mutationsEarned: 1,
        },
      },
    };

    const hydrated = hydrateSave(v140Fixture);
    assert.ok(hydrated);
    assert.equal(hydrated!.droids[0]!.expeditionMutation, "relic");
    assert.equal(hydrated!.eventData?.expedition?.active?.id, "exp1");
    assert.ok(hydrated!.eventData?.arena);
    assert.equal(hydrated!.eventData!.arena!.attempts, ARENA_MAX_ATTEMPTS);

    const afterOff = applyOffline(hydrated!, 7 * 24 * 3600, ARENA_MS);
    assert.equal(afterOff.eventData!.expedition!.active!.left, 0);
    assert.equal(afterOff.droids[0]!.expeditionMutation, "relic");

    const a = startArenaBattle(afterOff, "boss_1", ["d1"], ARENA_MS, 88);
    a.credits = 1e18;
    a.rebirth = 9; // v1.5.5: Super Rebirth opens at rebirth 9; the fixture remains an old save at rebirth 5.
    const afterSuper = superRebirth(a);
    assert.equal(afterSuper.eventData?.arena?.activeBattle, null);
    assert.ok(afterSuper.eventData?.arena);
    const afterRef = reforge({ ...afterSuper, credits: 1e18, rebirthNeed: [] });
    assert.ok(afterRef.eventData?.arena);
  });
});
