import type { GameState, MiniGame, TypeId, Variant } from "../types";
import { CORRUPTION_INDEX_BOTS, ICONIC_BOTS } from "../catalog";
import { normalizeUnlockedCosmetics, normalizeEquippedCosmetics } from "../cosmetics";

export const RELIC_MUTATION_MULT = 1.35;
export const UPGRADE_PITY_LIMIT = 10;
export const CORRUPTED_VARIANT: Variant = 11;
export type CorruptionMilestoneDef = {
  id: string;
  label: string;
  goal: number;
  shards: number;
  prisms: number;
};

export const CORRUPTION_INDEX_MILESTONES: readonly CorruptionMilestoneDef[] = [
  { id: "c_5", label: "5 Corrupted Bots", goal: 5, shards: 10, prisms: 0 },
  { id: "c_10", label: "10 Corrupted Bots", goal: 10, shards: 20, prisms: 2 },
  { id: "c_25", label: "25 Corrupted Bots", goal: 25, shards: 40, prisms: 4 },
  { id: "c_50", label: "50 Corrupted Bots", goal: 50, shards: 75, prisms: 6 },
  { id: "c_all", label: "Full Corruption Index", goal: CORRUPTION_INDEX_BOTS.length, shards: 150, prisms: 12 },
];

export function isCorruptedVariant(v: number): boolean {
  return v === CORRUPTED_VARIANT;
}

export type CorruptionIndexTierDef = {
  id: string;
  label: string;
  pct: number;
  goal: number;
  shards: number;
  prisms: number;
  cosmeticReward?: boolean;
  fallbackShards?: number;
  fallbackPrisms?: number;
};

export const CORRUPTION_INDEX_TOTAL = CORRUPTION_INDEX_BOTS.length;

export const CORRUPTION_INDEX_TIERS: readonly CorruptionIndexTierDef[] = [
  { id: "ci_25", label: "Tier 1", pct: 25, goal: Math.ceil(CORRUPTION_INDEX_TOTAL * 0.25), shards: 10, prisms: 0 },
  { id: "ci_50", label: "Tier 2", pct: 50, goal: Math.ceil(CORRUPTION_INDEX_TOTAL * 0.5), shards: 0, prisms: 2 },
  { id: "ci_75", label: "Tier 3", pct: 75, goal: Math.ceil(CORRUPTION_INDEX_TOTAL * 0.75), shards: 20, prisms: 2 },
  {
    id: "ci_100",
    label: "Tier 4",
    pct: 100,
    goal: CORRUPTION_INDEX_TOTAL,
    shards: 0,
    prisms: 0,
    cosmeticReward: true,
    fallbackShards: 15,
    fallbackPrisms: 3,
  },
];

export const CORRUPTION_VOID_THEME_ID = "theme-corrupted-void";

/** Old points-track tier -> equivalent Corruption Index tier (T4 is handled by theme ownership + fallback). */
export const OLD_TRACK_TO_INDEX_TIER: Record<string, string> = { t1: "ci_25", t2: "ci_50", t3: "ci_75" };

export const INACTIVE_PRISM_INCOME = 500;
export function isPrismVariant(v: number): boolean {
  return v === 8 || v === 9 || v === 10;
}

export function botIndexProgress(variants: number[] | undefined): {
  count: number;
  baseCount: number;
  hasPrism: boolean;
  prismSubVariants: Variant[];
  complete: boolean;
} {
  const list = Array.isArray(variants) ? variants : [];
  const baseCount = new Set(list.filter((v) => Number.isFinite(v) && v >= 1 && v <= 7)).size;
  const prismSubVariants = ([8, 9, 10] as Variant[]).filter((v) => list.includes(v));
  const hasPrism = prismSubVariants.length > 0;
  const count = baseCount + (hasPrism ? 1 : 0);
  return { count, baseCount, hasPrism, prismSubVariants, complete: baseCount >= 7 && hasPrism };
}


export const FREE_SHARDS = false;
export function shardCost(n: number) {
  return FREE_SHARDS ? 0 : n;
}

export function rand(s: GameState) {
  s.rng = (s.rng * 1664525 + 1013904223) >>> 0;
  return s.rng / 2 ** 32;
}

export const EXTRA_STAT_KEYS = [
  "creditsSpent", "peakIncomePerSec", "totalShardsEarned", "totalChipsEarned", "totalPrismsEarned", "totalTaps", "critTaps", "playTimeSec",
  "botsBought", "botsBuilt", "botsSold", "botsScrapped", "pulls", "highestVariant",
  "missionsWon", "missionsFailed", "upgradesAttempted", "upgradesWon", "upgradesFailed",
] as const;

