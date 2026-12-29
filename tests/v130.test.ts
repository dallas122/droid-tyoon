import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createGame,
  rotateShop,
  gachaPull,
  corruptionPull,
  startBuild,
  applyOffline,
  reforge,
  reforgeRequirements,
  superRebirth,
  SUPER_REBIRTH_CREDITS,
  syncWeeklyEvent,
  claimWeeklyEventTier,
  claimPendingWeeklyEventRewards,
  claimCorruptionIndexEntry,
  claimAllCorruptionIndexEntries,
  claimCorruptionMilestone,
  corruptionEntryRewardFor,
  droidIndexProgress,
  droidBaseIncome,
  equipCosmetic,
  CORRUPTED_VARIANT,
  CORRUPTION_PULL_COST,
  CORRUPTION_PULL_FIVE,
  CORRUPTION_INDEX_MILESTONES,
} from "../src/game/sim.ts";
import {
  WEEK_EPOCH_MS,
  WEEK_MS,
  WEEKLY_EVENTS,
  WEEKLY_EVENT_TIERS,
  getWeeklyEventForWeek,
  getCurrentWeeklyEvent,
  isWeeklyEventActive,
} from "../src/game/weeklyEvents.ts";
import {
  ALL_DROIDS,
  GACHA_DROIDS,
  CORRUPTION_DROIDS,
  CORRUPTION_INDEX_DROIDS,
  VARIANT_LABELS,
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
  it("spawns Corrupted droids on belt & capsule pulls ONLY during Corruption week", () => {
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
    const boundaryMs = WEEK_EPOCH_MS + WEEK_MS;
    const def = ALL_DROIDS[0]!;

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
    const corruptedAfter = sAfter.droids.filter((d) => d.variant === CORRUPTED_VARIANT).length;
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
    const corruptedBefore = sBefore.droids.filter((d) => d.variant === CORRUPTED_VARIANT).length;
    assert.ok(corruptedBefore > 0, "Builds finishing inside Corruption segment should roll Corrupted");
  });
});

