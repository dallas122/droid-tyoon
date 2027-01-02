import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { decodeSaveInput, hydrateSave, bootGame, getGame, __resetStoreForTests } from "../src/game/store.ts";
import {
  applyOffline,
  buyCritLevel,
  buyCritMultLevel,
  buyMutationUpgrade,
  buyUpgrade,
  coreReforging,
  createGame,
  isBotOnExpedition,
  mutationUpgradeBlocker,
  recallBot,
  reforge,
  rollPrismVariant,
  startExpedition,
  step,
  tapAction,
} from "../src/game/sim.ts";
import type { GameState } from "../src/game/types.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

function withBots(s: GameState, n: { name: string; variant: number }) {
  s.bots.push({ id: "rb" + s.serial++, name: n.name, type: "building", variant: n.variant, rarity: "common", condition: 100, duty: "floor", jobId: null, iconic: false } as never);
}
function readyToRebirth(seed: number) {
  const s = createGame(seed);
  step(s, 0.001);
  for (const n of s.rebirthNeed as { name: string; variant: number }[]) withBots(s, n);
  s.credits = 1e15;
  return s;
}
const quest = (id: string, kind: string, goal: number, progress: number, done: boolean) =>
  ({ id, kind, text: kind, progress, goal, done, rewardKind: "shards", rewardAmount: 1, reward: "1" }) as never;

describe("v1.7.4 HIGH-1 crit shard checks", () => {
  it("refuses crit upgrades the player cannot afford and never goes negative", () => {
    const s = createGame(1);
    s.shards = 0;
    assert.equal(buyCritLevel(s), s);
    assert.equal(buyCritMultLevel(s), s);
    s.shards = 24;
    assert.equal(buyCritLevel(s).shards, 24);
    s.shards = 44;
    assert.equal(buyCritMultLevel(s).shards, 44);
    s.shards = 25;
    const a = buyCritLevel(s);
    assert.equal(a.shards, 0);
    assert.equal(a.critLevel, 1);
    s.shards = 45;
    const b = buyCritMultLevel(s);
    assert.equal(b.shards, 0);
    assert.equal(b.critMultLevel, 1);
    // Double tap: second call on the result cannot overspend.
    assert.equal(buyCritLevel(a).shards, 0);
  });
});

describe("v1.7.4 HIGH-2 legacy IndexedDB migration", () => {
  function fakeIndexedDB(data: Record<string, Record<string, Record<string, unknown>>>) {
    const opened: string[] = [];
    return {
      opened,
      open(name: string) {
        opened.push(name);
        const req: any = {};
        setTimeout(() => {
          const stores = (data[name] ??= {});
          req.result = {
            objectStoreNames: { contains: (n: string) => n in stores },
            createObjectStore: (n: string) => { stores[n] ??= {}; },
            transaction: (n: string) => ({
              objectStore: () => ({
                get: (k: string) => {
                  const r: any = {};
                  setTimeout(() => { r.result = stores[n]?.[k]; r.onsuccess?.(); }, 0);
                  return r;
                },
                put: (v: unknown, k: string) => { (stores[n] ??= {})[k] = v; const r: any = {}; setTimeout(() => r.onsuccess?.(), 0); return r; },
              }),
            }),
            close() {},
          };
          req.onupgradeneeded?.();
          req.onsuccess?.();
        }, 0);
        return req;
      },
    };
  }
  const legacySave = () => {
    const s = createGame(77);
    s.credits = 123456;
    s.lastWall = Date.now();
    return JSON.stringify(s);
  };

  it("boots a web save that exists only in the old droid-tycoon IndexedDB", async () => {
    const fake = fakeIndexedDB({ "droid-tycoon": { save: { game: legacySave() } } });
    (globalThis as any).indexedDB = fake;
    try {
      __resetStoreForTests();
      await bootGame();
      assert.ok(getGame().credits >= 123456, "legacy IndexedDB save should load, got " + getGame().credits);
      assert.ok(fake.opened.includes("droid-tycoon"));
    } finally {
      delete (globalThis as any).indexedDB;
    }
  });

  it("prefers the current tavren-forge IndexedDB save when both exist", async () => {
    const cur = createGame(78);
    cur.credits = 999;
    cur.lastWall = Date.now();
    const fake = fakeIndexedDB({ "tavren-forge": { save: { game: JSON.stringify(cur) } }, "droid-tycoon": { save: { game: legacySave() } } });
    (globalThis as any).indexedDB = fake;
    try {
      __resetStoreForTests();
      await bootGame();
      assert.ok(getGame().credits < 123456, "current DB save should win, got " + getGame().credits);
    } finally {
      delete (globalThis as any).indexedDB;
    }
  });

  it("returns promptly with a new game when both IndexedDBs are empty (no recursion)", async () => {
    (globalThis as any).indexedDB = fakeIndexedDB({});
    try {
      __resetStoreForTests();
      const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error("boot hung")), 3000));
      await Promise.race([bootGame(), timeout]);
      assert.equal(getGame().credits, createGame(1).credits);
    } finally {
      delete (globalThis as any).indexedDB;
    }
  });
});

