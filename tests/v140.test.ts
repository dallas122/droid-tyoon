import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createGame,
  step,
  applyOffline,
  lineRates,
  droidBaseIncome,
  droidIndexProgress,
  startMiniGame,
  sellDroid,
  upgradeDroid,
  fuseDroids,
  setCompanion,
  freeStuckDroids,
  reforge,
  reforgeRequirements,
  superRebirth,
  SUPER_REBIRTH_CREDITS,
  syncWeeklyEvent,
  claimWeeklyEventTier,
  equipCosmetic,
  startExpedition,
  playExpeditionMinigame,
  claimExpedition,
  isDroidOnExpedition,
  EXPEDITION_ROUTES,
  EXPEDITION_MAX_BOOSTS,
  EXPEDITION_BOOST_COOLDOWN_SEC,
  RELIC_MUTATION_MULT,
  CORRUPTED_VARIANT,
} from "../src/game/sim.ts";
import {
  WEEK_EPOCH_MS,
  WEEK_MS,
  WEEKLY_EVENTS,
  WEEKLY_EVENT_TIERS,
  getWeeklyEventForWeek,
  isWeeklyEventActive,
} from "../src/game/weeklyEvents.ts";
import {
  ALL_DROIDS,
  GACHA_DROIDS,
  CORRUPTION_DROIDS,
  EXPEDITION_DROIDS,
} from "../src/game/catalog.ts";
import { PULLABLE_COSMETICS, findCosmetic } from "../src/game/cosmetics.ts";
import { hydrateSave } from "../src/game/store.ts";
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
        })
      );
    }
  }
  s.credits = Math.max(s.credits, reforgeRequirements(s).creditNeed + 10_000);
  return s;
}

const CORRUPT_MS = WEEK_EPOCH_MS + 3600_000; // Week 0: Corruption
const EXP_MS = WEEK_EPOCH_MS + WEEK_MS + 3600_000; // Week 1: Expedition
const ARENA_MS = WEEK_EPOCH_MS + 2 * WEEK_MS + 3600_000; // Week 2: Arena

describe("v1.4.0 Expedition Event Activation & Rotation", () => {
  it("keeps Corruption -> Expedition -> Arena rotation with Expedition live and Arena coming soon", () => {
    assert.equal(WEEKLY_EVENTS.length, 3);
    assert.equal(getWeeklyEventForWeek(0).id, "corruption");
    assert.equal(getWeeklyEventForWeek(0).implemented, true);
    assert.equal(getWeeklyEventForWeek(1).id, "expedition");
    assert.equal(getWeeklyEventForWeek(1).implemented, true);
    assert.equal(getWeeklyEventForWeek(1).exclusiveCosmeticId, "theme-frontier-chart");
    assert.equal(getWeeklyEventForWeek(2).id, "arena");
    assert.equal(getWeeklyEventForWeek(2).implemented, true);
    assert.equal(isWeeklyEventActive("expedition", EXP_MS), true);
    assert.equal(isWeeklyEventActive("expedition", CORRUPT_MS), false);
    assert.equal(isWeeklyEventActive("expedition", ARENA_MS), false);
  });

  it("allows starting expeditions ONLY during Expedition weeks", () => {
    const s = createGame(1401);
    s.tutorialDone = true;
    s.droids = [makeDroid("e1"), makeDroid("e2")];

    assert.strictEqual(startExpedition(s, "outer_rim", ["e1"], CORRUPT_MS), s);
    assert.strictEqual(startExpedition(s, "outer_rim", ["e1"], ARENA_MS), s);

    const started = startExpedition(s, "outer_rim", ["e1"], EXP_MS);
    assert.notStrictEqual(started, s);
    assert.ok(started.eventData?.expedition?.active);
    assert.equal(started.eventData!.expedition!.active!.routeId, "outer_rim");
    assert.equal(started.eventData!.expedition!.active!.left, EXPEDITION_ROUTES[0]!.durationSec);
    // Cannot start a second expedition while one is active
    assert.strictEqual(startExpedition(started, "outer_rim", ["e2"], EXP_MS), started);
  });
});

