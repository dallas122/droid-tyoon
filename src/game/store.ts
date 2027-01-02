import {
  applyOffline,
  createGame,
  freeStuckBots,
  repairIds,
  step,
  restoreAchievements,
  normalizeStats,
  refreshShopAfterAway,
  migrateUpgradePity,
  restoreIconicFlags,
  normalizeOverdrive,
  normalizeCosmetics,
  syncWeeklyEvent,
  syncWeeklyGoals,
  normalizeEventData,
  migrateCorruptionIndexTiers,
  normalizePrismRerolls,
} from "./sim";
import { registerPlugin } from "@capacitor/core";
import type { GameState } from "./types";
import { LEGACY_SAVE_CODE_PREFIX, LEGACY_STORAGE, migrateLegacySaveData } from "./legacyMigration";
import { normalizeStoryAndOnboarding } from "./story";
import { normalizeHandForge } from "./handForge";
import { normalizeIncidents } from "./incidents";

const KEY = "tavren-forge";
const KEY_BAK = "tavren-forge-bak";
const FILE = "tavren-forge-save.json";
const FILE_BAK = "tavren-forge-save.bak.json";
const DB_NAME = "tavren-forge";
const DB_VERSION = 2;
const ROTATING_SLOTS = ["slot-0", "slot-1", "slot-2"] as const;
const DAILY_SLOT = "daily";
const BACKUP_INTERVAL_MS = 5 * 60 * 1000;
export const SAVE_CODE_PREFIX = "TF1:";

export interface SaveSummary {
  credits: number;
  bots: number;
  rebirth: number;
  archive: number;
  lastWall: number;
}

export interface BackupEntry {
  id: string;
  label: string;
  kind: "auto" | "daily" | "manual" | "phone" | "electron";
  savedAt: number;
  day?: string;
  summary: SaveSummary;
  raw: string;
}

export interface RecoveryState {
  active: boolean;
  reason: string;
  rawCandidates: string[];
  backups: BackupEntry[];
}

interface ElectronSaveBridge {
  load: () => Promise<string | null>;
  save: (data: string) => void;
  path?: () => Promise<string | undefined>;
  loadBackup?: () => Promise<string | null>;
  saveBackup?: (data: string) => void;
}

let state: GameState = createGame(1);
const listeners = new Set<() => void>();
let lastDisk = 0;
let saveStatus = "starting";
let lastSavedAt = 0;
let lastBackupAt = 0;
let booted = false;
let recovery: RecoveryState | null = null;
let lifecycleAttached = false;

function getElectronBridge(): ElectronSaveBridge | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as Window & { botSave?: ElectronSaveBridge }).botSave;
}

function todayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function summarizeSave(game: GameState): SaveSummary {
  return {
    credits: Number.isFinite(game.credits) ? game.credits : 0,
    bots: Array.isArray(game.bots) ? game.bots.length : 0,
    rebirth: Number.isFinite(game.rebirth) ? game.rebirth : 0,
    archive: Number.isFinite(game.archive) ? game.archive : 0,
    lastWall: Number.isFinite(game.lastWall) ? game.lastWall : 0,
  };
}

/**
 * Single shared hydration path for boot load, import, and backup restore.
 * Returns null if the data is not a valid Bot Tycoon save.
 */
