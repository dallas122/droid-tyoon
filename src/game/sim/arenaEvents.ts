import type {
  ArenaAction,
  ArenaEventState,
  Bot,
  GameState,
} from "../types";
import {
  ARENA_ATTEMPT_REGEN_SEC,
  ARENA_BOSSES,
  ARENA_MAX_ATTEMPTS,
  ARENA_MAX_SQUAD,
  createArenaBattle,
  findArenaBoss,
  isQualifyingArenaBot,
  stepArenaBattle,
} from "../arena";
import {
  getEventWeekIndex,
  getScheduledWeeklyEvent,
  isEventWindowOpen,
  isWeeklyEventActive,
} from "../weeklyEvents";
import { bumpStat, isBotOnExpedition } from "./helpers";
import { addWeeklyEventPoints, syncWeeklyEvent } from "./events";

export function normalizeArenaData(s: GameState, nowMs = Date.now()): ArenaEventState {
  if (!s.eventData || typeof s.eventData !== "object") {
    s.eventData = {};
  }
  const currentWeek = getEventWeekIndex(nowMs);
  const raw = s.eventData.arena;
  const totalWins =
    typeof raw?.totalWins === "number" && Number.isFinite(raw.totalWins) && raw.totalWins >= 0
      ? Math.floor(raw.totalWins)
      : 0;
  const highestBossCleared =
    typeof raw?.highestBossCleared === "number" && Number.isFinite(raw.highestBossCleared) && raw.highestBossCleared >= 0
      ? Math.min(ARENA_BOSSES.length, Math.floor(raw.highestBossCleared))
      : 0;

  // v1.5.3: the ladder & attempts also reset once the Arena window ends (Wednesday 00:00 local).
  const windowClosedForArena =
    !!raw && raw.weekIndex === currentWeek && !isEventWindowOpen(nowMs) && getScheduledWeeklyEvent(nowMs).id === "arena";
  if (!raw || typeof raw.weekIndex !== "number" || raw.weekIndex !== currentWeek || windowClosedForArena) {
    const fresh: ArenaEventState = {
      weekIndex: currentWeek,
      clearedBossIds: [],
      claimedBossIds: [],
      attempts: ARENA_MAX_ATTEMPTS,
      regenLeft: 0,
      activeBattle: null,
      totalWins,
      highestBossCleared,
    };
    s.eventData.arena = fresh;
    return fresh;
  }

  const validBossIds = new Set(ARENA_BOSSES.map((b) => b.id));
  const clearedBossIds = Array.from(
    new Set(
      Array.isArray(raw.clearedBossIds)
        ? raw.clearedBossIds.filter((id): id is string => typeof id === "string" && validBossIds.has(id))
        : []
    )
  );
  const claimedBossIds = Array.from(
    new Set(
      Array.isArray(raw.claimedBossIds)
        ? raw.claimedBossIds.filter((id): id is string => typeof id === "string" && validBossIds.has(id))
        : []
    )
  );
  const attempts =
    typeof raw.attempts === "number" && Number.isFinite(raw.attempts)
      ? Math.max(0, Math.min(ARENA_MAX_ATTEMPTS, Math.floor(raw.attempts)))
      : ARENA_MAX_ATTEMPTS;
  const regenLeft =
    attempts >= ARENA_MAX_ATTEMPTS
      ? 0
      : typeof raw.regenLeft === "number" && Number.isFinite(raw.regenLeft) && raw.regenLeft > 0
        ? Math.min(ARENA_ATTEMPT_REGEN_SEC, raw.regenLeft)
        : ARENA_ATTEMPT_REGEN_SEC;

  const activeBattle =
    raw.activeBattle && typeof raw.activeBattle === "object" && validBossIds.has(raw.activeBattle.bossId)
      ? raw.activeBattle
      : null;

  const normalized: ArenaEventState = {
    weekIndex: currentWeek,
    clearedBossIds,
    claimedBossIds,
    attempts,
    regenLeft,
    activeBattle,
    totalWins,
    highestBossCleared,
  };
  s.eventData.arena = normalized;
  return normalized;
}

export function advanceArenaRegen(s: GameState, dt: number, nowMs = Date.now()) {
  if (!s.eventData?.arena || dt <= 0) return;
  const arena = normalizeArenaData(s, nowMs);
  if (arena.attempts >= ARENA_MAX_ATTEMPTS) {
    arena.regenLeft = 0;
    return;
  }
  let rem = dt;
  let cd = arena.regenLeft > 0 ? arena.regenLeft : ARENA_ATTEMPT_REGEN_SEC;
  while (rem > 0 && arena.attempts < ARENA_MAX_ATTEMPTS) {
    if (rem >= cd) {
      rem -= cd;
      arena.attempts += 1;
      cd = arena.attempts < ARENA_MAX_ATTEMPTS ? ARENA_ATTEMPT_REGEN_SEC : 0;
    } else {
      cd -= rem;
      rem = 0;
    }
  }
  arena.regenLeft = arena.attempts >= ARENA_MAX_ATTEMPTS ? 0 : cd;
}

