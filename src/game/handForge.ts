import type { GameState, HandForgeState, Rarity } from "./types";

/** 1 charge every 30 minutes of real time (including offline). */
export const HAND_FORGE_REGEN_MS = 30 * 60 * 1000;
export const HAND_FORGE_BASE_MAX = 3;
export const HAND_FORGE_ABS_MAX = 5;
/** Optional Shard Shop item: adds +1 max Hand-Forge charge (up to 5). */
export const CHARGE_CELL_COST = 25;

export const QUALITY_INCOME_MULT: Record<0 | 1 | 2, number> = {
  0: 1,
  1: 1.05,
  2: 1.1,
};

export const QUALITY_SHINY_CHANCE: Record<0 | 1 | 2, number> = {
  0: 0.0005,
  1: 0.001,
  2: 0.002,
};

export const QUALITY_CORRUPTED_CHANCE: Record<0 | 1 | 2, number> = {
  0: 0.05,
  1: 0.06,
  2: 0.075,
};

export type HandForgeHit = "perfect" | "good" | "loose";

export type HandForgeScore = {
  score: number;
  quality: 0 | 1 | 2;
  label: "Standard" | "Fine" | "Masterwork";
  perfectCount: number;
  goodCount: number;
  looseCount: number;
};

export type HandForgeDifficulty = {
  parts: number;
  /** Ring cycle duration in ms (lower = faster). */
  ringMs: number;
  /** Half-width of the Perfect window in normalized 0..1 ring progress. */
  perfectWindow: number;
  /** Half-width of the Good window in normalized 0..1 ring progress. */
  goodWindow: number;
};

export function qualityIncomeMult(quality?: 0 | 1 | 2 | null): number {
  if (quality === 2) return QUALITY_INCOME_MULT[2];
  if (quality === 1) return QUALITY_INCOME_MULT[1];
  return 1;
}

export function qualityLabel(quality?: 0 | 1 | 2 | null): string {
  if (quality === 2) return "Masterwork";
  if (quality === 1) return "Fine";
  return "Standard";
}

export function qualityStars(quality?: 0 | 1 | 2 | null): string {
  if (quality === 2) return "★★";
  if (quality === 1) return "★";
  return "";
}

export function isHandForgeUnlocked(s: GameState): boolean {
  if (s.story?.completed?.includes("ch3")) return true;
  if ((s.rebirth ?? 0) >= 2 || (s.stats?.rebirths ?? 0) >= 2) return true;
  if ((s.stats?.botsBuilt ?? 0) >= 10 || (s.bots?.length ?? 0) >= 10) return true;
  return false;
}

export function defaultHandForgeState(nowMs = Date.now(), startCharges = HAND_FORGE_BASE_MAX): HandForgeState {
  return {
    charges: Math.max(0, Math.min(HAND_FORGE_BASE_MAX, startCharges)),
    lastRegenAt: nowMs,
    maxCharges: HAND_FORGE_BASE_MAX,
    stats: { played: 0, fine: 0, masterwork: 0 },
  };
}

/**
 * Sanitize and regenerate Hand-Forge charges using real wall-clock elapsed time
 * (works seamlessly across offline sessions).
 */
export function normalizeHandForge(s: GameState, nowMs = Date.now()): HandForgeState {
  const prev = s.handForge;
  const maxCharges =
    prev && typeof prev.maxCharges === "number" && Number.isFinite(prev.maxCharges)
      ? Math.max(HAND_FORGE_BASE_MAX, Math.min(HAND_FORGE_ABS_MAX, Math.floor(prev.maxCharges)))
      : HAND_FORGE_BASE_MAX;
  const rawCharges =
    prev && typeof prev.charges === "number" && Number.isFinite(prev.charges)
      ? Math.max(0, Math.min(maxCharges, Math.floor(prev.charges)))
      : maxCharges;
  const lastRegenAt =
    prev && typeof prev.lastRegenAt === "number" && Number.isFinite(prev.lastRegenAt) && prev.lastRegenAt > 0
      ? Math.min(nowMs, prev.lastRegenAt)
      : nowMs;
  const stats = {
    played: Math.max(0, Math.floor(prev?.stats?.played ?? 0)),
    fine: Math.max(0, Math.floor(prev?.stats?.fine ?? 0)),
    masterwork: Math.max(0, Math.floor(prev?.stats?.masterwork ?? 0)),
  };

  let charges = rawCharges;
  let anchor = lastRegenAt;
  if (charges >= maxCharges) {
    anchor = nowMs;
  } else if (nowMs > anchor) {
    const gained = Math.floor((nowMs - anchor) / HAND_FORGE_REGEN_MS);
    if (gained > 0) {
      charges = Math.min(maxCharges, charges + gained);
      anchor = charges >= maxCharges ? nowMs : anchor + gained * HAND_FORGE_REGEN_MS;
    }
  }

  const next: HandForgeState = {
    charges,
    lastRegenAt: anchor,
    maxCharges,
    stats,
  };
  s.handForge = next;
  return next;
}