export function hydrateSave(parsed: unknown): GameState | null {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const raw = parsed as Partial<GameState>;
  const hasVersion = raw.version === 5;
  const hasCredits = typeof raw.credits === "number" && Number.isFinite(raw.credits);
  if (!hasVersion && !hasCredits) return null;

  try {
    const loaded = structuredClone(raw) as Partial<GameState>;
    migrateLegacySaveData(loaded as unknown as Record<string, unknown>);
    loaded.version = 5;
    if (typeof loaded.credits !== "number" || !Number.isFinite(loaded.credits)) loaded.credits = 0;
    else if (loaded.credits < 0) loaded.credits = 0;
    if (typeof loaded.shards !== "number" || !Number.isFinite(loaded.shards)) loaded.shards = 0;
    else if (loaded.shards < 0) loaded.shards = 0;
    if (typeof loaded.rebirth !== "number" || !Number.isFinite(loaded.rebirth)) loaded.rebirth = 0;
    else if (loaded.rebirth < 0) loaded.rebirth = 0;
    if (typeof loaded.archive !== "number" || !Number.isFinite(loaded.archive)) loaded.archive = 0;
    else if (loaded.archive < 0) loaded.archive = 0;
    if (typeof loaded.maxBots !== "number" || !Number.isFinite(loaded.maxBots)) loaded.maxBots = 10;
    if (typeof loaded.offlineCap !== "number" || !Number.isFinite(loaded.offlineCap) || loaded.offlineCap <= 0) {
      loaded.offlineCap = 21600;
    }
    if (typeof loaded.seed !== "number" || !Number.isFinite(loaded.seed)) loaded.seed = 1;
    if (typeof loaded.rng !== "number" || !Number.isFinite(loaded.rng)) loaded.rng = loaded.seed || 1;
    if (typeof loaded.serial !== "number" || !Number.isFinite(loaded.serial)) loaded.serial = 1;
    if (typeof loaded.lastWall !== "number" || !Number.isFinite(loaded.lastWall)) loaded.lastWall = Date.now();
    if (typeof loaded.company !== "string" || !loaded.company) loaded.company = "Tavren Forge";

    if (!Array.isArray(loaded.storage)) loaded.storage = [];
    if (!Array.isArray(loaded.builds)) loaded.builds = [];
    if (!Array.isArray(loaded.fusionBuilds)) loaded.fusionBuilds = [];
    if (!Array.isArray(loaded.bots)) loaded.bots = [];
    if (!loaded.shop || typeof loaded.shop !== "object") {
      loaded.shop = { offers: [], nextRefresh: 4, iconic: null, iconicUntil: 0 };
    }
    if (!Array.isArray(loaded.shop.offers)) loaded.shop.offers = [];
    if (typeof loaded.shop.nextRefresh !== "number" || !Number.isFinite(loaded.shop.nextRefresh)) {
      loaded.shop.nextRefresh = 4;
    }
    if (loaded.shop.iconic === undefined) loaded.shop.iconic = null;
    if (typeof loaded.shop.iconicUntil !== "number" || !Number.isFinite(loaded.shop.iconicUntil)) {
      loaded.shop.iconicUntil = 0;
    }
    if (!loaded.seen || typeof loaded.seen !== "object") loaded.seen = {};
    if (!Array.isArray(loaded.feedback)) loaded.feedback = [];
    if (!Array.isArray(loaded.jobs)) loaded.jobs = [];
    if (!Array.isArray(loaded.minigames)) loaded.minigames = [];
    if (!Array.isArray(loaded.goals)) loaded.goals = [];
    if (!Array.isArray(loaded.boughtOffers)) loaded.boughtOffers = [];
    if (typeof loaded.tapLevel !== "number" || !Number.isFinite(loaded.tapLevel)) loaded.tapLevel = 0;
    if (!loaded.upgrades || typeof loaded.upgrades !== "object") {
      loaded.upgrades = { tap: 0, money: 0, shop: 0, slots: 3, fusionSlots: 1 };
    }
    if (loaded.upgrades.fusionSlots === undefined) loaded.upgrades.fusionSlots = 1;
    if (!loaded.daily || typeof loaded.daily !== "object") {
      loaded.daily = { day: "", done: false, streak: 0, cycle: 0, nextAt: 0 };
    }
    if (loaded.daily.cycle === undefined) loaded.daily.cycle = 0;
    if (loaded.daily.nextAt === undefined) loaded.daily.nextAt = 0;
    if (loaded.notifiedRebirth === undefined) loaded.notifiedRebirth = false;
    if (loaded.notifiedIconic === undefined) loaded.notifiedIconic = false;
    if (typeof loaded.chips !== "number" || !Number.isFinite(loaded.chips)) loaded.chips = 0;
    else if (loaded.chips < 0) loaded.chips = 0;
    if (typeof loaded.prisms !== "number" || !Number.isFinite(loaded.prisms)) loaded.prisms = 0;
    else if (loaded.prisms < 0) loaded.prisms = 0;
    if (loaded.multiTap === undefined) loaded.multiTap = false;
    if (loaded.autoTapUntil === undefined) loaded.autoTapUntil = 0;
    if (loaded.autoTapReady === undefined) loaded.autoTapReady = 0;
    if (loaded.gachaPity === undefined) loaded.gachaPity = 0;
    if (loaded.upgradePity === undefined || !Number.isFinite(loaded.upgradePity)) loaded.upgradePity = 0;

    let hydrated = loaded as GameState;
    migrateUpgradePity(hydrated);
    restoreIconicFlags(hydrated);
    normalizeOverdrive(hydrated);
    normalizeCosmetics(hydrated);
    if (!Array.isArray(hydrated.missionNotices)) hydrated.missionNotices = [];
    if (!hydrated.stats || typeof hydrated.stats !== "object") {
      hydrated.stats = {
        lifetimeCredits: 0,
        periodIncome: 0,
        superIncome: [],
        rebirths: hydrated.rebirth ?? 0,
        fusions: 0,
        missions: 0,
      };
    }
    normalizeStats(hydrated);
    if (!Array.isArray(hydrated.achievements)) hydrated.achievements = [];
    if (!Array.isArray(hydrated.claimedAchievements)) hydrated.claimedAchievements = [];
    if (!Array.isArray(hydrated.buildQueue)) hydrated.buildQueue = [];
    if (!Array.isArray(hydrated.missionQueue)) hydrated.missionQueue = [];
    if (!Array.isArray(hydrated.ownedIconics)) hydrated.ownedIconics = [];
    if (hydrated.prismTier === undefined) hydrated.prismTier = 0;
    if (hydrated.companion === undefined) hydrated.companion = null;
    // v1.6.0 Shard Shop additions: sanitize, defaulting old saves to "not purchased".
    hydrated.companionSlot2 = hydrated.companionSlot2 === true;
    if (!hydrated.companionSlot2 || typeof hydrated.companion2 !== "string") hydrated.companion2 = null;
    if (hydrated.companion2 && hydrated.companion2 === hydrated.companion) hydrated.companion2 = null;
    hydrated.fusionInsurance = typeof hydrated.fusionInsurance === "number" && Number.isFinite(hydrated.fusionInsurance) ? Math.max(0, Math.floor(hydrated.fusionInsurance)) : 0;
    hydrated.rebirthSkip = hydrated.rebirthSkip === true;
    if (!hydrated.rebirthSkip || typeof hydrated.rebirthSkipIndex !== "number" || !Number.isInteger(hydrated.rebirthSkipIndex) || hydrated.rebirthSkipIndex < 0) {
      hydrated.rebirthSkipIndex = null;
    }
    if (!Array.isArray(hydrated.rebirthNeed)) hydrated.rebirthNeed = [];
    if (hydrated.combo === undefined) hydrated.combo = 0;
    if (hydrated.comboTimer === undefined) hydrated.comboTimer = 0;
    if (typeof hydrated.offlineEfficiencyLevel !== "number" || !Number.isFinite(hydrated.offlineEfficiencyLevel)) {
      hydrated.offlineEfficiencyLevel = 0;
    } else {
      hydrated.offlineEfficiencyLevel = Math.max(0, Math.min(2, Math.floor(hydrated.offlineEfficiencyLevel)));
    }
    if (hydrated.offlineSummary === undefined) hydrated.offlineSummary = null;
    syncWeeklyGoals(hydrated);
    normalizePrismRerolls(hydrated);
    migrateCorruptionIndexTiers(hydrated);
    syncWeeklyEvent(hydrated);
    normalizeEventData(hydrated);
    normalizeStoryAndOnboarding(hydrated);
    normalizeHandForge(hydrated);
    normalizeIncidents(hydrated);

    hydrated = repairIds(hydrated);
    hydrated = freeStuckBots(hydrated);
    restoreAchievements(hydrated);
    return hydrated;
  } catch {
    return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Encode a GameState into a copyable TF1: base64 save code. */
export function encodeSaveCode(game: GameState): string {
  const json = JSON.stringify(game);
  const bytes = new TextEncoder().encode(json);
  return SAVE_CODE_PREFIX + bytesToBase64(bytes);
}

const INVISIBLE_CHARS = /[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;

const SAVE_CODE_HEADER = new RegExp(
  "^[^\\p{L}\\p{N}]*(?:" +
    [SAVE_CODE_PREFIX, LEGACY_SAVE_CODE_PREFIX].map((prefix) => prefix.slice(0, -1)).join("|") +
    ")\\s*[:：]",
  "iu",
);

/**
 * Decode either a prefixed base64 save code or raw JSON text and validate through hydrateSave.
 * Prefixed codes tolerate characters commonly added by copying and pasting.
 * Returns null for any invalid or non-save input.
 */
export function decodeSaveInput(input: string): GameState | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    let jsonText = trimmed.replace(INVISIBLE_CHARS, "").trim();
    if (jsonText.startsWith("{")) {
      // Preserve the exact contents of valid raw JSON, including its text fields.
      if (trimmed.startsWith("{")) return hydrateSave(JSON.parse(trimmed));
      return hydrateSave(JSON.parse(jsonText));
    }

    // Restore characters that may have been percent-encoded when copying a code.
    jsonText = jsonText.replace(/%(3A|2B|2F|3D)/gi, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    );
    const header = SAVE_CODE_HEADER.exec(jsonText);
    if (header) {
      let b64 = jsonText
        .slice(header[0].length)
        .replace(/\\(?:r\\n|[nrt])/g, "")
        .replace(/-/g, "+")
        .replace(/_/g, "/")
        .replace(/[^A-Za-z0-9+/]/g, "");
      if (!b64 || b64.length % 4 === 1) return null;
      if (b64.length % 4 !== 0) b64 += "=".repeat(4 - (b64.length % 4));
      const bytes = base64ToBytes(b64);
      jsonText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    }
    const parsed: unknown = JSON.parse(jsonText);
    return hydrateSave(parsed);
  } catch {
    return null;
  }
}

function openDbByName(dbName: string): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB unavailable"));
  }
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("save")) db.createObjectStore("save");
      if (!db.objectStoreNames.contains("backups")) db.createObjectStore("backups");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function openDb(): Promise<IDBDatabase> {
  return openDbByName(DB_NAME);
}

