import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hydrateSave, decodeSaveInput, encodeSaveCode, SAVE_CODE_PREFIX } from "../src/game/store.ts";
import { LEGACY_SAVE_CODE_PREFIX } from "../src/game/legacyMigration.ts";
import { botIndexProgress, corruptionIndexProgress, hasIconicOverdrive } from "../src/game/sim.ts";

function encodeLegacyDt1(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
  return LEGACY_SAVE_CODE_PREFIX + btoa(bin);
}

describe("v1.7.0 Tavren Forge legacy save migration", () => {
  it("migrates a realistic v1.0.77 save with identical progress under new names", () => {
    const v1077 = {
      version: 5,
      company: "Droid Tycoon",
      seed: 1077,
      rng: 42,
      serial: 50,
      credits: 485_000,
      shards: 120,
      chips: 35,
      rebirth: 3,
      archive: 0,
      maxDroids: 16,
      droids: [
        { id: "d1", name: "B1 Battle", type: "battle", variant: 4, rarity: "common", condition: 100, duty: "floor", jobId: null },
        { id: "d2", name: "R2-D2", type: "astro", variant: 1, rarity: "iconic", condition: 100, duty: "floor", jobId: null, iconic: true, boost: "double_job_rewards" },
        { id: "d3", name: "Gonk", type: "building", variant: 3, rarity: "common", condition: 100, duty: "floor", jobId: null, mutated: true },
      ],
      storage: [
        { id: "s1", name: "Imperial Probe", type: "battle", variant: 2, rarity: "common", price: 500, boughtAt: 1000 },
      ],
      builds: [
        { type: "astro", variant: 2, rarity: "common", name: "R5", left: 120, total: 300, section: "astro" },
      ],
      fusionBuilds: [],
      seen: {
        "battle:B1 Battle": [1, 2, 3, 4],
        "astro:R2-D2": [1],
        "building:Gonk": [1, 3],
      },
      ownedIconics: ["R2-D2"],
      unlockedRecipes: ["BTL-R"],
      companion: "d2",
      upgradePityById: { d1: 6, d3: 2 },
      rebirthNeed: [
        { name: "B1 Battle", variant: 5 },
        { name: "C-3PO", variant: 1 },
      ],
      stats: {
        lifetimeCredits: 900_000,
        periodIncome: 500,
        superIncome: [],
        rebirths: 3,
        fusions: 4,
        missions: 12,
        droidsBought: 25,
        droidsBuilt: 22,
        droidsSold: 5,
        droidsScrapped: 2,
      },
      lastWall: Date.now() - 1000,
    };

    const h = hydrateSave(v1077);
    assert.ok(h, "v1.0.77 save must hydrate");
    assert.equal(h.credits, 485_000);
    assert.equal(h.shards, 120);
    assert.equal(h.rebirth, 3);
    assert.equal(h.maxBots, 16);
    assert.equal(h.bots.length, 3);
    assert.equal(h.bots[0]!.name, "KORV-10");
    assert.equal(h.bots[0]!.type, "vanguard");
    assert.equal(h.bots[1]!.name, "ORRIN-STAR");
    assert.equal(h.bots[1]!.type, "navigator");
    assert.equal(h.bots[2]!.name, "VOLT-CRATE");
    assert.equal(h.bots[2]!.mutated, true);
    assert.equal(h.storage[0]!.name, "LANTERN-04");
    assert.equal(h.storage[0]!.type, "vanguard");
    assert.equal(h.builds[0]!.name, "LUMEN-05");
    assert.equal(h.builds[0]!.type, "navigator");
    assert.equal(h.builds[0]!.section, "navigator");
    assert.deepEqual(h.seen["vanguard:KORV-10"], [1, 2, 3, 4]);
    assert.equal(botIndexProgress(h.seen["vanguard:KORV-10"]).count, 4);
    assert.deepEqual(h.ownedIconics, ["ORRIN-STAR"]);
    assert.deepEqual(h.unlockedRecipes, ["STEEL-HOST"]);
    assert.equal(h.companion, "d2");
    assert.equal(hasIconicOverdrive(h, "ORRIN-STAR"), true);
    assert.equal(h.upgradePityById?.d1, 6);
    assert.equal(h.upgradePityById?.d3, 2);
    assert.equal(h.rebirthNeed[0]!.name, "KORV-10");
    assert.equal(h.rebirthNeed[1]!.name, "AURELIA-9");
    assert.equal(h.stats?.botsBought, 25);
    assert.equal(h.stats?.botsBuilt, 22);
    assert.equal(h.stats?.botsSold, 5);
    assert.equal(h.stats?.botsScrapped, 2);

    // Legacy DT1: save code import still works, and new exports use TF1:
    const dt1Code = encodeLegacyDt1(v1077);
    assert.ok(dt1Code.startsWith("DT1:"));
    const decoded = decodeSaveInput(dt1Code);
    assert.ok(decoded);
    assert.equal(decoded.bots[0]!.name, "KORV-10");
    const tf1Code = encodeSaveCode(decoded);
    assert.ok(tf1Code.startsWith(SAVE_CODE_PREFIX));
    assert.equal(SAVE_CODE_PREFIX, "TF1:");
  });

  it("migrates a realistic v1.5.1 save (Corruption Index, claimed tiers, Expedition, Arena squad)", () => {
    const v151 = {
      version: 5,
      company: "Old Factory",
      seed: 1510,
      rng: 99,
      serial: 200,
      credits: 2_500_000,
      shards: 340,
      prisms: 18,
      rebirth: 6,
      archive: 1,
      maxDroids: 22,
      droids: [
        { id: "d10", name: "B1 Battle", type: "battle", variant: 11, rarity: "common", condition: 100, duty: "floor", jobId: null },
        { id: "d11", name: "ROVER-K2", type: "astro", variant: 8, rarity: "rare", condition: 100, duty: "job", jobId: "exp1", expeditionMutation: "relic" },
        { id: "d12", name: "BB-8", type: "building", variant: 1, rarity: "iconic", condition: 100, duty: "floor", jobId: null, iconic: true },
      ],
      storage: [],
      builds: [],
      fusionBuilds: [],
      seen: { "astro:ROVER-K2": [1, 8] },
      ownedIconics: ["BB-8"],
      companion: "d12",
      missionNotices: [{ id: "n1", success: true, text: "Won", at: 1000, droidId: "d10" }],
      eventData: {
        corruption: {
          seen: ["B1 Battle", "Gonk", "VOID-WEAVER"],
          claimedEntries: ["B1 Battle"],
          claimedMilestones: [],
          claimedIndexTiers: ["ci_25"],
          indexTiersMigrated: true,
          pulls: 14,
        },
        expedition: {
          active: {
            id: "exp1",
            routeId: "outer_rim",
            droidIds: ["d11"],
            left: 300,
            total: 1200,
            boostsUsed: 1,
            boostCooldown: 0,
            startedWeekIndex: 51,
          },
          completed: 4,
          discoveredDroids: ["ROVER-K2", "HORIZON-X"],
          mutationsEarned: 2,
          lastResult: {
            routeId: "outer_rim",
            shards: 10,
            prisms: 1,
            mutatedDroidName: "B1 Battle",
            droppedDroidName: "ROVER-K2",
            at: 500,
          },
        },
        arena: {
          weekIndex: 51,
          clearedBossIds: ["boss_1"],
          claimedBossIds: ["boss_1"],
          attempts: 2,
          regenLeft: 0,
          totalWins: 5,
          highestBossCleared: 1,
          activeBattle: {
            bossId: "boss_2",
            bossName: "IRON-MAW",
            bossHp: 200,
            bossMaxHp: 400,
            bossAtk: 30,
            bossDef: 10,
            bossSpd: 10,
            bossStaggered: false,
            bossTurnCount: 1,
            squad: [
              { id: "d10", name: "B1 Battle", rarity: "common", variant: 11, hp: 90, maxHp: 120, atk: 30, def: 10, spd: 12, guarding: false, specialCd: 0 },
            ],
            activeSquadIndex: 0,
            round: 2,
            rngState: 77,
            status: "ongoing",
            rewardClaimed: false,
            log: [],
          },
        },
      },
      lastWall: Date.now() - 1000,
    };

    const h = hydrateSave(v151);
    assert.ok(h, "v1.5.1 save must hydrate");
    assert.equal(h.bots[0]!.name, "KORV-10");
    assert.equal(h.bots[1]!.name, "ROVER-M7");
    assert.equal(h.bots[2]!.name, "KIVO-ORBIT");
    assert.equal(h.missionNotices?.[0]?.botId, "d10");
    assert.deepEqual(h.eventData?.corruption?.seen, ["KORV-10", "VOLT-CRATE", "VOID-WEAVER"]);
    assert.deepEqual(h.eventData?.corruption?.claimedEntries, ["KORV-10"]);
    assert.deepEqual(h.eventData?.corruption?.claimedIndexTiers, ["ci_25"]);
    assert.equal(corruptionIndexProgress(h), 3);
    assert.equal(h.eventData?.expedition?.active?.routeId, "drift_belt");
    assert.deepEqual(h.eventData?.expedition?.active?.botIds, ["d11"]);
    assert.deepEqual(h.eventData?.expedition?.discoveredBots, ["ROVER-M7", "HORIZON-X"]);
    assert.equal(h.eventData?.expedition?.lastResult?.routeId, "drift_belt");
    assert.equal(h.eventData?.expedition?.lastResult?.mutatedBotName, "KORV-10");
    assert.equal(h.eventData?.expedition?.lastResult?.droppedBotName, "ROVER-M7");
    assert.equal(h.eventData?.arena?.totalWins, 5);
    assert.equal(h.eventData?.arena?.highestBossCleared, 1);
    // Active battle squad unit name migrated (if still in arena week) or preserved safely
    if (h.eventData?.arena?.activeBattle) {
      assert.equal(h.eventData.arena.activeBattle.squad[0]!.name, "KORV-10");
    }
  });

  it("migrates a realistic v1.6.0 save (companion2, fusionInsurance, rebirthSkip, prismRerolls) idempotently", () => {
    const v160 = {
      version: 5,
      company: "ShardCo",
      seed: 1600,
      rng: 123,
      serial: 300,
      credits: 12_000_000,
      shards: 450,
      prisms: 40,
      rebirth: 9,
      archive: 2,
      maxDroids: 28,
      droids: [
        { id: "c1", name: "C-3PO", type: "astro", variant: 1, rarity: "iconic", condition: 100, duty: "floor", jobId: null, iconic: true },
        { id: "c2", name: "Chopper", type: "astro", variant: 1, rarity: "iconic", condition: 100, duty: "floor", jobId: null, iconic: true },
        { id: "p1", name: "B2 Super", type: "battle", variant: 9, rarity: "rare", condition: 100, duty: "floor", jobId: null, prismRerolls: 3, mutated: true },
      ],
      storage: [],
      builds: [],
      fusionBuilds: [],
      seen: { "battle:B2 Super": [1, 8, 9], "astro:C-3PO": [1], "astro:Chopper": [1] },
      ownedIconics: ["C-3PO", "Chopper"],
      companion: "c1",
      companionSlot2: true,
      companion2: "c2",
      fusionInsurance: 3,
      rebirthSkip: true,
      rebirthSkipIndex: 1,
      rebirthNeed: [
        { name: "B2 Super", variant: 4 },
        { name: "IG", variant: 2 },
      ],
      lastWall: Date.now() - 1000,
    };

    const h1 = hydrateSave(v160);
    assert.ok(h1, "v1.6.0 save must hydrate");
    assert.equal(h1.companionSlot2, true);
    assert.equal(h1.companion, "c1");
    assert.equal(h1.companion2, "c2");
    assert.equal(hasIconicOverdrive(h1, "AURELIA-9"), true);
    assert.equal(hasIconicOverdrive(h1, "RUST-SPARK"), true);
    assert.equal(h1.fusionInsurance, 3);
    assert.equal(h1.rebirthSkip, true);
    assert.equal(h1.rebirthSkipIndex, 1);
    assert.equal(h1.bots[2]!.name, "THORN-60");
    assert.equal(h1.bots[2]!.prismRerolls, 3);
    assert.equal(h1.bots[2]!.mutated, true);
    assert.equal(h1.rebirthNeed[0]!.name, "THORN-60");
    assert.equal(h1.rebirthNeed[1]!.name, "RAVEN-K9");

    // Repeated migration is idempotent
    const h2 = hydrateSave(JSON.parse(JSON.stringify(h1)));
    assert.ok(h2);
    assert.deepEqual(h2.bots, h1.bots);
    assert.deepEqual(h2.seen, h1.seen);
    assert.equal(h2.companion2, "c2");
    assert.equal(h2.fusionInsurance, 3);
    assert.equal(h2.rebirthSkip, true);
  });
});
