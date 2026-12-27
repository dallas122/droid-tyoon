import { applyOffline, createGame, freeStuckDroids, repairIds, step, restoreAchievements, normalizeStats, refreshShopAfterAway, migrateUpgradePity, restoreIconicFlags, normalizeOverdrive, normalizeCosmetics } from "./sim";
import { registerPlugin } from "@capacitor/core";
import type { GameState } from "./types";

const KEY = "droid-tycoon";
let state: GameState = createGame(1);
const listeners = new Set<() => void>();
let lastDisk = 0;
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("droid-tycoon", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("save");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbLoad(): Promise<string | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction("save", "readonly");
      const get = tx.objectStore("save").get("game");
      get.onsuccess = () => resolve((get.result as string) || null);
      get.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

function idbSave(data: string) {
  openDb().then((db) => {
    const tx = db.transaction("save", "readwrite");
    tx.objectStore("save").put(data, "game");
  }).catch(() => {});
}

const FILE = "droid-save.json";
let saveStatus = "starting";
let booted = false;

const Preferences = registerPlugin<{
  get: (o: { key: string }) => Promise<{ value: string | null }>;
  set: (o: { key: string; value: string }) => Promise<void>;
  remove: (o: { key: string }) => Promise<void>;
}>("Preferences");

const Filesystem = registerPlugin<{
  readFile: (o: { path: string; directory: string }) => Promise<{ data: string }>;
  writeFile: (o: { path: string; data: string; directory: string; recursive?: boolean }) => Promise<void>;
  deleteFile: (o: { path: string; directory: string }) => Promise<void>;
}>("Filesystem");

async function phoneLoad(): Promise<string | null> {
  try {
    const file = await Filesystem.readFile({ path: FILE, directory: "DATA" });
    if (typeof file.data === "string" && file.data) return file.data;
  } catch {}
  try {
    const got = await Preferences.get({ key: KEY });
    if (got.value) return got.value;
  } catch {}
  return null;
}

async function phoneSave(data: string) {
  let ok = false;
  try {
    await Filesystem.writeFile({ path: FILE, data, directory: "DATA", recursive: true });
    ok = true;
  } catch {}
  try {
    await Preferences.set({ key: KEY, value: data });
    ok = true;
  } catch {}
  saveStatus = ok ? "saved" : "save failed";
  return ok;
}

async function phoneClear() {
  try { await Filesystem.deleteFile({ path: FILE, directory: "DATA" }); } catch {}
  try { await Preferences.remove({ key: KEY }); } catch {}
}

export function getSaveStatus() {
  return saveStatus;
}

let lastLocal = 0;
let localPending = false;
let localTimer: number | null = null;

function writeLocal(data: string) {
  try { localStorage.setItem(KEY, data); saveStatus = "saved"; } catch { saveStatus = "save failed"; }
  lastLocal = Date.now();
  localPending = false;
  if (localTimer !== null) {
    window.clearTimeout(localTimer);
    localTimer = null;
  }
}

function persist(force = false) {
  if (!booted) return "";
  state.lastWall = Date.now();
  const data = JSON.stringify(state);
  const saver = (window as Window & { droidSave?: { save: (data: string) => void } }).droidSave;
  if (saver) {
    try { saver.save(data); saveStatus = "saved"; } catch { saveStatus = "save failed"; }
    return data;
  }
  // localStorage writes are synchronous and stall rapid tapping if done on every
  // tap and every 250 ms tick. Write at most about once a second, and always
  // flush the latest state shortly after (and on hide/unload via force).
  const nowLocal = Date.now();
  if (force || nowLocal - lastLocal >= 1000) {
    writeLocal(data);
  } else {
    localPending = true;
    if (localTimer === null) {
      localTimer = window.setTimeout(() => {
        localTimer = null;
        if (localPending) persist(true);
      }, Math.max(50, 1000 - (nowLocal - lastLocal)));
    }
  }
  const now = Date.now();
  if (force || now - lastDisk > 1500) {
    lastDisk = now;
    idbSave(data);
    void phoneSave(data);
  }
  return data;
}

if (typeof window !== "undefined") {
  (window as Window & { __flushDroidSave?: () => string }).__flushDroidSave = () => persist(true);
}

function freshest(candidates: (string | null)[]) {
  let best: string | null = null;
  let bestWall = -1;
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as { lastWall?: number };
      const wall = parsed.lastWall || 0;
      if (wall >= bestWall) {
        best = raw;
        bestWall = wall;
      }
    } catch {}
  }
  return best;
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getGame() {
  return state;
}