describe("v1.4.0 Droid Locking While on Expedition", () => {
  it("locks assigned droids from income, missions, selling, upgrading, fusing, and companion until claimed", () => {
    let s = createGame(1402);
    s.tutorialDone = true;
    s.chips = 5000;
    s.credits = 1e8;
    s.droids = [
      makeDroid("ex1", { variant: 2 }),
      makeDroid("ex2", { variant: 2 }),
      makeDroid("ex3", { variant: 2 }),
      makeDroid("idle1", { variant: 2 }),
    ];
    const rateBefore = lineRates(s, EXP_MS);

    s = startExpedition(s, "outer_rim", ["ex1"], EXP_MS);
    assert.equal(isDroidOnExpedition(s, "ex1"), true);
    assert.equal(s.droids.find((d) => d.id === "ex1")?.duty, "job");

    // 1. No floor income while away
    const rateDuring = lineRates(s, EXP_MS);
    assert.ok(rateDuring < rateBefore, "Assigned droid must not earn floor income while away");

    // 2. Cannot go on missions, be sold, upgraded, fused, or set as companion
    assert.strictEqual(startMiniGame(s, "battle", "ex1", "easy"), s);
    assert.strictEqual(sellDroid(s, "ex1"), s);
    assert.strictEqual(upgradeDroid(s, "ex1"), s);
    assert.strictEqual(fuseDroids(s, ["ex1", "ex2", "ex3"]), s);
    assert.strictEqual(setCompanion(s, "ex1"), s);

    // 3. freeStuckDroids does NOT release an active expedition droid
    const afterSanitize = freeStuckDroids(s);
    assert.equal(afterSanitize.droids.find((d) => d.id === "ex1")?.duty, "job");

    // 4. Cannot send the active companion on an expedition
    const withComp = setCompanion(s, "idle1");
    assert.equal(withComp.companion, "idle1");
    const s2 = createGame(1403);
    s2.droids = [makeDroid("c1")];
    s2.companion = "c1";
    assert.strictEqual(startExpedition(s2, "outer_rim", ["c1"], EXP_MS), s2);

    // 5. After finishing and claiming, droid is freed back to floor and income is restored
    s = applyOffline(s, EXPEDITION_ROUTES[0]!.durationSec + 10, EXP_MS + (EXPEDITION_ROUTES[0]!.durationSec + 10) * 1000);
    assert.equal(s.eventData!.expedition!.active!.left, 0);
    s = claimExpedition(s, EXP_MS + (EXPEDITION_ROUTES[0]!.durationSec + 10) * 1000);
    assert.equal(isDroidOnExpedition(s, "ex1"), false);
    assert.equal(s.droids.find((d) => d.id === "ex1")?.duty, "floor");
    assert.ok(lineRates(s, EXP_MS) >= rateBefore);
  });
});

