import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createGame,
  buyOffer,
  startBuild,
  queueBuild,
  queueMission,
  startMiniGame,
  upgradeDroid,
  droidUpgradePity,
  tapAction,
  applyOffline,
  refreshShopAfterAway,
  reforge,
  reforgeRequirements,
  superRebirth,
  SUPER_REBIRTH_CREDITS,
  buyShardPack,
  setCompanion,
  step,
  equipCosmetic,
  lineRates,
  freeStuckDroids,
  repairIds,
} from "../src/game/sim.ts";
import { ALL_DROIDS, ICONIC_DROIDS } from "../src/game/catalog.ts";
import type { Droid, GameState, StoredDroid, Variant } from "../src/game/types.ts";

function makeDroid(id: string, overrides: Partial<Droid> = {}): Droid {
  const def = ALL_DROIDS[0]!;
  return {
    id,
    name: def.name,
    type: def.type,
    rarity: def.rarity,
    variant: 1,
    output: def.output,
    cost: def.cost,
    duty: "floor",
    jobId: null,
    ...overrides,
  };
}

function makeStored(id: string, overrides: Partial<StoredDroid> = {}): StoredDroid {
  const def = ALL_DROIDS[0]!;
  return {
    id,
    name: def.name,
    type: def.type,
    rarity: def.rarity,
    variant: 1,
    price: def.cost,
    boughtAt: Date.now(),
    ...overrides,
  };
}

function readyForRebirth(base: GameState): GameState {
  const s = structuredClone(base);
  let req = reforgeRequirements(s);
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
          output: def.output,
          cost: def.cost,
        }),
      );
    }
  }
  req = reforgeRequirements(s);
  s.credits = Math.max(s.credits, reforgeRequirements(s).creditNeed + 10_000);
  assert.equal(reforgeRequirements(s).met, true, "readyForRebirth must satisfy reforgeRequirements");
  return s;
}

describe("IDs, Rebirth, and Super Rebirth", () => {
  it("keeps droid IDs unique after Rebirth and subsequent builds", () => {
    let s = createGame(42);
    s.tutorialDone = true;
    s.droids = [makeDroid("d1"), makeDroid("d2"), makeDroid("d3")];
    s.serial = 4;
    s = readyForRebirth(s);
    const after = reforge(s);
    assert.equal(after.rebirth, 1);

    const stored = makeStored("st_new");
    after.storage.push(stored);
    let built = startBuild(after, stored.id, 0);
    built = applyOffline(built, 600);

    const ids = built.droids.map((d) => d.id);
    assert.equal(new Set(ids).size, ids.length, "All droid IDs must remain unique after rebirth + build");
  });

  it("preserves cosmetics across Rebirth and Super Rebirth", () => {
    let s = createGame(101);
    s.tutorialDone = true;
    s.unlockedCosmetics = [
      "workshop",
      "neon-grid",
      "belt-holo-track",
      "frame-neon-edge",
      "tap-plasma-ring",
    ];
    s = equipCosmetic(s, "neon-grid");
    s = equipCosmetic(s, "belt-holo-track");
    s = equipCosmetic(s, "frame-neon-edge");
    s = equipCosmetic(s, "tap-plasma-ring");

    s = readyForRebirth(s);
    const afterRb = reforge(s);
    assert.ok(afterRb.unlockedCosmetics?.includes("neon-grid"));
    assert.equal(afterRb.equippedCosmetics?.theme, "neon-grid");
    assert.equal(afterRb.equippedCosmetics?.belt, "belt-holo-track");
    assert.equal(afterRb.equippedCosmetics?.frame, "frame-neon-edge");
    assert.equal(afterRb.equippedCosmetics?.tap, "tap-plasma-ring");

    afterRb.rebirth = 5;
    afterRb.credits = SUPER_REBIRTH_CREDITS + 1000;
    const afterSr = superRebirth(afterRb);
    assert.equal(afterSr.archive, 1);
    assert.ok(afterSr.unlockedCosmetics?.includes("neon-grid"));
    assert.equal(afterSr.equippedCosmetics?.theme, "neon-grid");
    assert.equal(afterSr.equippedCosmetics?.belt, "belt-holo-track");
    assert.equal(afterSr.equippedCosmetics?.frame, "frame-neon-edge");
    assert.equal(afterSr.equippedCosmetics?.tap, "tap-plasma-ring");
  });

  it("preserves daily quests (deep-copied) and offlineCap across Rebirth and Super Rebirth", () => {
    let s = createGame(202);
    s.tutorialDone = true;
    s.offlineCap = 36_000;
    s.quests = {
      day: "2026-12-28",
      easy: { id: "easy", text: "Tap 40 times", kind: "tap", target: 40, progress: 20, rewardCredits: 200, claimed: false },
      medium: { id: "medium", text: "Build or buy 3 droids", kind: "build", target: 3, progress: 2, rewardCredits: 2000, claimed: false },
      hard: { id: "hard", text: "Finish 2 missions", kind: "mission", target: 2, progress: 1, rewardShards: 8, claimed: false },
    };

    s = readyForRebirth(s);
    const afterRb = reforge(s);
    assert.equal(afterRb.offlineCap, 36_000);
    assert.ok(afterRb.quests, "quests should survive rebirth");
    assert.equal(afterRb.quests!.easy.progress, 20);
    assert.equal(afterRb.quests!.medium.progress, 2);
    assert.equal(afterRb.quests!.hard.progress, 1);
    afterRb.quests!.easy.progress = 35;
    assert.equal(s.quests!.easy.progress, 20);

    afterRb.rebirth = 5;
    afterRb.credits = SUPER_REBIRTH_CREDITS + 1000;
    const afterSr = superRebirth(afterRb);
    assert.equal(afterSr.offlineCap, 36_000);
    assert.ok(afterSr.quests, "quests should survive super rebirth");
    assert.equal(afterSr.quests!.easy.progress, 35);
    assert.equal(afterSr.quests!.medium.progress, 2);
    assert.equal(afterSr.quests!.hard.progress, 1);
    afterSr.quests!.hard.progress = 2;
    assert.equal(afterRb.quests!.hard.progress, 1);
  });

  it("refuses buyShardPack('offline') when shards are too low", () => {
    const s = createGame(303);
    s.shards = 0;
    const beforeCap = s.offlineCap;
    const next = buyShardPack(s, "offline");
    assert.strictEqual(next, s, "Should return prev unchanged when shards are insufficient");
    assert.equal(next.shards, 0);
    assert.equal(next.offlineCap, beforeCap);

    s.shards = 50;
    const bought = buyShardPack(s, "offline");
    assert.equal(bought.shards, 0);
    assert.equal(bought.offlineCap, beforeCap + 3600);
  });
});

