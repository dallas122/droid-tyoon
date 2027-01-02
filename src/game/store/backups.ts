import type { GameState } from "../types";
import {
  BACKUP_INTERVAL_MS,
  DAILY_SLOT,
  ROTATING_SLOTS,
  getElectronBridge,
  todayKey,
  type BackupEntry,
} from "./types";
import { hydrateSave, summarizeSave } from "./hydrate";
import { idbPutBackup, idbReadAllBackups, idbReadLegacyBackups } from "./idb";
import { phoneLoadBackup, phoneSaveBackup } from "./nativeStorage";

let lastBackupAt = 0;

export function getLastBackupAt(): number {
  return lastBackupAt;
}

export function resetLastBackupAt(): void {
  lastBackupAt = 0;
}

export function validateBackupRaw(raw: string): GameState | null {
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