export function getQualifyingArenaBots(s: GameState): Bot[] {
  return (s.bots ?? []).filter((d) => isQualifyingArenaBot(d, isBotOnExpedition(s, d.id)));
}

export function isArenaBossUnlocked(s: GameState, bossId: string, nowMs = Date.now()): boolean {
  const boss = findArenaBoss(bossId);
  if (!boss) return false;
  if (boss.tier <= 1) return true;
  const prevBoss = ARENA_BOSSES.find((b) => b.tier === boss.tier - 1);
  if (!prevBoss) return true;
  const currentWeek = getEventWeekIndex(nowMs);
  const arena = s.eventData?.arena;
  if (!arena || arena.weekIndex !== currentWeek) return false;
  return arena.clearedBossIds.includes(prevBoss.id);
}

export function startArenaBattle(
  prev: GameState,
  bossId: string,
  squadBotIds: string[],
  nowMs = Date.now(),
  seedOverride?: number
): GameState {
  if (!isWeeklyEventActive("arena", nowMs)) return prev;
  const boss = findArenaBoss(bossId);
  if (!boss) return prev;
  const uniqueIds = Array.from(new Set(squadBotIds));
  if (uniqueIds.length < 1 || uniqueIds.length > ARENA_MAX_SQUAD) return prev;

  const s = structuredClone(prev);
  syncWeeklyEvent(s, nowMs);
  const arena = normalizeArenaData(s, nowMs);
  if (arena.activeBattle && arena.activeBattle.status === "ongoing") return prev;
  if (arena.attempts < 1) return prev;
  if (!isArenaBossUnlocked(s, bossId, nowMs)) return prev;

  const qualifying = new Map(getQualifyingArenaBots(s).map((d) => [d.id, d]));
  const squad: Bot[] = [];
  for (const id of uniqueIds) {
    const d = qualifying.get(id);
    if (!d) return prev;
    squad.push(d);
  }

  arena.attempts = Math.max(0, arena.attempts - 1);
  if (arena.attempts < ARENA_MAX_ATTEMPTS && arena.regenLeft <= 0) {
    arena.regenLeft = ARENA_ATTEMPT_REGEN_SEC;
  }

  const seed =
    typeof seedOverride === "number" && Number.isFinite(seedOverride)
      ? seedOverride >>> 0
      : ((s.rng ^ Math.imul(s.serial + 1, 2654435761)) >>> 0) || 1337;
  s.serial += 1;

  arena.activeBattle = createArenaBattle(boss, squad, s.upgrades, seed);
  return s;
}

export function actInArenaBattle(prev: GameState, action: ArenaAction, nowMs = Date.now()): GameState {
  if (!isWeeklyEventActive("arena", nowMs)) return prev;
  const s = structuredClone(prev);
  syncWeeklyEvent(s, nowMs);
  const arena = normalizeArenaData(s, nowMs);
  if (!arena.activeBattle || arena.activeBattle.status !== "ongoing") return prev;

  const nextBattle = stepArenaBattle(arena.activeBattle, action);
  arena.activeBattle = nextBattle;

  if (nextBattle.status === "win" && !nextBattle.rewardClaimed) {
    nextBattle.rewardClaimed = true;
    const boss = findArenaBoss(nextBattle.bossId);
    arena.totalWins += 1;
    if (boss) {
      arena.highestBossCleared = Math.max(arena.highestBossCleared, boss.tier);
      if (!arena.clearedBossIds.includes(boss.id)) {
        arena.clearedBossIds.push(boss.id);
      }
      if (!arena.claimedBossIds.includes(boss.id)) {
        arena.claimedBossIds.push(boss.id);
        s.shards = Math.max(0, (s.shards ?? 0) + boss.rewardShards);
        bumpStat(s, "totalShardsEarned", boss.rewardShards);
        if (boss.rewardPrisms > 0) {
          s.prisms = Math.max(0, (s.prisms ?? 0) + boss.rewardPrisms);
          bumpStat(s, "totalPrismsEarned", boss.rewardPrisms);
        }
        addWeeklyEventPoints(s, boss.rewardPoints, nowMs);
        const parts = [`+${boss.rewardShards} shards`];
        if (boss.rewardPrisms > 0) parts.push(`+${boss.rewardPrisms} Prisms`);
        parts.push(`+${boss.rewardPoints} pts`);
        if (!Array.isArray(s.feedback)) s.feedback = [];
        s.feedback.push({
          text: `⚔ ${boss.name} Defeated · ${parts.join(" · ")}`,
          amount: boss.rewardShards,
          at: nowMs,
          crit: true,
        });
      }
    }
  }
  return s;
}

export function leaveArenaBattle(prev: GameState, nowMs = Date.now()): GameState {
  if (!prev.eventData?.arena?.activeBattle) return prev;
  const s = structuredClone(prev);
  const arena = normalizeArenaData(s, nowMs);
  arena.activeBattle = null;
  return s;
}
