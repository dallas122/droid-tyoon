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
/** Weekly Goals still reset Monday 00:00 UTC (unchanged). */
export const WEEKLY_RESET_LABEL = "Monday 00:00 UTC";
/** v1.5.3: weekly events run Sunday 00:00:00 → Tuesday 23:59:59 in the device's local time. */
export const EVENT_WINDOW_LABEL = "Sunday–Tuesday (local time)";
export const EVENT_WINDOW_DAYS = 3;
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
  /** v1.5.3: false outside the Sunday–Tuesday local window. */
  windowOpen?: boolean;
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
      "Runs Sunday–Tuesday (local time). Void anomalies distort the factory: Corrupted droids (9th variant) appear on the belt (8%), in Capsule pulls (8%), and on completed builds (5%), plus +10% floor credits and the exclusive Corruption Pull.",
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
      "Runs Sunday–Tuesday (local time). Send droids on timed deep-sector expeditions to uncover Relic-Touched (+35% income) mutations, 5 expedition-only droids, shards, and Prisms. Play Signal Boost to speed up active runs.",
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
      "Runs Sunday–Tuesday (local time). Field up to 3 battle droids in turn-based combat against a 5-boss ladder. Earn escalating shards, Prisms, event points, and the exclusive Colosseum Gold theme.",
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

/** Weekly Goals week index: Monday 00:00 UTC (unchanged since v1.2.0). */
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

// =========================================================
// v1.5.3 Event windows: Sunday 00:00 → Tuesday 23:59:59 local time
// =========================================================

/** Local Sunday 00:00:00 of the week containing nowMs (local calendar arithmetic, DST-safe). */
export function getLocalSundayStartMs(nowMs: number): number {
  const d = new Date(nowMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay(), 0, 0, 0, 0).getTime();
}

/** Local Wednesday 00:00:00 (exclusive end of the Sun–Tue window) of the week containing nowMs. */
export function getLocalWindowEndMs(nowMs: number): number {
  const d = new Date(nowMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay() + EVENT_WINDOW_DAYS, 0, 0, 0, 0).getTime();
}

/** Local Sunday 00:00:00 starting the following week's window. */
export function getNextLocalSundayMs(nowMs: number): number {
  const d = new Date(nowMs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay() + 7, 0, 0, 0, 0).getTime();
}

/**
 * Event week index: weeks counted from the local Sunday 00:00.
 * Anchor: local Sunday, Jan 4, 2026 (index 0 = Corruption). Chosen so that the
 * Monday-00:00-UTC week that began Dec 28, 2026 (Corruption, index 51) maps to the
 * local Sun Dec 27 – Tue Dec 29, 2026 window, keeping the player's current Corruption window.
 */
export const EVENT_WEEK_ANCHOR = { year: 2026, month: 0, day: 4 } as const;

export function getEventWeekIndex(nowMs = Date.now()): number {
  const sunday = getLocalSundayStartMs(nowMs);
  const anchor = new Date(EVENT_WEEK_ANCHOR.year, EVENT_WEEK_ANCHOR.month, EVENT_WEEK_ANCHOR.day, 0, 0, 0, 0).getTime();
  return Math.round((sunday - anchor) / WEEK_MS);
}

/** True Sunday–Tuesday local time. */
export function isEventWindowOpen(nowMs = Date.now()): boolean {
  return new Date(nowMs).getDay() < EVENT_WINDOW_DAYS;
}

export function getEventWindowBounds(eventWeekIndex: number): { startMs: number; endMs: number } {
  const startMs = new Date(
    EVENT_WEEK_ANCHOR.year,
    EVENT_WEEK_ANCHOR.month,
    EVENT_WEEK_ANCHOR.day + 7 * eventWeekIndex,
    0, 0, 0, 0
  ).getTime();
  const sd = new Date(startMs);
  const endMs = new Date(sd.getFullYear(), sd.getMonth(), sd.getDate() + EVENT_WINDOW_DAYS, 0, 0, 0, 0).getTime();
  return { startMs, endMs };
}