/** Fill in any stat added in v1.0.60 (or corrupted) so older saves keep working. */
export function normalizeStats(s: GameState) {
  if (!s.stats || typeof s.stats !== "object") s.stats = { lifetimeCredits: 0, periodIncome: 0, superIncome: [], rebirths: s.rebirth ?? 0, fusions: 0, missions: 0 };
  const st = s.stats;
  if (!Array.isArray(st.superIncome)) st.superIncome = [];
  for (const k of ["lifetimeCredits", "periodIncome", "rebirths", "fusions", "missions"] as const) {
    if (!Number.isFinite(st[k])) st[k] = 0;
  }
  for (const k of EXTRA_STAT_KEYS) {
    if (!Number.isFinite(st[k])) st[k] = 0;
  }
}

export function bumpStat(s: GameState, key: (typeof EXTRA_STAT_KEYS)[number], n = 1) {
  ensureMeta(s);
  if (!Number.isFinite(n) || n === 0) return;
  s.stats![key] = (s.stats![key] ?? 0) + n;
}

export function noteHighestVariant(s: GameState, variant: number) {
  ensureMeta(s);
  if (Number.isFinite(variant) && variant > (s.stats!.highestVariant ?? 0)) s.stats!.highestVariant = variant;
}

export function noteSpend(s: GameState, amount: number) {
  if (amount > 0) bumpStat(s, "creditsSpent", amount);
}

export function normalizeCosmetics(s: GameState) {
  s.unlockedCosmetics = normalizeUnlockedCosmetics(s.unlockedCosmetics);
  s.equippedCosmetics = normalizeEquippedCosmetics(s.equippedCosmetics, s.unlockedCosmetics);
  if (s.lastCosmeticPull === undefined) s.lastCosmeticPull = null;
}

export function ensureMeta(s: GameState) {
  normalizeStats(s);
  if (!Number.isFinite(s.prisms)) s.prisms = 0;
  if (!s.achievements) s.achievements = [];
  if (!s.buildQueue) s.buildQueue = [];
  if (!s.missionQueue) s.missionQueue = [];
  if (!s.ownedIconics) s.ownedIconics = [];
  s.companion = s.companion ?? null;
  normalizeCosmetics(s);
}

export const ICONIC_NAMES = new Set(ICONIC_BOTS.map((d) => d.name));

/** True for an Iconic bot, stored bot, or build. Builds finished before v1.0.65 lost the
 * `iconic` flag, so the iconic rarity or an Iconic-only name also counts. */
export function isIconicEntry(x: { name?: string; iconic?: boolean; rarity?: string } | null | undefined) {
  if (!x) return false;
  return !!x.iconic || x.rarity === "iconic" || (!!x.name && ICONIC_NAMES.has(x.name));
}

/**
 * v1.0.65: true when this Iconic is anywhere the player holds it: on the floor (bot area),
 * in storage, or still building (build or fusion station). One copy of each Iconic at a time.
 */
export function ownsIconic(s: GameState, name: string): boolean {
  const hit = (x: { name?: string; iconic?: boolean; rarity?: string }) => x?.name === name && isIconicEntry(x);
  return (s.bots ?? []).some(hit)
    || (s.storage ?? []).some(hit)
    || (s.builds ?? []).some(hit)
    || (s.fusionBuilds ?? []).some(hit);
}

/** How many of the 10 Iconics the player currently holds (each counted once). */
export function ownedIconicCount(s: GameState): number {
  return ICONIC_BOTS.filter((d) => ownsIconic(s, d.name)).length;
}

/**
 * Restore the Iconic flag and trait on Iconics that finished building before v1.0.65, when
 * builds dropped both. Does not remove anything, so existing saves keep every bot.
 */
export function restoreIconicFlags(s: GameState) {
  const fix = (x: { name?: string; iconic?: boolean; rarity?: string; boost?: string } | null | undefined) => {
    if (!x || !isIconicEntry(x)) return;
    x.iconic = true;
    if (!x.boost) {
      const def = ICONIC_BOTS.find((d) => d.name === x.name);
      if (def?.boost) x.boost = def.boost;
    }
  };
  for (const d of s.bots ?? []) fix(d);
  for (const d of s.storage ?? []) fix(d);
  for (const b of s.builds ?? []) fix(b);
  for (const b of s.fusionBuilds ?? []) fix(b);
  return s;
}


export function isBotOnExpedition(s: GameState, botId: string): boolean {
  const active = s.eventData?.expedition?.active;
  return !!active && !active.claimed && active.botIds.includes(botId);
}


