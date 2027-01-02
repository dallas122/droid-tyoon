import { registerPlugin } from "@capacitor/core";
import { LEGACY_STORAGE } from "../legacyMigration";
import { FILE, FILE_BAK, KEY, KEY_BAK } from "./types";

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

export async function phoneLoad(): Promise<string | null> {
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

export async function phoneLoadBackup(): Promise<string | null> {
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

export async function phoneSave(data: string, onSaved?: () => void) {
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
    onSaved?.();
  }
  return ok;
}

export async function phoneSaveBackup(data: string): Promise<boolean> {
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

export async function phoneClear() {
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
