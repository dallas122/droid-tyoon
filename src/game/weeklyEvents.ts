import type { Variant, WeeklyEventId } from "./types";

/**
 * Fixed weekly reset: Monday 00:00:00 UTC.
 * Anchor epoch: Monday, Jan 5, 2026 00:00:00 UTC.
 * Every save computes the same weekIndex and event deterministically offline.
 *
 * v1.3.0+ Rotation (3 big events in fixed order):
 *   weekIndex % 3 === 0 -> Corruption (implemented in v1.3.0)
 *   weekIndex % 3 === 1 -> Expedition (implemented in v1.4.0)
 *   weekIndex % 3 === 2 -> Arena      (implemented in v1.5.0)
 */
export const WEEKLY_RESET_LABEL = "Monday 00:00 UTC";
export const WEEK_EPOCH_MS = Date.UTC(2026, 0, 5, 0, 0, 0);
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export type WeeklyEventModifiers = {
  incomeMult: number;
  buildSpeedMult: number;
  missionSpeedMult: number;
  missionRewardMult: number;
  missionPrismMult: number;
  mutationMult: number;
  pullShardBonus: number;
  beltVariantBoost: Variant | null;
  beltVariantChance: number;
  /** v1.3.0 Corruption event spawn odds (0 outside Corruption week). */
  corruptedBeltChance: number;
  corruptedPullChance: number;
  corruptedBuildChance: number;
};

export const NEUTRAL_EVENT_MODIFIERS: WeeklyEventModifiers = {
  incomeMult: 1,
  buildSpeedMult: 1,
  missionSpeedMult: 1,
  missionRewardMult: 1,
  missionPrismMult: 1,
  mutationMult: 1,
  pullShardBonus: 0,
  beltVariantBoost: null,
  beltVariantChance: 0,
  corruptedBeltChance: 0,
  corruptedPullChance: 0,
  corruptedBuildChance: 0,
};

export type WeeklyEventDef = {
  id: WeeklyEventId;
  name: string;
  shortTag: string;
  description: string;
  accentColor: string;
  /** Whether this event's custom mechanics are implemented in this release. */
  implemented: boolean;
  /** Release version tag shown on unbuilt placeholder weeks. */
  comingInVersion?: string;
  /** UI panel slot kind rendered inside WeeklyEventCard when active. */
  panelKind: WeeklyEventId;
  /** Exclusive completion theme unlocked at Tier 4 (null while unbuilt). */
  exclusiveCosmeticId: string | null;
  modifiers: WeeklyEventModifiers;
};

export type ActiveWeeklyEvent = WeeklyEventDef & {
  weekIndex: number;
  startMs: number;
  endMs: number;
};

export type WeeklyEventTier = {
  id: string;
  label: string;
  goal: number;
  shards: number;
  prisms: number;
  cosmeticReward?: boolean;
  fallbackShards?: number;
  fallbackPrisms?: number;
};

export const WEEKLY_EVENTS: readonly WeeklyEventDef[] = [
  {
    id: "corruption",
    name: "Corruption",
    shortTag: "Corrupted Droids · Event Pull · +10% Credits",
    description:
      "Void anomalies distort the factory: Corrupted droids (9th variant) appear on the belt (8%), in Capsule pulls (8%), and on completed builds (5%), plus +10% floor credits and the exclusive Corruption Pull.",
    accentColor: "#f43f5e",
    implemented: true,
    panelKind: "corruption",
    exclusiveCosmeticId: "theme-corrupted-void",
    modifiers: {
      ...NEUTRAL_EVENT_MODIFIERS,
      incomeMult: 1.1,
      corruptedBeltChance: 0.08,
      corruptedPullChance: 0.08,
      corruptedBuildChance: 0.05,
    },
  },
  {
    id: "expedition",
    name: "Expedition",
    shortTag: "Timed Expeditions · Relic Mutations · Event Droids",
    description:
      "Send droids on timed deep-sector expeditions to uncover Relic-Touched (+35% income) mutations, 5 expedition-only droids, shards, and Prisms. Play Signal Boost to speed up active runs.",
    accentColor: "#38bdf8",
    implemented: true,
    panelKind: "expedition",
    exclusiveCosmeticId: "theme-frontier-chart",
    modifiers: { ...NEUTRAL_EVENT_MODIFIERS },
  },
  {
    id: "arena",
    name: "Arena",
    shortTag: "Battle Droid Combat · 5-Boss Ladder · Shards & Prisms",
    description:
      "Field up to 3 battle droids in turn-based combat against a 5-boss ladder. Earn escalating shards, Prisms, event points, and the exclusive Colosseum Gold theme.",
    accentColor: "#f59e0b",
    implemented: true,
    panelKind: "arena",
    exclusiveCosmeticId: "theme-colosseum-gold",
    modifiers: { ...NEUTRAL_EVENT_MODIFIERS },
  },
];