/** v1.5.5: Core Reforging opens at rebirth 9. Shards start at 30 and rise by 3 per extra rebirth, capped at 60. */
export const CORE_REFORGING_MIN_REBIRTH = 9;
export const CORE_REFORGING_SHARDS_START = 30;
export const CORE_REFORGING_SHARDS_STEP = 3;
export const CORE_REFORGING_SHARDS_CAP = 60;
export function coreReforgingShardsFor(rebirth: number): number {
  const r = Number.isFinite(rebirth) ? Math.floor(rebirth) : 0;
  const extra = Math.max(0, r - CORE_REFORGING_MIN_REBIRTH);
  return Math.min(CORE_REFORGING_SHARDS_CAP, CORE_REFORGING_SHARDS_START + CORE_REFORGING_SHARDS_STEP * extra);
}

export function coreReforgingPreview(s: GameState) {
  return coreReforgingShardsFor(s.rebirth ?? 0);
}

export function markSeen(s: GameState, type: TypeId, name: string, variant: Variant) {
  const key = `${type}:${name}`;
  if (!s.seen[key]) s.seen[key] = [];
  if (!s.seen[key].includes(variant)) s.seen[key].push(variant);
}


export function typeOwned(s: GameState, type: TypeId) {
  return s.bots.filter((d) => d.type === type).length;
}

export const STORAGE_MAX = 100;

export function storageFull(s: GameState) {
  if (s.storage.length < STORAGE_MAX) return false;
  s.feedback.push({ text: "Storage full. Build or scrap first.", amount: 0, at: Date.now() });
  return true;
}


/** v1.0.65 Tap Overdrive: 100 manual taps start 15 s of 2x build speed and 2x tap power. */
export const OVERDRIVE_TAPS = 100;
export const OVERDRIVE_SECONDS = 15;
export const OVERDRIVE_MULT = 2;

/** Fill in Tap Overdrive fields on older saves and clamp bad values. */
export function normalizeOverdrive(s: GameState) {
  const taps = Number(s.overdriveTaps);
  s.overdriveTaps = Number.isFinite(taps) ? Math.max(0, Math.min(OVERDRIVE_TAPS - 1, Math.floor(taps))) : 0;
  const left = Number(s.overdriveLeft);
  s.overdriveLeft = Number.isFinite(left) ? Math.max(0, Math.min(OVERDRIVE_SECONDS, left)) : 0;
  if (s.overdriveLeft > 0) s.overdriveTaps = 0;
}

export function overdriveActive(s: GameState) {
  return Number.isFinite(s.overdriveLeft) && (s.overdriveLeft ?? 0) > 0;
}

/** 2 while Tap Overdrive is active, otherwise 1. */
export function overdriveMult(s: GameState) {
  return overdriveActive(s) ? OVERDRIVE_MULT : 1;
}

export function tickOverdrive(s: GameState, dt: number) {
  if (!((s.overdriveLeft ?? 0) > 0)) {
    if (s.overdriveLeft !== 0 && s.overdriveLeft !== undefined) s.overdriveLeft = 0;
    return;
  }
  s.overdriveLeft = Math.max(0, s.overdriveLeft! - Math.max(0, dt));
  if (s.overdriveLeft <= 1e-9) {
    // Overdrive over: meter starts empty again.
    s.overdriveLeft = 0;
    s.overdriveTaps = 0;
  }
}

export type SimState = GameState & { minigames?: MiniGame[] };

export function missionsOf(s: GameState): MiniGame[] {
  const st = s as SimState;
  if (!st.minigames) st.minigames = [];
  return st.minigames;
}

export function fmtCredits(n: number) {
  return Math.floor(n).toLocaleString("en-US");
}

/** v1.0.64: mission credit payouts are multiplied by this (was 1). */

export function botNames(s: GameState, ids: string[] | undefined) {
  const names = (ids ?? []).map((id) => s.bots.find((d) => d.id === id)?.name).filter(Boolean) as string[];
  return names.length ? names.join(", ") : "Bot";
}

/**
 * Finish one minigame mission: roll success/failure, pay rewards on success,
 * update stats/quests, free the assigned bots, and record a notice.
 */

export function moveIdFront(queue: string[], id: string): string[] {
  if (!queue.includes(id)) return queue;
  return [id, ...queue.filter((q) => q !== id)];
}


export function pushFeedback(s: GameState, text: string) {
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text, amount: 0, at: Date.now(), crit: true });
}

/** One-time permanent purchase: unlocks a second companion slot. */
