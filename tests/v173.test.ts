import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { decodeSaveInput, encodeSaveCode, hydrateSave } from "../src/game/store.ts";
import { migrateLegacySaveData } from "../src/game/legacyMigration.ts";
import {
  ALL_BOTS,
  BOT_ROLE_SECTIONS,
  CORRUPTION_INDEX_BOTS,
  ICONIC_BOTS,
  TYPES,
} from "../src/game/catalog.ts";
import {
  assignJob,
  botEffectiveBaseIncome,
  getQualifyingArenaBots,
  isRebirthNeeded,
  lineRates,
} from "../src/game/sim.ts";
import type { GameState } from "../src/game/types.ts";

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
      new URL("../src/components/game/GameApp.tsx", import.meta.url),
      "utf8",
    );
    assert.ok(ui.includes("const sections = BOT_ROLE_SECTIONS.filter("));
    assert.ok(!/role (!==|===) "(battle|astro)"/.test(ui));
  });
});
