import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createGame,
  buyOffer,
  startBuild,
  queueBuild,
  queueMission,
  startMiniGame,
  upgradeBot,
  botUpgradePity,
  tapAction,
  applyOffline,
  refreshShopAfterAway,
  reforge,
  reforgeRequirements,
  coreReforging,
  CORE_REFORGING_CREDITS,
  buyShardPack,
  setCompanion,
  step,
  equipCosmetic,
  lineRates,
  freeStuckBots,
  repairIds,
  PRISM_ROLL_COST,
  computeArenaUnitStats,
  botBaseIncome,
  botIndexProgress,
  prismRerollCost,
  rerollPrismVariant,
  rollPrismVariant,
  INACTIVE_PRISM_PRICE_FACTOR,
  inactivePrismOfferPrice,
  offerPriceFor,
  coreReforgingPreview,
  coreReforgingShardsFor,
  COMPANION_SLOT_2_COST,
  FUSION_INSURANCE_COST,
  MUTATION_UPGRADE_COST,
  REBIRTH_SKIP_COST,
  CORE_REFORGING_MIN_REBIRTH,
  buyCompanionSlot2,
  buyFusionInsurance,
  buyMutationUpgrade,
  buyRebirthSkip,
  fuseBots,
  fusionInsuranceCount,
  mutationUpgradeBlocker,
  setRebirthSkipIndex,
} from "../src/game/sim.ts";
import { ALL_BOTS, ICONIC_BOTS, VARIANT_INCOME, VARIANT_MULTIPLIER } from "../src/game/catalog.ts";
import { type Bot, type GameState, type StoredBot, type Variant } from "../src/game/types.ts";
import { hydrateSave } from "../src/game/store.ts";
import { nextSubTabIndex, swipeSubTabDirection } from "../src/game/swipe.ts";

