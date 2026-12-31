import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  INACTIVE_PRISM_PRICE_FACTOR,
  createGame,
  inactivePrismOfferPrice,
  offerPriceFor,
  coreReforging,
  coreReforgingPreview,
  coreReforgingShardsFor,
  CORE_REFORGING_CREDITS,
} from "../src/game/sim.ts";
import { ALL_BOTS, VARIANT_INCOME, VARIANT_MULTIPLIER } from "../src/game/catalog.ts";
import { hydrateSave } from "../src/game/store.ts";
import { nextSubTabIndex, swipeSubTabDirection } from "../src/game/swipe.ts";
import type { Variant } from "../src/game/types.ts";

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
