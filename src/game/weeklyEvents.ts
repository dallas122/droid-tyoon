import type { Variant, WeeklyEventId } from "./types";

/**
 * Fixed weekly reset: Monday 00:00:00 UTC.
 * Anchor epoch: Monday, Jan 5, 2026 00:00:00 UTC.
 * Every save computes the same weekIndex and event deterministically offline.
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
};

export type WeeklyEventDef = {
  id: WeeklyEventId;
  name: string;
  shortTag: string;
  description: string;
  accentColor: string;
  modifiers: Omit<WeeklyEventModifiers, "beltVariantBoost">;
};

export type ActiveWeeklyEvent = WeeklyEventDef & {
  weekIndex: number;
  startMs: number;
  endMs: number;
  modifiers: WeeklyEventModifiers;
  exclusiveCosmeticId: string;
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

const FEATURED_BELT_VARIANTS: readonly Variant[] = [2, 3, 4, 5, 6, 7];

const VARIANT_LABELS: Record<number, string> = {
  2: "Quartz",
  3: "Gold",
  4: "Sapphire",
  5: "Diamond",
  6: "Rainbow",
  7: "Obsidian",
};

export const WEEKLY_EVENTS: readonly WeeklyEventDef[] = [
  {
    id: "prism_harvest",
    name: "Prism Harvest",
    shortTag: "2× Mission Prisms",
    description: "All successful missions drop double Prisms all week.",
    accentColor: "#67e8f9",
    modifiers: {
      incomeMult: 1,
      buildSpeedMult: 1,
      missionSpeedMult: 1,
      missionRewardMult: 1,
      missionPrismMult: 2,
      mutationMult: 1,
      pullShardBonus: 0,
      beltVariantChance: 0,
    },
  },
  {
    id: "crystal_conveyor",
    name: "Crystal Conveyor",
    shortTag: "Boosted Belt Variant + 10% Credits",
    description: "Featured variant appears +20% more often on the Shop belt, plus +10% floor credits.",
    accentColor: "#fbbf24",
    modifiers: {
      incomeMult: 1.1,
      buildSpeedMult: 1,
      missionSpeedMult: 1,
      missionRewardMult: 1,
      missionPrismMult: 1,
      mutationMult: 1,
      pullShardBonus: 0,
      beltVariantChance: 0.2,
    },
  },
  {
    id: "turbo_assembly",
    name: "Turbo Assembly",
    shortTag: "1.5× Build & Fusion Speed",
    description: "All build stations and fusion chambers run 50% faster live and offline.",
    accentColor: "#38bdf8",
    modifiers: {
      incomeMult: 1,
      buildSpeedMult: 1.5,
      missionSpeedMult: 1,
      missionRewardMult: 1,
      missionPrismMult: 1,
      mutationMult: 1,
      pullShardBonus: 0,
      beltVariantChance: 0,
    },
  },
  {
    id: "alloy_anomaly",
    name: "Alloy Anomaly",
    shortTag: "5× Mutated Odds + 15% Credits",
    description: "Built droids have 5× Mutated (Shiny) chance (0.25%), plus +15% floor credits.",
    accentColor: "#f472b6",
    modifiers: {
      incomeMult: 1.15,
      buildSpeedMult: 1,
      missionSpeedMult: 1,
      missionRewardMult: 1,
      missionPrismMult: 1,
      mutationMult: 5,
      pullShardBonus: 0,
      beltVariantChance: 0,
    },
  },
  {
    id: "shard_salvage",
    name: "Shard Salvage",
    shortTag: "+1 Shard per Capsule Pull",
    description: "Every Capsule pull salvages +1 bonus Shard (+5 on a 5× pull).",
    accentColor: "#a78bfa",
    modifiers: {
      incomeMult: 1,
      buildSpeedMult: 1,
      missionSpeedMult: 1,
      missionRewardMult: 1,
      missionPrismMult: 1,
      mutationMult: 1,
      pullShardBonus: 1,
      beltVariantChance: 0,
    },
  },
  {
    id: "mission_rush",
    name: "Mission Rush",
    shortTag: "1.35× Mission Speed & +25% Pay",
    description: "Missions complete 35% faster and pay 25% more credits all week.",
    accentColor: "#34d399",
    modifiers: {
      incomeMult: 1,
      buildSpeedMult: 1,
      missionSpeedMult: 1.35,
      missionRewardMult: 1.25,
      missionPrismMult: 1,
      mutationMult: 1,
      pullShardBonus: 0,
      beltVariantChance: 0,
    },
  },
];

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

export function exclusiveCosmeticForWeek(weekIndex: number): string {
  const mod = ((weekIndex % 2) + 2) % 2;
  return mod === 0 ? "frame-chrono-circuit" : "theme-aurora-foundry";
}

export function getWeeklyEventForWeek(weekIndex: number): ActiveWeeklyEvent {
  const n = WEEKLY_EVENTS.length;
  const idx = ((weekIndex % n) + n) % n;
  const base = WEEKLY_EVENTS[idx]!;
  const { startMs, endMs } = getWeekBounds(weekIndex);
  let beltVariantBoost: Variant | null = null;
  let description = base.description;
  let shortTag = base.shortTag;
  if (base.id === "crystal_conveyor") {
    const cycle = Math.floor(weekIndex / n);
    const vIdx = ((cycle % FEATURED_BELT_VARIANTS.length) + FEATURED_BELT_VARIANTS.length) % FEATURED_BELT_VARIANTS.length;
    beltVariantBoost = FEATURED_BELT_VARIANTS[vIdx]!;
    const vName = VARIANT_LABELS[beltVariantBoost] ?? "Quartz";
    shortTag = `+20% ${vName} Belt + 10% Credits`;
    description = `${vName} droids appear +20% more often on the Shop belt, plus +10% floor credits.`;
  }
  return {
    ...base,
    shortTag,
    description,
    weekIndex,
    startMs,
    endMs,
    exclusiveCosmeticId: exclusiveCosmeticForWeek(weekIndex),
    modifiers: {
      ...base.modifiers,
      beltVariantBoost,
    },
  };
}

export function getCurrentWeeklyEvent(nowMs = Date.now()): ActiveWeeklyEvent {
  return getWeeklyEventForWeek(getWeekIndex(nowMs));
}

export type OfflineWeekSegment = {
  weekIndex: number;
  seconds: number;
  event: ActiveWeeklyEvent;
};

/**
 * Split an offline window [startMs, endMs] at Monday 00:00 UTC week boundaries so
 * each weekly event's modifiers apply strictly to the seconds that event was active.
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
