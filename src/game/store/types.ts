import type { GameState } from "../types";

export const KEY = "tavren-forge";
export const KEY_BAK = "tavren-forge-bak";
export const FILE = "tavren-forge-save.json";
export const FILE_BAK = "tavren-forge-save.bak.json";
export const DB_NAME = "tavren-forge";
export const DB_VERSION = 2;
export const ROTATING_SLOTS = ["slot-0", "slot-1", "slot-2"] as const;
export const DAILY_SLOT = "daily";
export const BACKUP_INTERVAL_MS = 5 * 60 * 1000;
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

export interface ElectronSaveBridge {
  load: () => Promise<string | null>;
  save: (data: string) => void;
  path?: () => Promise<string | undefined>;
  loadBackup?: () => Promise<string | null>;
  saveBackup?: (data: string) => void;
}

export function getElectronBridge(): ElectronSaveBridge | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as Window & { botSave?: ElectronSaveBridge }).botSave;
}

export function todayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export type HydratedGameState = GameState;