export function commit(next: GameState) {
  state = next;
  listeners.forEach((fn) => fn());
  persist();
}

export async function bootGame() {
  const saver = (window as Window & { droidSave?: { load: () => Promise<string | null> } }).droidSave;
  let raw: string | null = null;
  if (saver) {
    const injected = await new Promise<string | null>((resolve) => {
      const started = Date.now();
      const check = () => {
        const value = (window as Window & { __incomingSave?: string }).__incomingSave;
        if (value) return resolve(value);
        if (Date.now() - started > 1200) return resolve(null);
        setTimeout(check, 50);
      };
      check();
    });
    raw = injected || await saver.load().catch(() => null);
  } else {
    const phoneSave = await phoneLoad();
    const dbSave = await idbLoad();
    let localSave: string | null = null;
    try { localSave = localStorage.getItem(KEY); } catch {}
    raw = freshest([phoneSave, dbSave, localSave]);
    console.log("[save] phone", !!phoneSave, "db", !!dbSave, "local", !!localSave);
  }
  try {
    if (raw) {
      const loaded = JSON.parse(raw) as Partial<GameState>;
      if (loaded && (loaded.version === 5 || loaded.credits !== undefined)) {
        if (!loaded.storage) loaded.storage = [];
        if (!loaded.builds) loaded.builds = [];
        if (!loaded.fusionBuilds) loaded.fusionBuilds = [];
        if (!loaded.droids) loaded.droids = [];
        if (!loaded.shop) loaded.shop = { offers: [], nextRefresh: 4, iconic: null, iconicUntil: 0 };
        if (!loaded.shop.offers) loaded.shop.offers = [];
        if (!loaded.seen) loaded.seen = {};
        if (!loaded.feedback) loaded.feedback = [];
        if (!loaded.jobs) loaded.jobs = [];
        if (!loaded.minigames) loaded.minigames = [];
        if (!loaded.goals) loaded.goals = [];
        if (loaded.tapLevel === undefined) loaded.tapLevel = 0;
        if (!loaded.upgrades) loaded.upgrades = { tap: 0, money: 0, shop: 0, slots: 3, fusionSlots: 1 };
        if (loaded.upgrades.fusionSlots === undefined) loaded.upgrades.fusionSlots = 1;
        if (!loaded.daily) loaded.daily = { day: "", done: false, streak: 0, cycle: 0, nextAt: 0 };
        if (loaded.daily.cycle === undefined) loaded.daily.cycle = 0;
        if (loaded.daily.nextAt === undefined) loaded.daily.nextAt = 0;
        if (loaded.notifiedRebirth === undefined) loaded.notifiedRebirth = false;
        if (loaded.notifiedIconic === undefined) loaded.notifiedIconic = false;
        if (loaded.chips === undefined) loaded.chips = 0;
        if (loaded.prisms === undefined || !Number.isFinite(loaded.prisms)) loaded.prisms = 0;
        if (loaded.multiTap === undefined) loaded.multiTap = false;
        if (loaded.autoTapUntil === undefined) loaded.autoTapUntil = 0;
        if (loaded.autoTapReady === undefined) loaded.autoTapReady = 0;
        if (loaded.gachaPity === undefined) loaded.gachaPity = 0;
        if (loaded.upgradePity === undefined || !Number.isFinite(loaded.upgradePity)) loaded.upgradePity = 0;
        migrateUpgradePity(loaded as GameState);
        restoreIconicFlags(loaded as GameState);
        normalizeOverdrive(loaded as GameState);
        normalizeCosmetics(loaded as GameState);
        if (!Array.isArray(loaded.missionNotices)) loaded.missionNotices = [];
        if (!loaded.stats) loaded.stats = { lifetimeCredits: 0, periodIncome: 0, superIncome: [], rebirths: loaded.rebirth ?? 0, fusions: 0, missions: 0 };
        normalizeStats(loaded as GameState);
        if (!loaded.achievements) loaded.achievements = [];
        if (!loaded.claimedAchievements) loaded.claimedAchievements = [];
        if (!loaded.buildQueue) loaded.buildQueue = [];
        if (!loaded.missionQueue) loaded.missionQueue = [];
        if (!loaded.ownedIconics) loaded.ownedIconics = [];
        if (loaded.prismTier === undefined) loaded.prismTier = 0;
        if (loaded.companion === undefined) loaded.companion = null;
        if (!loaded.feedback) loaded.feedback = [];
        if (!loaded.rebirthNeed) loaded.rebirthNeed = [];
        if (loaded.combo === undefined) loaded.combo = 0;
        if (loaded.comboTimer === undefined) loaded.comboTimer = 0;
        const away = Math.max(0, (Date.now() - (loaded.lastWall || Date.now())) / 1000);
        try {
          state = applyOffline(loaded as GameState, away);
        } catch {
          state = loaded as GameState;
        }
        console.log("[save] loaded", state.credits, "credits", state.droids?.length, "droids");
        state = repairIds(state);
        state = freeStuckDroids(state);
        // Drop the previous session's rebirth-shop ping and advance the belt for the time away.
        state = refreshShopAfterAway(state, away);
        restoreAchievements(state);
      }
    } else {
      console.log("[save] no save string reached the page");
    }
  } catch (err) {
    console.error("[save] load failed", err);
  }
  listeners.forEach((fn) => fn());
  (window as Window & { __saveReady?: boolean }).__saveReady = true;
  booted = true;
  persist(true);
  window.addEventListener("pagehide", () => persist(true));
  window.addEventListener("beforeunload", () => persist(true));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      persist(true);
    } else {
      catchUpAfterBackground();
    }
  });
  window.addEventListener("pageshow", () => catchUpAfterBackground());
}