/** Seconds until the active window ends (0 when off-window). */
export function getEventWindowRemainingSec(nowMs = Date.now()): number {
  if (!isEventWindowOpen(nowMs)) return 0;
  return Math.max(0, Math.ceil((getLocalWindowEndMs(nowMs) - nowMs) / 1000));
}

/** Start of the next window: this week's Sunday if before it (never), otherwise next Sunday. */
export function getNextEventWindowStartMs(nowMs = Date.now()): number {
  return getNextLocalSundayMs(nowMs);
}

export function getNextEventWindowSec(nowMs = Date.now()): number {
  return Math.max(0, Math.ceil((getNextEventWindowStartMs(nowMs) - nowMs) / 1000));
}

export function getWeeklyEventForWeek(weekIndex: number): ActiveWeeklyEvent {
  const n = WEEKLY_EVENTS.length;
  const idx = ((weekIndex % n) + n) % n;
  const base = WEEKLY_EVENTS[idx]!;
  const { startMs, endMs } = getEventWindowBounds(weekIndex);
  return {
    ...base,
    weekIndex,
    startMs,
    endMs,
    modifiers: { ...base.modifiers },
  };
}

/** The event scheduled for the local week containing nowMs (regardless of whether the window is open). */
export function getScheduledWeeklyEvent(nowMs = Date.now()): ActiveWeeklyEvent {
  return getWeeklyEventForWeek(getEventWeekIndex(nowMs));
}

/** The event for the next window after the current local week. */
export function getNextWeeklyEvent(nowMs = Date.now()): ActiveWeeklyEvent {
  return getWeeklyEventForWeek(getEventWeekIndex(nowMs) + 1);
}

/**
 * Current event. Outside the Sun–Tue window the scheduled event is returned with
 * neutral modifiers and windowOpen: false, so every modifier consumer is inert off-window.
 */
export function getCurrentWeeklyEvent(nowMs = Date.now()): ActiveWeeklyEvent {
  const ev = getScheduledWeeklyEvent(nowMs);
  if (isEventWindowOpen(nowMs)) return { ...ev, windowOpen: true };
  return { ...ev, windowOpen: false, modifiers: { ...NEUTRAL_EVENT_MODIFIERS } };
}

export function isWeeklyEventActive(id: WeeklyEventId, nowMs = Date.now()): boolean {
  if (!isEventWindowOpen(nowMs)) return false;
  const ev = getScheduledWeeklyEvent(nowMs);
  return ev.id === id && ev.implemented;
}

export type OfflineWeekSegment = {
  weekIndex: number;
  seconds: number;
  event: ActiveWeeklyEvent;
  windowOpen: boolean;
};

/**
 * Split an offline window [startMs, endMs] at local Sunday 00:00 (window start) and
 * local Wednesday 00:00 (window end) so event modifiers and Corrupted build procs
 * apply strictly to seconds inside an active Sun–Tue window.
 */
export function splitOfflineByWeek(startMs: number, endMs: number): OfflineWeekSegment[] {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return [];
  const out: OfflineWeekSegment[] = [];
  let cursor = startMs;
  for (let guard = 0; guard < 4000 && cursor < endMs; guard += 1) {
    const open = isEventWindowOpen(cursor);
    const boundary = open ? getLocalWindowEndMs(cursor) : getNextLocalSundayMs(cursor);
    const sliceEnd = Math.min(endMs, boundary > cursor ? boundary : endMs);
    const seconds = (sliceEnd - cursor) / 1000;
    const weekIndex = getEventWeekIndex(cursor);
    if (seconds > 0) {
      const ev = getWeeklyEventForWeek(weekIndex);
      out.push({
        weekIndex,
        seconds,
        windowOpen: open,
        event: open ? { ...ev, windowOpen: true } : { ...ev, windowOpen: false, modifiers: { ...NEUTRAL_EVENT_MODIFIERS } },
      });
    }
    if (sliceEnd <= cursor) break;
    cursor = sliceEnd;
  }
  return out;
}
