import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  decodeSaveInput,
  encodeSaveCode,
  hydrateSave,
  SAVE_CODE_PREFIX,
} from "../src/game/store.ts";
import type { GameState } from "../src/game/types.ts";
import { LEGACY_SAVE_CODE_PREFIX } from "../src/game/legacyMigration.ts";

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