let hiddenAt = 0;

/**
 * The game loop runs on requestAnimationFrame, which stops while the app is in
 * the background, and the frame delta is capped at 50 ms, so time spent in the
 * background was never applied when the app came back without a reload.
 * Missions and builds sat frozen while their "finished" notifications fired on
 * schedule. Apply the away time the same way a fresh launch does.
 */
export function catchUpAfterBackground() {
  if (!booted || document.hidden) return;
  const since = Math.max(hiddenAt, state.lastWall || 0);
  hiddenAt = 0;
  if (!since) return;
  const away = Math.max(0, (Date.now() - since) / 1000);
  if (away < 2) return;
  try {
    const before = state.offlineEarned;
    const next = applyOffline(state, away);
    // Coming back from a short background should not pop the offline summary
    // unless the launch path would have shown one; keep whatever was pending.
    if (away <= 60) next.offlineEarned = before ?? 0;
    state = freeStuckDroids(next);
    listeners.forEach((fn) => fn());
    persist(true);
  } catch (err) {
    console.error("[save] resume catch-up failed", err);
  }
}

export function startLoop() {
  let last = performance.now();
  let lastPaint = 0;
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    try {
      step(state, dt);
      if (now - lastPaint > 250) {
        lastPaint = now;
        // step() mutates the state object in place. useSyncExternalStore only
        // re-renders when the snapshot changes identity, so publish a shallow
        // copy; otherwise timed UI (mission results, timers) waits for the next tap.
        state = { ...state };
        listeners.forEach((fn) => fn());
        persist();
      }
    } catch (e) { console.error(e); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => {};
}

export function hardReset() {
  try { localStorage.removeItem(KEY); } catch {}
  void phoneClear();
  try {
    state = createGame(Math.floor(Math.random() * 1e9) || Date.now());
  } catch (err) {
    console.error("[save] reset failed", err);
    state = createGame(1);
  }
  persist(true);
  listeners.forEach((fn) => fn());
}