describe("Queues, Missions, and Daily Quests", () => {
  it("drains build and mission queues and prunes stale IDs", () => {
    let s = createGame(404);
    s.tutorialDone = true;
    s.upgrades.slots = 1;
    const st1 = makeStored("st1");
    const st2 = makeStored("st2");
    s.storage = [st1, st2];
    s = queueBuild(s, "st1");
    s = queueBuild(s, "st2");
    s.buildQueue.push("stale_storage_id");

    const d1 = makeDroid("md1");
    const d2 = makeDroid("md2");
    s.droids = [d1, d2];
    s = queueMission(s, "md1");
    s = queueMission(s, "md2");
    s.missionQueue.push("stale_droid_id");

    s = freeStuckDroids(s);
    assert.ok(!s.buildQueue.includes("stale_storage_id"), "Stale build queue ID should be pruned");
    assert.ok(!s.missionQueue.includes("stale_droid_id"), "Stale mission queue ID should be pruned");

    // Advance in two waves so queued slot #1 finishes and slot #2 drains & finishes
    s = applyOffline(s, 1800);
    s = applyOffline(s, 1800);
    assert.equal(s.buildQueue.length, 0, "Build queue should drain");
    assert.equal(s.missionQueue.length, 0, "Mission queue should drain");
    assert.equal(s.storage.length, 0, "Queued storage items should have been built");
    assert.ok(s.droids.length >= 4, "Built droids should land on floor");
  });

  it("finishes missions offline, pays out, and records notices", () => {
    let s = createGame(505);
    s.tutorialDone = true;
    const d = makeDroid("m_offline_1", { output: 20 });
    s.droids = [d];
    s = startMiniGame(s, d.type, d.id, "easy");
    assert.equal(s.minigames.length, 1);
    const creditsBefore = s.credits;

    const after = applyOffline(s, 600);
    assert.equal(after.minigames.length, 0, "Mission should finish offline");
    assert.equal(after.droids[0]!.duty, "floor", "Droid should return to floor");
    assert.ok((after.missionNotices?.length ?? 0) >= 1, "Mission notice should be recorded");
    assert.ok(after.credits > creditsBefore, "Offline mission should pay credits");
  });

  it("tracks daily quests for taps, buys, builds, and missions including offline completions", () => {
    let s = createGame(606);
    s.tutorialDone = true;
    step(s, 0.25);
    assert.ok(s.quests, "Daily quests should initialize");

    // Taps
    s = tapAction(s, true);
    s = tapAction(s, true);
    assert.equal(s.quests!.easy.progress, 2, "Tap quest should increment");

    // Buy offer
    s.credits = 1_000_000;
    const offer = s.shop.offers[0]!;
    assert.ok(offer, "Shop should have an offer");
    const buildBefore = s.quests!.medium.progress;
    s = buyOffer(s, offer.id);
    assert.equal(s.quests!.medium.progress, buildBefore + 1, "Buying an offer should advance build/buy quest");

    // Start build from storage & complete offline
    const boughtId = s.storage[0]!.id;
    const buildBeforeStart = s.quests!.medium.progress;
    s = startBuild(s, boughtId, 0);
    s = applyOffline(s, 600);
    assert.ok(s.quests!.medium.progress >= buildBeforeStart + 1, "Starting/finishing a build should advance build quest");

    // Mission completion offline
    const floorDroid = s.droids[0]!;
    s = startMiniGame(s, floorDroid.type, floorDroid.id, "easy");
    const missionBefore = s.quests!.hard.progress;
    s = applyOffline(s, 600);
    assert.equal(s.quests!.hard.progress, missionBefore + 1, "Offline mission completion should advance mission quest");
  });
});