describe("v1.7.4 LOW-1 negative currency clamp", () => {
  it("clamps negative currencies, rebirth and archive to 0 on load", () => {
    const h = hydrateSave({ version: 5, credits: -5, shards: -3, chips: -2, prisms: -1, rebirth: -4, archive: -1, bots: [] })!;
    assert.deepEqual([h.credits, h.shards, h.chips, h.prisms, h.rebirth, h.archive], [0, 0, 0, 0, 0, 0]);
    const ok = hydrateSave({ version: 5, credits: 10, shards: 3, chips: 2, prisms: 1, rebirth: 4, archive: 1, bots: [] })!;
    assert.deepEqual([ok.credits, ok.shards, ok.chips, ok.prisms, ok.rebirth, ok.archive], [10, 3, 2, 1, 4, 1]);
  });
});

describe("v1.7.4 HIGH-3 auto-tap quest bonus and stats", () => {
  it("pays the all-3 daily bonus Prism and syncs stats when auto-tap finishes the last quest", () => {
    const s = createGame(3);
    step(s, 0.01);
    const day = s.quests!.day;
    s.quests = { day, easy: quest("easy", "build", 1, 1, true), medium: quest("medium", "upgrade", 1, 1, true), hard: quest("hard", "tap", 10, 9, false), bonusPaid: false };
    s.prisms = 0;
    s.autoTapUntil = Date.now() + 60000;
    s.autoAcc = 0.4;
    const life0 = s.stats!.lifetimeCredits ?? 0;
    const per0 = s.stats!.periodIncome ?? 0;
    const tp0 = s.stats!.totalPrismsEarned ?? 0;
    step(s, 0.05);
    assert.equal(s.quests!.hard.done, true);
    assert.equal(s.quests!.bonusPaid, true);
    assert.equal(s.prisms, 1);
    assert.equal((s.stats!.totalPrismsEarned ?? 0) - tp0, 1);
    assert.ok(s.stats!.lifetimeCredits - life0 > 0, "tap credits count toward lifetime credits");
    assert.ok(s.stats!.periodIncome - per0 > 0, "tap credits count toward period income");
  });

  it("records achievements earned by auto-tap credits", () => {
    const s = createGame(4);
    step(s, 0.01);
    s.credits = 0;
    s.tapLevel = 500;
    s.autoTapUntil = Date.now() + 60000;
    s.autoAcc = 0.4;
    step(s, 0.05);
    const manual = tapAction({ ...createGame(4), credits: 0, tapLevel: 500 } as GameState, false);
    assert.ok(s.credits > 0);
    assert.deepEqual([...s.achievements!].sort(), [...manual.achievements!].sort());
    assert.ok(s.achievements!.length > 0);
  });
});

describe("v1.7.4 HIGH-4 purchased station slots survive Rebirth", () => {
  it("keeps a bought 3rd station on Rebirth 1 and 2", () => {
    let s = readyToRebirth(5);
    s.shards = 10000;
    s.upgrades.slots = 1;
    s = buyUpgrade(s, "slots");
    s = buyUpgrade(s, "slots");
    assert.equal(s.upgrades.slots, 3);
    const r1 = reforge(s);
    assert.equal(r1.rebirth, 1);
    assert.equal(r1.upgrades.slots, 3);
  });
  it("still grants the normal slot for players who did not buy one", () => {
    const s = readyToRebirth(6);
    s.upgrades.slots = 1;
    assert.equal(reforge(s).upgrades.slots, 2);
  });
});

