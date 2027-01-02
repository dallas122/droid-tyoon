import { addWeeklyEventPoints } from "./events";
import type {
  Bot,
  ActiveExpedition,
  ExpeditionEventState,
  ExpeditionResult,
  ExpeditionRouteId,
  GameState,
  Rarity,
} from "../types";
import { EXPEDITION_BOTS } from "../catalog";
import { getEventWeekIndex, isWeeklyEventActive } from "../weeklyEvents";
import {
  STORAGE_MAX,
  bumpStat,
  isBotOnExpedition,
  rand,
} from "./helpers";
import { isCompanionBot } from "./economy";

export const EXPEDITION_MAX_BOOSTS = 3; // Max 3 Signal Boosts per expedition (up to 30% time shave)
export const EXPEDITION_BOOST_COOLDOWN_SEC = 60; // 60s cooldown between Signal Boosts
export const EXPEDITION_BOOST_SHAVE_PCT = 0.10; // 10% base duration shaved on sweet-spot hit
export const EXPEDITION_BOOST_PARTIAL_PCT = 0.05; // 5% base duration shaved on partial hit
export const EXPEDITION_SALVAGE_SHARDS = 15; // Fallback shards if storage is full when an expedition bot drops

export type ExpeditionRouteDef = {
  id: ExpeditionRouteId;
  name: string;
  description: string;
  slots: number;
  durationSec: number;
  shards: number;
  prisms: number;
  eventPoints: number;
  mutationChance: number;
  botChance: number;
  botRarityOdds: { rare: number; epic: number; legendary: number };
};

export const EXPEDITION_ROUTES: readonly ExpeditionRouteDef[] = [
  {
    id: "drift_belt",
    name: "Drift Belt Survey",
    description: "Quick 1-bot sweep through outer salvage lanes.",
    slots: 1,
    durationSec: 20 * 60, // 20 min (1200s)
    shards: 4,
    prisms: 0,
    eventPoints: 8,
    mutationChance: 0.15,
    botChance: 0.12,
    botRarityOdds: { rare: 0.75, epic: 0.22, legendary: 0.03 },
  },
  {
    id: "nebula_vault",
    name: "Sunken Relay Vault",
    description: "2-bot excavation of an unmapped relay cache.",
    slots: 2,
    durationSec: 45 * 60, // 45 min (2700s)
    shards: 10,
    prisms: 1,
    eventPoints: 18,
    mutationChance: 0.30,
    botChance: 0.28,
    botRarityOdds: { rare: 0.55, epic: 0.35, legendary: 0.10 },
  },
  {
    id: "deep_trench",
    name: "Deep Void Trench",
    description: "3-bot deep dive with top Relic and rare bot odds.",
    slots: 3,
    durationSec: 90 * 60, // 90 min (5400s)
    shards: 22,
    prisms: 2,
    eventPoints: 35,
    mutationChance: 0.50,
    botChance: 0.50,
    botRarityOdds: { rare: 0.35, epic: 0.45, legendary: 0.20 },
  },
];

export function findExpeditionRoute(id: ExpeditionRouteId): ExpeditionRouteDef | undefined {
  return EXPEDITION_ROUTES.find((r) => r.id === id);
}

