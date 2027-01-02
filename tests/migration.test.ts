import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { hydrateSave, decodeSaveInput, encodeSaveCode, SAVE_CODE_PREFIX } from "../src/game/store.ts";
import { LEGACY_SAVE_CODE_PREFIX, migrateLegacySaveData } from "../src/game/legacyMigration.ts";
import {
  botIndexProgress,
  corruptionIndexProgress,
  hasIconicOverdrive,
  assignJob,
  botEffectiveBaseIncome,
  getQualifyingArenaBots,
  isRebirthNeeded,
  lineRates,
} from "../src/game/sim.ts";
import { type GameState } from "../src/game/types.ts";
import {
  ALL_BOTS,
  BOT_ROLE_SECTIONS,
  CORRUPTION_INDEX_BOTS,
  ICONIC_BOTS,
  TYPES,
} from "../src/game/catalog.ts";

// --- Consolidated from tests/v170.test.ts ---
(() => {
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
})();

// --- Consolidated from tests/v171.test.ts ---
(() => {
const code = fs.readFileSync(
  new URL("./fixtures/legacy-player-save-code.txt", import.meta.url),
  "utf8",
);
const body = code.slice(LEGACY_SAVE_CODE_PREFIX.length);
const original = JSON.parse(Buffer.from(body, "base64").toString("utf8"));

const expectedUnits = [
  ["d66", "NIR-LENS", "vanguard"],
  ["d155", "LUMEN-05", "navigator"],
  ["d168", "IRON-RATTLE", "vanguard"],
  ["d213", "LANTERN-04", "vanguard"],
  ["d293", "LUMEN-05", "navigator"],
  ["d354", "SKIFF-3", "vanguard"],
  ["d436", "LUMEN-09", "navigator"],
  ["d476", "STRIDE-ORB", "navigator"],
  ["d477", "TREAD-6", "navigator"],
  ["d479", "LUMEN-06", "navigator"],
  ["d508", "VECTOR-6", "vanguard"],
  ["d545", "HOPPER-6", "building"],
  ["d615", "SLAB-5", "building"],
  ["d750", "ANVIL-58", "building"],
];

function assertProgress(game: GameState | null): asserts game is GameState {
  assert.ok(game, "save code must import");
  assert.ok(Math.abs(game.credits - 27511614579.215256) < 1);
  assert.equal(game.rebirth, 7);
  assert.equal(game.shards, 57);
  assert.equal(game.prisms, 10);
  assert.equal(game.bots.length, 14);
  assert.equal(game.companion, "d168");
  assert.equal(game.bots.find((bot) => bot.id === game.companion)?.name, "IRON-RATTLE");
}

describe("v1.7.1 save code import", () => {
  it("imports the player's legacy save with identical progress under the new names", () => {
    const game = decodeSaveInput(code);
    assertProgress(game);
    assert.deepEqual(
      game.bots.map((bot) => [bot.id, bot.name, bot.type]),
      expectedUnits,
    );
    assert.deepEqual(
      game.bots.map((bot) => [bot.variant, bot.rarity, bot.prismInactive]),
      original.droids.map((bot: any) => [bot.variant, bot.rarity, bot.prismInactive]),
    );
    assert.equal(game.chips, 411);
    assert.equal(game.maxBots, 24);
    assert.deepEqual(game.ownedIconics, ["IRON-RATTLE"]);
    assert.deepEqual(game.seen["vanguard:IRON-RATTLE"], [1]);
    assert.equal(Object.keys(game.seen).length, Object.keys(original.seen).length);
    assert.equal("droids" in game, false);
    assert.deepEqual(
      game.rebirthNeed.slice(0, 1).map((need) => [need.name, need.variant]),
      [["ANVIL-58", 3]],
    );
    assert.ok(game.missionNotices.some((notice) => notice.text.includes("·")));
    const companion = game.bots.find((bot) => bot.id === "d168");
    assert.equal(companion?.name, "IRON-RATTLE");
    assert.equal(companion?.iconic, true);
  });

  it("round-trips the migrated save as a TF1: code", () => {
    const game = decodeSaveInput(code);
    assertProgress(game);
    const converted = encodeSaveCode(game);
    assert.ok(converted.startsWith(SAVE_CODE_PREFIX));
    const again = decodeSaveInput(converted);
    assertProgress(again);
    assert.deepEqual(
      again.bots.map((bot) => [bot.id, bot.name, bot.type]),
      expectedUnits,
    );
  });

  for (const prefix of [LEGACY_SAVE_CODE_PREFIX, SAVE_CODE_PREFIX]) {
    const source = () =>
      prefix === LEGACY_SAVE_CODE_PREFIX ? code : encodeSaveCode(decodeSaveInput(code)!);

    it("accepts pasted-text variations of " + prefix + " codes", () => {
      const clean = source();
      const payload = clean.slice(prefix.length);
      const variations: Record<string, string> = {
        lowercase: prefix.toLowerCase() + payload,
        mixedCase: prefix[0]!.toLowerCase() + prefix.slice(1) + payload,
        straightQuotes: JSON.stringify(clean),
        singleQuotes: "'" + clean + "'",
        smartQuotes: "“" + clean + "”",
        smartSingleQuotes: "‘" + clean + "’",
        codeFence: "\x60\x60\x60\n" + clean + "\n\x60\x60\x60",
        zeroWidthPrefix: "\uFEFF\u200B" + clean,
        invisibleInside:
          clean.slice(0, 1) +
          "\u200B" +
          clean.slice(1, 100) +
          "\u200C\u200D\u2060\u00AD" +
          clean.slice(100),
        lineBreaks: clean.replace(/(.{76})/g, "$1\r\n"),
        strayCharacters: "!" + prefix + payload.slice(0, 200) + "…*" + payload.slice(200) + ".",
        missingPadding: clean.replace(/=+$/, ""),
        escapedNewlines: prefix + payload.slice(0, 100) + "\\n" + payload.slice(100),
        percentEncoded: encodeURIComponent(clean),
        spaceBeforeColon: prefix.slice(0, -1) + " : " + payload,
      };
      for (const [name, value] of Object.entries(variations)) {
        const game = decodeSaveInput(value);
        assert.ok(game, name + " must import");
        assertProgress(game);
      }
    });

    it("accepts URL-safe base64 and restores missing padding for " + prefix + " codes", () => {
      let seenUrlCharacters = false;
      for (const suffix of ["", "a", "ab"]) {
        const data = { ...original, company: suffix + "Workshop ??? >>> ~~~ ???" };
        const standard = Buffer.from(JSON.stringify(data), "utf8").toString("base64");
        const urlSafe = standard.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        if (/[-_]/.test(urlSafe)) seenUrlCharacters = true;
        for (const value of [standard, urlSafe]) {
          const game = decodeSaveInput(prefix.toLowerCase() + value);
          assertProgress(game);
          assert.equal(game.company, data.company);
        }
      }
      assert.ok(seenUrlCharacters, "test data must exercise URL-safe characters");
    });
  }

  it("still imports raw JSON and rejects invalid or truncated saves", () => {
    const raw = JSON.stringify(original);
    assertProgress(decodeSaveInput(raw));
    assertProgress(decodeSaveInput("\uFEFF" + raw));
    const withQuotes = { ...original, company: 'My "quoted" workshop!' };
    assert.equal(decodeSaveInput(JSON.stringify(withQuotes))?.company, withQuotes.company);

    const invalid = [
      "",
      "   ",
      "\u200B",
      "DT1:",
      'tf1:""',
      "TF1:!!!not-base64!!!",
      "XX1:" + body,
      code.slice(0, 10000),
      code.slice(0, -100),
      "tf1:" + Buffer.from('{"hello":"world"}').toString("base64"),
      "tf1:" + Buffer.from([0xff, 0xfe, 0xfd]).toString("base64"),
      '{"hello":"world"}',
    ];
    for (const value of invalid) assert.equal(decodeSaveInput(value), null, value.slice(0, 30));
    assert.ok(hydrateSave(original));
  });
});
})();