describe("v1.4.0 Offline Rollover, Exact-Once Claim & Signal Boost Minigame", () => {
  it("progresses offline across week rollover, allows post-rollover claim once without feeding Arena points", () => {
    const boundaryMs = new Date(2026, 0, 14, 0, 0, 0).getTime(); // Wednesday 00:00 local: end of Expedition window (week 1)
    const startMs = boundaryMs - 600_000; // 10 min before rollover
    let s = createGame(1410);
    s.tutorialDone = true;
    s.droids = [makeDroid("r1"), makeDroid("r2")];
    syncWeeklyEvent(s, startMs);

    s = startExpedition(s, "nebula_vault", ["r1", "r2"], startMs);
    const route = EXPEDITION_ROUTES[1]!; // 45 min (2700s)

    // Reopen 1 hour later (50 min into Week 2 Arena)
    const endMs = startMs + 3600_000;
    s = applyOffline(s, 3600, endMs);
    assert.equal(s.eventData!.expedition!.active!.left, 0, "Expedition should finish offline across week boundary");

    const shardsBefore = s.shards;
    const prismsBefore = s.prisms ?? 0;
    const arenaPtsBefore = s.weeklyEvent!.points;
    s = claimExpedition(s, endMs);
    assert.equal(s.eventData!.expedition!.active, null);
    assert.equal(s.shards >= shardsBefore + route.shards, true);
    assert.equal(s.prisms, prismsBefore + route.prisms);
    assert.equal(s.weeklyEvent!.points, arenaPtsBefore, "Post-rollover claim must not add points to Arena track");
    assert.equal(s.droids.every((d) => d.duty === "floor"), true);

    // Exact-once claim: second call is a no-op
    assert.strictEqual(claimExpedition(s, endMs), s);
    assert.ok(s.shards >= 0);
  });

  it("bounds Signal Boost minigame to 3 uses with 60s cooldown and capped time reduction", () => {
    let s = createGame(1411);
    s.tutorialDone = true;
    s.droids = [makeDroid("b1")];
    s = startExpedition(s, "outer_rim", ["b1"], EXP_MS);
    const total = EXPEDITION_ROUTES[0]!.durationSec; // 1200s

    // Boost 1 (sweet spot -> 10% = 120s)
    const b1 = playExpeditionMinigame(s, true);
    assert.equal(b1.shavedSec, 120);
    s = b1.state;
    assert.equal(s.eventData!.expedition!.active!.boostsUsed, 1);
    assert.equal(s.eventData!.expedition!.active!.boostCooldownLeft, EXPEDITION_BOOST_COOLDOWN_SEC);

    // Immediate second boost blocked by cooldown
    const blocked = playExpeditionMinigame(s, true);
    assert.equal(blocked.shavedSec, 0);
    assert.strictEqual(blocked.state, s);

    // Advance 60s live via step -> cooldown clears
    s = step(s, EXPEDITION_BOOST_COOLDOWN_SEC);
    assert.equal(s.eventData!.expedition!.active!.boostCooldownLeft, 0);

    // Boost 2 (partial -> 5% = 60s)
    const b2 = playExpeditionMinigame(s, false);
    assert.equal(b2.shavedSec, 60);
    s = b2.state;

    // Advance 60s -> Boost 3 (sweet spot -> 120s)
    s = step(s, EXPEDITION_BOOST_COOLDOWN_SEC);
    const b3 = playExpeditionMinigame(s, true);
    assert.equal(b3.shavedSec, 120);
    s = b3.state;
    assert.equal(s.eventData!.expedition!.active!.boostsUsed, EXPEDITION_MAX_BOOSTS);

    // Advance 60s -> Boost 4 refused (hard cap 3/3)
    s = step(s, EXPEDITION_BOOST_COOLDOWN_SEC);
    const b4 = playExpeditionMinigame(s, true);
    assert.equal(b4.shavedSec, 0);
    assert.strictEqual(b4.state, s);
    assert.ok(s.eventData!.expedition!.active!.left > total * 0.5, "Boosts cannot trivialize timer");
  });
});