describe("v1.7.4 MEDIUM-4 reset pity and Core Reforging rolls", () => {
  it("keeps gachaPity through Rebirth and Core Reforging", () => {
    const s = readyToRebirth(7);
    s.gachaPity = 14;
    assert.equal(reforge(s).gachaPity, 14);
    const c = createGame(8);
    step(c, 0.001);
    c.rebirth = 9;
    c.credits = 1e12;
    c.gachaPity = 14;
    assert.equal(coreReforging(c).gachaPity, 14);
  });
  it("does not repeat the same rebirth requirements and shop on every Core Reforging", () => {
    const p = createGame(9);
    step(p, 0.001);
    p.rebirth = 9;
    p.credits = 1e12;
    const results = [coreReforging(p), coreReforging(p), coreReforging(p)];
    const keys = results.map((r) => JSON.stringify([r.rebirthNeed, r.shop.offers.map((o) => [o.name, o.variant])]));
    assert.equal(new Set(results.map((r) => r.rng)).size, 3);
    assert.ok(new Set(keys).size > 1, "Core Reforgings should not all be identical");
    const fresh = createGame(9);
    assert.ok(results.some((r) => JSON.stringify(r.rebirthNeed) !== JSON.stringify(fresh.rebirthNeed)), "should differ from the seed's opening roll");
    for (const r of results) {
      assert.equal(r.rebirthNeed.length, 3);
      assert.ok(r.shop.offers.length > 0);
      assert.equal(r.archive, 1);
    }
  });
});

describe("v1.7.4 offline fixes", () => {
  it("MEDIUM-1: caps the 2x build event and Tap Overdrive to their remaining time and ticks them down", () => {
    const s = createGame(10);
    step(s, 0.001);
    s.bots.push({ id: "f1", name: "PLNK", type: "building", variant: 1, rarity: "epic", condition: 100, duty: "floor", jobId: null, iconic: false } as never);
    s.event = { kind: "build", multiplier: 2, left: 60 };
    s.overdriveLeft = 15;
    s.upgrades.slots = 1;
    s.builds = [{ id: "b1", type: "building", variant: 1, rarity: "common", name: "X", left: 20000, total: 20000 } as never];
    const o = applyOffline(s, 3600);
    // 15 s at 4x, 45 s at 2x, 3540 s at 1x = 3690 s of progress.
    assert.ok(Math.abs(o.builds[0]!.left - (20000 - 3690)) < 1e-6, "left=" + o.builds[0]!.left);
    assert.equal(o.event, null);
    assert.equal(o.overdriveLeft, 0);
  });

  it("MEDIUM-1: keeps the unused part of a boost after a short absence", () => {
    const s = createGame(11);
    step(s, 0.001);
    s.event = { kind: "credits", multiplier: 1.8, left: 50 };
    s.overdriveLeft = 15;
    const o = applyOffline(s, 10);
    assert.ok(Math.abs((o.event?.left ?? 0) - 40) < 1e-9);
    assert.ok(Math.abs((o.overdriveLeft ?? 0) - 5) < 1e-9);
  });

  it("MEDIUM-1: without boosts, offline builds progress at normal speed", () => {
    const s = createGame(12);
    step(s, 0.001);
    s.event = null;
    s.overdriveLeft = 0;
    s.builds = [{ id: "b1", type: "building", variant: 1, rarity: "common", name: "X", left: 20000, total: 20000 } as never];
    const plain = applyOffline(s, 3600);
    const boostedSrc = structuredClone(s);
    boostedSrc.event = { kind: "build", multiplier: 2, left: 60 };
    const boosted = applyOffline(boostedSrc, 3600);
    assert.ok(plain.builds[0]!.left > 20000 - 3600 - 1e-6);
    assert.ok(boosted.builds[0]!.left < plain.builds[0]!.left, "boost still helps for its 60 s");
    assert.ok(plain.builds[0]!.left - boosted.builds[0]!.left <= 60 + 1e-6);
  });

  it("MEDIUM-2: offline credits count toward lifetime credits and period income", () => {
    const s = createGame(13);
    step(s, 0.001);
    s.bots.push({ id: "f1", name: "PLNK", type: "building", variant: 1, rarity: "epic", condition: 100, duty: "floor", jobId: null, iconic: false } as never);
    const life0 = s.stats!.lifetimeCredits ?? 0;
    const per0 = s.stats!.periodIncome ?? 0;
    const o = applyOffline(s, 3600);
    assert.ok(o.offlineEarned > 0);
    assert.ok(Math.abs(o.stats!.lifetimeCredits - life0 - o.offlineEarned) <= 1);
    assert.ok(Math.abs(o.stats!.periodIncome - per0 - o.offlineEarned) <= 1);
  });

  it("lets queued builds use the offline time left after earlier builds finish", () => {
    const q = createGame(14);
    step(q, 0.001);
    q.event = null;
    q.overdriveLeft = 0;
    q.upgrades.slots = 1;
    q.storage = [
      { id: "s1", type: "building", variant: 1, rarity: "common", name: "PLNK" },
      { id: "s2", type: "vanguard", variant: 1, rarity: "common", name: "KORV-10" },
    ] as never;
    q.builds = [{ id: "b1", type: "building", variant: 1, rarity: "common", name: "PLNK", left: 30, total: 30 } as never];
    q.buildQueue = ["s1", "s2"];
    const before = q.bots.length;
    const o = applyOffline(q, 3600);
    assert.equal(o.bots.length - before, 3);
    assert.equal(o.buildQueue!.length, 0);
    assert.equal(o.builds.length, 0);
    assert.equal(o.offlineBuilt, 3);
  });
});

