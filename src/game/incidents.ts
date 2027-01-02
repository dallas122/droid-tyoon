import type {
  ActiveIncident,
  GameState,
  IncidentEffect,
  IncidentKind,
  IncidentSettings,
  IncidentsState,
} from "./types";

/** Active-play interval between incidents: 15–20 minutes (900–1200 seconds). */
export const INCIDENT_MIN_SEC = 15 * 60;
export const INCIDENT_MAX_SEC = 20 * 60;

/** "Fewer incidents" setting: 25–35 minutes (1500–2100 seconds). */
export const INCIDENT_FEWER_MIN_SEC = 25 * 60;
export const INCIDENT_FEWER_MAX_SEC = 35 * 60;

/** Base on-screen duration: 25 seconds (+50% = 37.5s with Longer Timers). */
export const INCIDENT_BASE_DURATION_MS = 25_000;
export const INCIDENT_DAILY_SHARD_CAP = 12;

export type IncidentDef = {
  kind: IncidentKind;
  name: string;
  icon: string;
  shortDesc: string;
  actionHint: string;
  rewardText: string;
  penaltyText: string;
  creditSeconds: number;
};

export const INCIDENT_DEFS: Record<IncidentKind, IncidentDef> = {
  belt_jam: {
    kind: "belt_jam",
    name: "Belt Jam",
    icon: "⚡",
    shortDesc: "A crate jammed the shop conveyor!",
    actionHint: "Swipe or tap 3 times to clear the crate.",
    rewardText: "60 s of credits",
    penaltyText: "Belt pauses for 20 s",
    creditSeconds: 60,
  },
  bot_malfunction: {
    kind: "bot_malfunction",
    name: "Bot Malfunction",
    icon: "🔧",
    shortDesc: "A floor bot is spinning with loose bolts!",
    actionHint: "Tap the 3 loose bolts in order (1 → 2 → 3).",
    rewardText: "45 s of credits & +25% bot income for 3 min",
    penaltyText: "Bot earns half for 2 min",
    creditSeconds: 45,
  },
  power_surge: {
    kind: "power_surge",
    name: "Power Surge",
    icon: "⚡",
    shortDesc: "Voltage spiking into the red zone!",
    actionHint: "Tap Stabilize when the needle enters the green zone.",
    rewardText: "90 s of credits (10% chance of +1 shard)",
    penaltyText: "Surge fades with no loss",
    creditSeconds: 90,
  },
  rogue_unit: {
    kind: "rogue_unit",
    name: "Rogue Unit",
    icon: "🛸",
    shortDesc: "A stray mini-bot is darting across the floor!",
    actionHint: "Tap the stray unit 3 times to catch it.",
    rewardText: "60 s of credits (15% chance of +1 Hand-Forge charge)",
    penaltyText: "Escapes harmlessly",
    creditSeconds: 60,
  },
  station_fire: {
    kind: "station_fire",
    name: "Station Fire",
    icon: "🔥",
    shortDesc: "Sparks ignited a build station!",
    actionHint: "Hold Extinguish for 1.5 s (or tap 4 times).",
    rewardText: "60 s of credits & -10% remaining build time",
    penaltyText: "That build pauses for 60 s",
    creditSeconds: 60,
  },
  coolant_leak: {
    kind: "coolant_leak",
    name: "Coolant Leak",
    icon: "💧",
    shortDesc: "A floor coolant pipe sprang a leak!",
    actionHint: "Tap the 3 shutoff valves in order (1 → 2 → 3).",
    rewardText: "45 s of credits & +10% build speed for 2 min",
    penaltyText: "Builds run 5% slower for 2 min",
    creditSeconds: 45,
  },
  void_echo: {
    kind: "void_echo",
    name: "Void Echo",
    icon: "◈",
    shortDesc: "A violet ripple hums across the Forge floor…",
    actionHint: "Tap the ripple 3 times to listen.",
    rewardText: "Chronicle fragment & +1 shard",
    penaltyText: "The ripple fades until later",
    creditSeconds: 30,
  },
};

export const DEFAULT_INCIDENT_SETTINGS: IncidentSettings = {
  enabled: true,
  fewer: false,
  longerTimers: false,
  relaxedTiming: false,
};

