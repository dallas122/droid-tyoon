import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  PRISM_ROLL_COST,
  applyOffline,
  computeArenaUnitStats,
  createGame,
  droidBaseIncome,
  droidIndexProgress,
  prismRerollCost,
  rerollPrismVariant,
  rollPrismVariant,
  startBuild,
  step,
} from "../src/game/sim.ts";
import { hydrateSave } from "../src/game/store.ts";
import type { Droid, GameState, Variant } from "../src/game/types.ts";

function droid(id: string, variant: Variant, extra: Partial<Droid> = {}): Droid {
  return { id, name: "B1 Battle", type: "battle", variant, rarity: "common", condition: 100, duty: "floor", jobId: null, ...extra };
}

function game(droids: Droid[], prisms = 100): GameState {
  const s = createGame(1520, "RerollCo");
  s.droids = droids;
  s.prisms = prisms;
  s.seen = {};
  return s;
}

describe("v1.5.2 Prism rerolls", () => {
  it("rerolls only awakened non-Iconic Prism droids", () => {
    for (const v of [8, 9, 10] as Variant[]) {
      const s = game([droid("a", v)]);
      const r = rerollPrismVariant(s, "a");
      assert.ok(r.rolled && [8, 9, 10].includes(r.rolled));
      assert.equal(r.state.prisms, 93);
    }
    const blocked: Droid[] = [
      droid("x", 1),
      droid("x", 7),
      droid("x", 11),
      droid("x", 8, { prismInactive: true }),
      droid("x", 9, { prismInactive: true }),
      droid("x", 10, { prismInactive: true }),
      droid("x", 9, { iconic: true }),
      droid("x", 9, { rarity: "iconic" }),
    ];
    for (const d of blocked) {
      const s = game([d]);
      const r = rerollPrismVariant(s, "x");
      assert.equal(r.rolled, null);
      assert.equal(r.state, s);
      assert.equal(s.prisms, 100);
    }
    const away = game([droid("a", 8, { duty: "job", jobId: "exp1" })]);
    away.eventData = {
      ...away.eventData,
      expedition: {
        active: { id: "exp1", routeId: "outer_rim", droidIds: ["a"], left: 100, total: 1200, startedAt: 0, startedWeekIndex: 1, boostsUsed: 0, boostCooldownLeft: 0 },
        completed: 0, discoveredDroids: [], mutationsEarned: 0,
      },
    };
    assert.equal(rerollPrismVariant(away, "a").state, away);
    assert.equal(rerollPrismVariant(game([]), "missing").rolled, null);
  });

  it("costs 7, 9, 11 in sequence per droid, independently; initial awakening stays 5", () => {
    let s = game([droid("a", 8, { prismInactive: true }), droid("b", 9)], 100);
    assert.equal(PRISM_ROLL_COST, 5);
    s = rollPrismVariant(s, "a").state;
    assert.equal(s.prisms, 95);
    assert.equal(s.droids[0]!.prismRerolls ?? 0, 0);

    const costs: number[] = [];
    for (let i = 0; i < 3; i++) {
      const before = s.prisms!;
      costs.push(prismRerollCost(s.droids[0]!));
      s = rerollPrismVariant(s, "a").state;
      assert.equal(before - s.prisms!, costs[i]);
    }
    assert.deepEqual(costs, [7, 9, 11]);
    assert.equal(s.droids[0]!.prismRerolls, 3);
    assert.equal(prismRerollCost(s.droids[0]!), 13);

    assert.equal(prismRerollCost(s.droids[1]!), 7);
    const beforeB = s.prisms!;
    s = rerollPrismVariant(s, "b").state;
    assert.equal(beforeB - s.prisms!, 7);
    assert.equal(s.droids[1]!.prismRerolls, 1);
    assert.equal(s.droids[0]!.prismRerolls, 3);
  });

  it("refuses when short and never makes Prisms negative", () => {
    const s = game([droid("a", 8)], 6);
    const r = rerollPrismVariant(s, "a");
    assert.equal(r.state, s);
    assert.equal(r.rolled, null);
    assert.equal(s.prisms, 6);

    const exact = rerollPrismVariant(game([droid("a", 8)], 7), "a");
    assert.ok(exact.rolled);
    assert.equal(exact.state.prisms, 0);
    exact.state.prisms = 8;
    const next = rerollPrismVariant(exact.state, "a");
    assert.equal(next.rolled, null);
    assert.equal(next.state.prisms, 8);
    assert.equal(next.state.droids[0]!.prismRerolls, 1);

    const undef = game([droid("a", 8)]);
    delete undef.prisms;
    assert.equal(rerollPrismVariant(undef, "a").state, undef);
  });

  it("follows ~60/30/10 odds and can land on the same tier", () => {
    let s = game([droid("a", 8)], 0);
    const counts: Record<number, number> = { 8: 0, 9: 0, 10: 0 };
    let same = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      // Keep each reroll affordable; cloning grows with feedback only, which is capped.
      s.prisms = 100000;
      s.droids[0]!.prismRerolls = 0;
      const prev = s.droids[0]!.variant;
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
    let s = game([droid("a", 8, { mutated: true, expeditionMutation: "relic" })], 1000);
    s.seen = { "battle:B1 Battle": [1, 8] };
    const rolled = new Set<number>([8]);
    for (let i = 0; i < 6; i++) {
      const prev = s.droids[0]!.variant;
      const r = rerollPrismVariant(s, "a");
      s = r.state;
      rolled.add(r.rolled!);
      assert.equal(s.prismRoll!.variant, r.rolled);
      assert.equal(s.prismRoll!.previousVariant, prev);
      assert.equal(s.prismRoll!.reroll, true);
      assert.ok(s.feedback.some((f) => f.text.includes("Rerolled")));
    }
    assert.deepEqual(s.seen["battle:B1 Battle"]!.slice().sort((a, b) => a - b), [1, ...Array.from(rolled)].sort((a, b) => a - b));
    const idx = droidIndexProgress(s.seen["battle:B1 Battle"]);
    assert.equal(idx.hasPrism, true);
    assert.equal(idx.baseCount, 1);
    const d = s.droids[0]!;
    assert.equal(d.mutated, true);
    assert.equal(d.expeditionMutation, "relic");
    assert.deepEqual(s.eventData?.corruption?.seen ?? [], []);
    assert.equal(droidBaseIncome(d), droidBaseIncome({ ...d, prismRerolls: 0 }));
    assert.deepEqual(computeArenaUnitStats(d, s.upgrades), computeArenaUnitStats({ ...d, prismRerolls: 0 }, s.upgrades));
  });

  it("reroll count survives storage -> build -> floor and save hydration", () => {
    let s = game([droid("d1", 8)], 100);
    s = rerollPrismVariant(s, "d1").state;
    s = rerollPrismVariant(s, "d1").state;
    const d = s.droids[0]!;
    assert.equal(d.prismRerolls, 2);

    // There is no floor-to-storage action; place the same droid fields into storage to exercise the copy path.
    for (const offline of [false, true]) {
      const c = structuredClone(s);
      c.droids = [];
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
      assert.equal(h.droids.length, 1);
      assert.equal(h.droids[0]!.prismRerolls, 2);
      assert.equal(h.droids[0]!.variant, d.variant);
      assert.equal(prismRerollCost(h.droids[0]!), 11);
    }

    const floor = hydrateSave(JSON.parse(JSON.stringify(s)))!;
    assert.equal(floor.droids[0]!.prismRerolls, 2);
    const again = rerollPrismVariant(floor, floor.droids[0]!.id).state;
    assert.equal(again.droids[0]!.prismRerolls, 3);
  });

  it("loads a v1.5.1 save unchanged and normalizes invalid reroll counts", () => {
    const old = game([droid("d1", 9, { mutated: true })], 21);
    old.lastSeenVersion = "1.5.1";
    old.storage = [{ id: "b50", name: "B1 Battle", type: "battle", variant: 10, rarity: "common", price: 0, boughtAt: Date.now() }];
    const h = hydrateSave(JSON.parse(JSON.stringify(old)))!;
    assert.ok(h);
    assert.equal(h.prisms, 21);
    assert.equal(h.droids[0]!.variant, 9);
    assert.equal(h.droids[0]!.mutated, true);
    assert.equal("prismRerolls" in h.droids[0]!, false);
    assert.equal(h.storage[0]!.variant, 10);
    assert.equal(prismRerollCost(h.droids[0]!), 7);

    const bad = JSON.parse(JSON.stringify(old));
    bad.droids[0].prismRerolls = -3;
    bad.storage[0].prismRerolls = "abc";
    const hb = hydrateSave(bad)!;
    assert.equal(hb.droids[0]!.prismRerolls, undefined);
    assert.equal(hb.storage[0]!.prismRerolls, undefined);

    const legacy = hydrateSave({ version: 5, credits: 10, shards: 0, droids: [droid("d1", 8)], storage: [] });
    assert.ok(legacy);
  });
});