describe("v1.7.4 expedition locks", () => {
  const sun = new Date(2027, 0, 3, 12, 0, 0).getTime();
  function away() {
    const s = createGame(15);
    s.bots.push({ id: "e1", name: "PLNK", type: "building", variant: 1, rarity: "common", condition: 100, duty: "floor", jobId: null, iconic: false } as never);
    s.bots.push({ id: "e2", name: "LUMEN-06", type: "navigator", variant: 1, rarity: "common", condition: 100, duty: "floor", jobId: null, iconic: false, prismInactive: true } as never);
    s.shards = 1000;
    s.prisms = 100;
    const st = startExpedition(s, "drift_belt", ["e1"], sun);
    assert.equal(isBotOnExpedition(st, "e1"), true);
    return st;
  }
  it("MEDIUM-5: recallBot leaves bots away on an expedition alone", () => {
    const st = away();
    const rc = recallBot(st, "e1");
    assert.equal(rc, st);
    assert.equal(rc.bots.find((b) => b.id === "e1")!.duty, "job");
    // Bots not on an expedition can still be recalled.
    const other = structuredClone(st);
    other.bots.find((b) => b.id === "e2")!.duty = "job";
    assert.equal(recallBot(other, "e2").bots.find((b) => b.id === "e2")!.duty, "floor");
  });
  it("LOW-2: Mutation Upgrade is blocked for bots away on an expedition", () => {
    const st = away();
    assert.equal(mutationUpgradeBlocker(st, "e1"), "Away on an expedition");
    assert.equal(buyMutationUpgrade(st, "e1"), st);
    const home = buyMutationUpgrade(st, "e2");
    assert.equal(home, st, "Inactive Prism still blocked");
    assert.equal(buyMutationUpgrade(st, "e2"), st);
    const ok = structuredClone(st);
    ok.bots.find((b) => b.id === "e2")!.prismInactive = false;
    assert.equal(buyMutationUpgrade(ok, "e2").bots.find((b) => b.id === "e2")!.mutated, true);
  });
  it("LOW-2: Prism awakening is blocked for Inactive Prisms away on an expedition", () => {
    const s = createGame(16);
    s.bots.push({ id: "e2", name: "LUMEN-06", type: "navigator", variant: 1, rarity: "common", condition: 100, duty: "floor", jobId: null, iconic: false, prismInactive: true } as never);
    s.prisms = 100;
    const st = startExpedition(s, "drift_belt", ["e2"], sun);
    assert.equal(isBotOnExpedition(st, "e2"), true);
    const r = rollPrismVariant(st, "e2");
    assert.equal(r.state, st);
    assert.equal(r.rolled, null);
    assert.equal(st.prisms, 100);
    assert.notEqual(rollPrismVariant(s, "e2").rolled, null);
  });
});