// --- Consolidated from tests/v173.test.ts ---
(() => {
const fixture = (name: string) => {
  const code = fs.readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8");
  const raw = JSON.parse(Buffer.from(code.slice(4), "base64").toString("utf8"));
  return { code, raw };
};
const player = fixture("legacy-player-save-code.txt");
const v160 = fixture("legacy-v1.6.0-save-code.txt");

const expected = [
  { id: "d66", name: "NIR-LENS", type: "vanguard" },
  { id: "d155", name: "LUMEN-05", type: "navigator" },
  { id: "d168", name: "IRON-RATTLE", type: "vanguard" },
  { id: "d213", name: "LANTERN-04", type: "vanguard" },
  { id: "d293", name: "LUMEN-05", type: "navigator" },
  { id: "d354", name: "SKIFF-3", type: "vanguard" },
  { id: "d436", name: "LUMEN-09", type: "navigator" },
  { id: "d476", name: "STRIDE-ORB", type: "navigator" },
  { id: "d477", name: "TREAD-6", type: "navigator" },
  { id: "d479", name: "LUMEN-06", type: "navigator" },
  { id: "d508", name: "VECTOR-6", type: "vanguard" },
  { id: "d545", name: "HOPPER-6", type: "building" },
  { id: "d615", name: "SLAB-5", type: "building" },
  { id: "d750", name: "ANVIL-58", type: "building" },
];
const vanguardIds = ["d66", "d168", "d213", "d354", "d508"];

function verify(game: GameState | null, raw: any): asserts game is GameState {
  assert.ok(game, "legacy save must import");
  assert.equal(game.bots.length, 14);
  assert.deepEqual(
    game.bots.map(({ id, name, type }) => ({ id, name, type })),
    expected,
  );
  assert.deepEqual(
    game.bots.map((bot, i) => ({ ...bot, name: raw.droids[i].name, type: raw.droids[i].type })),
    raw.droids,
    "all variants, flags, and Prism rerolls must be preserved",
  );
  const legacyBattle = raw.droids.filter((d: any) => d.type === "battle").map((d: any) => d.id);
  assert.deepEqual(legacyBattle, vanguardIds);
  assert.deepEqual(
    game.bots.filter((b) => b.type === "vanguard").map((b) => b.id),
    vanguardIds,
  );

  assert.deepEqual(
    BOT_ROLE_SECTIONS.map((s) => [s.title, s.type]),
    [
      ["Vanguard", "vanguard"],
      ["Navigator", "navigator"],
      ["Builder", "building"],
    ],
  );
  const shown = BOT_ROLE_SECTIONS.flatMap((section) =>
    game.bots.filter((bot) => bot.type === section.type).map((bot) => bot.id),
  );
  assert.deepEqual(
    shown.sort(),
    expected.map((b) => b.id).sort(),
    "Bots tab sections must show every bot",
  );

  assert.equal(game.companion, "d168");
  const companion = game.bots.find((b) => b.id === game.companion);
  assert.equal(companion?.name, "IRON-RATTLE");
  assert.equal(companion?.iconic, true);
}

for (const [label, data] of [
  ["player save", player],
  ["v1.6.0 save", v160],
] as const) {
  describe("v1.7.3 roles after importing " + label, () => {
    it("keeps all 14 bots and places every role in its Bots tab section", () => {
      const game = decodeSaveInput(data.code);
      verify(game, data.raw);
      verify(hydrateSave(structuredClone(data.raw)), data.raw);
      verify(decodeSaveInput(encodeSaveCode(game)), data.raw);
      verify(hydrateSave(JSON.parse(JSON.stringify(game))), data.raw);
    });

    it("keeps migrated roles working in income, Arena, jobs, Index, and rebirth", () => {
      const game = decodeSaveInput(data.code);
      verify(game, data.raw);
      assert.deepEqual(
        getQualifyingArenaBots(game).map((b) => b.id),
        vanguardIds,
      );
      assert.ok(lineRates(game) > 0);
      for (const bot of game.bots) {
        assert.ok(TYPES[bot.type], bot.name);
        const def = [...ALL_BOTS, ...ICONIC_BOTS].find(
          (d) => d.name === bot.name && d.type === bot.type,
        );
        assert.ok(def, bot.name + " must match its catalog role");
        assert.ok(botEffectiveBaseIncome(game, bot) > 0, bot.name + " must earn income");
      }
      for (const [id, title] of [
        ["d66", "Patrol"],
        ["d155", "Navigate"],
        ["d545", "Construct"],
      ] as const) {
        const jobs = structuredClone(game);
        jobs.jobs = [];
        assert.equal(assignJob(jobs, id).jobs[0]?.title, title);
      }

      assert.equal(Object.keys(game.seen).length, Object.keys(data.raw.seen).length);
      assert.ok(
        Object.keys(game.seen).every((key) =>
          Boolean(TYPES[key.split(":")[0] as keyof typeof TYPES]),
        ),
      );
      assert.deepEqual(game.seen["vanguard:NIR-LENS"], [4, 5, 3, 1, 9, 8, 10]);
      assert.deepEqual(game.seen["navigator:LUMEN-05"], data.raw.seen["astro:R5"]);
      assert.deepEqual(game.seen["building:ANVIL-58"], data.raw.seen["building:EG-58"]);

      assert.deepEqual(game.rebirthNeed, [
        { name: "ANVIL-58", variant: 3 },
        { name: "TRAIL-STRIDER", variant: 3 },
        { name: "SKIFF-3", variant: 3 },
      ]);
      assert.ok(isRebirthNeeded(game, "SKIFF-3", 4));
      assert.equal(
        game.eventData?.corruption?.seen.length,
        data.raw.eventData.corruption.seen.length,
      );
      for (const name of ["NIR-LENS", "SKIFF-3", "LUMEN-05", "HOPPER-6"]) {
        assert.ok(game.eventData?.corruption?.seen.includes(name));
        assert.ok(game.eventData?.corruption?.claimedEntries.includes(name));
        assert.ok(CORRUPTION_INDEX_BOTS.some((b) => b.name === name));
      }
      assert.deepEqual(
        game.shop.offers.map((o) => [o.id, o.name, o.type, o.variant, o.price]),
        [
          ["o874", "HOPPER-6", "building", 1, 33500],
          ["o875", "SKITTER-1", "building", 4, 7500],
          ["o876", "TWIN-SPARK", "navigator", 1, 40000],
          ["o877", "SKIFF-3", "vanguard", 5, 1300000],
          ["o878", "LANTERN-04", "vanguard", 2, 850],
          ["o879", "LUMEN-03", "navigator", 1, 500],
          ["o880", "LUMEN-05", "navigator", 2, 1600],
          ["o881", "THORN-60", "vanguard", 1, 343750000],
          ["o882", "THORN-40", "vanguard", 1, 315000000],
          ["o883", "NIR-LENS", "vanguard", 1, 380],
          ["o884", "LUMEN-03", "navigator", 1, 500],
        ],
      );
    });
  });
}

describe("v1.7.3 additional v1.6.0 collections", () => {
  it("migrates storage, builds, Iconic offers, missions, and active Arena units", () => {
    assert.equal(v160.raw.lastSeenVersion, "1.6.0");
    const game = decodeSaveInput(v160.code);
    verify(game, v160.raw);
    assert.equal(game.companion2, "d155");
    assert.equal(game.fusionInsurance, 2);
    assert.deepEqual(
      game.storage.map((b) => [b.name, b.type, b.variant]),
      [
        ["THORN-40", "vanguard", 9],
        ["LUMEN-05", "navigator", 2],
        ["ANVIL-58", "building", 3],
      ],
    );
    assert.equal(game.storage[0]!.prismInactive, true);
    assert.equal(game.storage[0]!.prismRerolls, 2);
    assert.deepEqual(
      game.builds.map((b) => [b.name, b.type, b.section]),
      [
        ["VECTOR-6", "vanguard", "vanguard"],
        ["LUMEN-03", "navigator", "navigator"],
        ["VOLT-CRATE", "building", "building"],
      ],
    );
    assert.deepEqual(
      game.fusionBuilds.map((b) => [b.name, b.type]),
      [["STEEL-HOST", "vanguard"]],
    );
    assert.equal(game.shop.iconic?.name, "IRON-RATTLE");
    assert.equal(game.shop.iconic?.type, "vanguard");

    // Check the migration itself so the weekly Arena reset cannot affect this assertion.
    const direct = structuredClone(v160.raw);
    direct.minigames = ["battle", "astro", "building"].map((role, i) => ({ id: "m" + i, role }));
    migrateLegacySaveData(direct);
    assert.deepEqual(
      direct.minigames.map((m: any) => m.role),
      ["vanguard", "navigator", "building"],
    );
    const arena = direct.eventData.arena.activeBattle.squad;
    assert.equal(arena.length, 3);
    assert.deepEqual(
      arena,
      v160.raw.eventData.arena.activeBattle.squad.map((u: any) => ({
        ...u,
        name: expected.find((b) => b.id === u.id)!.name,
      })),
    );
    const twice = structuredClone(direct);
    migrateLegacySaveData(twice);
    assert.deepEqual(twice, direct);
  });

  it("renders the shared role sections on the Bots tab", () => {
    const ui = fs.readFileSync(
      new URL("../src/components/game/tabs/Bots.tsx", import.meta.url),
      "utf8",
    );
    assert.ok(ui.includes("const sections = BOT_ROLE_SECTIONS.filter("));
    assert.ok(!/role (!==|===) "(battle|astro)"/.test(ui));
  });
});
})();