async function idbLoadLegacy(): Promise<string | null> {
  try {
    const db = await openDbByName(LEGACY_STORAGE.dbName);
    if (!db.objectStoreNames.contains("save")) return null;
    const primary = await new Promise<string | null>((resolve) => {
      const tx = db.transaction("save", "readonly");
      const get = tx.objectStore("save").get("game");
      get.onsuccess = () => resolve((get.result as string) || null);
      get.onerror = () => resolve(null);
    });
    if (primary) return primary;
    // v1.7.4: an empty legacy DB used to recurse into itself forever.
    return null;
  } catch {
    return null;
  }
}

async function idbReadLegacyBackups(): Promise<BackupEntry[]> {
  try {
    const db = await openDbByName(LEGACY_STORAGE.dbName);
    if (!db.objectStoreNames.contains("backups")) return [];
    return await new Promise((resolve) => {
      const tx = db.transaction("backups", "readonly");
      const store = tx.objectStore("backups");
      const keys = [...ROTATING_SLOTS, DAILY_SLOT];
      const found: BackupEntry[] = [];
      let pending = keys.length;
      if (pending === 0) return resolve([]);
      for (const key of keys) {
        const req = store.get(key);
        req.onsuccess = () => {
          const val = req.result as BackupEntry | undefined;
          if (val && typeof val.raw === "string") found.push(val);
          pending -= 1;
          if (pending === 0) resolve(found);
        };
        req.onerror = () => {
          pending -= 1;
          if (pending === 0) resolve(found);
        };
      }
    });
  } catch {
    return [];
  }
}

