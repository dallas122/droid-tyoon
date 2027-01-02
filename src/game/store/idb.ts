import { LEGACY_STORAGE } from "../legacyMigration";
import { DAILY_SLOT, DB_NAME, DB_VERSION, ROTATING_SLOTS, type BackupEntry } from "./types";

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

export async function idbLoadLegacy(): Promise<string | null> {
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

export async function idbReadLegacyBackups(): Promise<BackupEntry[]> {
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

export async function idbLoad(): Promise<string | null> {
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

export function idbSave(data: string) {
  openDb()
    .then((db) => {
      const tx = db.transaction("save", "readwrite");
      tx.objectStore("save").put(data, "game");
    })
    .catch(() => {
      /* ignore IndexedDB write failure */
    });
}

export async function idbReadAllBackups(): Promise<BackupEntry[]> {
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

export async function idbPutBackup(slotKey: string, entry: BackupEntry): Promise<boolean> {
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
