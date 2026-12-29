import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CORRUPTED_VARIANT,
  applyOffline,
  claimCorruptionIndexTier,
  claimExpedition,
  claimPendingWeeklyEventRewards,
  corruptionPull,
  createGame,
  startArenaBattle,
  startExpedition,
  syncWeeklyEvent,
  EXPEDITION_ROUTES,
} from "../src/game/sim.ts";
import { hydrateSave } from "../src/game/store.ts";
import {
  WEEK_EPOCH_MS,
  WEEK_MS,
  getCurrentWeeklyEvent,
  getEventWeekIndex,
  getNextWeeklyEvent,
  getScheduledWeeklyEvent,
  getWeekIndex,
  isEventWindowOpen,
  isWeeklyEventActive,
  splitOfflineByWeek,
} from "../src/game/weeklyEvents.ts";
import { ALL_DROIDS, CORRUPTION_INDEX_DROIDS } from "../src/game/catalog.ts";
import type { Droid, GameState } from "../src/game/types.ts";

const L = (y: number, m: number, d: number, h = 0, mi = 0, s = 0, ms = 0) => new Date(y, m, d, h, mi, s, ms).getTime();

function droid(id: string): Droid {
  const def = ALL_DROIDS[0]!;
  return { id, name: def.name, type: def.type, rarity: def.rarity, variant: 1, condition: 100, duty: "floor", jobId: null };
}