async function idbLoad(): Promise<string | null> {
  let primary: string | null = null;
  try {
    const db = await openDb();
    primary = await new Promise((resolve) => {
      const tx = db.transaction("save", "readonly");
      const get = tx.objectStore("save").get("game");
      get.onsuccess = () => resolve((get.result as string) || null);
      get.onerror = () => resolve(null);
    });
  } catch {
    primary = null;
  }
  // v1.7.4: web/PWA players whose pre-rebrand save lives only in the old
  // "droid-tycoon" IndexedDB still get it migrated on boot.
  if (primary) return primary;
  return await idbLoadLegacy();
}

function idbSave(data: string) {
  openDb()
    .then((db) => {
      const tx = db.transaction("save", "readwrite");
      tx.objectStore("save").put(data, "game");
    })
    .catch(() => {
      /* ignore IndexedDB write failure */
    });
}

async function idbReadAllBackups(): Promise<BackupEntry[]> {
  try {
    const db = await openDb();
    if (!db.objectStoreNames.contains("backups")) return [];
    return await new Promise((resolve) => {
      const tx = db.transaction("backups", "readonly");
      const store = tx.objectStore("backups");
      const keys = [...ROTATING_SLOTS, DAILY_SLOT];
      const found: BackupEntry[] = [];
      let pending = keys.length;
      if (pending === 0) return resolve([]);
      for (const key of keys) {
        const req = store.get(key);
        req.onsuccess = () => {
          const val = req.result as BackupEntry | undefined;
          if (val && typeof val.raw === "string") found.push(val);
          pending -= 1;
          if (pending === 0) resolve(found);
        };
        req.onerror = () => {
          pending -= 1;
          if (pending === 0) resolve(found);
        };
      }
    });
  } catch {
    return [];
  }
}

