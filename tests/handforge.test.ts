import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  applyOffline,
  botBaseIncome,
  createGame,
  startBuild,
  step,
} from "../src/game/sim.ts";

import {
  CHARGE_CELL_COST,
  QUALITY_INCOME_MULT,
  buyChargeCell,
  normalizeHandForge,
  scoreHandForge,
} from "../src/game/handForge.ts";

describe("v1.8.0 Hand-Forging (Build Start, Charges & Quality)", () => {
  it("charges regenerate 1 per 30 minutes including offline, and Charge Cell expands up to 5", () => {
    const t0 = 1_800_000_000_000;
    let s = createGame(55);
    normalizeHandForge(s, t0);
    s.handForge!.charges = 0;
    s.handForge!.lastRegenAt = t0;

    // 29 minutes -> still 0
    normalizeHandForge(s, t0 + 29 * 60 * 1000);
    assert.equal(s.handForge!.charges, 0);

    // 60 minutes offline -> +2 charges
    s = applyOffline(s, 60 * 60, t0 + 60 * 60 * 1000);
    assert.equal(s.handForge!.charges, 2);

    // 180 minutes -> capped at 3
    normalizeHandForge(s, t0 + 180 * 60 * 1000);
    assert.equal(s.handForge!.charges, 3);

    // Charge Cell upgrades maxCharges up to 5
    s.shards = 100;
    s = buyChargeCell(s, t0 + 180 * 60 * 1000);
    assert.equal(s.handForge!.maxCharges, 4);
    assert.equal(s.shards, 100 - CHARGE_CELL_COST);
    s = buyChargeCell(s, t0 + 180 * 60 * 1000);
    assert.equal(s.handForge!.maxCharges, 5);
    const maxed = buyChargeCell(s, t0 + 180 * 60 * 1000);
    assert.equal(maxed.handForge!.maxCharges, 5);
  });

  it("Hand-Forging locks quality at build START, consumes 1 charge, and boosts income (+5% Fine / +10% Masterwork)", () => {
    assert.equal(scoreHandForge(["loose", "loose", "good"]).quality, 0);
    assert.equal(scoreHandForge(["good", "good", "good"]).quality, 1);
    assert.equal(scoreHandForge(["perfect", "perfect", "perfect"]).quality, 2);

    const t0 = 1_800_000_000_000;
    let s = createGame(88);
    normalizeHandForge(s, t0);
    s.upgrades.slots = 3;
    s.storage = [
      { id: "st1", type: "vanguard", variant: 1, rarity: "common", price: 100, name: "KORV-10", boughtAt: t0 },
      { id: "st2", type: "vanguard", variant: 1, rarity: "common", price: 100, name: "KORV-10", boughtAt: t0 },
      { id: "st3", type: "vanguard", variant: 1, rarity: "common", price: 100, name: "KORV-10", boughtAt: t0 },
    ];

    // Start 1 Auto build, 1 Fine Hand-Forge, 1 Masterwork Hand-Forge
    s = startBuild(s, "st1", 0);
    assert.equal(s.handForge!.charges, 3); // Auto uses 0 charges
    assert.equal(s.builds[0]!.quality, undefined);

    s = startBuild(s, "st2", 0, { quality: 1, nowMs: t0 });
    assert.equal(s.handForge!.charges, 2);
    assert.equal(s.builds[1]!.quality, 1);
    assert.equal(s.builds[1]!.handForged, true);

    s = startBuild(s, "st3", 0, { quality: 2, nowMs: t0 });
    assert.equal(s.handForge!.charges, 1);
    assert.equal(s.builds[2]!.quality, 2);

    // Finish all 3 builds
    for (const b of s.builds) b.left = 0.05;
    s = step(s, 1, t0 + 1000);
    assert.equal(s.bots.length, 3);
    const stdBot = s.bots[0]!;
    const fineBot = s.bots[1]!;
    const mwBot = s.bots[2]!;
    assert.equal(stdBot.quality, undefined);
    assert.equal(fineBot.quality, 1);
    assert.equal(mwBot.quality, 2);

    const stdInc = botBaseIncome({ ...stdBot, mutated: false });
    const fineInc = botBaseIncome({ ...fineBot, mutated: false });
    const mwInc = botBaseIncome({ ...mwBot, mutated: false });
    assert.ok(Math.abs(fineInc / stdInc - QUALITY_INCOME_MULT[1]) < 1e-9);
    assert.ok(Math.abs(mwInc / stdInc - QUALITY_INCOME_MULT[2]) < 1e-9);
  });
});

