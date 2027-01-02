import type { CorruptionEventState, GameState } from "../types";
import { findCosmetic } from "../cosmetics";
import {
  EVENT_POINT_VALUES,
  WEEKLY_EVENT_TIERS,
  WEEK_EPOCH_MS,
  WEEK_MS,
  getEventWeekIndex,
  getWeeklyEventForWeek,
  isEventWindowOpen,
} from "../weeklyEvents";
import {
  CORRUPTED_VARIANT,
  CORRUPTION_INDEX_MILESTONES,
  CORRUPTION_INDEX_TIERS,
  OLD_TRACK_TO_INDEX_TIER,
  bumpStat,
  normalizeCosmetics,
} from "./helpers";

import { normalizeExpeditionData } from "./expedition";
import { normalizeArenaData } from "./arenaEvents";

function markMappedCorruptionIndexTiersInline(s: GameState, oldTierIds: string[]) {
  const claimed = s.eventData?.corruption?.claimedIndexTiers;
  if (!claimed) return;
  for (const oldId of oldTierIds) {
    const mapped = OLD_TRACK_TO_INDEX_TIER[oldId];
    if (mapped && !claimed.includes(mapped)) {
      claimed.push(mapped);
    }
  }
}

export function queueTrackAsPending(s: GameState, cur: NonNullable<GameState["weeklyEvent"]>, oldEvent: ReturnType<typeof getWeeklyEventForWeek>) {
  const unclaimed = WEEKLY_EVENT_TIERS
    .filter((t) => cur.points >= t.goal && !cur.claimedTiers.includes(t.id))
    .map((t) => t.id);
  if (unclaimed.length === 0) return cur.pendingClaim ?? null;
  // Never overwrite an earlier unclaimed last-chance reward.
  if (cur.pendingClaim && cur.pendingClaim.tierIds.length > 0) return cur.pendingClaim;
  return {
    weekIndex: cur.weekIndex,
    eventId: oldEvent.id,
    eventName: oldEvent.name,
    cosmeticId: oldEvent.exclusiveCosmeticId,
    tierIds: unclaimed,
  };
}

/**
 * v1.5.3: convert a pre-v1.5.3 Monday-00:00-UTC week index to the local-Sunday event week index.
 * The old week starting Monday 00:00 UTC belongs to the local week whose Sunday precedes (or equals) that Monday.
 */
export function migrateEventSchedule(s: GameState) {
  const cur = s.weeklyEvent;
  if (!cur || typeof cur !== "object" || cur.schedule === "sun-tue-local") return;
  if (typeof cur.weekIndex === "number" && Number.isFinite(cur.weekIndex)) {
    const oldStart = WEEK_EPOCH_MS + cur.weekIndex * WEEK_MS;
    cur.weekIndex = getEventWeekIndex(oldStart);
  }
  if (cur.pendingClaim && typeof cur.pendingClaim.weekIndex === "number") {
    cur.pendingClaim.weekIndex = getEventWeekIndex(WEEK_EPOCH_MS + cur.pendingClaim.weekIndex * WEEK_MS);
  }
  const arena = s.eventData?.arena;
  if (arena && typeof arena.weekIndex === "number" && Number.isFinite(arena.weekIndex)) {
    arena.weekIndex = getEventWeekIndex(WEEK_EPOCH_MS + arena.weekIndex * WEEK_MS);
  }
  cur.schedule = "sun-tue-local";
}