async function idbPutBackup(slotKey: string, entry: BackupEntry): Promise<boolean> {
  try {
    const db = await openDb();
    if (!db.objectStoreNames.contains("backups")) return false;
    return await new Promise((resolve) => {
      const tx = db.transaction("backups", "readwrite");
      tx.objectStore("backups").put(entry, slotKey);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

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
  } catch {
    /* ignore missing or non-native Filesystem */
  }
  try {
    const got = await Preferences.get({ key: KEY });
    if (got.value) return got.value;
  } catch {
    /* ignore missing or non-native Preferences */
  }
  try {
    const legacyFile = await Filesystem.readFile({ path: LEGACY_STORAGE.file, directory: "DATA" });
    if (typeof legacyFile.data === "string" && legacyFile.data) return legacyFile.data;
  } catch { /* ignore */ }
  try {
    const legacyPref = await Preferences.get({ key: LEGACY_STORAGE.key });
    if (legacyPref.value) return legacyPref.value;
  } catch { /* ignore */ }
  return null;
}

async function phoneLoadBackup(): Promise<string | null> {
  try {
    const file = await Filesystem.readFile({ path: FILE_BAK, directory: "DATA" });
    if (typeof file.data === "string" && file.data) return file.data;
  } catch {
    /* ignore missing phone backup file */
  }
  try {
    const got = await Preferences.get({ key: KEY_BAK });
    if (got.value) return got.value;
  } catch {
    /* ignore missing phone backup preference */
  }
  try {
    const legacyFile = await Filesystem.readFile({ path: LEGACY_STORAGE.fileBak, directory: "DATA" });
    if (typeof legacyFile.data === "string" && legacyFile.data) return legacyFile.data;
  } catch { /* ignore */ }
  try {
    const legacyPref = await Preferences.get({ key: LEGACY_STORAGE.keyBak });
    if (legacyPref.value) return legacyPref.value;
  } catch { /* ignore */ }
  return null;
}

async function phoneSave(data: string) {
  let ok = false;
  try {
    await Filesystem.writeFile({ path: FILE, data, directory: "DATA", recursive: true });
    ok = true;
  } catch {
    /* ignore non-native Filesystem */
  }
  try {
    await Preferences.set({ key: KEY, value: data });
    ok = true;
  } catch {
    /* ignore non-native Preferences */
  }
  if (ok) {
    saveStatus = "saved";
    lastSavedAt = Date.now();
  }
  return ok;
}

async function phoneSaveBackup(data: string): Promise<boolean> {
  let ok = false;
  try {
    await Filesystem.writeFile({ path: FILE_BAK, data, directory: "DATA", recursive: true });
    ok = true;
  } catch {
    /* ignore non-native Filesystem */
  }
  try {
    await Preferences.set({ key: KEY_BAK, value: data });
    ok = true;
  } catch {
    /* ignore non-native Preferences */
  }
  return ok;
}

async function phoneClear() {
  try {
    await Filesystem.deleteFile({ path: FILE, directory: "DATA" });
  } catch {
    /* ignore delete error */
  }
  try {
    await Preferences.remove({ key: KEY });
  } catch {
    /* ignore remove error */
  }
}

export function getSaveStatus() {
  return saveStatus;
}

export function getSaveInfo() {
  return {
    status: saveStatus,
    lastSavedAt,
    lastBackupAt,
  };
}

export function getRecoveryState(): RecoveryState | null {
  return recovery;
}

export function isRecoveryMode(): boolean {
  return recovery !== null && recovery.active;
}

function validateBackupRaw(raw: string): GameState | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return hydrateSave(parsed);
  } catch {
    return null;
  }
}

/**
 * Write rolling backups (3 rotating slots every 5 min + 1 daily slot) in IndexedDB,
 * plus phone/Electron backup copies when available.
 * Only stores strings that parse and pass hydrateSave.
 */
