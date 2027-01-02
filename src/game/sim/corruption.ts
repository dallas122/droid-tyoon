import type {
  CorruptionEventState,
  GameState,
  Rarity,
  StoredBot,
} from "../types";
import {
  ALL_BOTS,
  CORRUPTION_BOTS,
  CORRUPTION_INDEX_BOTS,
  findByName,
} from "../catalog";
import { findCosmetic } from "../cosmetics";
import {
  EVENT_POINT_VALUES,
  WEEKLY_EVENT_TIERS,
  getEventWeekIndex,
  getWeeklyEventForWeek,
  isEventWindowOpen,
  isWeeklyEventActive,
} from "../weeklyEvents";
import {
  CORRUPTED_VARIANT,
  CORRUPTION_INDEX_MILESTONES,
  CORRUPTION_INDEX_TIERS,
  CORRUPTION_VOID_THEME_ID,
  OLD_TRACK_TO_INDEX_TIER,
  STORAGE_MAX,
  bumpStat,
  normalizeCosmetics,
  rand,
} from "./helpers";
import { bumpQuest, bumpWeeklyGoal } from "./progression";
import {
  addWeeklyEventPoints,
  migrateEventSchedule,
  normalizeEventData,
  payEventTierReward,
} from "./events";

export const CORRUPTION_PULL_COST = 15; // Shards for 1× Corruption Pull
export const CORRUPTION_PULL_FIVE = 65; // Shards for 5× Corruption Pull
export const CORRUPTION_EXCLUSIVE_CHANCE = 0.35; // 35% pull-only Corrupted bot, 65% Corrupted catalog bot

export const CORRUPTION_INDEX_ENTRY_REWARDS: Record<Exclude<Rarity, "iconic">, number> = {
  common: 2,
  uncommon: 3,
  rare: 5,
  epic: 8,
  legendary: 12,
};

export function corruptionIndexCount(c: CorruptionEventState): number {
  const valid = new Set(CORRUPTION_INDEX_BOTS.map((d) => d.name));
  return c.seen.filter((n) => valid.has(n)).length;
}

export function corruptionIndexProgress(s: GameState): number {
  const c = s.eventData?.corruption;
  if (!c) return 0;
  return corruptionIndexCount(c);
}

export function markMappedCorruptionIndexTiers(s: GameState, oldTierIds: string[]) {
  const c = normalizeEventData(s);
  const claimed = new Set(c.claimedIndexTiers ?? []);
  for (const old of oldTierIds) {
    const mapped = OLD_TRACK_TO_INDEX_TIER[old];
    if (mapped) claimed.add(mapped);
  }
  c.claimedIndexTiers = Array.from(claimed);
}