export function syncWeeklyEvent(s: GameState, nowMs = Date.now()) {
  migrateEventSchedule(s);
  const weekIndex = getEventWeekIndex(nowMs);
  const open = isEventWindowOpen(nowMs);
  const cur = s.weeklyEvent;
  if (!cur || typeof cur !== "object" || typeof cur.weekIndex !== "number" || !Number.isFinite(cur.weekIndex)) {
    s.weeklyEvent = { weekIndex, points: 0, tapProgress: 0, claimedTiers: [], pendingClaim: null, windowClosed: !open, schedule: "sun-tue-local" };
    normalizeArenaData(s, nowMs);
    return;
  }
  if (!Array.isArray(cur.claimedTiers)) cur.claimedTiers = [];
  if (!Number.isFinite(cur.points) || cur.points < 0) cur.points = 0;
  if (!Number.isFinite(cur.tapProgress) || (cur.tapProgress ?? 0) < 0) cur.tapProgress = 0;

  if (cur.weekIndex !== weekIndex) {
    const oldEvent = getWeeklyEventForWeek(cur.weekIndex);
    const pendingClaim = cur.windowClosed ? (cur.pendingClaim ?? null) : queueTrackAsPending(s, cur, oldEvent);
    s.weeklyEvent = {
      weekIndex,
      points: 0,
      tapProgress: 0,
      claimedTiers: [],
      pendingClaim,
      windowClosed: !open,
      schedule: "sun-tue-local",
    };
    normalizeArenaData(s, nowMs);
    return;
  }

  if (!open && !cur.windowClosed) {
    // Window ended (Wednesday 00:00 local): settle earned-unclaimed tiers into last-chance claim and reset the track.
    const oldEvent = getWeeklyEventForWeek(cur.weekIndex);
    cur.pendingClaim = queueTrackAsPending(s, cur, oldEvent);
    cur.points = 0;
    cur.tapProgress = 0;
    cur.claimedTiers = [];
    cur.windowClosed = true;
    normalizeArenaData(s, nowMs);
  } else if (open && cur.windowClosed) {
    // Clock moved back into the same window; reopen without restoring the settled track.
    cur.windowClosed = false;
  }
}

export function addWeeklyEventPoints(s: GameState, pts: number, nowMs = Date.now()) {
  if (!Number.isFinite(pts) || pts <= 0) return;
  syncWeeklyEvent(s, nowMs);
  // v1.5.1: Corruption rewards come from Corruption Index completion, so no activity feeds points that week.
  if (!isEventWindowOpen(nowMs)) return;
  if (getWeeklyEventForWeek(s.weeklyEvent!.weekIndex).id === "corruption") return;
  s.weeklyEvent!.points = Math.floor((s.weeklyEvent!.points ?? 0) + pts);
}

export function noteWeeklyEventTap(s: GameState, nowMs = Date.now()) {
  syncWeeklyEvent(s, nowMs);
  if (!isEventWindowOpen(nowMs)) return;
  if (getWeeklyEventForWeek(s.weeklyEvent!.weekIndex).id === "corruption") return;
  const next = (s.weeklyEvent!.tapProgress ?? 0) + 1;
  if (next >= EVENT_POINT_VALUES.tapsPerPoint) {
    s.weeklyEvent!.tapProgress = next - EVENT_POINT_VALUES.tapsPerPoint;
    s.weeklyEvent!.points += 1;
  } else {
    s.weeklyEvent!.tapProgress = next;
  }
}

export function payEventTierReward(s: GameState, tierId: string, cosmeticId: string | null): string {
  const tier = WEEKLY_EVENT_TIERS.find((t) => t.id === tierId);
  if (!tier) return "";
  const parts: string[] = [];
  if (tier.shards > 0) {
    s.shards = (s.shards ?? 0) + tier.shards;
    bumpStat(s, "totalShardsEarned", tier.shards);
    parts.push(`+${tier.shards} shards`);
  }
  if (tier.prisms > 0) {
    s.prisms = (s.prisms ?? 0) + tier.prisms;
    bumpStat(s, "totalPrismsEarned", tier.prisms);
    parts.push(`+${tier.prisms} Prisms`);
  }
  if (tier.cosmeticReward) {
    normalizeCosmetics(s);
    const owned = s.unlockedCosmetics ?? [];
    if (cosmeticId && findCosmetic(cosmeticId) && !owned.includes(cosmeticId)) {
      s.unlockedCosmetics = [...owned, cosmeticId];
      const def = findCosmetic(cosmeticId);
      parts.push(`Unlocked ${def?.name ?? cosmeticId}`);
    } else {
      const fs = tier.fallbackShards ?? 15;
      const fp = tier.fallbackPrisms ?? 3;
      s.shards = (s.shards ?? 0) + fs;
      s.prisms = (s.prisms ?? 0) + fp;
      bumpStat(s, "totalShardsEarned", fs);
      bumpStat(s, "totalPrismsEarned", fp);
      parts.push(`+${fs} shards & +${fp} Prisms`);
    }
  }
  return parts.join(" · ");
}