function todayKey(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function nextRand(s: GameState): number {
  const next = (Math.imul(s.rng | 0, 1664525) + 1013904223) >>> 0;
  s.rng = next;
  return next / 4294967296;
}

export function rollNextIncidentDelay(s: GameState, fewer = false): number {
  const min = fewer ? INCIDENT_FEWER_MIN_SEC : INCIDENT_MIN_SEC;
  const max = fewer ? INCIDENT_FEWER_MAX_SEC : INCIDENT_MAX_SEC;
  return Math.round(min + nextRand(s) * (max - min));
}

export function isIncidentsUnlocked(s: GameState): boolean {
  if (s.story?.completed?.includes("ch2")) return true;
  if ((s.rebirth ?? 0) >= 1 || (s.stats?.rebirths ?? 0) >= 1) return true;
  return false;
}

export function isVoidEchoUnlocked(s: GameState): boolean {
  if (s.story?.completed?.includes("ch6")) return true;
  if ((s.eventData?.corruption?.seen?.length ?? 0) >= 1) return true;
  if ((s.bots ?? []).some((b) => b.variant === 11)) return true;
  return false;
}

export function normalizeIncidents(s: GameState, nowMs = Date.now()): IncidentsState {
  const today = todayKey(nowMs);
  const prev = s.incidents;
  const settings: IncidentSettings = {
    enabled: prev?.settings?.enabled ?? DEFAULT_INCIDENT_SETTINGS.enabled,
    fewer: prev?.settings?.fewer ?? DEFAULT_INCIDENT_SETTINGS.fewer,
    longerTimers: prev?.settings?.longerTimers ?? DEFAULT_INCIDENT_SETTINGS.longerTimers,
    relaxedTiming: prev?.settings?.relaxedTiming ?? DEFAULT_INCIDENT_SETTINGS.relaxedTiming,
  };
  const sameDay = prev?.day === today;
  const resolvedToday = sameDay && typeof prev?.resolvedToday === "number" && Number.isFinite(prev.resolvedToday)
    ? Math.max(0, Math.floor(prev.resolvedToday))
    : 0;
  const nextAt =
    prev && typeof prev.nextAt === "number" && Number.isFinite(prev.nextAt) && prev.nextAt > 0
      ? prev.nextAt
      : rollNextIncidentDelay(s, settings.fewer);

  const effects = Array.isArray(prev?.effects)
    ? prev.effects.filter((e) => e && typeof e.until === "number" && e.until > nowMs)
    : [];

  let active = prev?.active ?? null;
  if (active && !INCIDENT_DEFS[active.kind]) {
    active = null;
  }

  const next: IncidentsState = {
    active,
    nextAt,
    resolvedToday,
    day: today,
    effects,
    settings,
  };
  s.incidents = next;
  return next;
}

export function incidentDurationMs(settings?: IncidentSettings): number {
  return settings?.longerTimers ? Math.round(INCIDENT_BASE_DURATION_MS * 1.5) : INCIDENT_BASE_DURATION_MS;
}

function pickIncidentKind(s: GameState): { kind: IncidentKind; targetId?: string } {
  const pool: IncidentKind[] = ["belt_jam", "power_surge", "rogue_unit", "coolant_leak"];
  const floorBots = (s.bots ?? []).filter((b) => b.duty === "floor");
  if (floorBots.length > 0) pool.push("bot_malfunction");
  if ((s.builds ?? []).length > 0) pool.push("station_fire");
  if (isVoidEchoUnlocked(s)) pool.push("void_echo");

  const idx = Math.floor(nextRand(s) * pool.length);
  const kind = pool[Math.min(pool.length - 1, Math.max(0, idx))];

  if (kind === "bot_malfunction" && floorBots.length > 0) {
    const bot = floorBots[Math.floor(nextRand(s) * floorBots.length)];
    return { kind, targetId: bot.id };
  }
  if (kind === "station_fire" && s.builds.length > 0) {
    const stIdx = Math.floor(nextRand(s) * s.builds.length);
    return { kind, targetId: String(stIdx) };
  }
  return { kind };
}

export function spawnIncident(
  s: GameState,
  nowMs = Date.now(),
  forcedKind?: IncidentKind
): ActiveIncident {
  const inc = normalizeIncidents(s, nowMs);
  const picked = forcedKind
    ? {
        kind: forcedKind,
        targetId:
          forcedKind === "bot_malfunction"
            ? s.bots.find((b) => b.duty === "floor")?.id
            : forcedKind === "station_fire" && s.builds.length > 0
              ? "0"
              : undefined,
      }
    : pickIncidentKind(s);

  const dur = incidentDurationMs(inc.settings);
  const active: ActiveIncident = {
    id: `inc_${nowMs}_${Math.floor(nextRand(s) * 10000)}`,
    kind: picked.kind,
    ...(picked.targetId ? { targetId: picked.targetId } : {}),
    startedAt: nowMs,
    expiresAt: nowMs + dur,
  };
  inc.active = active;
  inc.nextAt = rollNextIncidentDelay(s, inc.settings?.fewer ?? false);

  if (active.kind === "bot_malfunction" && active.targetId) {
    const bot = s.bots.find((b) => b.id === active.targetId);
    if (bot) bot.condition = 60;
  }
  return active;
}

/**
 * Apply the mild, temporary slowdown when an incident expires ignored.
 * Clears automatically when its timer ends.
 */
export function expireIncident(s: GameState, nowMs = Date.now()): IncidentEffect | null {
  const inc = normalizeIncidents(s, nowMs);
  const active = inc.active;
  if (!active) return null;
  inc.active = null;
  if (!inc.effects) inc.effects = [];

  let added: IncidentEffect | null = null;
  switch (active.kind) {
    case "belt_jam":
      added = { kind: "belt_pause", until: nowMs + 20_000 };
      break;
    case "bot_malfunction":
      if (active.targetId) {
        const bot = s.bots.find((b) => b.id === active.targetId);
        if (bot) bot.condition = 100;
        added = { kind: "bot_slow", targetId: active.targetId, until: nowMs + 120_000 };
      }
      break;
    case "station_fire":
      added = { kind: "station_pause", targetId: active.targetId ?? "0", until: nowMs + 60_000 };
      break;
    case "coolant_leak":
      added = { kind: "build_slow", until: nowMs + 120_000 };
      break;
    case "power_surge":
    case "rogue_unit":
    case "void_echo":
      // Fade harmlessly with no penalty.
      break;
  }

  if (added) {
    inc.effects.push(added);
  }
  return added;
}

/**
 * Foreground-only incident tick. NEVER called from applyOffline().
 * Returns "spawned", "expired", or null.
 */
export function tickIncidents(
  s: GameState,
  dt: number,
  nowMs = Date.now(),
  suppressed = false
): "spawned" | "expired" | null {
  if (!(dt > 0)) return null;
  const inc = normalizeIncidents(s, nowMs);
  // Prune expired effects
  if (inc.effects && inc.effects.length > 0) {
    inc.effects = inc.effects.filter((e) => e.until > nowMs);
  }
  // Check active incident expiration
  if (inc.active) {
    if (nowMs >= inc.active.expiresAt) {
      expireIncident(s, nowMs);
      return "expired";
    }
    return null;
  }
  // Do not count down or spawn if locked, disabled, or suppressed (dialogue/minigame/arena)
  if (!isIncidentsUnlocked(s) || inc.settings?.enabled === false || suppressed) {
    return null;
  }
  inc.nextAt = Math.max(0, inc.nextAt - dt);
  if (inc.nextAt <= 0) {
    spawnIncident(s, nowMs);
    return "spawned";
  }
  return null;
}

export function incidentIncomeMultForBot(s: GameState, botId: string, nowMs = Date.now()): number {
  const effects = s.incidents?.effects;
  if (!effects || effects.length === 0) return 1;
  let mult = 1;
  for (const e of effects) {
    if (e.until <= nowMs) continue;
    if (e.kind === "bot_boost" && e.targetId === botId) mult *= 1.25;
    if (e.kind === "bot_slow" && e.targetId === botId) mult *= 0.5;
  }
  return mult;
}

export function incidentBuildSpeedMult(s: GameState, stationIndex: number, nowMs = Date.now()): number {
  const effects = s.incidents?.effects;
  if (!effects || effects.length === 0) return 1;
  let mult = 1;
  for (const e of effects) {
    if (e.until <= nowMs) continue;
    if (e.kind === "station_pause" && e.targetId === String(stationIndex)) return 0;
    if (e.kind === "build_boost") mult *= 1.1;
    if (e.kind === "build_slow") mult *= 0.95;
  }
  return mult;
}

export function isBeltPausedByIncident(s: GameState, nowMs = Date.now()): boolean {
  const effects = s.incidents?.effects;
  if (!effects || effects.length === 0) return false;
  return effects.some((e) => e.kind === "belt_pause" && e.until > nowMs);
}

export function updateIncidentSettings(prev: GameState, patch: Partial<IncidentSettings>, nowMs = Date.now()): GameState {
  const s = structuredClone(prev);
  const inc = normalizeIncidents(s, nowMs);
  const prevFewer = inc.settings?.fewer ?? false;
  inc.settings = {
    ...(inc.settings ?? DEFAULT_INCIDENT_SETTINGS),
    ...patch,
  };
  if (patch.enabled === false) {
    inc.active = null;
  }
  if (patch.fewer !== undefined && patch.fewer !== prevFewer) {
    inc.nextAt = rollNextIncidentDelay(s, inc.settings.fewer);
  }
  return s;
}
