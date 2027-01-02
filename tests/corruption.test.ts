import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createGame,
  rotateShop,
  gachaPull,
  corruptionPull,
  startBuild,
  applyOffline,
  reforge,
  reforgeRequirements,
  coreReforging,
  CORE_REFORGING_CREDITS,
  syncWeeklyEvent,
  normalizeEventData,
  claimCorruptionIndexTier,
  claimWeeklyEventTier,
  claimPendingWeeklyEventRewards,
  claimCorruptionIndexEntry,
  claimAllCorruptionIndexEntries,
  claimCorruptionMilestone,
  corruptionEntryRewardFor,
  botIndexProgress,
  botBaseIncome,
  equipCosmetic,
  CORRUPTED_VARIANT,
  CORRUPTION_PULL_COST,
  CORRUPTION_PULL_FIVE,
  CORRUPTION_INDEX_MILESTONES,
  CORRUPTION_INDEX_TIERS,
  CORRUPTION_INDEX_TOTAL,
  claimLegacyCorruptionTrack,
  tapAction,
  buyUpgrade,
} from "../src/game/sim.ts";
import {
  WEEK_EPOCH_MS,
  WEEK_MS,
  WEEKLY_EVENTS,
  getWeeklyEventForWeek,
  getCurrentWeeklyEvent,
  isWeeklyEventActive,
} from "../src/game/weeklyEvents.ts";
import {
  ALL_BOTS,
  GACHA_BOTS,
  CORRUPTION_BOTS,
  CORRUPTION_INDEX_BOTS,
  VARIANT_LABELS,
} from "../src/game/catalog.ts";
import { PULLABLE_COSMETICS, findCosmetic } from "../src/game/cosmetics.ts";
import { hydrateSave } from "../src/game/store.ts";
import { type Bot, type GameState, type Variant } from "../src/game/types.ts";

