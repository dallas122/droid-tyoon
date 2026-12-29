import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CORRUPTION_INDEX_TIERS,
  CORRUPTION_INDEX_TOTAL,
  applyOffline,
  claimCorruptionIndexTier,
  claimLegacyCorruptionTrack,
  claimPendingWeeklyEventRewards,
  claimWeeklyEventTier,
  corruptionPull,
  createGame,
  normalizeEventData,
  reforge,
  superRebirth,
  syncWeeklyEvent,
  tapAction,
  buyUpgrade,
} from "../src/game/sim.ts";
import { CORRUPTION_INDEX_DROIDS } from "../src/game/catalog.ts";
import { WEEK_EPOCH_MS, WEEK_MS, getWeeklyEventForWeek } from "../src/game/weeklyEvents.ts";
import { hydrateSave } from "../src/game/store.ts";
import type { GameState } from "../src/game/types.ts";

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

const NAMES = CORRUPTION_INDEX_DROIDS.map((d) => d.name);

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

    // Arena week, then rollover into next Corruption week, then reforge/super rebirth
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
      droids: [],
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
      maxDroids: 12,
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
      droids: [], storage: [], builds: [], fusionBuilds: [],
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
    const s = hydrateSave({ version: 5, credits: 10, shards: 0, droids: [], storage: [] });
    assert.ok(s);
    assert.equal(s!.eventData!.corruption!.indexTiersMigrated, true);
    assert.deepEqual([0, 1, 2].map((w) => getWeeklyEventForWeek(w).id), ["corruption", "expedition", "arena"]);
    const off = applyOffline(s!, 60, EXP_MS);
    assert.ok(off.shards >= 0);
    assert.ok(superRebirth);
  });
});