describe("v1.3.0 Corruption Pull & Pull-Only Droids", () => {
  it("keeps pull-only Corrupted droids exclusive to Corruption Pull and never pushes shards negative", () => {
    const exclusiveNames = new Set(CORRUPTION_DROIDS.map((d) => d.name));
    assert.equal(exclusiveNames.size, 6);
    for (const d of [...ALL_DROIDS, ...GACHA_DROIDS]) {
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

    // Pulls during Corruption week yield guaranteed Corrupted (v11) droids including exclusives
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
    assert.ok(foundExclusive > 0, "Should pull event-only Corrupted droids");
    assert.ok(foundRegular > 0, "Should also pull Corrupted catalog droids");
    assert.ok(rich.shards >= 0);
    assert.equal(VARIANT_LABELS[CORRUPTED_VARIANT], "Corrupted");
    // Exclusive Corrupted droid has strong income > Radiant Prism base
    const excl = CORRUPTION_DROIDS[0]!;
    assert.ok(droidBaseIncome(excl) > droidBaseIncome({ ...ALL_DROIDS[8]!, variant: 10 }));
  });
});

describe("v1.3.0 Separate Corruption Index, Rewards, Theme & Persistence", () => {
  it("tracks Corruption Index separately from normal 8/8 Index and pays entry/milestone rewards once", () => {
    const corruptMs = WEEK_EPOCH_MS + 3600_000;
    let s = createGame(1320);
    s.tutorialDone = true;
    s.shards = 100;

    // Build 5 distinct Corrupted droids via storage -> startBuild -> applyOffline
    s.offlineCap = 86400;
    const chosen = [
      ...CORRUPTION_DROIDS.slice(0, 2),
      ...ALL_DROIDS.slice(0, 3),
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
      assert.equal(droidIndexProgress(normalVars).count, 0, "Corrupted must not pollute normal 8/8 Index");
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

    // Claim 5-droid milestone exactly once
    const m5 = CORRUPTION_INDEX_MILESTONES[0]!;
    assert.equal(m5.id, "c_5");
    const shards2 = s.shards;
    s = claimCorruptionMilestone(s, "c_5");
    assert.equal(s.shards, shards2 + m5.shards);
    const dupMilestone = claimCorruptionMilestone(s, "c_5");
    assert.strictEqual(dupMilestone, s);
    // Higher milestone (10) cannot be claimed yet
    assert.strictEqual(claimCorruptionMilestone(s, "c_10"), s);

    // Rollover into Week 1 (Expedition) preserves Corrupted droids and Corruption Index
    const expMs = WEEK_EPOCH_MS + WEEK_MS + 3600_000;
    s = applyOffline(s, 3600, expMs);
    assert.equal(s.eventData?.corruption?.seen.length, 5);
    assert.equal(s.eventData?.corruption?.claimedMilestones.includes("c_5"), true);
    assert.equal(s.droids.filter((d) => d.variant === CORRUPTED_VARIANT).length, 5);

    // Rebirth & Super Rebirth preserve Corruption Index
    s = readyForRebirth(s);
    const afterRb = reforge(s);
    assert.equal(afterRb.eventData?.corruption?.seen.length, 5);
    assert.equal(afterRb.eventData?.corruption?.claimedEntries.length, 5);
    assert.equal(afterRb.eventData?.corruption?.claimedMilestones.includes("c_5"), true);

    const srReady = structuredClone(afterRb);
    srReady.rebirth = 5;
    srReady.credits = SUPER_REBIRTH_CREDITS + 10_000;
    const afterSr = superRebirth(srReady);
    assert.equal(afterSr.eventData?.corruption?.seen.length, 5);
    assert.equal(afterSr.eventData?.corruption?.claimedMilestones.includes("c_5"), true);
    assert.equal(CORRUPTION_INDEX_DROIDS.length, ALL_DROIDS.length + 27 + CORRUPTION_DROIDS.length);
  });

  it("grants exclusive Corruption Void theme once at Tier 4 and keeps it non-pullable", () => {
    const pullable = new Set(PULLABLE_COSMETICS.map((c) => c.id));
    assert.equal(pullable.has("theme-corrupted-void"), false);
    assert.ok(findCosmetic("theme-corrupted-void"));

    const week0Ms = WEEK_EPOCH_MS + 3600_000;
    let s = createGame(1321);
    syncWeeklyEvent(s, week0Ms);
    s.weeklyEvent!.points = 130;
    s = claimWeeklyEventTier(s, "t4", week0Ms);
    assert.ok(s.unlockedCosmetics?.includes("theme-corrupted-void"));
    // Can equip it
    s = equipCosmetic(s, "theme-corrupted-void");
    assert.equal(s.equippedCosmetics?.theme, "theme-corrupted-void");
    // Second claim is a no-op
    assert.strictEqual(claimWeeklyEventTier(s, "t4", week0Ms), s);

    // In a later Corruption week (week 3), already owning the theme pays fallback shards + Prisms
    const week3Ms = WEEK_EPOCH_MS + 3 * WEEK_MS + 3600_000;
    syncWeeklyEvent(s, week3Ms);
    s.weeklyEvent!.points = 130;
    const shardsBefore = s.shards;
    const prismsBefore = s.prisms ?? 0;
    s = claimWeeklyEventTier(s, "t4", week3Ms);
    assert.equal(s.shards, shardsBefore + (WEEKLY_EVENT_TIERS[3]!.fallbackShards ?? 15));
    assert.equal(s.prisms, prismsBefore + (WEEKLY_EVENT_TIERS[3]!.fallbackPrisms ?? 3));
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
      droids: [makeDroid("d20", { variant: 6 }), makeDroid("d21", { variant: 8 })],
      storage: [],
      shop: { offers: [], nextRefresh: 3, iconic: null, iconicUntil: 0 },
      builds: [],
      fusionBuilds: [],
      rebirthNeed: [],
      upgrades: { tap: 5, money: 4, shop: 3, slots: 3, fusionSlots: 2 },
      tapLevel: 15,
      seen: { "battle:B1 Battle": [1, 2, 3, 4, 5, 6] },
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