describe("Upgrade Pity, Shop Protection, Offline Earnings, and Away Refresh", () => {
  it("tracks upgrade pity per droid independently", () => {
    let s = createGame(707);
    s.tutorialDone = true;
    s.chips = 500;
    const d1 = makeDroid("pity_1", { variant: 1 });
    const d2 = makeDroid("pity_2", { variant: 1 });
    s.droids = [d1, d2];

    let sawFailure = false;
    for (let i = 0; i < 15; i += 1) {
      const beforeVar = s.droids.find((d) => d.id === "pity_1")!.variant;
      s = upgradeDroid(s, "pity_1");
      const afterVar = s.droids.find((d) => d.id === "pity_1")!.variant;
      if (afterVar === beforeVar) {
        sawFailure = true;
        break;
      }
      s.droids.find((d) => d.id === "pity_1")!.variant = 1;
    }
    assert.ok(sawFailure, "Should observe at least one failed upgrade spin");
    assert.ok(droidUpgradePity(s, "pity_1") >= 1, "Failed spin should increment pity for pity_1");
    assert.equal(droidUpgradePity(s, "pity_2"), 0, "pity_2 should remain at 0 pity");
  });

  it("prevents duplicate shop purchases with boughtOffers", () => {
    const s = createGame(808);
    s.tutorialDone = true;
    s.credits = 1_000_000;
    const offer = s.shop.offers[0]!;
    assert.ok(offer);

    const first = buyOffer(s, offer.id, offer);
    assert.equal(first.storage.length, 1);
    assert.ok(first.boughtOffers?.includes(offer.id));
    const creditsAfterFirst = first.credits;

    const second = buyOffer(first, offer.id, offer);
    assert.equal(second.storage.length, 1, "Duplicate buyOffer must not add another droid");
    assert.equal(second.credits, creditsAfterFirst, "Duplicate buyOffer must not charge credits again");
  });

  it("computes offline earnings at 25% rate, 6-hour cap, and 50% with C-3PO companion overdrive", () => {
    const base = createGame(909);
    base.tutorialDone = true;
    base.credits = 0;
    base.droids = [makeDroid("inc_1", { output: 100 })];
    const liveRate = lineRates(base);
    assert.ok(liveRate > 0);

    // 10 hours away should clamp to 6 hours (21,600 s) at 25% rate
    const after10h = applyOffline(base, 36_000);
    const expected25 = Math.floor(liveRate * 0.25 * 21_600);
    assert.ok(Math.abs(after10h.offlineEarned - expected25) <= 1, `Expected ~${expected25}, got ${after10h.offlineEarned}`);

    // With C-3PO as companion, offline rate is 50%
    const c3poDef = ICONIC_DROIDS.find((x) => x.name === "C-3PO")!;
    assert.ok(c3poDef, "C-3PO must exist in ICONIC_DROIDS");
    let withC3po = structuredClone(base);
    withC3po.droids.push(
      makeDroid("iconic_c3po", {
        name: c3poDef.name,
        type: c3poDef.type,
        rarity: c3poDef.rarity,
        output: c3poDef.output,
        cost: c3poDef.cost,
        iconic: true,
      }),
    );
    withC3po = setCompanion(withC3po, "iconic_c3po");
    const rateWithC3po = lineRates(withC3po);
    const afterC3po = applyOffline(withC3po, 3600);
    const expected50 = Math.floor(rateWithC3po * 0.5 * 3600);
    assert.ok(Math.abs(afterC3po.offlineEarned - expected50) <= 1, `Expected ~${expected50}, got ${afterC3po.offlineEarned}`);
  });

  it("advances shop belt after time away and clears old rebirth ping", () => {
    const s = createGame(1010);
    s.tutorialDone = true;
    s.rebirthPing = { offerId: "old_offer", name: "GNK", variant: 1, at: Date.now() - 60_000 };
    const beforeOffers = s.shop.offers.map((o) => o.id);

    const refreshed = refreshShopAfterAway(s, 300);
    assert.equal(refreshed.rebirthPing, undefined, "Old rebirth ping should be cleared after away refresh");
    const afterOffers = refreshed.shop.offers.map((o) => o.id);
    assert.notDeepEqual(afterOffers, beforeOffers, "Shop belt offers should advance after time away");
  });

  it("repairs duplicate droid IDs cleanly", () => {
    const s = createGame(1111);
    s.droids = [makeDroid("dup"), makeDroid("dup"), makeDroid("ok")];
    const repaired = repairIds(s);
    const ids = repaired.droids.map((d) => d.id);
    assert.equal(new Set(ids).size, 3, "repairIds must deduplicate droid IDs");
  });
});