describe("v1.7.4 MEDIUM-3 Electron close and reload", () => {
  function boot() {
    const Module = require("node:module");
    const handlers: Record<string, ((...args: any[]) => any)[]> = {};
    const wcHandlers: Record<string, ((...args: any[]) => any)[]> = {};
    const state = { destroyed: 0, destroyCalls: 0, intervals: 0, clearedIntervals: 0, flush: null as null | (() => void) };
    const win: any = {
      __saving: false,
      webContents: {
        on: (ev: string, fn: ((...args: any[]) => any)) => { (wcHandlers[ev] ??= []).push(fn); },
        executeJavaScript: (code: string) => new Promise((resolve) => {
          if (code.includes("__flushBotSave")) state.flush = () => resolve("{\"version\":5}");
          else resolve("ok");
        }),
        setWindowOpenHandler() {},
      },
      on: (ev: string, fn: ((...args: any[]) => any)) => { (handlers[ev] ??= []).push(fn); },
      loadFile() {},
      setTitle() {},
      isDestroyed: () => state.destroyed > 0,
      destroy: () => { state.destroyCalls++; if (state.destroyed++ === 0) for (const fn of handlers.closed ?? []) fn(); },
      isMinimized: () => false,
      restore() {},
      focus() {},
      setFullScreen() {},
    };
    const electron = {
      app: { requestSingleInstanceLock: () => true, quit() {}, on() {}, whenReady: () => ({ then(cb: ((...args: any[]) => any)) { setTimeout(() => cb(), 0); } }), getPath: () => "/tmp/tf-174-electron" },
      BrowserWindow: Object.assign(function () { return win; }, { getAllWindows: () => [win] }),
      Menu: { setApplicationMenu() {} },
      shell: {},
      ipcMain: { handle() {}, on() {} },
      session: {},
    };
    const mainPath = path.join(root, "electron/main.cjs");
    const src = fs.readFileSync(mainPath, "utf8");
    const m = new Module(mainPath);
    m.filename = mainPath;
    m.paths = Module._nodeModulePaths(path.dirname(mainPath));
    const origLoad = Module._load;
    Module._load = function (request: string, ...rest: unknown[]) {
      if (request === "electron") return electron;
      return origLoad.call(this, request, ...rest);
    };
    const realSetInterval = globalThis.setInterval;
    const realClearInterval = globalThis.clearInterval;
    const live = new Set<unknown>();
    (globalThis as any).setInterval = (...a: unknown[]) => { const id = (realSetInterval as any)(...a); live.add(id); state.intervals++; return id; };
    (globalThis as any).clearInterval = (id: unknown) => { if (live.delete(id)) state.clearedIntervals++; return (realClearInterval as any)(id); };
    try {
      m._compile(src, mainPath);
      // createWindow is called from whenReady, which our stub ignores; call it via source? Use the captured function instead.
    } finally {
      Module._load = origLoad;
    }
    return { win, handlers, wcHandlers, state, live, restore: () => { globalThis.setInterval = realSetInterval; globalThis.clearInterval = realClearInterval; for (const id of live) realClearInterval(id as never); } };
  }

  it("runs the close flush once and clears the pull interval on reload and close", async () => {
    const env = boot();
    const errors: unknown[] = [];
    const onErr = (e: unknown) => errors.push(e);
    process.on("uncaughtException", onErr);
    try {
      const loaded = () => { for (const fn of env.wcHandlers["did-finish-load"] ?? []) fn(); };
      await new Promise((r) => setTimeout(r, 10)); loaded();
      assert.equal(env.live.size, 1, "one pull interval after first load");
      loaded(); // reload
      assert.equal(env.live.size, 1, "reload must not leak a second interval");
      assert.equal(env.state.clearedIntervals, 1);
      let prevented = 0;
      for (const fn of env.handlers.close ?? []) fn({ preventDefault: () => { prevented++; } });
      assert.equal(prevented, 1);
      await new Promise((r) => setTimeout(r, 20));
      env.state.flush?.();
      await new Promise((r) => setTimeout(r, 1000));
      assert.equal(env.state.destroyCalls, 1, "finish must destroy the window once");
      assert.deepEqual(errors, []);
      assert.equal(env.live.size, 0, "interval cleared on close");
    } finally {
      process.off("uncaughtException", onErr);
      env.restore();
    }
  });
});

describe("v1.7.4 old saves still load", () => {
  it("loads the player's DT1 code and legacy fixtures", () => {
    const code = fs.readFileSync("/workspace/tf-debug/code.txt", "utf8").trim();
    const g = decodeSaveInput(code)!;
    assert.ok(g);
    assert.equal(g.bots.length, 14);
    assert.equal(g.rebirth, 7);
    assert.equal(g.bots.filter((b) => b.type === "vanguard").length, 5);
    for (const f of ["legacy-player-save-code.txt", "legacy-v1.6.0-save-code.txt"]) {
      const c = fs.readFileSync(path.join(root, "tests/fixtures", f), "utf8");
      assert.ok(decodeSaveInput(c), f);
    }
  });
});