// --- Consolidated from tests/sim.test.ts ---
(() => {
function makeBot(id: string, overrides: Partial<Bot> = {}): Bot {
  const def = ALL_BOTS[0]!;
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

function makeStored(id: string, overrides: Partial<StoredBot> = {}): StoredBot {
  const def = ALL_BOTS[0]!;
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
    if (!s.bots.some((d) => d.name === need.name && d.variant >= need.variant)) {
      const def = ALL_BOTS.find((x) => x.name === need.name) ?? ALL_BOTS[0]!;
      s.bots.push(
        makeBot("rb_" + s.bots.length + "_" + need.name.replace(/\W/g, ""), {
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

describe("IDs, Rebirth, and Core Reforging", () => {
  it("keeps bot IDs unique after Rebirth and subsequent builds", () => {
    let s = createGame(42);
    s.tutorialDone = true;
    s.bots = [makeBot("d1"), makeBot("d2"), makeBot("d3")];
    s.serial = 4;
    s = readyForRebirth(s);
    const after = reforge(s);
    assert.equal(after.rebirth, 1);

    const stored = makeStored("st_new");
    after.storage.push(stored);
    let built = startBuild(after, stored.id, 0);
    built = applyOffline(built, 600);

    const ids = built.bots.map((d) => d.id);
    assert.equal(new Set(ids).size, ids.length, "All bot IDs must remain unique after rebirth + build");
  });

  it("preserves cosmetics across Rebirth and Core Reforging", () => {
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

    afterRb.rebirth = 9;
    afterRb.credits = CORE_REFORGING_CREDITS + 1000;
    const afterSr = coreReforging(afterRb);
    assert.equal(afterSr.archive, 1);
    assert.ok(afterSr.unlockedCosmetics?.includes("neon-grid"));
    assert.equal(afterSr.equippedCosmetics?.theme, "neon-grid");
    assert.equal(afterSr.equippedCosmetics?.belt, "belt-holo-track");
    assert.equal(afterSr.equippedCosmetics?.frame, "frame-neon-edge");
    assert.equal(afterSr.equippedCosmetics?.tap, "tap-plasma-ring");
  });

  it("preserves daily quests (deep-copied) and offlineCap across Rebirth and Core Reforging", () => {
    let s = createGame(202);
    s.tutorialDone = true;
    s.offlineCap = 36_000;
    s.quests = {
      day: "2026-12-28",
      easy: { id: "easy", text: "Tap 40 times", kind: "tap", target: 40, progress: 20, rewardCredits: 200, claimed: false },
      medium: { id: "medium", text: "Build or buy 3 bots", kind: "build", target: 3, progress: 2, rewardCredits: 2000, claimed: false },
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

    afterRb.rebirth = 9;
    afterRb.credits = CORE_REFORGING_CREDITS + 1000;
    const afterSr = coreReforging(afterRb);
    assert.equal(afterSr.offlineCap, 36_000);
    assert.ok(afterSr.quests, "quests should survive Core Reforging");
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

    const d1 = makeBot("md1");
    const d2 = makeBot("md2");
    s.bots = [d1, d2];
    s = queueMission(s, "md1");
    s = queueMission(s, "md2");
    s.missionQueue.push("stale_bot_id");

    s = freeStuckBots(s);
    assert.ok(!s.buildQueue.includes("stale_storage_id"), "Stale build queue ID should be pruned");
    assert.ok(!s.missionQueue.includes("stale_bot_id"), "Stale mission queue ID should be pruned");

    // Advance in two waves so queued slot #1 finishes and slot #2 drains & finishes
    s = applyOffline(s, 1800);
    s = applyOffline(s, 1800);
    assert.equal(s.buildQueue.length, 0, "Build queue should drain");
    assert.equal(s.missionQueue.length, 0, "Mission queue should drain");
    assert.equal(s.storage.length, 0, "Queued storage items should have been built");
    assert.ok(s.bots.length >= 4, "Built bots should land on floor");
  });

  it("finishes missions offline, pays out, and records notices", () => {
    let s = createGame(505);
    s.tutorialDone = true;
    const d = makeBot("m_offline_1", { output: 20 });
    s.bots = [d];
    s = startMiniGame(s, d.type, d.id, "easy");
    assert.equal(s.minigames.length, 1);
    const creditsBefore = s.credits;

    const after = applyOffline(s, 600);
    assert.equal(after.minigames.length, 0, "Mission should finish offline");
    assert.equal(after.bots[0]!.duty, "floor", "Bot should return to floor");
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
    const floorBot = s.bots[0]!;
    s = startMiniGame(s, floorBot.type, floorBot.id, "easy");
    const missionBefore = s.quests!.hard.progress;
    s = applyOffline(s, 600);
    assert.equal(s.quests!.hard.progress, missionBefore + 1, "Offline mission completion should advance mission quest");
  });
});

describe("Upgrade Pity, Shop Protection, Offline Earnings, and Away Refresh", () => {
  it("tracks upgrade pity per bot independently", () => {
    let s = createGame(707);
    s.tutorialDone = true;
    s.chips = 500;
    const d1 = makeBot("pity_1", { variant: 1 });
    const d2 = makeBot("pity_2", { variant: 1 });
    s.bots = [d1, d2];

    let sawFailure = false;
    for (let i = 0; i < 15; i += 1) {
      const beforeVar = s.bots.find((d) => d.id === "pity_1")!.variant;
      s = upgradeBot(s, "pity_1");
      const afterVar = s.bots.find((d) => d.id === "pity_1")!.variant;
      if (afterVar === beforeVar) {
        sawFailure = true;
        break;
      }
      s.bots.find((d) => d.id === "pity_1")!.variant = 1;
    }
    assert.ok(sawFailure, "Should observe at least one failed upgrade spin");
    assert.ok(botUpgradePity(s, "pity_1") >= 1, "Failed spin should increment pity for pity_1");
    assert.equal(botUpgradePity(s, "pity_2"), 0, "pity_2 should remain at 0 pity");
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
    assert.equal(second.storage.length, 1, "Duplicate buyOffer must not add another bot");
    assert.equal(second.credits, creditsAfterFirst, "Duplicate buyOffer must not charge credits again");
  });

  it("computes offline earnings at 25% rate, 6-hour cap, and 50% with AURELIA-9 companion overdrive", () => {
    const base = createGame(909);
    base.tutorialDone = true;
    base.credits = 0;
    base.bots = [makeBot("inc_1", { output: 100 })];
    const liveRate = lineRates(base);
    assert.ok(liveRate > 0);

    // 10 hours away should clamp to 6 hours (21,600 s) at 25% rate
    const after10h = applyOffline(base, 36_000);
    const expected25 = Math.floor(liveRate * 0.25 * 21_600);
    assert.ok(Math.abs(after10h.offlineEarned - expected25) <= 1, `Expected ~${expected25}, got ${after10h.offlineEarned}`);

    // With AURELIA-9 as companion, offline rate is 50%
    const aureliaDef = ICONIC_BOTS.find((x) => x.name === "AURELIA-9")!;
    assert.ok(aureliaDef, "AURELIA-9 must exist in ICONIC_BOTS");
    let withC3po = structuredClone(base);
    withC3po.bots.push(
      makeBot("iconic_aurelia", {
        name: aureliaDef.name,
        type: aureliaDef.type,
        rarity: aureliaDef.rarity,
        output: aureliaDef.output,
        cost: aureliaDef.cost,
        iconic: true,
      }),
    );
    withC3po = setCompanion(withC3po, "iconic_aurelia");
    const rateWithC3po = lineRates(withC3po);
    const afterC3po = applyOffline(withC3po, 3600);
    const expected50 = Math.floor(rateWithC3po * 0.5 * 3600);
    assert.ok(Math.abs(afterC3po.offlineEarned - expected50) <= 1, `Expected ~${expected50}, got ${afterC3po.offlineEarned}`);
  });

  it("advances shop belt after time away and clears old rebirth ping", () => {
    const s = createGame(1010);
    s.tutorialDone = true;
    s.rebirthPing = { offerId: "old_offer", name: "VOLT-CRATE", variant: 1, at: Date.now() - 60_000 };
    const beforeOffers = s.shop.offers.map((o) => o.id);

    const refreshed = refreshShopAfterAway(s, 300);
    assert.equal(refreshed.rebirthPing, undefined, "Old rebirth ping should be cleared after away refresh");
    const afterOffers = refreshed.shop.offers.map((o) => o.id);
    assert.notDeepEqual(afterOffers, beforeOffers, "Shop belt offers should advance after time away");
  });

  it("repairs duplicate bot IDs cleanly", () => {
    const s = createGame(1111);
    s.bots = [makeBot("dup"), makeBot("dup"), makeBot("ok")];
    const repaired = repairIds(s);
    const ids = repaired.bots.map((d) => d.id);
    assert.equal(new Set(ids).size, 3, "repairIds must deduplicate bot IDs");
  });
});
})();

// --- Consolidated from tests/v152.test.ts ---
(() => {
function bot(id: string, variant: Variant, extra: Partial<Bot> = {}): Bot {
  return { id, name: "KORV-10", type: "vanguard", variant, rarity: "common", condition: 100, duty: "floor", jobId: null, ...extra };
}

function game(bots: Bot[], prisms = 100): GameState {
  const s = createGame(1520, "RerollCo");
  s.bots = bots;
  s.prisms = prisms;
  s.seen = {};
  return s;
}

describe("v1.5.2 Prism rerolls", () => {
  it("rerolls only awakened non-Iconic Prism bots", () => {
    for (const v of [8, 9, 10] as Variant[]) {
      const s = game([bot("a", v)]);
      const r = rerollPrismVariant(s, "a");
      assert.ok(r.rolled && [8, 9, 10].includes(r.rolled));
      assert.equal(r.state.prisms, 93);
    }
    const blocked: Bot[] = [
      bot("x", 1),
      bot("x", 7),
      bot("x", 11),
      bot("x", 8, { prismInactive: true }),
      bot("x", 9, { prismInactive: true }),
      bot("x", 10, { prismInactive: true }),
      bot("x", 9, { iconic: true }),
      bot("x", 9, { rarity: "iconic" }),
    ];
    for (const d of blocked) {
      const s = game([d]);
      const r = rerollPrismVariant(s, "x");
      assert.equal(r.rolled, null);
      assert.equal(r.state, s);
      assert.equal(s.prisms, 100);
    }
    const away = game([bot("a", 8, { duty: "job", jobId: "exp1" })]);
    away.eventData = {
      ...away.eventData,
      expedition: {
        active: { id: "exp1", routeId: "drift_belt", botIds: ["a"], left: 100, total: 1200, startedAt: 0, startedWeekIndex: 1, boostsUsed: 0, boostCooldownLeft: 0 },
        completed: 0, discoveredBots: [], mutationsEarned: 0,
      },
    };
    assert.equal(rerollPrismVariant(away, "a").state, away);
    assert.equal(rerollPrismVariant(game([]), "missing").rolled, null);
  });

  it("costs 7, 9, 11 in sequence per bot, independently; initial awakening stays 5", () => {
    let s = game([bot("a", 8, { prismInactive: true }), bot("b", 9)], 100);
    assert.equal(PRISM_ROLL_COST, 5);
    s = rollPrismVariant(s, "a").state;
    assert.equal(s.prisms, 95);
    assert.equal(s.bots[0]!.prismRerolls ?? 0, 0);

    const costs: number[] = [];
    for (let i = 0; i < 3; i++) {
      const before = s.prisms!;
      costs.push(prismRerollCost(s.bots[0]!));
      s = rerollPrismVariant(s, "a").state;
      assert.equal(before - s.prisms!, costs[i]);
    }
    assert.deepEqual(costs, [7, 9, 11]);
    assert.equal(s.bots[0]!.prismRerolls, 3);
    assert.equal(prismRerollCost(s.bots[0]!), 13);

    assert.equal(prismRerollCost(s.bots[1]!), 7);
    const beforeB = s.prisms!;
    s = rerollPrismVariant(s, "b").state;
    assert.equal(beforeB - s.prisms!, 7);
    assert.equal(s.bots[1]!.prismRerolls, 1);
    assert.equal(s.bots[0]!.prismRerolls, 3);
  });

  it("refuses when short and never makes Prisms negative", () => {
    const s = game([bot("a", 8)], 6);
    const r = rerollPrismVariant(s, "a");
    assert.equal(r.state, s);
    assert.equal(r.rolled, null);
    assert.equal(s.prisms, 6);

    const exact = rerollPrismVariant(game([bot("a", 8)], 7), "a");
    assert.ok(exact.rolled);
    assert.equal(exact.state.prisms, 0);
    exact.state.prisms = 8;
    const next = rerollPrismVariant(exact.state, "a");
    assert.equal(next.rolled, null);
    assert.equal(next.state.prisms, 8);
    assert.equal(next.state.bots[0]!.prismRerolls, 1);

    const undef = game([bot("a", 8)]);
    delete undef.prisms;
    assert.equal(rerollPrismVariant(undef, "a").state, undef);
  });

  it("follows ~60/30/10 odds and can land on the same tier", () => {
    let s = game([bot("a", 8)], 0);
    const counts: Record<number, number> = { 8: 0, 9: 0, 10: 0 };
    let same = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      // Keep each reroll affordable; cloning grows with feedback only, which is capped.
      s.prisms = 100000;
      s.bots[0]!.prismRerolls = 0;
      const prev = s.bots[0]!.variant;
      const r = rerollPrismVariant(s, "a");
      s = r.state;
      counts[r.rolled!]! += 1;
      if (r.rolled === prev) same++;
    }
    assert.ok(Math.abs(counts[8]! / N - 0.6) < 0.05, "solar " + counts[8]);
    assert.ok(Math.abs(counts[9]! / N - 0.3) < 0.05, "nova " + counts[9]);
    assert.ok(Math.abs(counts[10]! / N - 0.1) < 0.04, "radiant " + counts[10]);
    assert.ok(same > 0);
  });

  it("records the rolled variant in seen, keeps prismRoll feedback, and preserves other traits", () => {
    let s = game([bot("a", 8, { mutated: true, expeditionMutation: "relic" })], 1000);
    s.seen = { "vanguard:KORV-10": [1, 8] };
    const rolled = new Set<number>([8]);
    for (let i = 0; i < 6; i++) {
      const prev = s.bots[0]!.variant;
      const r = rerollPrismVariant(s, "a");
      s = r.state;
      rolled.add(r.rolled!);
      assert.equal(s.prismRoll!.variant, r.rolled);
      assert.equal(s.prismRoll!.previousVariant, prev);
      assert.equal(s.prismRoll!.reroll, true);
      assert.ok(s.feedback.some((f) => f.text.includes("Rerolled")));
    }
    assert.deepEqual(s.seen["vanguard:KORV-10"]!.slice().sort((a, b) => a - b), [1, ...Array.from(rolled)].sort((a, b) => a - b));
    const idx = botIndexProgress(s.seen["vanguard:KORV-10"]);
    assert.equal(idx.hasPrism, true);
    assert.equal(idx.baseCount, 1);
    const d = s.bots[0]!;
    assert.equal(d.mutated, true);
    assert.equal(d.expeditionMutation, "relic");
    assert.deepEqual(s.eventData?.corruption?.seen ?? [], []);
    assert.equal(botBaseIncome(d), botBaseIncome({ ...d, prismRerolls: 0 }));
    assert.deepEqual(computeArenaUnitStats(d, s.upgrades), computeArenaUnitStats({ ...d, prismRerolls: 0 }, s.upgrades));
  });

  it("reroll count survives storage -> build -> floor and save hydration", () => {
    let s = game([bot("d1", 8)], 100);
    s = rerollPrismVariant(s, "d1").state;
    s = rerollPrismVariant(s, "d1").state;
    const d = s.bots[0]!;
    assert.equal(d.prismRerolls, 2);

    // There is no floor-to-storage action; place the same bot fields into storage to exercise the copy path.
    for (const offline of [false, true]) {
      const c = structuredClone(s);
      c.bots = [];
      c.builds = [];
      c.storage = [{ id: "b900", name: d.name, type: d.type, variant: d.variant, rarity: d.rarity, price: 0, boughtAt: Date.now(), prismRerolls: d.prismRerolls }];
      let h = hydrateSave(JSON.parse(JSON.stringify(c)))!;
      assert.equal(h.storage.find((x) => x.id === "b900")!.prismRerolls, 2);
      h = startBuild(h, "b900", 0);
      assert.equal(h.builds.length, 1);
      assert.equal(h.builds[0]!.prismRerolls, 2);
      h = hydrateSave(JSON.parse(JSON.stringify(h)))!;
      assert.equal(h.builds[0]!.prismRerolls, 2);
      h.builds[0]!.left = 0.001;
      if (offline) h = applyOffline(h, 3600, Date.now());
      else h = step(h, 1);
      assert.equal(h.bots.length, 1);
      assert.equal(h.bots[0]!.prismRerolls, 2);
      assert.equal(h.bots[0]!.variant, d.variant);
      assert.equal(prismRerollCost(h.bots[0]!), 11);
    }

    const floor = hydrateSave(JSON.parse(JSON.stringify(s)))!;
    assert.equal(floor.bots[0]!.prismRerolls, 2);
    const again = rerollPrismVariant(floor, floor.bots[0]!.id).state;
    assert.equal(again.bots[0]!.prismRerolls, 3);
  });

  it("loads a v1.5.1 save unchanged and normalizes invalid reroll counts", () => {
    const old = game([bot("d1", 9, { mutated: true })], 21);
    old.lastSeenVersion = "1.5.1";
    old.storage = [{ id: "b50", name: "KORV-10", type: "vanguard", variant: 10, rarity: "common", price: 0, boughtAt: Date.now() }];
    const h = hydrateSave(JSON.parse(JSON.stringify(old)))!;
    assert.ok(h);
    assert.equal(h.prisms, 21);
    assert.equal(h.bots[0]!.variant, 9);
    assert.equal(h.bots[0]!.mutated, true);
    assert.equal("prismRerolls" in h.bots[0]!, false);
    assert.equal(h.storage[0]!.variant, 10);
    assert.equal(prismRerollCost(h.bots[0]!), 7);

    const bad = JSON.parse(JSON.stringify(old));
    bad.bots[0].prismRerolls = -3;
    bad.storage[0].prismRerolls = "abc";
    const hb = hydrateSave(bad)!;
    assert.equal(hb.bots[0]!.prismRerolls, undefined);
    assert.equal(hb.storage[0]!.prismRerolls, undefined);

    const legacy = hydrateSave({ version: 5, credits: 10, shards: 0, bots: [bot("d1", 8)], storage: [] });
    assert.ok(legacy);
  });
});
})();

// --- Consolidated from tests/v154.test.ts ---
(() => {
describe("v1.5.4 Inactive Prism pricing", () => {
  it("prices Inactive Prism belt offers above the Obsidian (v7) price for the same bot across rarities", () => {
    assert.equal(INACTIVE_PRISM_PRICE_FACTOR, 1.25);
    const rarities = new Set<string>();
    for (const def of ALL_BOTS) {
      rarities.add(def.rarity);
      const obsidian = offerPriceFor(def, 7, false);
      const prism = inactivePrismOfferPrice(def);
      assert.ok(prism > obsidian, def.name + " " + prism + " > " + obsidian);
      assert.equal(prism, Math.max(obsidian + 1, Math.floor(obsidian * 1.25)));
    }
    assert.ok(rarities.size >= 5, "covers multiple rarities");
  });
});

describe("v1.5.4 Nova/Radiant multipliers", () => {
  it("keeps Solar < Nova < Radiant < Corrupted with gentler steps", () => {
    assert.equal(VARIANT_INCOME[8], 750);
    assert.equal(VARIANT_INCOME[9], 1125);
    assert.equal(VARIANT_INCOME[10], 1690);
    assert.equal(VARIANT_INCOME[11], 6500);
    assert.ok(VARIANT_INCOME[8]! < VARIANT_INCOME[9]! && VARIANT_INCOME[9]! < VARIANT_INCOME[10]! && VARIANT_INCOME[10]! < VARIANT_INCOME[11]!);
    assert.ok(VARIANT_MULTIPLIER[8]! < VARIANT_MULTIPLIER[9]! && VARIANT_MULTIPLIER[9]! < VARIANT_MULTIPLIER[10]! && VARIANT_MULTIPLIER[10]! < VARIANT_MULTIPLIER[11]!);
    assert.equal(VARIANT_MULTIPLIER[9], 39);
    assert.equal(VARIANT_MULTIPLIER[10], 58);
    const d = ALL_BOTS.find((x) => x.rarity === "common")!;
    const p = (v: number) => offerPriceFor(d, v as Variant, false);
    assert.ok(p(8) < p(9) && p(9) < p(10) && p(10) < p(11), "shop prices climb gradually");
  });
});

describe("v1.5.4 Core Reforging shards", () => {
  it("v1.5.5: refuses rebirth 8, opens at rebirth 9 paying 30, rises gradually, caps at 60", () => {
    assert.equal(coreReforgingShardsFor(9), 30);
    let prev = 0;
    const table: number[] = [];
    for (let r = 9; r <= 40; r++) {
      const v = coreReforgingShardsFor(r);
      table.push(v);
      assert.ok(v >= prev, "monotonic at " + r);
      assert.ok(v <= 60);
      prev = v;
    }
    assert.deepEqual(table.slice(0, 12), [30, 33, 36, 39, 42, 45, 48, 51, 54, 57, 60, 60]);
    const s = createGame(1540);
    s.archive = 6;
    s.credits = CORE_REFORGING_CREDITS;
    for (const r of [5, 6, 7, 8]) {
      const early = { ...s, rebirth: r };
      assert.strictEqual(coreReforging(early), early, "Core Reforging refused at rebirth " + r);
    }
    s.rebirth = 9;
    assert.equal(coreReforgingPreview(s), 30, "archive does not multiply shards");
    const prisms = s.prisms ?? 0;
    const shards = s.shards;
    const after = coreReforging(s);
    assert.notStrictEqual(after, s);
    assert.equal(after.archive, 7);
    assert.equal(after.shards, shards + 30);
    assert.equal(after.prisms, prisms + 15);

    const high = coreReforging({ ...s, rebirth: 30 });
    assert.equal(high.shards, shards + 60);
    assert.equal(high.prisms, prisms + 15);
  });
});

describe("v1.5.4 swipe sub-tabs", () => {
  const W = 390;
  const base = { startY: 400, endY: 405, width: W, subTabCount: 2, modalOpen: false };
  it("requires a start in the middle and an end near an edge", () => {
    // middle -> near left edge: next
    assert.equal(swipeSubTabDirection({ ...base, startX: 195, endX: 20 }), 1);
    // middle -> near right edge: previous
    assert.equal(swipeSubTabDirection({ ...base, startX: 195, endX: 370 }), -1);
    // starts near an edge: ignored
    assert.equal(swipeSubTabDirection({ ...base, startX: 60, endX: 380 }), 0);
    assert.equal(swipeSubTabDirection({ ...base, startX: 330, endX: 10 }), 0);
    // ends short of the edge: ignored
    assert.equal(swipeSubTabDirection({ ...base, startX: 195, endX: 60 }), 0);
    assert.equal(swipeSubTabDirection({ ...base, startX: 195, endX: 330 }), 0);
    // boundaries: 30% and 70% start allowed, 10% end allowed
    assert.equal(swipeSubTabDirection({ ...base, startX: W * 0.3, endX: W * 0.1 }), 1);
    assert.equal(swipeSubTabDirection({ ...base, startX: W * 0.7, endX: W * 0.9 }), -1);
  });

  it("ignores vertical scrolls, pages without sub-tabs, and modals", () => {
    assert.equal(swipeSubTabDirection({ ...base, startX: 195, endX: 20, endY: 700 }), 0);
    assert.equal(swipeSubTabDirection({ ...base, startX: 195, endX: 20, subTabCount: 0 }), 0);
    assert.equal(swipeSubTabDirection({ ...base, startX: 195, endX: 20, subTabCount: 1 }), 0);
    assert.equal(swipeSubTabDirection({ ...base, startX: 195, endX: 20, modalOpen: true }), 0);
    assert.equal(nextSubTabIndex(0, 2, 1), 1);
    assert.equal(nextSubTabIndex(1, 2, 1), 1);
    assert.equal(nextSubTabIndex(0, 3, -1), 0);
    assert.equal(nextSubTabIndex(2, 3, -1), 1);
  });

  it("old saves still hydrate", () => {
    const s = createGame(1541);
    const h = hydrateSave(JSON.parse(JSON.stringify(s)));
    assert.ok(h);
  });
});
})();

// --- Consolidated from tests/v160.test.ts ---
(() => {
function bot(id: string, extra: Partial<Bot> = {}): Bot {
  const def = ALL_BOTS[0]!;
  return { id, name: def.name, type: def.type, rarity: def.rarity, variant: 1, condition: 100, duty: "floor", jobId: null, ...extra };
}
function named(id: string, name: string, extra: Partial<Bot> = {}): Bot {
  const def = ALL_BOTS.find((d) => d.name === name)!;
  return { id, name, type: def.type, rarity: def.rarity, variant: 1, condition: 100, duty: "floor", jobId: null, ...extra };
}
function base(seed = 1600): GameState {
  const s = createGame(seed, "ShardCo");
  s.tutorialDone = true;
  s.shards = 10_000;
  return s;
}

describe("v1.6.0 2nd companion slot", () => {
  it("is a one-time purchase, enables slot 2, stacks bonuses, and persists", () => {
    let s = base();
    const astro = ALL_BOTS.find((d) => d.type === "navigator")!;
    s.bots = [named("c1", astro.name), named("c2", astro.name), bot("w1")];
    s = setCompanion(s, "c1");
    assert.strictEqual(setCompanion(s, "c2", 2), s, "slot 2 locked before purchase");
    const poor = { ...s, shards: COMPANION_SLOT_2_COST - 1 };
    assert.strictEqual(buyCompanionSlot2(poor), poor);
    const shards = s.shards;
    s = buyCompanionSlot2(s);
    assert.equal(s.shards, shards - COMPANION_SLOT_2_COST);
    assert.equal(s.companionSlot2, true);
    assert.strictEqual(buyCompanionSlot2(s), s, "one-time");

    const one = lineRates(s);
    s = setCompanion(s, "c2", 2);
    assert.equal(s.companion2, "c2");
    const two = lineRates(s);
    assert.ok(two > one, "second astro companion adds income");

    // Same bot cannot occupy both slots.
    s = setCompanion(s, "c1", 2);
    assert.equal(s.companion, null);
    assert.equal(s.companion2, "c1");

    const h = hydrateSave(JSON.parse(JSON.stringify(s)))!;
    assert.equal(h.companionSlot2, true);
    assert.equal(h.companion2, "c1");

    const rb = { ...s, rebirth: 0 };
    // Rebirth keeps the slot.
    const req = reforgeRequirements(rb);
    rb.bots = [...rb.bots, ...req.need.map((n, i) => named("rq" + i, n.name, { variant: n.variant as Bot["variant"] }))];
    rb.credits = req.creditNeed;
    const after = reforge(rb);
    assert.equal(after.rebirth, 1);
    assert.equal(after.companionSlot2, true);
    assert.equal(after.companion2, "c1");

    const sr = { ...s, rebirth: CORE_REFORGING_MIN_REBIRTH, credits: CORE_REFORGING_CREDITS };
    const afterSr = coreReforging(sr);
    assert.equal(afterSr.archive, (s.archive ?? 0) + 1);
    assert.equal(afterSr.companionSlot2, true);
  });

  it("old saves load without the new fields", () => {
    const raw = JSON.parse(JSON.stringify(base()));
    delete raw.companionSlot2;
    const h = hydrateSave(raw)!;
    assert.ok(h);
    assert.equal(h.companionSlot2, false);
    assert.equal(h.companion2, null);
    assert.equal(h.fusionInsurance, 0);
    assert.equal(h.rebirthSkip, false);
  });
});

describe("v1.6.0 Fusion Insurance", () => {
  it("returns the inputs, still gives the fused bot, and consumes one charge", () => {
    let s = base();
    s.credits = 1e12;
    s.bots = [bot("f1"), bot("f2"), bot("f3")];
    const noCharge = fuseBots(s, ["f1", "f2", "f3"], true);
    assert.equal(noCharge.bots.filter((d) => ["f1", "f2", "f3"].includes(d.id)).length, 0, "no charge: normal fusion consumes inputs");

    s = buyFusionInsurance(s);
    s = buyFusionInsurance(s);
    assert.equal(s.shards, 10_000 - 2 * FUSION_INSURANCE_COST);
    assert.equal(fusionInsuranceCount(s), 2);
    const builds = s.fusionBuilds.length;
    const insured = fuseBots(s, ["f1", "f2", "f3"], true);
    assert.equal(insured.bots.filter((d) => ["f1", "f2", "f3"].includes(d.id)).length, 3, "inputs returned");
    assert.equal(insured.fusionBuilds.length, builds + 1, "fused result granted");
    assert.equal(insured.fusionInsurance, 1);

    insured.fusionBuilds = [];
    const off = fuseBots(insured, ["f1", "f2", "f3"], false);
    assert.equal(off.bots.filter((d) => ["f1", "f2", "f3"].includes(d.id)).length, 0, "toggle off consumes inputs");
    assert.equal(off.fusionInsurance, 1, "toggle off keeps the charge");

    // Requirements still apply: not enough credits means no fusion and no charge spent.
    const broke = { ...insured, credits: 0 };
    const refused = fuseBots(broke, ["f1", "f2", "f3"], true);
    assert.equal(refused.fusionBuilds.length, insured.fusionBuilds.length);
    assert.equal(refused.fusionInsurance, 1);

    const h = hydrateSave(JSON.parse(JSON.stringify(insured)))!;
    assert.equal(h.fusionInsurance, 1);
  });
});

describe("v1.6.0 Rebirth Bot Skip", () => {
  function setup() {
    const s = base();
    reforgeRequirements(s);
    s.credits = reforgeRequirements(s).creditNeed;
    return s;
  }
  it("waives exactly one required bot, never credits, 1 per rebirth, consumed on rebirth", () => {
    let s = setup();
    const need = s.rebirthNeed;
    assert.ok(need.length >= 2);
    // Own all but the first two requirements.
    s.bots = need.slice(2).map((n, i) => named("n" + i, n.name, { variant: n.variant as Bot["variant"] }));
    assert.equal(reforgeRequirements(s).met, false);
    const shards = s.shards;
    s = buyRebirthSkip(s);
    assert.equal(s.shards, shards - REBIRTH_SKIP_COST);
    assert.strictEqual(buyRebirthSkip(s), s, "limit 1 per rebirth");
    let req = reforgeRequirements(s);
    assert.equal(req.skipIndex, 0, "auto-covers first missing");
    assert.equal(req.met, false, "only one bot waived");

    s = setRebirthSkipIndex(s, 1);
    req = reforgeRequirements(s);
    assert.equal(req.skipIndex, 1);
    assert.equal(req.met, false, "the other missing bot is still required");

    s.bots.push(named("n0", need[0]!.name, { variant: need[0]!.variant as Bot["variant"] }));
    assert.equal(reforgeRequirements(s).met, true);

    // Credits are never waived.
    const poor = { ...s, credits: 0 };
    assert.equal(reforgeRequirements(poor).met, false);
    assert.strictEqual(reforge(poor), poor);

    const h = hydrateSave(JSON.parse(JSON.stringify(s)))!;
    assert.equal(h.rebirthSkip, true);
    assert.equal(h.rebirthSkipIndex, 1);

    const after = reforge(s);
    assert.equal(after.rebirth, s.rebirth + 1);
    assert.equal(after.rebirthSkip, false, "consumed on rebirth");
  });
});

describe("v1.6.0 Mutation upgrade", () => {
  it("applies Shiny to an eligible bot once, refuses ineligible bots, persists", () => {
    let s = base();
    s.bots = [
      bot("m1"),
      bot("m2", { mutated: true }),
      bot("m3", { iconic: true }),
      bot("m4", { prismInactive: true }),
      bot("m5", { variant: 11 }),
    ];
    const before = botBaseIncome(s.bots[0]!);
    const shards = s.shards;
    s = buyMutationUpgrade(s, "m1");
    const m1 = s.bots.find((d) => d.id === "m1")!;
    assert.equal(m1.mutated, true);
    assert.equal(s.shards, shards - MUTATION_UPGRADE_COST);
    assert.equal(botBaseIncome(m1), before * 2);
    assert.strictEqual(buyMutationUpgrade(s, "m1"), s, "already shiny");
    assert.ok(mutationUpgradeBlocker(s, "m3"));
    assert.strictEqual(buyMutationUpgrade(s, "m3"), s);
    assert.strictEqual(buyMutationUpgrade(s, "m4"), s);
    assert.equal(mutationUpgradeBlocker(s, "m5"), null, "Corrupted qualifies");
    s = buyMutationUpgrade(s, "m5");
    assert.equal(s.bots.find((d) => d.id === "m5")!.mutated, true);
    const poor = { ...s, shards: 0, bots: s.bots.map((d) => ({ ...d })) };
    assert.strictEqual(buyMutationUpgrade(poor, "m1"), poor);
    const h = hydrateSave(JSON.parse(JSON.stringify(s)))!;
    assert.equal(h.bots.find((d) => d.id === "m1")!.mutated, true);
  });
});
})();