export function normalizeExpeditionData(s: GameState): ExpeditionEventState {
  if (!s.eventData || typeof s.eventData !== "object") s.eventData = {};
  const raw = s.eventData.expedition;
  const botIdsInState = new Set((s.bots ?? []).map((d) => d.id));
  let active: ActiveExpedition | null = null;
  if (raw?.active && typeof raw.active === "object" && findExpeditionRoute(raw.active.routeId)) {
    const validIds = Array.isArray(raw.active.botIds)
      ? Array.from(new Set(raw.active.botIds.filter((id): id is string => typeof id === "string" && botIdsInState.has(id))))
      : [];
    if (validIds.length > 0 && !raw.active.claimed) {
      const route = findExpeditionRoute(raw.active.routeId)!;
      const total = typeof raw.active.total === "number" && Number.isFinite(raw.active.total) && raw.active.total > 0
        ? raw.active.total
        : route.durationSec;
      const left = typeof raw.active.left === "number" && Number.isFinite(raw.active.left)
        ? Math.max(0, Math.min(total, raw.active.left))
        : total;
      const boostsUsed = typeof raw.active.boostsUsed === "number" && Number.isFinite(raw.active.boostsUsed)
        ? Math.max(0, Math.min(EXPEDITION_MAX_BOOSTS, Math.floor(raw.active.boostsUsed)))
        : 0;
      const boostCooldownLeft = typeof raw.active.boostCooldownLeft === "number" && Number.isFinite(raw.active.boostCooldownLeft)
        ? Math.max(0, raw.active.boostCooldownLeft)
        : 0;
      active = {
        id: typeof raw.active.id === "string" && raw.active.id ? raw.active.id : `exp${s.serial++}`,
        routeId: raw.active.routeId,
        botIds: validIds,
        left,
        total,
        startedAt: typeof raw.active.startedAt === "number" && Number.isFinite(raw.active.startedAt) ? raw.active.startedAt : Date.now(),
        startedWeekIndex: typeof raw.active.startedWeekIndex === "number" && Number.isFinite(raw.active.startedWeekIndex) ? raw.active.startedWeekIndex : getEventWeekIndex(),
        boostsUsed,
        boostCooldownLeft,
      };
    }
  }
  const expNames = new Set(EXPEDITION_BOTS.map((d) => d.name));
  const discovered = new Set<string>(
    Array.isArray(raw?.discoveredBots)
      ? raw!.discoveredBots.filter((n): n is string => typeof n === "string" && expNames.has(n))
      : []
  );
  for (const d of s.bots ?? []) {
    if (expNames.has(d.name)) discovered.add(d.name);
  }
  for (const item of s.storage ?? []) {
    if (item.name && expNames.has(item.name)) discovered.add(item.name);
  }
  const normalized: ExpeditionEventState = {
    active,
    completed: typeof raw?.completed === "number" && Number.isFinite(raw.completed) && raw.completed >= 0 ? Math.floor(raw.completed) : 0,
    discoveredBots: Array.from(discovered),
    mutationsEarned: typeof raw?.mutationsEarned === "number" && Number.isFinite(raw.mutationsEarned) && raw.mutationsEarned >= 0 ? Math.floor(raw.mutationsEarned) : 0,
    lastResult: raw?.lastResult ?? null,
  };
  s.eventData.expedition = normalized;
  return normalized;
}

export function advanceExpeditionTimer(s: GameState, seconds: number) {
  const active = s.eventData?.expedition?.active;
  if (!active || !Number.isFinite(seconds) || seconds <= 0) return;
  active.left = Math.max(0, active.left - seconds);
  if (active.boostCooldownLeft > 0) {
    active.boostCooldownLeft = Math.max(0, active.boostCooldownLeft - seconds);
  }
}

export function startExpedition(
  prev: GameState,
  routeId: ExpeditionRouteId,
  botIds: string[],
  nowMs = Date.now()
): GameState {
  if (!isWeeklyEventActive("expedition", nowMs)) return prev;
  const route = findExpeditionRoute(routeId);
  if (!route) return prev;
  if (prev.eventData?.expedition?.active) return prev;
  const uniqueIds = Array.from(new Set(botIds));
  if (uniqueIds.length !== route.slots) return prev;
  for (const id of uniqueIds) {
    const d = prev.bots.find((x) => x.id === id);
    if (!d || d.duty !== "floor" || isCompanionBot(prev, id) || isBotOnExpedition(prev, id)) {
      return prev;
    }
  }

  const s = structuredClone(prev);
  const exp = normalizeExpeditionData(s);
  if (exp.active) return prev;
  const expId = `exp${s.serial++}`;
  for (const id of uniqueIds) {
    const d = s.bots.find((x) => x.id === id);
    if (d) {
      d.duty = "job";
      d.jobId = expId;
    }
  }
  if (Array.isArray(s.missionQueue)) {
    s.missionQueue = s.missionQueue.filter((q) => !uniqueIds.includes(q));
  }
  exp.active = {
    id: expId,
    routeId,
    botIds: uniqueIds,
    left: route.durationSec,
    total: route.durationSec,
    startedAt: nowMs,
    startedWeekIndex: getEventWeekIndex(nowMs),
    boostsUsed: 0,
    boostCooldownLeft: 0,
  };
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `✦ Expedition launched: ${route.name}`, amount: 0, at: nowMs });
  return s;
}

export function playExpeditionMinigame(
  prev: GameState,
  hitSweetSpot = true
): { state: GameState; shavedSec: number } {
  const prevActive = prev.eventData?.expedition?.active;
  if (
    !prevActive ||
    prevActive.left <= 0 ||
    prevActive.boostsUsed >= EXPEDITION_MAX_BOOSTS ||
    prevActive.boostCooldownLeft > 0
  ) {
    return { state: prev, shavedSec: 0 };
  }
  const s = structuredClone(prev);
  const exp = normalizeExpeditionData(s);
  const active = exp.active;
  if (!active || active.left <= 0 || active.boostsUsed >= EXPEDITION_MAX_BOOSTS || active.boostCooldownLeft > 0) {
    return { state: prev, shavedSec: 0 };
  }
  const pct = hitSweetSpot ? EXPEDITION_BOOST_SHAVE_PCT : EXPEDITION_BOOST_PARTIAL_PCT;
  const targetShave = Math.max(1, Math.round(active.total * pct));
  const shavedSec = Math.min(active.left, targetShave);
  active.left = Math.max(0, active.left - shavedSec);
  active.boostsUsed += 1;
  active.boostCooldownLeft = EXPEDITION_BOOST_COOLDOWN_SEC;
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({
    text: hitSweetSpot ? `⚡ Perfect Signal Boost! -${shavedSec}s` : `⚡ Signal Boost! -${shavedSec}s`,
    amount: shavedSec,
    at: Date.now(),
    crit: hitSweetSpot,
  });
  return { state: s, shavedSec };
}