describe("v1.4.0 Event-Only Droids, Relic Mutation, Exclusive Theme & Persistence", () => {
  it("grants Expedition-only droids and Relic (+35%) mutations only from expeditions and preserves them across Rebirth", () => {
    const expNames = new Set(EXPEDITION_DROIDS.map((d) => d.name));
    assert.equal(expNames.size, 5);
    for (const d of [...ALL_DROIDS, ...GACHA_DROIDS, ...CORRUPTION_DROIDS]) {
      assert.equal(expNames.has(d.name), false, `${d.name} must not appear outside EXPEDITION_DROIDS`);
    }

    // Run Deep Void Trench (50% mutation, 50% droid drop) multiple times to verify both drop cleanly
    let s = createGame(1420);
    s.tutorialDone = true;
    s.offlineCap = 86400;
    s.droids = Array.from({ length: 12 }, (_, i) => makeDroid(`dd${i}`, { variant: 3 }));
    let t = EXP_MS;
    let sawRelic = false;
    let sawDroid = false;

    for (let run = 0; run < 12; run += 1) {
      const picks = [`dd${(run * 3) % 12}`, `dd${(run * 3 + 1) % 12}`, `dd${(run * 3 + 2) % 12}`];
      s = startExpedition(s, "deep_trench", picks, t);
      t += 5500 * 1000;
      s = applyOffline(s, 5500, t);
      s = claimExpedition(s, t);
      if (s.eventData?.expedition?.lastResult?.mutatedDroidName) sawRelic = true;
      if (s.eventData?.expedition?.lastResult?.droppedDroidName) sawDroid = true;
    }

    assert.ok(sawRelic, "Expected at least one Relic mutation across 12 Deep Trench runs");
    assert.ok(sawDroid, "Expected at least one Expedition-only droid drop across 12 Deep Trench runs");

    // Verify Relic mutation gives exact 1.35x base income without disturbing normal 8/8 Index
    const plain = makeDroid("m_plain", { variant: 3 });
    const relic = makeDroid("m_relic", { variant: 3, expeditionMutation: "relic" });
    assert.ok(Math.abs(droidBaseIncome(relic) - droidBaseIncome(plain) * RELIC_MUTATION_MULT) < 1e-6);
    assert.equal(droidIndexProgress([1, 2, 3]).count, 3);

    // Verify persistence across Rebirth and Super Rebirth
    const discoveredBefore = s.eventData!.expedition!.discoveredDroids.length;
    const mutationsBefore = s.eventData!.expedition!.mutationsEarned;
    s = readyForRebirth(s);
    const afterRb = reforge(s);
    assert.equal(afterRb.eventData?.expedition?.discoveredDroids.length, discoveredBefore);
    assert.equal(afterRb.eventData?.expedition?.mutationsEarned, mutationsBefore);
    assert.ok(afterRb.droids.some((d) => d.expeditionMutation === "relic"));

    const sr = structuredClone(afterRb);
    sr.rebirth = 9;
    sr.credits = SUPER_REBIRTH_CREDITS + 10_000;
    const afterSr = superRebirth(sr);
    assert.equal(afterSr.eventData?.expedition?.discoveredDroids.length, discoveredBefore);
    assert.equal(afterSr.eventData?.expedition?.mutationsEarned, mutationsBefore);
  });

  it("grants exclusive Frontier Chart theme once at Tier 4 and keeps it non-pullable", () => {
    const pullable = new Set(PULLABLE_COSMETICS.map((c) => c.id));
    assert.equal(pullable.has("theme-frontier-chart"), false);
    assert.ok(findCosmetic("theme-frontier-chart"));

    let s = createGame(1421);
    syncWeeklyEvent(s, EXP_MS);
    s.weeklyEvent!.points = 130;
    s = claimWeeklyEventTier(s, "t4", EXP_MS);
    assert.ok(s.unlockedCosmetics?.includes("theme-frontier-chart"));
    s = equipCosmetic(s, "theme-frontier-chart");
    assert.equal(s.equippedCosmetics?.theme, "theme-frontier-chart");
    assert.strictEqual(claimWeeklyEventTier(s, "t4", EXP_MS), s);

    // Next Expedition cycle (Week 4) pays fallback shards + Prisms since theme is already owned
    const expNextMs = WEEK_EPOCH_MS + 4 * WEEK_MS + 3600_000;
    syncWeeklyEvent(s, expNextMs);
    s.weeklyEvent!.points = 130;
    const shardsBefore = s.shards;
    const prismsBefore = s.prisms ?? 0;
    s = claimWeeklyEventTier(s, "t4", expNextMs);
    assert.equal(s.shards, shardsBefore + (WEEKLY_EVENT_TIERS[3]!.fallbackShards ?? 15));
    assert.equal(s.prisms, prismsBefore + (WEEKLY_EVENT_TIERS[3]!.fallbackPrisms ?? 3));
  });
});