export async function maybeWriteRollingBackup(
  raw: string,
  options?: { force?: boolean; kind?: "auto" | "manual"; now?: number },
): Promise<boolean> {
  const hydrated = validateBackupRaw(raw);
  if (!hydrated) return false;

  const now = options?.now ?? Date.now();
  const force = options?.force === true;
  const kind = options?.kind ?? "auto";
  const summary = summarizeSave(hydrated);
  const day = todayKey(now);

  const existing = await idbReadAllBackups();
  const byId = new Map<string, BackupEntry>(existing.map((e) => [e.id, e]));

  let wrote = false;

  // 1. Daily snapshot (once per calendar day)
  const existingDaily = byId.get(DAILY_SLOT);
  if (!existingDaily || existingDaily.day !== day) {
    const dailyEntry: BackupEntry = {
      id: DAILY_SLOT,
      label: "Daily backup",
      kind: "daily",
      savedAt: now,
      day,
      summary,
      raw,
    };
    if (await idbPutBackup(DAILY_SLOT, dailyEntry)) wrote = true;
  }

  // 2. Rotating slots (3 slots, at most every 5 minutes unless forced)
  const rotatingEntries = ROTATING_SLOTS.map((slot) => ({ slot, entry: byId.get(slot) }));
  const newestRotatingAt = rotatingEntries.reduce((max, x) => Math.max(max, x.entry?.savedAt ?? 0), 0);

  if (force || now - newestRotatingAt >= BACKUP_INTERVAL_MS) {
    // Pick first empty slot, otherwise oldest slot
    let target = rotatingEntries.find((x) => !x.entry)?.slot;
    if (!target) {
      rotatingEntries.sort((a, b) => (a.entry?.savedAt ?? 0) - (b.entry?.savedAt ?? 0));
      target = rotatingEntries[0]!.slot;
    }
    const slotNum = ROTATING_SLOTS.indexOf(target) + 1;
    const entry: BackupEntry = {
      id: target,
      label: kind === "manual" ? `Pre-change backup #${slotNum}` : `Auto backup #${slotNum}`,
      kind,
      savedAt: now,
      summary,
      raw,
    };
    if (await idbPutBackup(target, entry)) wrote = true;
    if (await phoneSaveBackup(raw)) wrote = true;
    const saver = getElectronBridge();
    if (saver?.saveBackup) {
      try {
        saver.saveBackup(raw);
        wrote = true;
      } catch {
        /* ignore electron backup write failure */
      }
    }
  }

  if (wrote) lastBackupAt = now;
  return wrote;
}

/** Immediately back up the current in-memory state (used before import or restore). */
export async function createBackupNow(): Promise<boolean> {
  const snapshot: GameState = { ...state, lastWall: Date.now() };
  const raw = JSON.stringify(snapshot);
  return maybeWriteRollingBackup(raw, { force: true, kind: "manual" });
}

/** List all valid backups from IndexedDB, phone storage, and Electron .bak, newest first. */
export async function listBackups(): Promise<BackupEntry[]> {
  const valid: BackupEntry[] = [];

  const primaryIdb = await idbReadAllBackups();
  const legacyIdb = await idbReadLegacyBackups();
  const seenIds = new Set(primaryIdb.map((e) => e.id));
  const idbEntries = [...primaryIdb, ...legacyIdb.filter((e) => !seenIds.has(e.id))];
  for (const entry of idbEntries) {
    const hydrated = validateBackupRaw(entry.raw);
    if (!hydrated) continue;
    valid.push({
      ...entry,
      summary: summarizeSave(hydrated),
    });
  }

  const saver = getElectronBridge();
  if (saver?.loadBackup) {
    try {
      const electronRaw = await saver.loadBackup();
      if (electronRaw) {
        const hydrated = validateBackupRaw(electronRaw);
        if (hydrated) {
          valid.push({
            id: "electron-bak",
            label: "Desktop .bak backup",
            kind: "electron",
            savedAt: hydrated.lastWall || Date.now(),
            summary: summarizeSave(hydrated),
            raw: electronRaw,
          });
        }
      }
    } catch {
      /* ignore electron backup read error */
    }
  } else {
    const phoneRaw = await phoneLoadBackup();
    if (phoneRaw) {
      const hydrated = validateBackupRaw(phoneRaw);
      if (hydrated) {
        const dup = valid.some(
          (v) =>
            Math.abs(v.summary.lastWall - hydrated.lastWall) < 2000 &&
            v.summary.credits === hydrated.credits &&
            v.summary.bots === hydrated.bots.length,
        );
        if (!dup) {
          valid.push({
            id: "phone-bak",
            label: "Device backup",
            kind: "phone",
            savedAt: hydrated.lastWall || Date.now(),
            summary: summarizeSave(hydrated),
            raw: phoneRaw,
          });
        }
      }
    }
  }

  valid.sort((a, b) => b.savedAt - a.savedAt);
  return valid;
}

let lastLocal = 0;
let localPending = false;
let localTimer: number | null = null;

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
    void phoneSave(data);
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
  lastBackupAt = 0;
  lastDisk = 0;
  lastLocal = 0;
  localPending = false;
  if (localTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(localTimer);
    localTimer = null;
  }
}