/** Claim a Corruption Index completion tier. Allowed any week; once only; never resets. */
export function claimCorruptionIndexTier(prev: GameState, tierId: string): GameState {
  const tier = CORRUPTION_INDEX_TIERS.find((t) => t.id === tierId);
  if (!tier) return prev;
  const prevC = prev.eventData?.corruption;
  if (prevC && (prevC.claimedIndexTiers ?? []).includes(tier.id)) return prev;
  if (corruptionIndexProgress(prev) < tier.goal && !(prevC && corruptionIndexCount(prevC) >= tier.goal)) {
    // seen may include names not yet synced from floor; normalize below re-checks.
  }
  const s = structuredClone(prev);
  const c = normalizeEventData(s);
  if ((c.claimedIndexTiers ?? []).includes(tier.id)) return prev;
  if (corruptionIndexCount(c) < tier.goal) return prev;
  c.claimedIndexTiers = [...(c.claimedIndexTiers ?? []), tier.id];

  const parts: string[] = [];
  if (tier.shards > 0) {
    s.shards = Math.max(0, (s.shards ?? 0) + tier.shards);
    bumpStat(s, "totalShardsEarned", tier.shards);
    parts.push(`+${tier.shards} shards`);
  }
  if (tier.prisms > 0) {
    s.prisms = Math.max(0, (s.prisms ?? 0) + tier.prisms);
    bumpStat(s, "totalPrismsEarned", tier.prisms);
    parts.push(`+${tier.prisms} Prisms`);
  }
  if (tier.cosmeticReward) {
    normalizeCosmetics(s);
    const owned = s.unlockedCosmetics ?? [];
    if (!owned.includes(CORRUPTION_VOID_THEME_ID) && findCosmetic(CORRUPTION_VOID_THEME_ID)) {
      s.unlockedCosmetics = [...owned, CORRUPTION_VOID_THEME_ID];
      parts.push(`Unlocked ${findCosmetic(CORRUPTION_VOID_THEME_ID)?.name ?? CORRUPTION_VOID_THEME_ID}`);
    } else {
      const fs = tier.fallbackShards ?? 15;
      const fp = tier.fallbackPrisms ?? 3;
      s.shards = Math.max(0, (s.shards ?? 0) + fs);
      s.prisms = Math.max(0, (s.prisms ?? 0) + fp);
      bumpStat(s, "totalShardsEarned", fs);
      bumpStat(s, "totalPrismsEarned", fp);
      parts.push(`+${fs} shards & +${fp} Prisms`);
    }
  }

  // Same for legacy mid-week old-track rewards carried over by the v1.5.1 migration.
  const legacy = c.legacyTrackPending;
  if (legacy && legacy.length) {
    const oldLegacy = Object.keys(OLD_TRACK_TO_INDEX_TIER).find((k) => OLD_TRACK_TO_INDEX_TIER[k] === tier.id);
    if (oldLegacy && legacy.includes(oldLegacy)) {
      const rest = legacy.filter((x) => x !== oldLegacy);
      if (rest.length) c.legacyTrackPending = rest;
      else delete c.legacyTrackPending;
    }
  }

  // If a last-chance pending claim from an ended Corruption week still holds the equivalent old tier, retire it.
  const pending = s.weeklyEvent?.pendingClaim;
  if (pending && pending.eventId === "corruption") {
    const oldId = Object.keys(OLD_TRACK_TO_INDEX_TIER).find((k) => OLD_TRACK_TO_INDEX_TIER[k] === tier.id);
    if (oldId && pending.tierIds.includes(oldId)) {
      pending.tierIds = pending.tierIds.filter((x) => x !== oldId);
      if (pending.tierIds.length === 0) s.weeklyEvent!.pendingClaim = null;
    }
  }

  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `◈ Corruption Index ${tier.pct}% · ${parts.join(" · ")}`, amount: tier.shards, at: Date.now(), crit: true });
  return s;
}

/**
 * One-time v1.5.1 migration. Must run BEFORE syncWeeklyEvent so the saved week's claimed tiers are still visible.
 * - Saved week is a Corruption week: old claimed t1/t2/t3 -> ci_25/ci_50/ci_75 marked claimed.
 *   Old t4 is not mapped; if it granted the theme, the new 100% tier pays the fallback.
 * - Still inside that Corruption week: old tiers earned by points but not claimed are paid out now
 *   (same rewards as the old track) and their mapped index tiers are marked claimed.
 * - Corruption week already rolled over: unclaimed earned old tiers flow through the existing pendingClaim
 *   last-chance prompt; claiming them marks the mapped index tiers.
 */
export function migrateCorruptionIndexTiers(s: GameState, nowMs = Date.now()): void {
  migrateEventSchedule(s);
  const rawC = s.eventData?.corruption;
  if (rawC && rawC.indexTiersMigrated === true) return;
  const c = normalizeEventData(s);
  if (c.indexTiersMigrated === true) return;
  const we = s.weeklyEvent;
  if (we && typeof we === "object" && typeof we.weekIndex === "number" && Number.isFinite(we.weekIndex)) {
    if (getWeeklyEventForWeek(we.weekIndex).id === "corruption") {
      const claimedOld = Array.isArray(we.claimedTiers) ? we.claimedTiers : [];
      markMappedCorruptionIndexTiers(s, claimedOld);
      const stillSameWeek = getEventWeekIndex(nowMs) === we.weekIndex && isEventWindowOpen(nowMs);
      if (stillSameWeek) {
        const pts = Number.isFinite(we.points) ? we.points : 0;
        const earnedUnclaimed = WEEKLY_EVENT_TIERS
          .filter((t) => pts >= t.goal && !claimedOld.includes(t.id))
          .map((t) => t.id);
        if (earnedUnclaimed.length) normalizeEventData(s).legacyTrackPending = earnedUnclaimed;
      }
    }
  }
  normalizeEventData(s).indexTiersMigrated = true;
}

