import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  COMPANION_SLOT_2_COST,
  FUSION_INSURANCE_COST,
  MUTATION_UPGRADE_COST,
  REBIRTH_SKIP_COST,
  SUPER_REBIRTH_CREDITS,
  SUPER_REBIRTH_MIN_REBIRTH,
  buyCompanionSlot2,
  buyFusionInsurance,
  buyMutationUpgrade,
  buyRebirthSkip,
  createGame,
  droidBaseIncome,
  fuseDroids,
  fusionInsuranceCount,
  lineRates,
  mutationUpgradeBlocker,
  reforge,
  reforgeRequirements,
  setCompanion,
  setRebirthSkipIndex,
  superRebirth,
} from "../src/game/sim.ts";
import { hydrateSave } from "../src/game/store.ts";
import { ALL_DROIDS } from "../src/game/catalog.ts";
import type { Droid, GameState } from "../src/game/types.ts";

function droid(id: string, extra: Partial<Droid> = {}): Droid {
  const def = ALL_DROIDS[0]!;
  return { id, name: def.name, type: def.type, rarity: def.rarity, variant: 1, condition: 100, duty: "floor", jobId: null, ...extra };
}
function named(id: string, name: string, extra: Partial<Droid> = {}): Droid {
  const def = ALL_DROIDS.find((d) => d.name === name)!;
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
    const astro = ALL_DROIDS.find((d) => d.type === "astro")!;
    s.droids = [named("c1", astro.name), named("c2", astro.name), droid("w1")];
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

    // Same droid cannot occupy both slots.
    s = setCompanion(s, "c1", 2);
    assert.equal(s.companion, null);
    assert.equal(s.companion2, "c1");

    const h = hydrateSave(JSON.parse(JSON.stringify(s)))!;
    assert.equal(h.companionSlot2, true);
    assert.equal(h.companion2, "c1");

    const rb = { ...s, rebirth: 0 };
    // Rebirth keeps the slot.
    const req = reforgeRequirements(rb);
    rb.droids = [...rb.droids, ...req.need.map((n, i) => named("rq" + i, n.name, { variant: n.variant as Droid["variant"] }))];
    rb.credits = req.creditNeed;
    const after = reforge(rb);
    assert.equal(after.rebirth, 1);
    assert.equal(after.companionSlot2, true);
    assert.equal(after.companion2, "c1");

    const sr = { ...s, rebirth: SUPER_REBIRTH_MIN_REBIRTH, credits: SUPER_REBIRTH_CREDITS };
    const afterSr = superRebirth(sr);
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
  it("returns the inputs, still gives the fused droid, and consumes one charge", () => {
    let s = base();
    s.credits = 1e12;
    s.droids = [droid("f1"), droid("f2"), droid("f3")];
    const noCharge = fuseDroids(s, ["f1", "f2", "f3"], true);
    assert.equal(noCharge.droids.filter((d) => ["f1", "f2", "f3"].includes(d.id)).length, 0, "no charge: normal fusion consumes inputs");

    s = buyFusionInsurance(s);
    s = buyFusionInsurance(s);
    assert.equal(s.shards, 10_000 - 2 * FUSION_INSURANCE_COST);
    assert.equal(fusionInsuranceCount(s), 2);
    const builds = s.fusionBuilds.length;
    const insured = fuseDroids(s, ["f1", "f2", "f3"], true);
    assert.equal(insured.droids.filter((d) => ["f1", "f2", "f3"].includes(d.id)).length, 3, "inputs returned");
    assert.equal(insured.fusionBuilds.length, builds + 1, "fused result granted");
    assert.equal(insured.fusionInsurance, 1);

    insured.fusionBuilds = [];
    const off = fuseDroids(insured, ["f1", "f2", "f3"], false);
    assert.equal(off.droids.filter((d) => ["f1", "f2", "f3"].includes(d.id)).length, 0, "toggle off consumes inputs");
    assert.equal(off.fusionInsurance, 1, "toggle off keeps the charge");

    // Requirements still apply: not enough credits means no fusion and no charge spent.
    const broke = { ...insured, credits: 0 };
    const refused = fuseDroids(broke, ["f1", "f2", "f3"], true);
    assert.equal(refused.fusionBuilds.length, insured.fusionBuilds.length);
    assert.equal(refused.fusionInsurance, 1);

    const h = hydrateSave(JSON.parse(JSON.stringify(insured)))!;
    assert.equal(h.fusionInsurance, 1);
  });
});

describe("v1.6.0 Rebirth Droid Skip", () => {
  function setup() {
    const s = base();
    reforgeRequirements(s);
    s.credits = reforgeRequirements(s).creditNeed;
    return s;
  }
  it("waives exactly one required droid, never credits, 1 per rebirth, consumed on rebirth", () => {
    let s = setup();
    const need = s.rebirthNeed;
    assert.ok(need.length >= 2);
    // Own all but the first two requirements.
    s.droids = need.slice(2).map((n, i) => named("n" + i, n.name, { variant: n.variant as Droid["variant"] }));
    assert.equal(reforgeRequirements(s).met, false);
    const shards = s.shards;
    s = buyRebirthSkip(s);
    assert.equal(s.shards, shards - REBIRTH_SKIP_COST);
    assert.strictEqual(buyRebirthSkip(s), s, "limit 1 per rebirth");
    let req = reforgeRequirements(s);
    assert.equal(req.skipIndex, 0, "auto-covers first missing");
    assert.equal(req.met, false, "only one droid waived");

    s = setRebirthSkipIndex(s, 1);
    req = reforgeRequirements(s);
    assert.equal(req.skipIndex, 1);
    assert.equal(req.met, false, "the other missing droid is still required");

    s.droids.push(named("n0", need[0]!.name, { variant: need[0]!.variant as Droid["variant"] }));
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
  it("applies Shiny to an eligible droid once, refuses ineligible droids, persists", () => {
    let s = base();
    s.droids = [
      droid("m1"),
      droid("m2", { mutated: true }),
      droid("m3", { iconic: true }),
      droid("m4", { prismInactive: true }),
      droid("m5", { variant: 11 }),
    ];
    const before = droidBaseIncome(s.droids[0]!);
    const shards = s.shards;
    s = buyMutationUpgrade(s, "m1");
    const m1 = s.droids.find((d) => d.id === "m1")!;
    assert.equal(m1.mutated, true);
    assert.equal(s.shards, shards - MUTATION_UPGRADE_COST);
    assert.equal(droidBaseIncome(m1), before * 2);
    assert.strictEqual(buyMutationUpgrade(s, "m1"), s, "already shiny");
    assert.ok(mutationUpgradeBlocker(s, "m3"));
    assert.strictEqual(buyMutationUpgrade(s, "m3"), s);
    assert.strictEqual(buyMutationUpgrade(s, "m4"), s);
    assert.equal(mutationUpgradeBlocker(s, "m5"), null, "Corrupted qualifies");
    s = buyMutationUpgrade(s, "m5");
    assert.equal(s.droids.find((d) => d.id === "m5")!.mutated, true);
    const poor = { ...s, shards: 0, droids: s.droids.map((d) => ({ ...d })) };
    assert.strictEqual(buyMutationUpgrade(poor, "m1"), poor);
    const h = hydrateSave(JSON.parse(JSON.stringify(s)))!;
    assert.equal(h.droids.find((d) => d.id === "m1")!.mutated, true);
  });
});
