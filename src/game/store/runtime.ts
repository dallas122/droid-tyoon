import {
  applyOffline,
  createGame,
  freeStuckBots,
  refreshShopAfterAway,
  repairIds,
  restoreAchievements,
  step,
} from "../sim";
import type { GameState } from "../types";
import { LEGACY_STORAGE } from "../legacyMigration";
import {
  KEY,
  getElectronBridge,
  type RecoveryState,
} from "./types";
import { hydrateSave } from "./hydrate";
import { decodeSaveInput } from "./saveCode";
import { idbLoad, idbSave } from "./idb";
import { phoneClear, phoneLoad, phoneSave } from "./nativeStorage";
import {
  getLastBackupAt,
  listBackups,
  maybeWriteRollingBackup,
  resetLastBackupAt,
  validateBackupRaw,
} from "./backups";

let state: GameState = createGame(1);
const listeners = new Set<() => void>();
let lastDisk = 0;
let saveStatus = "starting";
let lastSavedAt = 0;
let booted = false;
let recovery: RecoveryState | null = null;
let lifecycleAttached = false;
let lastLocal = 0;
let localPending = false;
let localTimer: number | null = null;

export function getSaveStatus() {
  return saveStatus;
}

export function getSaveInfo() {
  return {
    status: saveStatus,
    lastSavedAt,
    lastBackupAt: getLastBackupAt(),
  };
}

export function getRecoveryState(): RecoveryState | null {
  return recovery;
}

export function isRecoveryMode(): boolean {
  return recovery !== null && recovery.active;
}

/** Immediately back up the current in-memory state (used before import or restore). */
export async function createBackupNow(): Promise<boolean> {
  const snapshot: GameState = { ...state, lastWall: Date.now() };
  const raw = JSON.stringify(snapshot);
  return maybeWriteRollingBackup(raw, { force: true, kind: "manual" });
}


function writeLocal(data: string) {
  try {
    localStorage.setItem(KEY, data);
    saveStatus = "saved";
    lastSavedAt = Date.now();
  } catch {
    saveStatus = "save failed";
  }
  lastLocal = Date.now();
  localPending = false;
  if (localTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(localTimer);
    localTimer = null;
  }
}

function persist(force = false) {
  if (!booted) return "";
  state.lastWall = Date.now();
  const data = JSON.stringify(state);
  const saver = getElectronBridge();
  if (saver) {
    try {
      saver.save(data);
      saveStatus = "saved";
      lastSavedAt = Date.now();
    } catch {
      saveStatus = "save failed";
    }
    void maybeWriteRollingBackup(data);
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
    if (localTimer === null && typeof window !== "undefined") {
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
    void phoneSave(data, () => { saveStatus = "saved"; lastSavedAt = Date.now(); });
    void maybeWriteRollingBackup(data);
  }
  return data;
}

if (typeof window !== "undefined") {
  (window as Window & { __flushBotSave?: () => string }).__flushBotSave = () => persist(true);
}

function pickBestHydrated(candidates: string[]): GameState | null {
  let best: GameState | null = null;
  let bestWall = -1;
  for (const raw of candidates) {
    try {
      const parsed: unknown = JSON.parse(raw);
      const hydrated = hydrateSave(parsed);
      if (!hydrated) continue;
      const wall = hydrated.lastWall || 0;
      if (wall >= bestWall) {
        best = hydrated;
        bestWall = wall;
      }
    } catch {
      /* ignore unparseable candidate */
    }
  }
  return best;
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => fn());
}

export function getGame() {
  return state;
}

export function commit(next: GameState) {
  state = next;
  notify();
  persist();
}

/** Back up the current game, then replace state with a hydrated imported save. */
export async function importHydratedSave(next: GameState): Promise<GameState | null> {
  const hydrated = hydrateSave(next);
  if (!hydrated) return null;
  if (booted) {
    await createBackupNow();
  }
  state = hydrated;
  recovery = null;
  booted = true;
  if (typeof window !== "undefined") {
    (window as Window & { __saveReady?: boolean }).__saveReady = true;
  }
  persist(true);
  notify();
  return state;
}

/** Back up the current game (if booted), then restore a backup entry by id. */
export async function restoreBackup(id: string): Promise<GameState | null> {
  const backups = await listBackups();
  const entry = backups.find((b) => b.id === id);
  if (!entry) return null;
  const hydrated = validateBackupRaw(entry.raw);
  if (!hydrated) return null;
  if (booted) {
    await createBackupNow();
  }
  state = hydrated;
  recovery = null;
  booted = true;
  if (typeof window !== "undefined") {
    (window as Window & { __saveReady?: boolean }).__saveReady = true;
  }
  persist(true);
  notify();
  return state;
}