/** Claim old points-track rewards earned but unclaimed mid-Corruption-week before v1.5.1. Pays old rewards once; maps t1-t3. */
export function claimLegacyCorruptionTrack(prev: GameState): GameState {
  const pendingIds = prev.eventData?.corruption?.legacyTrackPending ?? [];
  if (!pendingIds.length) return prev;
  const s = structuredClone(prev);
  const c = normalizeEventData(s);
  const ids = [...(c.legacyTrackPending ?? [])];
  if (!ids.length) return prev;
  const summaries: string[] = [];
  for (const tierId of ids) {
    const msg = payEventTierReward(s, tierId, CORRUPTION_VOID_THEME_ID);
    if (msg) summaries.push(msg);
  }
  c.legacyTrackPending = undefined;
  delete c.legacyTrackPending;
  markMappedCorruptionIndexTiers(s, ids);
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `◈ Previous Corruption track · ${summaries.join(", ")}`, amount: 0, at: Date.now(), crit: true });
  return s;
}

export function markCorruptionSeen(s: GameState, name: string) {
  if (!name) return;
  const c = normalizeEventData(s);
  if (!c.seen.includes(name)) {
    c.seen.push(name);
  }
}

export function corruptionEntryRewardFor(name: string): number {
  const def = findByName(name);
  const r = (def?.rarity && def.rarity !== "iconic" ? def.rarity : "common") as Exclude<Rarity, "iconic">;
  return CORRUPTION_INDEX_ENTRY_REWARDS[r] ?? 2;
}

export function claimCorruptionIndexEntry(prev: GameState, botName: string): GameState {
  const prevC = prev.eventData?.corruption;
  if (!prevC || !prevC.seen.includes(botName) || prevC.claimedEntries.includes(botName)) {
    return prev;
  }
  const s = structuredClone(prev);
  const c = normalizeEventData(s);
  if (!c.seen.includes(botName) || c.claimedEntries.includes(botName)) return prev;
  const reward = corruptionEntryRewardFor(botName);
  c.claimedEntries.push(botName);
  s.shards = (s.shards ?? 0) + reward;
  bumpStat(s, "totalShardsEarned", reward);
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `◈ Corruption Index · ${botName} +${reward} shards`, amount: reward, at: Date.now(), crit: true });
  return s;
}

export function claimAllCorruptionIndexEntries(prev: GameState): GameState {
  const prevC = prev.eventData?.corruption;
  if (!prevC) return prev;
  const unclaimed = prevC.seen.filter((n) => !prevC.claimedEntries.includes(n));
  if (!unclaimed.length) return prev;
  const s = structuredClone(prev);
  const c = normalizeEventData(s);
  let totalShards = 0;
  let claimedCount = 0;
  for (const name of c.seen) {
    if (!c.claimedEntries.includes(name)) {
      c.claimedEntries.push(name);
      totalShards += corruptionEntryRewardFor(name);
      claimedCount += 1;
    }
  }
  if (claimedCount === 0) return prev;
  s.shards = (s.shards ?? 0) + totalShards;
  bumpStat(s, "totalShardsEarned", totalShards);
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `◈ Claimed ${claimedCount} Corruption entries · +${totalShards} shards`, amount: totalShards, at: Date.now(), crit: true });
  return s;
}