export function claimWeeklyEventTier(prev: GameState, tierId: string, nowMs = Date.now()): GameState {
  const s = structuredClone(prev);
  syncWeeklyEvent(s, nowMs);
  const tier = WEEKLY_EVENT_TIERS.find((t) => t.id === tierId);
  if (!tier) return prev;
  // v1.5.1: Corruption weeks use Corruption Index completion tiers instead of the points track.
  if (!isEventWindowOpen(nowMs)) return prev;
  if (getWeeklyEventForWeek(s.weeklyEvent!.weekIndex).id === "corruption") return prev;
  const evState = s.weeklyEvent!;
  if (evState.points < tier.goal || evState.claimedTiers.includes(tierId)) return prev;
  evState.claimedTiers = [...evState.claimedTiers, tierId];
  const ev = getWeeklyEventForWeek(evState.weekIndex);
  const summary = payEventTierReward(s, tierId, ev.exclusiveCosmeticId);
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `Event ${tier.label} · ${summary}`, amount: 0, at: Date.now(), crit: true });
  return s;
}

export function claimPendingWeeklyEventRewards(prev: GameState): GameState {
  const pending = prev.weeklyEvent?.pendingClaim;
  if (!pending || !pending.tierIds.length) return prev;
  const s = structuredClone(prev);
  const p = s.weeklyEvent!.pendingClaim!;
  const summaries: string[] = [];
  for (const tierId of p.tierIds) {
    const msg = payEventTierReward(s, tierId, p.cosmeticId);
    if (msg) summaries.push(msg);
  }
  if (p.eventId === "corruption") markMappedCorruptionIndexTiersInline(s, p.tierIds);
  s.weeklyEvent!.pendingClaim = null;
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `Last Event Claimed · ${summaries.join(", ")}`, amount: 0, at: Date.now(), crit: true });
  return s;
}

export function dismissPendingWeeklyEventRewards(prev: GameState): GameState {
  if (!prev.weeklyEvent?.pendingClaim) return prev;
  const s = structuredClone(prev);
  s.weeklyEvent!.pendingClaim = null;
  return s;
}

// =========================================================

export function normalizeEventData(s: GameState): CorruptionEventState {
  if (!s.eventData || typeof s.eventData !== "object") {
    s.eventData = {};
  }
  const raw = s.eventData.corruption;
  const seenSet = new Set<string>(
    Array.isArray(raw?.seen) ? raw!.seen.filter((n): n is string => typeof n === "string" && n.length > 0) : []
  );
  // Sync any existing Corrupted bots already on the floor into the Corruption Index.
  for (const d of s.bots ?? []) {
    if (d.variant === CORRUPTED_VARIANT && d.name) {
      seenSet.add(d.name);
    }
  }
  const claimedEntries = Array.from(
    new Set(
      Array.isArray(raw?.claimedEntries)
        ? raw!.claimedEntries.filter((n): n is string => typeof n === "string" && seenSet.has(n))
        : []
    )
  );
  const validMilestoneIds = new Set(CORRUPTION_INDEX_MILESTONES.map((m) => m.id));
  const claimedMilestones = Array.from(
    new Set(
      Array.isArray(raw?.claimedMilestones)
        ? raw!.claimedMilestones.filter((id): id is string => typeof id === "string" && validMilestoneIds.has(id))
        : []
    )
  );
  const pulls = typeof raw?.pulls === "number" && Number.isFinite(raw.pulls) && raw.pulls >= 0 ? Math.floor(raw.pulls) : 0;
  const normalized: CorruptionEventState = {
    seen: Array.from(seenSet),
    claimedEntries,
    claimedMilestones,
    pulls,
  };
  if (raw && typeof raw === "object") {
    const validTierIds = new Set(CORRUPTION_INDEX_TIERS.map((t) => t.id));
    if (Array.isArray(raw.claimedIndexTiers)) {
      normalized.claimedIndexTiers = Array.from(
        new Set(raw.claimedIndexTiers.filter((id): id is string => typeof id === "string" && validTierIds.has(id)))
      );
    }
    if (raw.indexTiersMigrated === true) normalized.indexTiersMigrated = true;
    if (Array.isArray(raw.legacyTrackPending)) {
      const oldIds = new Set(WEEKLY_EVENT_TIERS.map((t) => t.id));
      const legacy = Array.from(new Set(raw.legacyTrackPending.filter((id): id is string => typeof id === "string" && oldIds.has(id))));
      if (legacy.length) normalized.legacyTrackPending = legacy;
    }
  }
  s.eventData.corruption = normalized;
  normalizeExpeditionData(s);
  normalizeArenaData(s);
  return normalized;
}

// =========================================================
// v1.5.1 Corruption Index Completion Tiers (replace the points track for Corruption)