/** Recovery action: import a save code or raw JSON string and resume autosave. */
export async function recoverFromImport(input: string): Promise<GameState | null> {
  const hydrated = decodeSaveInput(input);
  if (!hydrated) return null;
  state = hydrated;
  recovery = null;
  booted = true;
  if (typeof window !== "undefined") {
    (window as Window & { __saveReady?: boolean }).__saveReady = true;
  }
  persist(true);
  notify();
  return state;
}

/** Recovery action: start a brand-new game after user confirmation and resume autosave. */
export function recoverStartNew(): GameState {
  recovery = null;
  booted = true;
  if (typeof window !== "undefined") {
    (window as Window & { __saveReady?: boolean }).__saveReady = true;
  }
  hardReset();
  return state;
}

function attachLifecycleListeners() {
  if (lifecycleAttached || typeof window === "undefined" || typeof document === "undefined") return;
  lifecycleAttached = true;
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

export async function bootGame() {
  const saver = getElectronBridge();
  const candidates: (string | null)[] = [];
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
    const loaded = await saver.load().catch(() => null);
    candidates.push(injected, loaded);
  } else {
    const phoneSave = await phoneLoad();
    const dbSave = await idbLoad();
    let localSave: string | null = null;
    try {
      if (typeof localStorage !== "undefined") localSave = localStorage.getItem(KEY) || localStorage.getItem(LEGACY_STORAGE.key);
    } catch {
      /* ignore localStorage read failure */
    }
    candidates.push(phoneSave, dbSave, localSave);
    console.log("[save] phone", !!phoneSave, "db", !!dbSave, "local", !!localSave);
  }

  const existing = candidates.filter((c): c is string => typeof c === "string" && c.trim().length > 0);

  if (existing.length > 0) {
    const hydrated = pickBestHydrated(existing);
    if (!hydrated) {
      // Never overwrite an existing corrupted save. Surface recovery mode with any valid backups.
      const backups = await listBackups();
      booted = false;
      saveStatus = "load failed";
      recovery = {
        active: true,
        reason: "Your saved game could not be read. Your existing save data has not been overwritten.",
        rawCandidates: existing,
        backups,
      };
      console.error("[save] load failed: existing save data could not be hydrated; entering recovery mode");
      notify();
      attachLifecycleListeners();
      return;
    }

    const away = Math.max(0, (Date.now() - (hydrated.lastWall || Date.now())) / 1000);
    try {
      state = applyOffline(hydrated, away);
    } catch {
      state = hydrated;
    }
    console.log("[save] loaded", state.credits, "credits", state.bots?.length, "bots");
    state = repairIds(state);
    state = freeStuckBots(state);
    // Drop the previous session's rebirth-shop ping and advance the belt for the time away.
    state = refreshShopAfterAway(state, away);
    restoreAchievements(state);
  } else {
    console.log("[save] no save string reached the page");
    state = createGame(1);
  }

  recovery = null;
  notify();
  if (typeof window !== "undefined") {
    (window as Window & { __saveReady?: boolean }).__saveReady = true;
  }
  booted = true;
  persist(true);
  attachLifecycleListeners();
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
  if (!booted || (typeof document !== "undefined" && document.hidden)) return;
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
    state = freeStuckBots(next);
    notify();
    persist(true);
  } catch (err) {
    console.error("[save] resume catch-up failed", err);
  }
}

export function startLoop() {
  let last = performance.now();
  let lastPaint = 0;
  let running = true;
  const tick = (now: number) => {
    if (!running) return;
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
        notify();
        persist();
      }
    } catch (e) {
      console.error(e);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => {
    running = false;
  };
}

export function hardReset() {
  try {
    if (typeof localStorage !== "undefined") localStorage.removeItem(KEY);
  } catch {
    /* ignore localStorage remove error */
  }
  void phoneClear();
  try {
    state = createGame(Math.floor(Math.random() * 1e9) || Date.now());
  } catch (err) {
    console.error("[save] reset failed", err);
    state = createGame(1);
  }
  persist(true);
  notify();
}

/** Internal test helper to reset module state between Node test cases. */
export function __resetStoreForTests() {
  state = createGame(1);
  booted = false;
  recovery = null;
  saveStatus = "starting";
  lastSavedAt = 0;
  resetLastBackupAt();
  lastDisk = 0;
  lastLocal = 0;
  localPending = false;
  if (localTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(localTimer);
    localTimer = null;
  }
}