describe("v1.5.3 Sunday–Tuesday event windows", () => {
  it("runs tests in America/Phoenix", () => {
    assert.equal(new Date(L(2026, 11, 29)).getTimezoneOffset(), 420);
  });

  it("window boundaries: Sat 23:59:59 off, Sun 00:00 on, Tue 23:59:59 on, Wed 00:00 off", () => {
    assert.equal(isEventWindowOpen(L(2026, 11, 26, 23, 59, 59, 999)), false);
    assert.equal(isEventWindowOpen(L(2026, 11, 27, 0, 0, 0)), true);
    assert.equal(isEventWindowOpen(L(2026, 11, 29, 23, 59, 59, 999)), true);
    assert.equal(isEventWindowOpen(L(2026, 11, 30, 0, 0, 0)), false);
    for (const day of [30, 31]) assert.equal(isEventWindowOpen(L(2026, 11, day, 12)), false);
    for (const day of [1, 2]) assert.equal(isEventWindowOpen(L(2027, 0, day, 12)), false);
  });

  it("keeps the current week (Tue Dec 29, 2026) a Corruption window and rotates across consecutive windows", () => {
    const now = L(2026, 11, 29, 9, 24);
    assert.equal(getCurrentWeeklyEvent(now).id, "corruption");
    assert.equal(getCurrentWeeklyEvent(now).windowOpen, true);
    const expected = ["corruption", "expedition", "arena", "corruption", "expedition", "arena"];
    for (let k = 0; k < expected.length; k++) {
      const sunday = L(2026, 11, 27 + 7 * k, 12);
      assert.equal(getScheduledWeeklyEvent(sunday).id, expected[k], "window " + k);
      assert.equal(isWeeklyEventActive(expected[k] as "corruption", sunday), true);
      // Off-window later in the same week keeps the schedule but is neutral.
      const thu = L(2026, 11, 31 + 7 * k, 12);
      assert.equal(getScheduledWeeklyEvent(thu).id, expected[k]);
      assert.equal(getCurrentWeeklyEvent(thu).windowOpen, false);
      assert.equal(getCurrentWeeklyEvent(thu).modifiers.incomeMult, 1);
      assert.equal(getCurrentWeeklyEvent(thu).modifiers.corruptedBeltChance, 0);
      assert.equal(getNextWeeklyEvent(thu).id, expected[(k + 1) % 3]);
    }
    const b = getScheduledWeeklyEvent(now);
    assert.equal(b.startMs, L(2026, 11, 27));
    assert.equal(b.endMs, L(2026, 11, 30));
  });

  it("does not re-anchor Weekly Goals (still Monday 00:00 UTC)", () => {
    const mon = WEEK_EPOCH_MS + 51 * WEEK_MS;
    assert.equal(getWeekIndex(mon), 51);
    assert.equal(getWeekIndex(mon - 1), 50);
  });

  it("gates event features off-window: no Corrupted drops, no Corruption Pull, no new expedition, no Arena fight, 0 points", () => {
    const wed = L(2026, 11, 30, 12); // Corruption week, off-window
    const cur = getCurrentWeeklyEvent(wed);
    assert.equal(cur.modifiers.corruptedPullChance, 0);
    assert.equal(cur.modifiers.corruptedBuildChance, 0);
    assert.equal(isWeeklyEventActive("corruption", wed), false);

    const c = createGame(1530);
    c.tutorialDone = true;
    c.shards = 1000;
    syncWeeklyEvent(c, wed);
    const pull = corruptionPull(c, 5, wed);
    assert.equal(pull.pulls.length, 0);
    assert.equal(pull.state.shards, 1000);

    // Offline builds finishing off-window never roll Corrupted.
    const def = ALL_DROIDS[0]!;
    let b = createGame(1531);
    b.tutorialDone = true;
    b.offlineCap = 86400;
    b.builds = Array.from({ length: 150 }, () => ({ type: def.type, variant: 1 as const, rarity: def.rarity, name: def.name, left: 600, total: 600, section: def.type }));
    b = applyOffline(b, 3600, wed);
    assert.equal(b.droids.filter((d) => d.variant === CORRUPTED_VARIANT).length, 0);

    const expOff = L(2027, 0, 7, 12); // Expedition week, Thursday
    assert.equal(getScheduledWeeklyEvent(expOff).id, "expedition");
    const e = createGame(1532);
    e.tutorialDone = true;
    e.droids = [droid("e1"), droid("e2")];
    syncWeeklyEvent(e, expOff);
    assert.strictEqual(startExpedition(e, EXPEDITION_ROUTES[0]!.id, ["e1"], expOff), e);

    const arenaOff = L(2027, 0, 14, 12); // Arena week, Thursday
    assert.equal(getScheduledWeeklyEvent(arenaOff).id, "arena");
    const a = createGame(1533);
    a.tutorialDone = true;
    a.droids = [droid("a1")];
    syncWeeklyEvent(a, arenaOff);
    const boss = (a.eventData?.arena ? "boss" : "boss");
    void boss;
    assert.strictEqual(startArenaBattle(a, "any", ["a1"], arenaOff), a);

    // Points: an expedition claimed inside the window earns points; claimed off-window earns none.
    const runAndClaim = (startMs: number, claimMs: number) => {
      let p = createGame(1534);
      p.tutorialDone = true;
      p.droids = [droid("p1")];
      syncWeeklyEvent(p, startMs);
      p = startExpedition(p, EXPEDITION_ROUTES[0]!.id, ["p1"], startMs);
      p = applyOffline(p, 3600, claimMs);
      return claimExpedition(p, claimMs);
    };
    const inWin = runAndClaim(L(2027, 0, 4, 10), L(2027, 0, 4, 11));
    assert.ok(inWin.weeklyEvent!.points > 0, "in-window expedition claim earns points");
    const offWin = runAndClaim(L(2027, 0, 5, 23, 30), L(2027, 0, 6, 1, 0));
    assert.equal(offWin.eventData!.expedition!.active, null);
    assert.equal(offWin.weeklyEvent!.points, 0, "off-window claim earns 0 points");
  });

  it("lets a running expedition finish and be claimed off-window", () => {
    const start = L(2027, 0, 5, 23, 50); // Tuesday 23:50, Expedition window
    assert.equal(getScheduledWeeklyEvent(start).id, "expedition");
    let s = createGame(1535);
    s.tutorialDone = true;
    s.droids = [droid("r1")];
    syncWeeklyEvent(s, start);
    s = startExpedition(s, EXPEDITION_ROUTES[0]!.id, ["r1"], start);
    assert.ok(s.eventData!.expedition!.active, "expedition started in window");
    const end = L(2027, 0, 6, 2, 0); // Wednesday 02:00
    s = applyOffline(s, (end - start) / 1000, end);
    assert.equal(s.eventData!.expedition!.active!.left, 0);
    const shards = s.shards;
    s = claimExpedition(s, end);
    assert.equal(s.eventData!.expedition!.active, null);
    assert.ok(s.shards > shards);
    assert.equal(s.weeklyEvent!.points, 0, "off-window claim adds no event points");
  });

  it("keeps Corruption Index tiers claimable off-window", () => {
    const thu = L(2026, 11, 31, 12);
    const s = createGame(1536);
    s.tutorialDone = true;
    s.eventData = { corruption: { seen: CORRUPTION_INDEX_DROIDS.slice(0, 30).map((d) => d.name), claimedEntries: [], claimedMilestones: [], pulls: 0 } };
    syncWeeklyEvent(s, thu);
    const shards = s.shards;
    const after = claimCorruptionIndexTier(s, "ci_25");
    assert.notEqual(after, s);
    assert.ok(after.shards > shards);
    assert.ok(after.eventData!.corruption!.claimedIndexTiers!.includes("ci_25"));
  });

  it("splits offline time at window starts and ends across multiple weeks", () => {
    // Friday Jan 1 2027 12:00 → Friday Jan 15 2027 12:00 (two weeks)
    const start = L(2027, 0, 1, 12);
    const end = L(2027, 0, 15, 12);
    const segs = splitOfflineByWeek(start, end);
    const total = segs.reduce((a, x) => a + x.seconds, 0);
    assert.equal(total, (end - start) / 1000);
    const inWindow = segs.filter((x) => x.windowOpen).reduce((a, x) => a + x.seconds, 0);
    assert.equal(inWindow, 2 * 3 * 86400, "two Sun–Tue windows");
    for (const x of segs) {
      if (!x.windowOpen) {
        assert.equal(x.event.modifiers.incomeMult, 1);
        assert.equal(x.event.modifiers.corruptedBuildChance, 0);
      }
    }
    const ids = segs.filter((x) => x.windowOpen).map((x) => x.event.id);
    assert.deepEqual(ids, ["expedition", "arena"]);
    // Boundaries land exactly on local Sunday / Wednesday.
    let t = start;
    for (const x of segs.slice(0, -1)) {
      t += x.seconds * 1000;
      const d = new Date(t);
      assert.ok((d.getDay() === 0 || d.getDay() === 3) && d.getHours() === 0 && d.getMinutes() === 0, d.toString());
    }
  });

  it("moves earned-unclaimed tiers to last-chance at window end, once, and resets the track", () => {
    const mon = L(2027, 0, 4, 12); // Expedition window
    assert.equal(getScheduledWeeklyEvent(mon).id, "expedition");
    let s = createGame(1537);
    s.tutorialDone = true;
    syncWeeklyEvent(s, mon);
    s.weeklyEvent!.points = 45;
    s.weeklyEvent!.claimedTiers = ["t1"];
    const wed = L(2027, 0, 6, 0, 0, 0);
    syncWeeklyEvent(s, wed);
    assert.deepEqual(s.weeklyEvent!.pendingClaim?.tierIds, ["t2"]);
    assert.equal(s.weeklyEvent!.points, 0);
    assert.deepEqual(s.weeklyEvent!.claimedTiers, []);
    syncWeeklyEvent(s, L(2027, 0, 8, 12));
    assert.deepEqual(s.weeklyEvent!.pendingClaim?.tierIds, ["t2"]);
    const shards = s.shards;
    const prisms = s.prisms ?? 0;
    s = claimPendingWeeklyEventRewards(s);
    assert.equal((s.prisms ?? 0), prisms + 2);
    assert.equal(s.shards, shards);
    assert.equal(s.weeklyEvent!.pendingClaim, null);
    assert.strictEqual(claimPendingWeeklyEventRewards(s), s);
    // Next window starts fresh.
    syncWeeklyEvent(s, L(2027, 0, 10, 1));
    assert.equal(s.weeklyEvent!.points, 0);
    assert.equal(s.weeklyEvent!.pendingClaim, null);
  });

  it("migrates an old mid-event save loaded off-window into last-chance claims without double pay", () => {
    const base = createGame(1538) as GameState & Record<string, unknown>;
    base.tutorialDone = true;
    // v1.5.2 save from Expedition week: old Monday-UTC week index 52 (Mon Jan 4 2027 00:00 UTC).
    const oldIdx = getWeekIndex(Date.UTC(2027, 0, 4, 1));
    assert.equal(getScheduledWeeklyEvent(L(2027, 0, 4, 12)).id, "expedition");
    (base as Record<string, unknown>).weeklyEvent = { weekIndex: oldIdx, points: 85, tapProgress: 0, claimedTiers: ["t1"], pendingClaim: null };
    const raw = JSON.parse(JSON.stringify(base));
    const RealDate = Date;
    const fixed = L(2027, 0, 7, 12); // Thursday, off-window
    // hydrateSave uses Date.now internally; pin it.
    const g = globalThis as unknown as { Date: DateConstructor };
    class FakeDate extends RealDate {
      constructor(...args: unknown[]) {
        if (args.length === 0) super(fixed);
        else super(...(args as [number]));
      }
      static now() { return fixed; }
    }
    g.Date = FakeDate as unknown as DateConstructor;
    let h: GameState | null;
    try {
      h = hydrateSave(raw);
    } finally {
      g.Date = RealDate;
    }
    assert.ok(h);
    assert.equal(h!.weeklyEvent!.schedule, "sun-tue-local");
    assert.equal(h!.weeklyEvent!.weekIndex, getEventWeekIndex(fixed));
    assert.deepEqual(h!.weeklyEvent!.pendingClaim?.tierIds, ["t2", "t3"]);
    assert.equal(h!.weeklyEvent!.points, 0);
    // Second load does not duplicate or lose.
    g.Date = FakeDate as unknown as DateConstructor;
    let h2: GameState | null;
    try {
      h2 = hydrateSave(JSON.parse(JSON.stringify(h)));
    } finally {
      g.Date = RealDate;
    }
    assert.deepEqual(h2!.weeklyEvent!.pendingClaim?.tierIds, ["t2", "t3"]);
    const claimed = claimPendingWeeklyEventRewards(h2!);
    assert.equal(claimed.weeklyEvent!.pendingClaim, null);
    assert.strictEqual(claimPendingWeeklyEventRewards(claimed), claimed);
  });
});

