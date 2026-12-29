import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  hydrateSave,
  encodeSaveCode,
  decodeSaveInput,
  SAVE_CODE_PREFIX,
  bootGame,
  getGame,
  isRecoveryMode,
  getRecoveryState,
  maybeWriteRollingBackup,
  listBackups,
  restoreBackup,
  __resetStoreForTests,
} from "../src/game/store.ts";
import { createGame } from "../src/game/sim.ts";
import { ALL_DROIDS } from "../src/game/catalog.ts";

// Lightweight in-memory localStorage + IndexedDB mocks for Node tests
function installMockStorage() {
  const ls = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => (ls.has(k) ? ls.get(k)! : null),
    setItem: (k: string, v: string) => { ls.set(k, String(v)); },
    removeItem: (k: string) => { ls.delete(k); },
    clear: () => { ls.clear(); },
  };

  const stores = new Map<string, Map<string, unknown>>();
  const mockDb = {
    objectStoreNames: {
      contains: (name: string) => stores.has(name),
    },
    createObjectStore: (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
    },
    transaction: (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const map = stores.get(name)!;
      const tx: {
        objectStore: (s: string) => {
          get: (k: string) => { result?: unknown; onsuccess?: () => void; onerror?: () => void };
          put: (v: unknown, k: string) => void;
        };
        oncomplete?: () => void;
        onerror?: () => void;
      } = {
        objectStore: () => ({
          get: (k: string) => {
            const req: { result?: unknown; onsuccess?: () => void; onerror?: () => void } = {};
            queueMicrotask(() => {
              req.result = map.get(k);
              req.onsuccess?.();
            });
            return req;
          },
          put: (v: unknown, k: string) => {
            map.set(k, structuredClone(v));
            queueMicrotask(() => tx.oncomplete?.());
          },
        }),
      };
      return tx;
    },
  };

  const mockIndexedDB = {
    open: () => {
      const req: {
        result: typeof mockDb;
        onupgradeneeded?: () => void;
        onsuccess?: () => void;
        onerror?: () => void;
      } = { result: mockDb };
      queueMicrotask(() => {
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  };

  (globalThis as unknown as { localStorage: typeof mockLocalStorage }).localStorage = mockLocalStorage;
  (globalThis as unknown as { indexedDB: typeof mockIndexedDB }).indexedDB = mockIndexedDB;
  return { ls, stores };
}

describe("Save hydration & v1.0.77 compatibility", () => {
  it("hydrates an old/partial save with defaults, repairs duplicate IDs, frees stuck duties, and prunes queues", () => {
    const def = ALL_DROIDS[0]!;
    const partial = {
      credits: 12345,
      droids: [
        { id: "d1", name: def.name, type: def.type, rarity: def.rarity, variant: 1, output: def.output, cost: def.cost, duty: "job", jobId: "ghost_job" },
        { id: "d1", name: def.name, type: def.type, rarity: def.rarity, variant: 2, output: def.output, cost: def.cost, duty: "floor", jobId: null },
      ],
      buildQueue: ["missing_storage_item"],
      missionQueue: ["missing_droid_id"],
    };

    const hydrated = hydrateSave(partial);
    assert.ok(hydrated, "Partial save with numeric credits should hydrate");
    assert.equal(hydrated.version, 5);
    assert.equal(hydrated.credits, 12345);
    assert.equal(hydrated.offlineCap, 21600);
    assert.ok(Array.isArray(hydrated.storage));
    assert.ok(Array.isArray(hydrated.boughtOffers));
    assert.ok(hydrated.equippedCosmetics?.theme);
    assert.equal(new Set(hydrated.droids.map((d) => d.id)).size, 2, "Duplicate IDs should be repaired");
    assert.equal(hydrated.droids[0]!.duty, "floor", "Stuck job duty should be freed");
    assert.equal(hydrated.buildQueue.length, 0, "Stale buildQueue IDs should be pruned");
    assert.equal(hydrated.missionQueue.length, 0, "Stale missionQueue IDs should be pruned");
  });

  it("loads a realistic v1.0.77 save fixture with identical progress", () => {
    const d0 = ALL_DROIDS[0]!;
    const d1 = ALL_DROIDS[1]!;
    const v1077Save = {
      version: 5,
      company: "Ahi Droid Works",
      seed: 77777,
      rng: 918273,
      credits: 9876543,
      shards: 420,
      chips: 85,
      prisms: 19,
      rebirth: 4,
      archive: 1,
      maxDroids: 18,
      offlineCap: 25200,
      serial: 55,
      lastWall: 1766980000000,
      tapLevel: 12,
      critLevel: 3,
      critMultLevel: 2,
      multiTap: true,
      autoTapUntil: 0,
      autoTapReady: 0,
      tutorialDone: true,
      seenIntro: true,
      rebirthAlerts: true,
      notifiedRebirth: false,
      notifiedIconic: false,
      upgrades: { tap: 4, money: 5, shop: 3, slots: 3, fusionSlots: 2 },
      daily: { day: "2026-12-28", done: true, streak: 6, cycle: 1, nextAt: 1767066400000 },
      quests: {
        day: "2026-12-28",
        easy: { id: "easy", text: "Tap 40 times", kind: "tap", target: 40, progress: 27, rewardCredits: 200, claimed: false },
        medium: { id: "medium", text: "Build or buy 3 droids", kind: "build", target: 3, progress: 1, rewardCredits: 2000, claimed: false },
        hard: { id: "hard", text: "Finish 2 missions", kind: "mission", target: 2, progress: 1, rewardShards: 8, claimed: false },
      },
      droids: [
        { id: "d10", name: d0.name, type: d0.type, rarity: d0.rarity, variant: 3, output: d0.output, cost: d0.cost, duty: "floor", jobId: null },
        { id: "d11", name: d1.name, type: d1.type, rarity: d1.rarity, variant: 8, prismTier: "nova", output: d1.output, cost: d1.cost, duty: "floor", jobId: null },
      ],
      storage: [
        { id: "st1", name: d0.name, type: d0.type, rarity: d0.rarity, variant: 1, output: d0.output, cost: d0.cost, prismInactive: true },
      ],
      builds: [],
      fusionBuilds: [],
      jobs: [],
      minigames: [],
      goals: [],
      shop: { offers: [], nextRefresh: 3, iconic: null, iconicUntil: 0 },
      seen: { [d0.name]: [1, 3], [d1.name]: [8] },
      feedback: [],
      boughtOffers: ["offer_old_1"],
      buildQueue: [],
      missionQueue: [],
      ownedIconics: ["R2-D2"],
      prismTier: 1,
      companion: "d10",
      rebirthNeed: [d0.name],
      combo: 0,
      comboTimer: 0,
      upgradePity: 0,
      upgradePityById: { d10: 3 },
      unlockedCosmetics: ["workshop", "neon-grid", "belt-prism-rail", "frame-gilded-crest", "tap-nova-burst"],
      equippedCosmetics: { theme: "neon-grid", belt: "belt-prism-rail", frame: "frame-gilded-crest", tap: "tap-nova-burst" },
      variantBoost: { target: "gold", left: 95, duration: 120, source: "auto" },
      variantBoostCooldown: 1800,
      achievements: ["first_droid"],
      claimedAchievements: ["first_droid"],
      missionNotices: [],
      stats: { lifetimeCredits: 50000000, periodIncome: 1200000, superIncome: [4000000], rebirths: 4, fusions: 2, missions: 15 },
    };

    const hydrated = hydrateSave(v1077Save);
    assert.ok(hydrated);
    assert.equal(hydrated.credits, 9876543);
    assert.equal(hydrated.shards, 420);
    assert.equal(hydrated.chips, 85);
    assert.equal(hydrated.prisms, 19);
    assert.equal(hydrated.rebirth, 4);
    assert.equal(hydrated.archive, 1);
    assert.equal(hydrated.offlineCap, 25200);
    assert.equal(hydrated.droids.length, 2);
    assert.equal(hydrated.droids[1]!.prismTier, "nova");
    assert.equal(hydrated.storage[0]!.prismInactive, true);
    assert.equal(hydrated.quests?.easy.progress, 27);
    assert.equal(hydrated.upgradePityById?.d10, 3);
    assert.equal(hydrated.equippedCosmetics?.theme, "neon-grid");
    assert.equal(hydrated.variantBoost?.target, "gold");
    assert.equal(hydrated.variantBoost?.left, 95);
  });

  it("rejects junk in hydrateSave and decodeSaveInput, and round-trips DT1: save codes", () => {
    assert.equal(hydrateSave(null), null);
    assert.equal(hydrateSave("hello"), null);
    assert.equal(hydrateSave([1, 2, 3]), null);
    assert.equal(hydrateSave({ foo: "bar" }), null);

    assert.equal(decodeSaveInput(""), null);
    assert.equal(decodeSaveInput("not json at all"), null);
    assert.equal(decodeSaveInput('{"hello":"world"}'), null);
    assert.equal(decodeSaveInput("DT1:!!!not-base64!!!"), null);
    assert.equal(decodeSaveInput("DT1:" + btoa('{"not":"a save"}')), null);

    const game = createGame(4242, "Star Forge");
    game.credits = 54321;
    game.shards = 99;
    game.rebirth = 2;
    const code = encodeSaveCode(game);
    assert.ok(code.startsWith(SAVE_CODE_PREFIX));

    const decoded = decodeSaveInput(code);
    assert.ok(decoded, "DT1: save code must decode cleanly");
    assert.equal(decoded.credits, 54321);
    assert.equal(decoded.shards, 99);
    assert.equal(decoded.rebirth, 2);
    assert.equal(decoded.company, "Star Forge");

    // Also accepts raw JSON
    const fromJson = decodeSaveInput(JSON.stringify(game));
    assert.ok(fromJson);
    assert.equal(fromJson.credits, 54321);
  });
});

describe("Rolling backups & failed-load protection", () => {
  beforeEach(() => {
    __resetStoreForTests();
  });

  it("creates rolling backups (3 rotating slots + 1 daily), respects 5-min throttle, rejects invalid data, and restores", async () => {
    installMockStorage();

    // Invalid string must never be stored
    assert.equal(await maybeWriteRollingBackup("{bad json"), false);
    assert.equal((await listBackups()).length, 0);

    const g1 = createGame(1);
    g1.credits = 1000;
    const t0 = 1_766_980_000_000;
    assert.equal(await maybeWriteRollingBackup(JSON.stringify(g1), { now: t0 }), true);

    // Within 5 minutes without force: should not rotate again
    const g2 = createGame(1);
    g2.credits = 2000;
    assert.equal(await maybeWriteRollingBackup(JSON.stringify(g2), { now: t0 + 60_000 }), false);

    // After 5 minutes: writes slot-1
    assert.equal(await maybeWriteRollingBackup(JSON.stringify(g2), { now: t0 + 6 * 60_000 }), true);

    // After another 5 minutes: writes slot-2
    const g3 = createGame(1);
    g3.credits = 3000;
    assert.equal(await maybeWriteRollingBackup(JSON.stringify(g3), { now: t0 + 12 * 60_000 }), true);

    const backups = await listBackups();
    // 3 rotating slots + 1 daily = 4 entries
    assert.equal(backups.length, 4, "Should have 3 rotating slots plus 1 daily slot");
    assert.equal(backups[0]!.summary.credits, 3000, "Newest backup should be listed first");

    // Restore older backup (credits 1000)
    const older = backups.find((b) => b.summary.credits === 1000)!;
    assert.ok(older);
    const restored = await restoreBackup(older.id);
    assert.ok(restored);
    assert.equal(restored.credits, 1000);
    assert.equal(getGame().credits, 1000);
  });

  it("never overwrites an existing corrupted save on boot and enters recovery mode", async () => {
    const { ls } = installMockStorage();
    const corrupt = "{ this is a corrupted save !!!";
    ls.set("droid-tycoon", corrupt);

    await bootGame();

    assert.equal(isRecoveryMode(), true, "Corrupted save must trigger recovery mode");
    const rec = getRecoveryState();
    assert.ok(rec && rec.active);
    assert.equal(rec.rawCandidates[0], corrupt);
    assert.equal(ls.get("droid-tycoon"), corrupt, "Corrupted save in localStorage must NOT be overwritten");
  });
});