describe("v1.4.0 Backward Compatibility (v1.3.0 Save Fixture)", () => {
  it("hydrates a v1.3.0 save unchanged, preserving Corrupted droids and Corruption Index", () => {
    const v130Fixture = {
      version: 5,
      company: "Ahi Robotics",
      seed: 13000,
      rng: 55555,
      serial: 99,
      seenIntro: true,
      lastSeenVersion: "1.3.0",
      tutorialDone: true,
      credits: 1_250_000,
      shards: 165,
      chips: 310,
      prisms: 22,
      archive: 1,
      rebirth: 4,
      tick: 12000,
      speed: 1,
      sound: true,
      droids: [
        makeDroid("c1", { name: "VOID-WEAVER", type: "astro", rarity: "legendary", variant: CORRUPTED_VARIANT }),
        makeDroid("c2", { name: "B1 Battle", type: "battle", rarity: "common", variant: CORRUPTED_VARIANT }),
      ],
      storage: [],
      shop: { offers: [], nextRefresh: 3, iconic: null, iconicUntil: 0 },
      builds: [],
      fusionBuilds: [],
      rebirthNeed: [],
      upgrades: { tap: 5, money: 4, shop: 3, slots: 3, fusionSlots: 2 },
      tapLevel: 15,
      seen: { "battle:B1 Battle": [1, 2, 3, 4] },
      daily: { day: "2026-12-28T12:00:00.000Z", done: true, streak: 6, cycle: 0, nextAt: EXP_MS + 3600_000, calendarDay: 6 },
      jobs: [],
      goals: [],
      combo: 0,
      comboTimer: 0,
      milestones: [],
      event: null,
      challenge: { text: "", progress: 0, goal: 0, done: false },
      comeBack: 0,
      offlineEarned: 0,
      offlineEfficiencyLevel: 2,
      lastWall: EXP_MS - 10_000,
      lesson: 0,
      maxDroids: 16,
      offlineCap: 32400,
      notifiedIconic: false,
      feedback: [],
      eventCooldown: 300,
      unlockedCosmetics: [
        "workshop",
        "midnight",
        "amber-bay",
        "belt-classic",
        "frame-standard",
        "tap-classic",
        "theme-corrupted-void",
        "frame-chrono-circuit",
      ],
      equippedCosmetics: {
        theme: "theme-corrupted-void",
        belt: "belt-classic",
        frame: "frame-chrono-circuit",
        tap: "tap-classic",
      },
      weeklyEvent: { weekIndex: 51, points: 92, tapProgress: 0, claimedTiers: ["t1"], pendingClaim: null },
      eventData: {
        corruption: {
          seen: ["VOID-WEAVER", "B1 Battle"],
          claimedEntries: ["B1 Battle"],
          claimedMilestones: [],
          pulls: 7,
        },
      },
    };

    const hydrated = hydrateSave(v130Fixture);
    assert.ok(hydrated, "v1.3.0 save must hydrate cleanly");
    assert.equal(hydrated.credits, 1_250_000);
    assert.equal(hydrated.shards, 165);
    assert.equal(hydrated.equippedCosmetics?.theme, "theme-corrupted-void");
    assert.deepEqual(hydrated.eventData?.corruption?.seen, ["VOID-WEAVER", "B1 Battle"]);
    assert.equal(hydrated.eventData?.corruption?.pulls, 7);
    assert.ok(hydrated.eventData?.expedition, "expedition slice must be initialized with safe defaults");
    assert.equal(hydrated.eventData!.expedition!.active, null);
    assert.equal(hydrated.eventData!.expedition!.completed, 0);
    assert.deepEqual(hydrated.eventData!.expedition!.discoveredDroids, []);
  });
});