export function claimCorruptionMilestone(prev: GameState, milestoneId: string): GameState {
  const m = CORRUPTION_INDEX_MILESTONES.find((x) => x.id === milestoneId);
  if (!m) return prev;
  const prevC = prev.eventData?.corruption;
  if (!prevC || prevC.seen.length < m.goal || prevC.claimedMilestones.includes(m.id)) {
    return prev;
  }
  const s = structuredClone(prev);
  const c = normalizeEventData(s);
  if (c.seen.length < m.goal || c.claimedMilestones.includes(m.id)) return prev;
  c.claimedMilestones.push(m.id);
  if (m.shards > 0) {
    s.shards = (s.shards ?? 0) + m.shards;
    bumpStat(s, "totalShardsEarned", m.shards);
  }
  if (m.prisms > 0) {
    s.prisms = (s.prisms ?? 0) + m.prisms;
    bumpStat(s, "totalPrismsEarned", m.prisms);
  }
  const parts = [m.shards ? `+${m.shards} shards` : "", m.prisms ? `+${m.prisms} Prisms` : ""].filter(Boolean).join(" & ");
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `◈ Milestone: ${m.label} · ${parts}`, amount: m.shards, at: Date.now(), crit: true });
  return s;
}

export function corruptionPull(
  prev: GameState,
  count: 1 | 5,
  nowMs = Date.now()
): { state: GameState; pulls: StoredBot[] } {
  if (!isWeeklyEventActive("corruption", nowMs)) {
    return { state: prev, pulls: [] };
  }
  const cost = count === 5 ? CORRUPTION_PULL_FIVE : CORRUPTION_PULL_COST;
  if ((prev.shards ?? 0) < cost) {
    return { state: prev, pulls: [] };
  }
  if (prev.storage.length + count > STORAGE_MAX) {
    const s = structuredClone(prev);
    s.feedback.push({ text: "Storage full. Build or scrap first.", amount: 0, at: Date.now() });
    return { state: s, pulls: [] };
  }
  const s = structuredClone(prev);
  s.shards = Math.max(0, (s.shards ?? 0) - cost);
  const c = normalizeEventData(s);
  const pulls: StoredBot[] = [];

  const exclusiveOdds: [Rarity, number][] = [
    ["legendary", 0.10],
    ["epic", 0.30],
    ["rare", 1.0],
  ];
  const regularOdds: [Rarity, number][] = [
    ["legendary", 0.03],
    ["epic", 0.09],
    ["rare", 0.18],
    ["uncommon", 0.30],
    ["common", 1.0],
  ];

  for (let i = 0; i < count; i += 1) {
    const isExclusive = rand(s) < CORRUPTION_EXCLUSIVE_CHANCE;
    let def;
    if (isExclusive) {
      const r = rand(s);
      let acc = 0;
      let rarity: Rarity = "rare";
      for (const [rar, w] of exclusiveOdds) {
        acc += w;
        if (r <= acc) { rarity = rar; break; }
      }
      const pool = CORRUPTION_BOTS.filter((d) => d.rarity === rarity);
      def = pool[Math.floor(rand(s) * pool.length)] ?? CORRUPTION_BOTS[0]!;
    } else {
      const r = rand(s);
      let acc = 0;
      let rarity: Rarity = "common";
      for (const [rar, w] of regularOdds) {
        acc += w;
        if (r <= acc) { rarity = rar; break; }
      }
      const pool = ALL_BOTS.filter((d) => d.rarity === rarity);
      def = pool[Math.floor(rand(s) * pool.length)] ?? ALL_BOTS[0]!;
    }
    const item: StoredBot = {
      id: `cp${s.serial++}`,
      type: def.type,
      variant: CORRUPTED_VARIANT,
      rarity: def.rarity,
      price: 0,
      name: def.name,
      boughtAt: nowMs,
    };
    s.storage.push(item);
    pulls.push(item);
  }

  c.pulls += pulls.length;
  bumpStat(s, "pulls", pulls.length);
  if (pulls.length > 0) {
    bumpQuest(s, "pull", pulls.length);
    bumpWeeklyGoal(s, "pull", pulls.length);
    addWeeklyEventPoints(s, pulls.length * EVENT_POINT_VALUES.corruptionPull, nowMs);
  }
  return { state: s, pulls };
}

// =========================================================
// v1.4.0 Expedition Weekly Event (Timed Routes, Relic Mutation, Event Bots, Signal Boost)