export const WEEKLY_EVENT_BY_ID: Record<WeeklyEventId, WeeklyEventDef> = {
  corruption: WEEKLY_EVENTS[0]!,
  expedition: WEEKLY_EVENTS[1]!,
  arena: WEEKLY_EVENTS[2]!,
};

export const WEEKLY_EVENT_TIERS: readonly WeeklyEventTier[] = [
  { id: "t1", label: "Tier 1", goal: 15, shards: 10, prisms: 0 },
  { id: "t2", label: "Tier 2", goal: 40, shards: 0, prisms: 2 },
  { id: "t3", label: "Tier 3", goal: 80, shards: 20, prisms: 2 },
  {
    id: "t4",
    label: "Tier 4",
    goal: 130,
    shards: 0,
    prisms: 0,
    cosmeticReward: true,
    fallbackShards: 15,
    fallbackPrisms: 3,
  },
];

export const EVENT_POINT_VALUES = {
  build: 3,
  mission: 5,
  fuse: 6,
  pull: 2,
  corruptionPull: 4,
  upgrade: 2,
  tapsPerPoint: 10,
} as const;

export function getWeekIndex(nowMs = Date.now()): number {
  return Math.floor((nowMs - WEEK_EPOCH_MS) / WEEK_MS);
}

export function getWeekBounds(weekIndex: number): { startMs: number; endMs: number } {
  const startMs = WEEK_EPOCH_MS + weekIndex * WEEK_MS;
  return { startMs, endMs: startMs + WEEK_MS };
}

export function getWeekRemainingSec(nowMs = Date.now()): number {
  const idx = getWeekIndex(nowMs);
  const { endMs } = getWeekBounds(idx);
  return Math.max(0, Math.ceil((endMs - nowMs) / 1000));
}

export function getWeeklyEventForWeek(weekIndex: number): ActiveWeeklyEvent {
  const n = WEEKLY_EVENTS.length;
  const idx = ((weekIndex % n) + n) % n;
  const base = WEEKLY_EVENTS[idx]!;
  const { startMs, endMs } = getWeekBounds(weekIndex);
  return {
    ...base,
    weekIndex,
    startMs,
    endMs,
    modifiers: { ...base.modifiers },
  };
}

export function getCurrentWeeklyEvent(nowMs = Date.now()): ActiveWeeklyEvent {
  return getWeeklyEventForWeek(getWeekIndex(nowMs));
}

export function isWeeklyEventActive(id: WeeklyEventId, nowMs = Date.now()): boolean {
  const ev = getCurrentWeeklyEvent(nowMs);
  return ev.id === id && ev.implemented;
}

export type OfflineWeekSegment = {
  weekIndex: number;
  seconds: number;
  event: ActiveWeeklyEvent;
};

/**
 * Split an offline window [startMs, endMs] at Monday 00:00 UTC week boundaries so
 * each weekly event's modifiers (and Corrupted build procs) apply strictly to the
 * seconds that event was active.
 */
export function splitOfflineByWeek(startMs: number, endMs: number): OfflineWeekSegment[] {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return [];
  const out: OfflineWeekSegment[] = [];
  let cursor = startMs;
  for (let guard = 0; guard < 16 && cursor < endMs; guard += 1) {
    const weekIndex = getWeekIndex(cursor);
    const { endMs: weekEnd } = getWeekBounds(weekIndex);
    const sliceEnd = Math.min(endMs, weekEnd);
    const seconds = (sliceEnd - cursor) / 1000;
    if (seconds > 0) {
      out.push({ weekIndex, seconds, event: getWeeklyEventForWeek(weekIndex) });
    }
    cursor = sliceEnd;
  }
  return out;
}