// --- Consolidated from tests/v130.test.ts ---
(() => {
function makeBot(id: string, overrides: Partial<Bot> = {}): Bot {
  const def = ALL_BOTS[0]!;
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
    if (!s.bots.some((d) => d.name === need.name && d.variant >= need.variant)) {
      const def = ALL_BOTS.find((x) => x.name === need.name) ?? ALL_BOTS[0]!;
      s.bots.push(
        makeBot("rb_" + s.bots.length + "_" + need.name.replace(/\W/g, ""), {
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

describe("v1.3.0 3-Event Weekly Rotation (Corruption -> Expedition -> Arena)", () => {
  it("rotates deterministically in exact order Corruption -> Expedition -> Arena", () => {
    assert.equal(WEEKLY_EVENTS.length, 3);
    for (let cycle = 0; cycle < 4; cycle += 1) {
      const w0 = cycle * 3;
      assert.equal(getWeeklyEventForWeek(w0).id, "corruption");
      assert.equal(getWeeklyEventForWeek(w0).implemented, true);
      assert.equal(getWeeklyEventForWeek(w0 + 1).id, "expedition");
      assert.equal(getWeeklyEventForWeek(w0 + 1).implemented, true);
      assert.equal(getWeeklyEventForWeek(w0 + 2).id, "arena");
      assert.equal(getWeeklyEventForWeek(w0 + 2).implemented, true);
    }
    const corruptionMs = WEEK_EPOCH_MS + 3600_000; // Week 0
    const expeditionMs = WEEK_EPOCH_MS + WEEK_MS + 3600_000; // Week 1
    const arenaMs = WEEK_EPOCH_MS + 2 * WEEK_MS + 3600_000; // Week 2
    assert.equal(isWeeklyEventActive("corruption", corruptionMs), true);
    assert.equal(isWeeklyEventActive("corruption", expeditionMs), false);
    assert.equal(isWeeklyEventActive("corruption", arenaMs), false);
    assert.equal(getCurrentWeeklyEvent(expeditionMs).modifiers.corruptedBeltChance, 0);
    assert.equal(getCurrentWeeklyEvent(arenaMs).modifiers.corruptedBuildChance, 0);
  });

  it("Arena week grants Colosseum Gold at Tier 4 once, then pays fallback shards+Prisms if already owned", () => {
    const arenaMs = WEEK_EPOCH_MS + 2 * WEEK_MS + 3600_000; // Week 2 (Arena)
    let s = createGame(42, "TestCo");
    syncWeeklyEvent(s, arenaMs);
    s.weeklyEvent!.points = 130;
    s = claimWeeklyEventTier(s, "t4", arenaMs);
    assert.ok((s.unlockedCosmetics ?? []).includes("theme-colosseum-gold"));
    // If already owned on a later Arena week, Tier 4 pays fallback 15 shards + 3 Prisms
    const nextArenaMs = arenaMs + 3 * WEEK_MS;
    syncWeeklyEvent(s, nextArenaMs);
    s.weeklyEvent!.points = 130;
    const shardsBefore = s.shards;
    const prismsBefore = s.prisms ?? 0;
    s = claimWeeklyEventTier(s, "t4", nextArenaMs);
    assert.equal(s.shards, shardsBefore + 15);
    assert.equal(s.prisms, prismsBefore + 3);
  });
});

describe("v1.3.0 Corrupted Variant Gating & Offline Boundaries", () => {
  it("spawns Corrupted bots on belt & capsule pulls ONLY during Corruption week", () => {
    const corruptMs = WEEK_EPOCH_MS + 3600_000; // Week 0: Corruption
    const expMs = WEEK_EPOCH_MS + WEEK_MS + 3600_000; // Week 1: Expedition
    const arenaMs = WEEK_EPOCH_MS + 2 * WEEK_MS + 3600_000; // Week 2: Arena

    // Belt during Corruption week produces Corrupted offers
    let sCorrupt = createGame(1301);
    sCorrupt.tutorialDone = true;
    let beltCorrupted = 0;
    for (let i = 0; i < 160; i += 1) {
      sCorrupt = rotateShop(sCorrupt, 9, corruptMs);
      const newest = sCorrupt.shop.offers[sCorrupt.shop.offers.length - 1];
      if (newest?.variant === CORRUPTED_VARIANT) beltCorrupted += 1;
    }
    assert.ok(beltCorrupted > 0, "Expected Corrupted belt offers during Corruption week");

    // Belt during Expedition & Arena produces ZERO Corrupted offers
    for (const offMs of [expMs, arenaMs]) {
      let sOff = createGame(1302);
      sOff.tutorialDone = true;
      for (let i = 0; i < 160; i += 1) {
        sOff = rotateShop(sOff, 9, offMs);
        const newest = sOff.shop.offers[sOff.shop.offers.length - 1];
        assert.notEqual(newest?.variant, CORRUPTED_VARIANT, "No Corrupted belt offers outside Corruption week");
      }
    }

    // Capsule pulls during Corruption week can drop Corrupted, never outside
    let gCorrupt = createGame(1303);
    gCorrupt.tutorialDone = true;
    gCorrupt.credits = 1e9;
    let gachaCorrupted = 0;
    for (let i = 0; i < 30; i += 1) {
      gCorrupt.storage = [];
      const res = gachaPull(gCorrupt, 5, corruptMs);
      gCorrupt = res.state;
      gachaCorrupted += res.pulls.filter((p) => p.variant === CORRUPTED_VARIANT).length;
    }
    assert.ok(gachaCorrupted > 0, "Expected Corrupted capsule pulls during Corruption week");

    let gOff = createGame(1304);
    gOff.tutorialDone = true;
    gOff.credits = 1e9;
    for (let i = 0; i < 30; i += 1) {
      gOff.storage = [];
      const res = gachaPull(gOff, 5, expMs);
      gOff = res.state;
      assert.equal(
        res.pulls.filter((p) => p.variant === CORRUPTED_VARIANT).length,
        0,
        "No Corrupted capsule pulls outside Corruption week"
      );
    }
  });

  it("gates offline build Corrupted procs strictly by week boundary", () => {
    // Boundary between Week 0 (Corruption) and Week 1 (Expedition)
    const boundaryMs = new Date(2026, 0, 7, 0, 0, 0).getTime(); // Wednesday 00:00 local: end of Corruption window (week 0)
    const def = ALL_BOTS[0]!;

    // Builds finishing AFTER rollover (in Week 1 Expedition): 0% Corrupted even across 120 builds
    let sAfter = createGame(1305);
    sAfter.tutorialDone = true;
    sAfter.offlineCap = 86400;
    sAfter.builds = Array.from({ length: 120 }, () => ({
      type: def.type,
      variant: 1 as Variant,
      rarity: def.rarity,
      name: def.name,
      left: 7200, // needs 2h; only 1h left in Week 0, so finishes 1h into Week 1!
      total: 7200,
      section: def.type,
    }));
    // Away for 3h: 1h in Week 0 (Corruption) + 2h in Week 1 (Expedition)
    const endAfter = boundaryMs + 2 * 3600_000;
    sAfter = applyOffline(sAfter, 3 * 3600, endAfter);
    const corruptedAfter = sAfter.bots.filter((d) => d.variant === CORRUPTED_VARIANT).length;
    assert.equal(corruptedAfter, 0, "Builds finishing after Corruption ends must NEVER roll Corrupted");

    // Builds finishing BEFORE rollover (still inside Week 0 Corruption): can roll Corrupted
    let sBefore = createGame(1306);
    sBefore.tutorialDone = true;
    sBefore.offlineCap = 86400;
    sBefore.builds = Array.from({ length: 120 }, () => ({
      type: def.type,
      variant: 1 as Variant,
      rarity: def.rarity,
      name: def.name,
      left: 1800, // finishes in 30m, well inside Week 0 Corruption
      total: 1800,
      section: def.type,
    }));
    sBefore = applyOffline(sBefore, 3 * 3600, endAfter);
    const corruptedBefore = sBefore.bots.filter((d) => d.variant === CORRUPTED_VARIANT).length;
    assert.ok(corruptedBefore > 0, "Builds finishing inside Corruption segment should roll Corrupted");
  });
});

describe("v1.3.0 Corruption Pull & Pull-Only Bots", () => {
  it("keeps pull-only Corrupted bots exclusive to Corruption Pull and never pushes shards negative", () => {
    const exclusiveNames = new Set(CORRUPTION_BOTS.map((d) => d.name));
    assert.equal(exclusiveNames.size, 6);
    for (const d of [...ALL_BOTS, ...GACHA_BOTS]) {
      assert.equal(exclusiveNames.has(d.name), false, `${d.name} must not appear in regular/gacha pools`);
    }

    const corruptMs = WEEK_EPOCH_MS + 3600_000;
    const expMs = WEEK_EPOCH_MS + WEEK_MS + 3600_000;

    // Refuses outside Corruption week
    const s = createGame(1310);
    s.shards = 500;
    const blocked = corruptionPull(s, 1, expMs);
    assert.equal(blocked.pulls.length, 0);
    assert.equal(blocked.state.shards, 500);

    // Refuses when shards are short (never negative)
    const broke = createGame(1311);
    broke.shards = CORRUPTION_PULL_COST - 1;
    const res1 = corruptionPull(broke, 1, corruptMs);
    assert.equal(res1.pulls.length, 0);
    assert.equal(res1.state.shards, CORRUPTION_PULL_COST - 1);

    broke.shards = CORRUPTION_PULL_FIVE - 1;
    const res5 = corruptionPull(broke, 5, corruptMs);
    assert.equal(res5.pulls.length, 0);
    assert.equal(res5.state.shards, CORRUPTION_PULL_FIVE - 1);

    // Pulls during Corruption week yield guaranteed Corrupted (v11) bots including exclusives
    let rich = createGame(1312);
    rich.shards = 1500;
    let foundExclusive = 0;
    let foundRegular = 0;
    for (let i = 0; i < 15; i += 1) {
      rich.storage = [];
      const r = corruptionPull(rich, 5, corruptMs);
      rich = r.state;
      assert.equal(r.pulls.length, 5);
      for (const p of r.pulls) {
        assert.equal(p.variant, CORRUPTED_VARIANT);
        if (exclusiveNames.has(p.name ?? "")) foundExclusive += 1;
        else foundRegular += 1;
      }
    }
    assert.ok(foundExclusive > 0, "Should pull event-only Corrupted bots");
    assert.ok(foundRegular > 0, "Should also pull Corrupted catalog bots");
    assert.ok(rich.shards >= 0);
    assert.equal(VARIANT_LABELS[CORRUPTED_VARIANT], "Corrupted");
    // Exclusive Corrupted bot has strong income > Radiant Prism base
    const excl = CORRUPTION_BOTS[0]!;
    assert.ok(botBaseIncome(excl) > botBaseIncome({ ...ALL_BOTS[8]!, variant: 10 }));
  });
});

describe("v1.3.0 Separate Corruption Index, Rewards, Theme & Persistence", () => {
  it("tracks Corruption Index separately from normal 8/8 Index and pays entry/milestone rewards once", () => {
    const corruptMs = WEEK_EPOCH_MS + 3600_000;
    let s = createGame(1320);
    s.tutorialDone = true;
    s.shards = 100;

    // Build 5 distinct Corrupted bots via storage -> startBuild -> applyOffline
    s.offlineCap = 86400;
    const chosen = [
      ...CORRUPTION_BOTS.slice(0, 2),
      ...ALL_BOTS.slice(0, 3),
    ];
    let t = corruptMs;
    for (const def of chosen) {
      s.storage.push({
        id: "test_" + def.name,
        type: def.type,
        variant: CORRUPTED_VARIANT,
        rarity: def.rarity,
        price: 0,
        name: def.name,
        boughtAt: t,
      });
      s = startBuild(s, "test_" + def.name, 0);
      t += 40000 * 1000;
      s = applyOffline(s, 40000, t);
    }

    // All 5 recorded in Corruption Index; normal Index 8/8 untouched
    assert.equal(s.eventData?.corruption?.seen.length, 5);
    for (const def of chosen) {
      assert.ok(s.eventData?.corruption?.seen.includes(def.name));
      const normalVars = s.seen[`${def.type}:${def.name}`];
      assert.equal(botIndexProgress(normalVars).count, 0, "Corrupted must not pollute normal 8/8 Index");
    }

    // Claim single entry reward exactly once
    const first = chosen[0]!;
    const shards0 = s.shards;
    const expectedFirst = corruptionEntryRewardFor(first.name);
    s = claimCorruptionIndexEntry(s, first.name);
    assert.equal(s.shards, shards0 + expectedFirst);
    const dupEntry = claimCorruptionIndexEntry(s, first.name);
    assert.strictEqual(dupEntry, s);

    // Claim All remaining 4 entries exactly once
    const shards1 = s.shards;
    const expectedRest = chosen.slice(1).reduce((sum, d) => sum + corruptionEntryRewardFor(d.name), 0);
    s = claimAllCorruptionIndexEntries(s);
    assert.equal(s.shards, shards1 + expectedRest);
    const dupAll = claimAllCorruptionIndexEntries(s);
    assert.strictEqual(dupAll, s);

    // Claim 5-bot milestone exactly once
    const m5 = CORRUPTION_INDEX_MILESTONES[0]!;
    assert.equal(m5.id, "c_5");
    const shards2 = s.shards;
    s = claimCorruptionMilestone(s, "c_5");
    assert.equal(s.shards, shards2 + m5.shards);
    const dupMilestone = claimCorruptionMilestone(s, "c_5");
    assert.strictEqual(dupMilestone, s);
    // Higher milestone (10) cannot be claimed yet
    assert.strictEqual(claimCorruptionMilestone(s, "c_10"), s);

    // Rollover into Week 1 (Expedition) preserves Corrupted bots and Corruption Index
    const expMs = WEEK_EPOCH_MS + WEEK_MS + 3600_000;
    s = applyOffline(s, 3600, expMs);
    assert.equal(s.eventData?.corruption?.seen.length, 5);
    assert.equal(s.eventData?.corruption?.claimedMilestones.includes("c_5"), true);
    assert.equal(s.bots.filter((d) => d.variant === CORRUPTED_VARIANT).length, 5);

    // Rebirth & Core Reforging preserve Corruption Index
    s = readyForRebirth(s);
    const afterRb = reforge(s);
    assert.equal(afterRb.eventData?.corruption?.seen.length, 5);
    assert.equal(afterRb.eventData?.corruption?.claimedEntries.length, 5);
    assert.equal(afterRb.eventData?.corruption?.claimedMilestones.includes("c_5"), true);

    const srReady = structuredClone(afterRb);
    srReady.rebirth = 9;
    srReady.credits = CORE_REFORGING_CREDITS + 10_000;
    const afterSr = coreReforging(srReady);
    assert.equal(afterSr.eventData?.corruption?.seen.length, 5);
    assert.equal(afterSr.eventData?.corruption?.claimedMilestones.includes("c_5"), true);
    assert.equal(CORRUPTION_INDEX_BOTS.length, ALL_BOTS.length + 27 + CORRUPTION_BOTS.length);
  });

  it("grants exclusive Corruption Void theme once at 100% Corruption Index and keeps it non-pullable", () => {
    const pullable = new Set(PULLABLE_COSMETICS.map((c) => c.id));
    assert.equal(pullable.has("theme-corrupted-void"), false);
    assert.ok(findCosmetic("theme-corrupted-void"));

    const week0Ms = WEEK_EPOCH_MS + 3600_000;
    let s = createGame(1321);
    syncWeeklyEvent(s, week0Ms);
    normalizeEventData(s);
    s.eventData!.corruption!.seen = CORRUPTION_INDEX_BOTS.map((x) => x.name);
    s = claimCorruptionIndexTier(s, "ci_100");
    assert.ok(s.unlockedCosmetics?.includes("theme-corrupted-void"));
    // Can equip it
    s = equipCosmetic(s, "theme-corrupted-void");
    assert.equal(s.equippedCosmetics?.theme, "theme-corrupted-void");
    // Second claim is a no-op
    assert.strictEqual(claimCorruptionIndexTier(s, "ci_100"), s);
  });
});

describe("v1.3.0 Backward Compatibility (v1.2.0 Save Fixture)", () => {
  it("hydrates a v1.2.0 save unchanged, preserving earned v1.2.0 event cosmetics and pending claim", () => {
    const now = WEEK_EPOCH_MS + 3600_000;
    const v120Fixture = {
      version: 5,
      company: "Ahi Robotics",
      seed: 12000,
      rng: 45678,
      serial: 88,
      seenIntro: true,
      lastSeenVersion: "1.2.0",
      tutorialDone: true,
      credits: 420000,
      shards: 112,
      chips: 240,
      prisms: 14,
      archive: 1,
      rebirth: 4,
      tick: 9000,
      speed: 1,
      sound: true,
      bots: [makeBot("d20", { variant: 6 }), makeBot("d21", { variant: 8 })],
      storage: [],
      shop: { offers: [], nextRefresh: 3, iconic: null, iconicUntil: 0 },
      builds: [],
      fusionBuilds: [],
      rebirthNeed: [],
      upgrades: { tap: 5, money: 4, shop: 3, slots: 3, fusionSlots: 2 },
      tapLevel: 15,
      seen: { "battle:KORV-10": [1, 2, 3, 4, 5, 6] },
      daily: { day: "2026-12-28T12:00:00.000Z", done: true, streak: 6, cycle: 0, nextAt: now + 3600_000, calendarDay: 6 },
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
      lastWall: now - 10_000,
      lesson: 0,
      maxBots: 16,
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
        "frame-chrono-circuit",
        "theme-aurora-foundry",
      ],
      equippedCosmetics: {
        theme: "theme-aurora-foundry",
        belt: "belt-classic",
        frame: "frame-chrono-circuit",
        tap: "tap-classic",
      },
      weeklyEvent: {
        weekIndex: 50,
        points: 60,
        tapProgress: 4,
        claimedTiers: ["t1"],
        pendingClaim: {
          weekIndex: 49,
          eventId: "prism_harvest",
          eventName: "Prism Harvest",
          cosmeticId: "theme-aurora-foundry",
          tierIds: ["t2"],
        },
      },
    };

    const hydrated = hydrateSave(v120Fixture);
    assert.ok(hydrated, "v1.2.0 save must hydrate cleanly");
    assert.equal(hydrated.credits, 420000);
    assert.equal(hydrated.shards, 112);
    assert.equal(hydrated.offlineEfficiencyLevel, 2);
    // Earned v1.2.0 event cosmetics are retained and remain equipped
    assert.ok(hydrated.unlockedCosmetics?.includes("frame-chrono-circuit"));
    assert.ok(hydrated.unlockedCosmetics?.includes("theme-aurora-foundry"));
    assert.equal(hydrated.equippedCosmetics?.theme, "theme-aurora-foundry");
    assert.equal(hydrated.equippedCosmetics?.frame, "frame-chrono-circuit");
    // Event data slice initialized cleanly
    assert.ok(hydrated.eventData?.corruption);
    assert.deepEqual(hydrated.eventData!.corruption!.seen, []);

    // Legacy pending claim from old v1.2.0 event still pays out cleanly
    if (hydrated.weeklyEvent?.pendingClaim) {
      const prismsBefore = hydrated.prisms ?? 0;
      const claimed = claimPendingWeeklyEventRewards(hydrated);
      assert.equal(claimed.weeklyEvent?.pendingClaim, null);
      assert.ok((claimed.prisms ?? 0) >= prismsBefore);
    }
  });
});
})();

// --- Consolidated from tests/v151.test.ts ---
(() => {
const CORR_MS = WEEK_EPOCH_MS + 51 * WEEK_MS + 3600_000; // week 51 Corruption (current real week)
const EXP_MS = WEEK_EPOCH_MS + 52 * WEEK_MS + 3600_000;
const ARENA_MS = WEEK_EPOCH_MS + 53 * WEEK_MS + 3600_000;
const NEXT_CORR_MS = WEEK_EPOCH_MS + 54 * WEEK_MS + 3600_000;

function at<T>(ms: number, fn: () => T): T {
  const orig = Date.now;
  Date.now = () => ms;
  try {
    return fn();
  } finally {
    Date.now = orig;
  }
}

const NAMES = CORRUPTION_INDEX_BOTS.map((d) => d.name);

function withSeen(n: number, nowMs = CORR_MS): GameState {
  const s = createGame(1510, "IdxCo");
  syncWeeklyEvent(s, nowMs);
  const c = normalizeEventData(s);
  c.seen = NAMES.slice(0, n);
  c.indexTiersMigrated = true;
  return s;
}

describe("v1.5.1 Corruption Index completion tiers", () => {
  it("thresholds are ceil(25/50/75/100%) of the 102-entry Corruption Index: 26/51/77/102", () => {
    assert.equal(CORRUPTION_INDEX_TOTAL, 102);
    assert.deepEqual(CORRUPTION_INDEX_TIERS.map((t) => t.goal), [26, 51, 77, 102]);
    assert.deepEqual(CORRUPTION_INDEX_TIERS.map((t) => [t.shards, t.prisms]), [[10, 0], [0, 2], [20, 2], [0, 0]]);
  });

  it("tiers unlock exactly at each threshold (just under / at)", () => {
    const pairs: Array<[string, number]> = [["ci_25", 26], ["ci_50", 51], ["ci_75", 77], ["ci_100", 102]];
    for (const [id, goal] of pairs) {
      const under = withSeen(goal - 1);
      assert.equal(claimCorruptionIndexTier(under, id), under, id + " locked just under");
      const atGoal = withSeen(goal);
      const claimed = claimCorruptionIndexTier(atGoal, id);
      assert.notEqual(claimed, atGoal, id + " claimable at threshold");
      assert.ok(claimed.eventData!.corruption!.claimedIndexTiers!.includes(id));
    }
  });

  it("each tier is claimable once, claimable on non-Corruption weeks, and never resets at rollover", () => {
    let s = withSeen(77, EXP_MS);
    assert.equal(getWeeklyEventForWeek(52).id, "expedition");
    const shards0 = s.shards;
    const prisms0 = s.prisms ?? 0;
    s = claimCorruptionIndexTier(s, "ci_25");
    assert.equal(s.shards, shards0 + 10);
    s = claimCorruptionIndexTier(s, "ci_50");
    assert.equal(s.prisms, prisms0 + 2);
    const again = claimCorruptionIndexTier(s, "ci_25");
    assert.equal(again, s);
    s = claimCorruptionIndexTier(s, "ci_75");
    assert.equal(s.shards, shards0 + 30);

    // Arena week, then rollover into next Corruption week, then reforge/Core Reforging
    syncWeeklyEvent(s, ARENA_MS);
    syncWeeklyEvent(s, NEXT_CORR_MS);
    assert.deepEqual(s.eventData!.corruption!.claimedIndexTiers, ["ci_25", "ci_50", "ci_75"]);
    assert.equal(s.weeklyEvent!.pendingClaim ?? null, null);
    const rb = reforge(structuredClone(s));
    assert.deepEqual(rb.eventData!.corruption!.claimedIndexTiers, ["ci_25", "ci_50", "ci_75"]);
    assert.ok(s.shards >= 0);
  });

  it("100% grants Corruption Void once, with fallback if already owned", () => {
    let s = withSeen(102);
    s = claimCorruptionIndexTier(s, "ci_100");
    assert.ok(s.unlockedCosmetics!.includes("theme-corrupted-void"));
    assert.equal(claimCorruptionIndexTier(s, "ci_100"), s);

    let owned = withSeen(102, EXP_MS);
    owned.unlockedCosmetics = [...(owned.unlockedCosmetics ?? []), "theme-corrupted-void"];
    const sh = owned.shards;
    const pr = owned.prisms ?? 0;
    owned = claimCorruptionIndexTier(owned, "ci_100");
    assert.equal(owned.shards, sh + 15);
    assert.equal(owned.prisms, pr + 3);
    assert.equal(owned.unlockedCosmetics!.filter((x) => x === "theme-corrupted-void").length, 1);
  });

  it("Corruption-week activities give 0 event points; Expedition and Arena still give points", () => {
    let c = createGame(1511);
    c.credits = 1e12;
    c.shards = 500;
    syncWeeklyEvent(c, CORR_MS);
    const p0 = c.weeklyEvent!.points;
    c = at(CORR_MS, () => {
      let x = c;
      for (let i = 0; i < 30; i++) x = tapAction(x);
      x = buyUpgrade(x, "money");
      x = corruptionPull(x, 5, CORR_MS).state;
      return x;
    });
    assert.equal(c.weeklyEvent!.points, p0);
    assert.equal(c.weeklyEvent!.tapProgress ?? 0, 0);
    // Old points track cannot be claimed during Corruption weeks
    c.weeklyEvent!.points = 200;
    assert.equal(claimWeeklyEventTier(c, "t1", CORR_MS), c);

    for (const ms of [EXP_MS, ARENA_MS]) {
      let e = createGame(1512);
      e.credits = 1e12;
      syncWeeklyEvent(e, ms);
      const before = e.weeklyEvent!.points;
      e = at(ms, () => {
        let x = e;
        for (let i = 0; i < 30; i++) x = tapAction(x);
        x = buyUpgrade(x, "money");
        return x;
      });
      assert.ok(e.weeklyEvent!.points > before, "points earned outside Corruption");
    }
  });

  it("migrates a v1.5.0 save mid-Corruption-week: claimed old tiers map, earned-unclaimed kept claimable, no double claims", () => {
    const fixture = {
      version: 5,
      company: "Legacy150",
      seed: 150,
      rng: 99,
      serial: 40,
      seenIntro: true,
      lastSeenVersion: "1.5.0",
      credits: 5e6,
      shards: 120,
      chips: 50,
      prisms: 10,
      archive: 0,
      rebirth: 2,
      tick: 100,
      speed: 1,
      sound: false,
      bots: [],
      storage: [],
      shop: { offers: [], nextRefresh: 3, iconic: null, iconicUntil: 0 },
      builds: [],
      fusionBuilds: [],
      rebirthNeed: [],
      upgrades: { tap: 2, money: 2, shop: 1, slots: 2, fusionSlots: 1 },
      tapLevel: 3,
      seen: {},
      daily: { day: "2026-12-28", done: false, streak: 1, cycle: 0, nextAt: 0 },
      jobs: [],
      goals: [],
      combo: 0,
      comboTimer: 0,
      milestones: [],
      event: null,
      challenge: { text: "", progress: 0, goal: 0, done: false },
      comeBack: 0,
      offlineEarned: 0,
      lastWall: CORR_MS,
      lesson: 0,
      maxBots: 12,
      offlineCap: 21600,
      notifiedRebirth: false,
      notifiedIconic: false,
      feedback: [],
      eventCooldown: 600,
      unlockedCosmetics: ["workshop", "midnight", "amber-bay", "belt-classic", "frame-standard", "tap-classic"],
      weeklyEvent: { weekIndex: 51, points: 92, tapProgress: 3, claimedTiers: ["t1"], pendingClaim: null },
      eventData: {
        corruption: {
          seen: NAMES.slice(0, 60),
          claimedEntries: [],
          claimedMilestones: ["c_5"],
          pulls: 12,
        },
      },
    };
    let s = at(CORR_MS, () => hydrateSave(structuredClone(fixture)))!;
    assert.ok(s);
    const c = s.eventData!.corruption!;
    assert.equal(c.indexTiersMigrated, true);
    assert.deepEqual(c.claimedIndexTiers, ["ci_25"], "old T1 claim maps to ci_25");
    assert.deepEqual(c.legacyTrackPending, ["t2", "t3"], "earned unclaimed old T2/T3 kept");
    assert.equal(s.shards, 120, "migration does not silently pay");
    assert.deepEqual(c.claimedMilestones, ["c_5"]);
    // Mapped tier cannot be claimed again even though Index qualifies (60 >= 26)
    assert.equal(claimCorruptionIndexTier(s, "ci_25"), s);
    // Qualifying tier not mapped is claimable immediately (60 >= 51)
    const pr = s.prisms ?? 0;
    // Claiming ci_50 retires legacy t2
    s = claimCorruptionIndexTier(s, "ci_50");
    assert.equal(s.prisms, pr + 2);
    assert.deepEqual(s.eventData!.corruption!.legacyTrackPending, ["t3"]);
    // Legacy t3 pays old T3 reward once (20 shards + 2 Prisms) and maps ci_75
    const sh = s.shards;
    const pr2 = s.prisms ?? 0;
    s = claimLegacyCorruptionTrack(s);
    assert.equal(s.shards, sh + 20);
    assert.equal(s.prisms, pr2 + 2);
    assert.ok(s.eventData!.corruption!.claimedIndexTiers!.includes("ci_75"));
    assert.equal(claimLegacyCorruptionTrack(s), s);
    assert.equal(claimCorruptionIndexTier(s, "ci_75"), s);
    // Re-hydration does not re-run migration
    const again = at(CORR_MS, () => hydrateSave(JSON.parse(JSON.stringify(s))))!;
    assert.deepEqual(again.eventData!.corruption!.claimedIndexTiers!.slice().sort(), ["ci_25", "ci_50", "ci_75"]);
    assert.equal(again.eventData!.corruption!.legacyTrackPending ?? undefined, undefined);
  });

  it("old T4 that granted the theme stays owned and new 100% tier falls back; rolled-over unclaimed old tiers use last-chance", () => {
    const base = {
      version: 5, company: "Old", seed: 1, rng: 1, serial: 5, credits: 100, shards: 50, prisms: 4, rebirth: 1,
      bots: [], storage: [], builds: [], fusionBuilds: [],
      shop: { offers: [], nextRefresh: 3 }, upgrades: { tap: 0, money: 0, shop: 0, slots: 3, fusionSlots: 1 },
      unlockedCosmetics: ["workshop", "theme-corrupted-void"],
      lastWall: CORR_MS,
    };
    // Still in Corruption week, old T4 claimed
    let s = at(CORR_MS, () => hydrateSave({
      ...structuredClone(base),
      weeklyEvent: { weekIndex: 51, points: 140, tapProgress: 0, claimedTiers: ["t1", "t2", "t3", "t4"], pendingClaim: null },
      eventData: { corruption: { seen: NAMES.slice(), claimedEntries: [], claimedMilestones: [], pulls: 3 } },
    }))!;
    assert.deepEqual(s.eventData!.corruption!.claimedIndexTiers, ["ci_25", "ci_50", "ci_75"]);
    assert.equal(s.eventData!.corruption!.legacyTrackPending ?? undefined, undefined);
    const sh = s.shards;
    const pr = s.prisms ?? 0;
    s = claimCorruptionIndexTier(s, "ci_100");
    assert.equal(s.shards, sh + 15);
    assert.equal(s.prisms, pr + 3);

    // Corruption week already rolled over with unclaimed earned t1/t2 -> last-chance pending claim
    let r = at(EXP_MS, () => hydrateSave({
      ...structuredClone(base),
      unlockedCosmetics: ["workshop"],
      weeklyEvent: { weekIndex: 51, points: 50, tapProgress: 0, claimedTiers: [], pendingClaim: null },
      eventData: { corruption: { seen: NAMES.slice(0, 30), claimedEntries: [], claimedMilestones: [], pulls: 1 } },
    }))!;
    assert.ok(r.weeklyEvent!.pendingClaim);
    assert.equal(r.weeklyEvent!.pendingClaim!.eventId, "corruption");
    assert.deepEqual(r.weeklyEvent!.pendingClaim!.tierIds, ["t1", "t2"]);
    const rsh = r.shards;
    r = claimPendingWeeklyEventRewards(r);
    assert.equal(r.shards, rsh + 10);
    assert.deepEqual(r.eventData!.corruption!.claimedIndexTiers!.slice().sort(), ["ci_25", "ci_50"]);
    assert.equal(claimCorruptionIndexTier(r, "ci_25"), r);
  });

  it("older saves (v1.0.77 style, no weekly event) hydrate and rotation is unchanged", () => {
    const s = hydrateSave({ version: 5, credits: 10, shards: 0, bots: [], storage: [] });
    assert.ok(s);
    assert.equal(s!.eventData!.corruption!.indexTiersMigrated, true);
    assert.deepEqual([0, 1, 2].map((w) => getWeeklyEventForWeek(w).id), ["corruption", "expedition", "arena"]);
    const off = applyOffline(s!, 60, EXP_MS);
    assert.ok(off.shards >= 0);
    assert.ok(coreReforging);
  });
});
})();