export function msUntilNextHandForgeCharge(s: GameState, nowMs = Date.now()): number {
  const hf = s.handForge;
  if (!hf || hf.charges >= hf.maxCharges) return 0;
  const elapsed = Math.max(0, nowMs - hf.lastRegenAt);
  const rem = HAND_FORGE_REGEN_MS - (elapsed % HAND_FORGE_REGEN_MS);
  return Math.max(0, rem);
}

export function handForgeDifficulty(
  rarity: Rarity,
  variant: number,
  relaxedTiming = false
): HandForgeDifficulty {
  let parts = 3;
  let ringMs = 2100;
  let perfectWindow = 0.14;
  let goodWindow = 0.28;

  switch (rarity) {
    case "common":
      parts = 3;
      ringMs = 2100;
      perfectWindow = 0.14;
      goodWindow = 0.28;
      break;
    case "uncommon":
      parts = 4;
      ringMs = 1900;
      perfectWindow = 0.125;
      goodWindow = 0.25;
      break;
    case "rare":
      parts = 4;
      ringMs = 1700;
      perfectWindow = 0.11;
      goodWindow = 0.23;
      break;
    case "epic":
      parts = 5;
      ringMs = 1550;
      perfectWindow = 0.1;
      goodWindow = 0.21;
      break;
    case "legendary":
      parts = 6;
      ringMs = 1400;
      perfectWindow = 0.09;
      goodWindow = 0.19;
      break;
    case "iconic":
      parts = 5;
      ringMs = 1450;
      perfectWindow = 0.095;
      goodWindow = 0.2;
      break;
  }

  // Higher variants add up to +15% ring speed (shorter duration).
  const variantBoost = Math.min(0.15, Math.max(0, (variant - 1) * 0.015));
  ringMs = Math.round(ringMs / (1 + variantBoost));

  // Accessibility: Relaxed timing makes ring 30% slower and zones 25% wider.
  if (relaxedTiming) {
    ringMs = Math.round(ringMs * 1.3);
    perfectWindow = Math.min(0.24, perfectWindow * 1.25);
    goodWindow = Math.min(0.4, goodWindow * 1.25);
  }

  return { parts, ringMs, perfectWindow, goodWindow };
}

export function evaluateRingHit(
  ringPos: number,
  targetPos: number,
  difficulty: HandForgeDifficulty
): HandForgeHit {
  const dist = Math.abs(ringPos - targetPos);
  if (dist <= difficulty.perfectWindow) return "perfect";
  if (dist <= difficulty.goodWindow) return "good";
  return "loose";
}

export function scoreHandForge(hits: HandForgeHit[]): HandForgeScore {
  const maxPoints = Math.max(1, hits.length * 2);
  let points = 0;
  let perfectCount = 0;
  let goodCount = 0;
  let looseCount = 0;
  for (const h of hits) {
    if (h === "perfect") {
      points += 2;
      perfectCount += 1;
    } else if (h === "good") {
      points += 1;
      goodCount += 1;
    } else {
      looseCount += 1;
    }
  }
  const score = points / maxPoints;
  const quality: 0 | 1 | 2 = score >= 0.85 ? 2 : score >= 0.5 ? 1 : 0;
  const label = quality === 2 ? "Masterwork" : quality === 1 ? "Fine" : "Standard";
  return { score, quality, label, perfectCount, goodCount, looseCount };
}

export function consumeHandForgeCharge(s: GameState, quality: 0 | 1 | 2, nowMs = Date.now()): boolean {
  const hf = normalizeHandForge(s, nowMs);
  if (hf.charges <= 0) return false;
  const wasFull = hf.charges >= hf.maxCharges;
  hf.charges -= 1;
  if (wasFull) hf.lastRegenAt = nowMs;
  if (!hf.stats) hf.stats = { played: 0, fine: 0, masterwork: 0 };
  hf.stats.played += 1;
  if (quality === 1) hf.stats.fine += 1;
  if (quality === 2) hf.stats.masterwork += 1;
  return true;
}

export function grantHandForgeCharge(s: GameState, amount = 1, nowMs = Date.now()): number {
  const hf = normalizeHandForge(s, nowMs);
  const before = hf.charges;
  hf.charges = Math.min(hf.maxCharges, hf.charges + Math.max(0, Math.floor(amount)));
  if (hf.charges >= hf.maxCharges) hf.lastRegenAt = nowMs;
  return hf.charges - before;
}

export function buyChargeCell(prev: GameState, nowMs = Date.now()): GameState {
  const s = structuredClone(prev);
  const hf = normalizeHandForge(s, nowMs);
  if (hf.maxCharges >= HAND_FORGE_ABS_MAX) return prev;
  if ((s.shards ?? 0) < CHARGE_CELL_COST) return prev;
  s.shards -= CHARGE_CELL_COST;
  hf.maxCharges = Math.min(HAND_FORGE_ABS_MAX, hf.maxCharges + 1);
  hf.charges = Math.min(hf.maxCharges, hf.charges + 1);
  if (hf.charges >= hf.maxCharges) hf.lastRegenAt = nowMs;
  return s;
}