export function claimExpedition(prev: GameState, nowMs = Date.now()): GameState {
  const prevActive = prev.eventData?.expedition?.active;
  if (!prevActive || prevActive.claimed || prevActive.left > 0) return prev;
  const route = findExpeditionRoute(prevActive.routeId);
  if (!route) return prev;

  const s = structuredClone(prev);
  const exp = normalizeExpeditionData(s);
  const active = exp.active;
  if (!active || active.claimed || active.left > 0) return prev;

  // Release assigned bots back to the floor
  const returning: Bot[] = [];
  for (const id of active.botIds) {
    const d = s.bots.find((x) => x.id === id);
    if (d) {
      d.duty = "floor";
      d.jobId = null;
      returning.push(d);
    }
  }

  // Clear active expedition immediately so it can never be claimed twice
  exp.active = null;
  exp.completed += 1;
  if (!Array.isArray(exp.completedRoutes)) exp.completedRoutes = [];
  if (!exp.completedRoutes.includes(route.id)) exp.completedRoutes.push(route.id);

  // Guaranteed Shard & Prism rewards
  s.shards = (s.shards ?? 0) + route.shards;
  bumpStat(s, "totalShardsEarned", route.shards);
  if (route.prisms > 0) {
    s.prisms = (s.prisms ?? 0) + route.prisms;
    bumpStat(s, "totalPrismsEarned", route.prisms);
  }

  // Award Weekly Event Track points only if Expedition week is still active (rollover claims don't feed Arena)
  if (isWeeklyEventActive("expedition", nowMs)) {
    addWeeklyEventPoints(s, route.eventPoints, nowMs);
  }

  // Roll Relic-Touched expedition mutation on an eligible returning bot
  let mutatedBotName: string | null = null;
  const eligibleForRelic = returning.filter((d) => !d.iconic && !d.expeditionMutation);
  if (eligibleForRelic.length > 0 && rand(s) < route.mutationChance) {
    const target = eligibleForRelic[Math.floor(rand(s) * eligibleForRelic.length)]!;
    target.expeditionMutation = "relic";
    mutatedBotName = target.name;
    exp.mutationsEarned += 1;
  }

  // Roll rare Expedition-only bot drop
  let droppedBotName: string | null = null;
  let salvageShards = 0;
  if (rand(s) < route.botChance) {
    const r = rand(s);
    let rarity: Rarity = "rare";
    if (r < route.botRarityOdds.legendary) rarity = "legendary";
    else if (r < route.botRarityOdds.legendary + route.botRarityOdds.epic) rarity = "epic";
    const pool = EXPEDITION_BOTS.filter((d) => d.rarity === rarity);
    const def = pool[Math.floor(rand(s) * pool.length)] ?? EXPEDITION_BOTS[0]!;
    droppedBotName = def.name;
    if (!exp.discoveredBots.includes(def.name)) {
      exp.discoveredBots.push(def.name);
    }
    if (s.storage.length < STORAGE_MAX) {
      s.storage.push({
        id: `exd${s.serial++}`,
        type: def.type,
        variant: 1,
        rarity: def.rarity,
        price: 0,
        name: def.name,
        boughtAt: nowMs,
      });
    } else {
      salvageShards = EXPEDITION_SALVAGE_SHARDS;
      s.shards = (s.shards ?? 0) + salvageShards;
      bumpStat(s, "totalShardsEarned", salvageShards);
    }
  }

  const result: ExpeditionResult = {
    routeId: route.id,
    shards: route.shards,
    prisms: route.prisms,
    mutatedBotName,
    droppedBotName,
    salvageShards,
    at: nowMs,
  };
  exp.lastResult = result;

  const parts = [`+${route.shards} shards`];
  if (route.prisms > 0) parts.push(`+${route.prisms} Prisms`);
  if (mutatedBotName) parts.push(`✦ Relic: ${mutatedBotName}`);
  if (droppedBotName) parts.push(salvageShards > 0 ? `${droppedBotName} salvaged (+${salvageShards} shards)` : `Found ${droppedBotName}!`);
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `✦ ${route.name} Complete · ${parts.join(" · ")}`, amount: route.shards, at: nowMs, crit: true });
  return s;
}

// =========================================================
// v1.5.0 Arena Weekly Event (Turn-Based Vanguard Bot Ladder)
