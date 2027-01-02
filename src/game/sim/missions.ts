import { floorSynergies } from "./economy";
import type {
  Bot,
  GameState,
  MiniGame,
  MissionNotice,
  TypeId,
} from "../types";
import { findByName, variantIncome } from "../catalog";
import { getCurrentWeeklyEvent } from "../weeklyEvents";
import {
  type SimState,
  botNames,
  bumpStat,
  ensureMeta,
  fmtCredits,
  isBotOnExpedition,
  missionsOf,
  moveIdFront,
  noteSpend,
  rand,
} from "./helpers";
import {
  botEffectiveBaseIncome,
  canStartMissionForRole,
  companionBonus,
  companionBotsOf,
  hasIconicOverdrive,
  hasIconicPassive,
  mercuryMissionDurationMult,
  missionRewardMult,
  missionShardDropMult,
} from "./economy";
import { checkAchievements, noteMissionFinished, trackCredits } from "./progression";
import { chipRoll } from "./bots";
import { drainBuildQueue, repairQueues } from "./builds";

export function assignJob(prev: GameState, botId: string): GameState {
  const s = structuredClone(prev);
  const d = s.bots.find((x) => x.id === botId);
  if (!d || d.duty !== "floor" || s.jobs.length >= 2) return prev;
  d.duty = "job";
  const roles: Record<string, { title: string; base: number; shard: number }> = {
    vanguard: { title: "Patrol", base: 35, shard: 0.15 },
    navigator: { title: "Navigate", base: 30, shard: 0.25 },
    building: { title: "Construct", base: 28, shard: 0.12 },
  };
  const role = roles[d.type] ?? { title: "Contract", base: 30, shard: 0.15 };
  const pay = Math.floor((role.base + Math.floor(rand(s) * 25)) * MISSION_PAYOUT_MULT * missionRewardMult(s));
  const shardBase = hasIconicOverdrive(s, "VANTA-JUDGE")
    ? 1
    : Math.min(1, role.shard + (hasIconicPassive(s, "VANTA-JUDGE") ? 0.25 : 0));
  s.jobs.push({
    id: `j${s.serial++}`,
    title: role.title,
    left: Math.max(1, Math.floor(28 * mercuryMissionDurationMult(s))),
    pay,
    assigned: [botId],
    shardChance: shardBase,
    failChance: hasIconicOverdrive(s, "MERCURY-31") ? 0 : 0.12 + (d.variant === 1 ? 0.08 : 0),
  });
  return s;
}

export const MISSION_PAYOUT_MULT = 5;
/** v1.0.64: chips dropped by a successful mission are multiplied by this. */
export const MISSION_CHIP_MULT = 2;

/** Record a mission result so the UI can tell the player whether it succeeded or failed. */
export function pushMissionNotice(s: GameState, success: boolean, text: string, botId?: string) {
  if (!Array.isArray(s.missionNotices)) s.missionNotices = [];
  s.missionNoticeSeq = (s.missionNoticeSeq ?? 0) + 1;
  const notice: MissionNotice = { id: "n" + s.missionNoticeSeq + "-" + Date.now(), success, text, at: Date.now() };
  if (botId) notice.botId = botId;
  s.missionNotices.push(notice);
  s.missionNotices = s.missionNotices.slice(-8);
}

export function dismissMissionNotice(prev: GameState, id?: string): GameState {
  const s = structuredClone(prev);
  s.missionNotices = id ? (s.missionNotices ?? []).filter((n) => n.id !== id) : [];
  return s;
}

export function resolveMission(s: GameState, m: MiniGame) {
  const who = botNames(s, m.assigned);
  const noticeBot = (m.assigned ?? []).find((id) => s.bots.some((d) => d.id === id)) ?? m.assigned?.[0];
  let missionWon = false;
  try {
    if (!Array.isArray(s.feedback)) s.feedback = [];
    s.shards = s.shards ?? 0;
    const failed = hasIconicOverdrive(s, "MERCURY-31") ? false : rand(s) < (m.fail ?? 0);
    missionWon = !failed;
    if (!failed) {
      const before = { chips: s.chips ?? 0, shards: s.shards ?? 0 };
      s.credits += m.reward ?? 0;
      trackCredits(s, m.reward ?? 0);
      const assigned = (m.assigned ?? []).map((id) => s.bots.find((d) => d.id === id)).filter(Boolean);
      const rarity = assigned[0]?.rarity ?? "common";
      s.chips = (s.chips ?? 0) + Math.round(chipRoll(rarity, s) * MISSION_CHIP_MULT * missionRewardMult(s));
      const pullBot = assigned.some((d) => findByName(d?.name ?? "")?.gachaOnly);
      const shardChance = missionShardChance(s, m.role, pullBot);
      if (rand(s) < shardChance) {
        const baseShards = pullBot ? 2 + Math.floor(rand(s) * 3) : m.role === "navigator" ? 2 : 1;
        s.shards += baseShards * missionShardDropMult(s);
      }
      const titleLower = (m.title ?? "").toLowerCase();
      const tier = titleLower.startsWith("hard") || (m.fee ?? 0) >= 50000
        ? "hard"
        : titleLower.startsWith("medium") || (m.fee ?? 0) >= 8000
        ? "medium"
        : "easy";
      let prismsDrop = 0;
      if (tier === "hard") {
        prismsDrop = 2 + Math.floor(rand(s) * 2);
      } else if (tier === "medium") {
        if (rand(s) < 0.45) prismsDrop = 1 + Math.floor(rand(s) * 2);
      } else {
        if (rand(s) < 0.20) prismsDrop = 1;
      }
      if (prismsDrop > 0) {
        prismsDrop *= getCurrentWeeklyEvent().modifiers.missionPrismMult;
        s.prisms = (s.prisms ?? 0) + prismsDrop;
      }
      const chips = (s.chips ?? 0) - before.chips;
      const shards = (s.shards ?? 0) - before.shards;
      const extras = [
        chips > 0 ? "+" + chips + " chips" : "",
        shards > 0 ? "+" + shards + " shard" + (shards === 1 ? "" : "s") : "",
        prismsDrop > 0 ? "+" + prismsDrop + " prism" + (prismsDrop === 1 ? "" : "s") : "",
      ].filter(Boolean);
      const text = "Mission succeeded: " + who + " · " + m.title + " · +" + fmtCredits(m.reward ?? 0) + " credits" + (extras.length ? " · " + extras.join(" · ") : "");
      pushMissionNotice(s, true, text, noticeBot);
      bumpStat(s, "missionsWon");
      if (chips > 0) bumpStat(s, "totalChipsEarned", chips);
      if (shards > 0) bumpStat(s, "totalShardsEarned", shards);
      if (prismsDrop > 0) bumpStat(s, "totalPrismsEarned", prismsDrop);
      s.feedback.push({ text: "Mission succeeded · +" + fmtCredits(m.reward ?? 0), amount: m.reward ?? 0, at: Date.now() });
    } else {
      const text = "Mission failed: " + who + " · " + m.title + " · no reward";
      pushMissionNotice(s, false, text, noticeBot);
      bumpStat(s, "missionsFailed");
      s.feedback.push({ text: m.title + " failed", amount: 0, at: Date.now() });
    }
  } catch { /* ignore mission resolution error */ } finally {
    ensureMeta(s);
    s.stats!.missions += 1;
    noteMissionFinished(s, missionWon);
    try { checkAchievements(s); } catch { /* ignore achievement check error */ }
  }
  for (const id of m.assigned ?? []) {
    const d = s.bots.find((x) => x.id === id);
    if (d) {
      d.duty = "floor";
      d.jobId = null;
    }
  }
}

/** Shard drop chance for a successful mission. v1.0.64 raised the base chances and amounts. */
export function missionShardChance(s: GameState, role: TypeId, pullBot = false) {
  if (hasIconicOverdrive(s, "VANTA-JUDGE")) return 1;
  const base = pullBot ? 1 : role === "navigator" ? 0.6 : 0.3;
  if (hasIconicPassive(s, "VANTA-JUDGE")) return Math.min(1, base + 0.25);
  return base;
}

export function resolveJob(s: GameState, j: GameState["jobs"][number]) {
  const who = botNames(s, j.assigned);
  const noticeBot = (j.assigned ?? []).find((id) => s.bots.some((d) => d.id === id)) ?? j.assigned?.[0];
  const failed = hasIconicOverdrive(s, "MERCURY-31") ? false : rand(s) < (j.failChance ?? 0.12);
  if (!failed) {
    s.credits += j.pay ?? 0;
    const shardOdds = hasIconicOverdrive(s, "VANTA-JUDGE")
      ? 1
      : Math.min(1, (j.shardChance ?? 0.15) + (hasIconicPassive(s, "VANTA-JUDGE") ? 0.25 : 0));
    const gotShard = rand(s) < shardOdds;
    const shardGain = gotShard ? missionShardDropMult(s) : 0;
    if (shardGain > 0) s.shards += shardGain;
    if (shardGain > 0) bumpStat(s, "totalShardsEarned", shardGain);
    bumpStat(s, "missionsWon");
    pushMissionNotice(s, true, "Mission succeeded: " + who + " · " + j.title + " · +" + fmtCredits(j.pay ?? 0) + " credits" + (gotShard ? " · +1 shard" : ""), noticeBot);
  } else {
    bumpStat(s, "missionsFailed");
    pushMissionNotice(s, false, "Mission failed: " + who + " · " + j.title + " · no reward", noticeBot);
  }
  ensureMeta(s);
  s.stats!.missions += 1;
  noteMissionFinished(s);
  try { checkAchievements(s); } catch { /* ignore achievement check error */ }
  for (const id of j.assigned ?? []) {
    const d = s.bots.find((x) => x.id === id);
    if (d) {
      d.duty = "floor";
      d.jobId = null;
    }
  }
}

export function sanitizeMissions(s: GameState) {
  const list = missionsOf(s);
  const botIds = new Set((s.bots ?? []).map((d) => d.id));
  const seenIds = new Set<string>();
  const roleCounts: Record<string, number> = {};
  const maxPerRole = hasIconicOverdrive(s, "ORRIN-STAR") ? 2 : 1;
  const maxTotal = hasIconicOverdrive(s, "ORRIN-STAR") ? 4 : 3;
  const seenBots = new Set<string>();
  const kept: MiniGame[] = [];
  let maxSerial = Number.isFinite(s.serial) ? s.serial : 1;
  for (const m of list) {
    const n = typeof m?.id === "string" ? /(\d+)$/.exec(m.id) : null;
    if (n) maxSerial = Math.max(maxSerial, Number(n[1]) + 1);
  }
  s.serial = maxSerial;
  for (const m of list) {
    if (!m || typeof m !== "object") continue;
    const assigned = (Array.isArray(m.assigned) ? m.assigned : []).filter((id) => botIds.has(id));
    if (!assigned.length) continue;
    if (kept.length >= maxTotal || (roleCounts[m.role] ?? 0) >= maxPerRole || assigned.some((id) => seenBots.has(id))) continue;
    m.assigned = assigned;
    if (!Number.isFinite(m.total) || m.total <= 0) m.total = Number.isFinite(m.left) && m.left > 0 ? m.left : 40;
    if (!Number.isFinite(m.left) || m.left < 0) m.left = 0;
    if (m.left > m.total) m.total = m.left;
    if (typeof m.id !== "string" || !m.id || seenIds.has(m.id)) m.id = "m" + s.serial++;
    seenIds.add(m.id);
    roleCounts[m.role] = (roleCounts[m.role] ?? 0) + 1;
    for (const id of assigned) seenBots.add(id);
    kept.push(m);
  }
  (s as SimState).minigames = kept;
}

export function drainMissionQueue(s: GameState) {
  ensureMeta(s);
  const missions = missionsOf(s);
  const queue = s.missionQueue!;
  if (!queue.length) return;
  const kept: string[] = [];
  for (const id of queue) {
    const d = s.bots.find((x) => x.id === id);
    if (!d) continue;
    // Busy on a mission right now: keep it queued and try the bots behind it.
    if (missions.some((m) => (m.assigned ?? []).includes(id))) {
      kept.push(id);
      continue;
    }
    if (d.duty !== "floor") {
      d.duty = "floor";
      d.jobId = null;
    }
    // This role's mission slot is busy: keep it queued, try other roles behind it.
    if (!canStartMissionForRole(s, d.type)) {
      kept.push(id);
      continue;
    }
    const next = startMiniGame(s, d.type, id, "easy");
    const started = next !== s && ((next as SimState).minigames?.length ?? 0) > missions.length;
    if (!started) {
      kept.push(id);
      continue;
    }
    (s as SimState).minigames = (next as SimState).minigames;
    s.bots = next.bots;
    s.credits = next.credits;
    // startMiniGame mints the mission id from serial on its own copy. Without
    // copying serial back, the next queued mission reused the same id.
    s.serial = next.serial;
    if (next.stats) s.stats = next.stats;
  }
  s.missionQueue = kept;
}

export function advanceMissions(s: GameState, seconds: number, weeklyMissionSpeedMult?: number) {
  const wMult = weeklyMissionSpeedMult ?? getCurrentWeeklyEvent().modifiers.missionSpeedMult;
  let budget = Math.max(0, seconds) * floorSynergies(s).missionSpeedMult * wMult;
  for (let guard = 0; guard < 500; guard++) {
    sanitizeMissions(s);
    repairQueues(s);
    drainMissionQueue(s);
    const missions = missionsOf(s);
    const running = missions.filter((m) => m.left > 0);
    if (!running.length) {
      const done = missions.filter((m) => m.left <= 0);
      for (const m of done) resolveMission(s, m);
      (s as SimState).minigames = [];
      if (done.length) {
        repairQueues(s);
        drainMissionQueue(s);
        if (missionsOf(s).some((m) => m.left > 0) && budget > 0) continue;
      }
      break;
    }
    if (budget <= 0) break;
    const nextEnd = Math.min(...running.map((m) => m.left));
    const slice = Math.min(budget, nextEnd);
    for (const m of missions) m.left = Math.max(0, m.left - slice);
    budget -= slice;
    const kept: MiniGame[] = [];
    for (const m of missions) {
      if (m.left <= 0) resolveMission(s, m);
      else kept.push(m);
    }
    (s as SimState).minigames = kept;
  }
  repairQueues(s);
  drainMissionQueue(s);
}

export function recallBot(prev: GameState, id: string): GameState {
  const s = structuredClone(prev);
  const d = s.bots.find((x) => x.id === id);
  if (!d) return prev;
  // v1.7.4: bots away on an expedition stay locked until the run is claimed.
  if (isBotOnExpedition(prev, id)) return prev;
  d.duty = "floor";
  d.jobId = null;
  s.minigames = (s.minigames ?? []).filter((m) => !m.assigned.includes(id));
  if (s.missionQueue) s.missionQueue = s.missionQueue.filter((q) => q !== id);
  return s;
}

export function freeStuckBots(prev: GameState): GameState {
  const s = structuredClone(prev);
  const snap = () => JSON.stringify([s.bots.map((d) => [d.id, d.duty, d.jobId]), s.buildQueue ?? [], s.missionQueue ?? [], (s as SimState).minigames?.length ?? 0, s.builds.length]);
  const before = snap();
  sanitizeMissions(s);
  repairQueues(s);
  drainBuildQueue(s);
  drainMissionQueue(s);
  // Resolve missions that are already finished instead of leaving them on screen.
  const done = missionsOf(s).filter((m) => m.left <= 0);
  if (done.length) {
    for (const m of done) resolveMission(s, m);
    (s as SimState).minigames = missionsOf(s).filter((m) => m.left > 0);
    repairQueues(s);
    drainMissionQueue(s);
  }
  return snap() === before ? prev : s;
}

export function cancelMiniGame(prev: GameState, id: string): GameState {
  const s = structuredClone(prev);
  sanitizeMissions(s);
  const list = s.minigames ?? [];
  const index = list.findIndex((m) => m.id === id);
  if (index < 0) return prev;
  const mission = list[index]!;
  // Remove only this mission object, even if an older save still has duplicate ids.
  s.minigames = list.filter((_, i) => i !== index);
  const stillAssigned = new Set((s.minigames ?? []).flatMap((m) => m.assigned ?? []));
  for (const botId of mission.assigned ?? []) {
    if (stillAssigned.has(botId)) continue;
    const d = s.bots.find((x) => x.id === botId);
    if (d) {
      d.duty = "floor";
      d.jobId = null;
    }
  }
  repairQueues(s);
  drainMissionQueue(s);
  return s;
}

/**
 * v1.0.75: credit payout basis for one mission.
 * Non-Iconic bots keep the catalog formula (output × variant income), unchanged.
 * Iconic bots used to read their catalog output (2), so they paid a flat ~120 credits that never grew.
 * They now use their effective floor base income (15% of combined non-Iconic floor base, ×2 if mutated),
 * converted into the same catalog units a common bot with that base income would have
 * (base income = output × variant income × rarity × 0.22, and common rarity = 1).
 */
export const MISSION_BASE_INCOME_SCALE = 0.22;

export function missionRewardBasis(s: GameState, d: Bot): number {
  const def = findByName(d.name);
  if (d.iconic || d.rarity === "iconic" || def?.iconic) {
    return botEffectiveBaseIncome(s, d) / MISSION_BASE_INCOME_SCALE;
  }
  return (def?.output ?? 5) * variantIncome(d.variant);
}

export function startMiniGame(prev: GameState, role: TypeId, botId: string, tier: "easy" | "medium" | "hard" = "easy"): GameState {
  const s = structuredClone(prev);
  if (!s.minigames) s.minigames = [];
  const d = s.bots.find((x) => x.id === botId);
  if (!d || d.type !== role || d.duty !== "floor") return prev;
  if (!canStartMissionForRole(s, role)) return prev;
  const fee = tier === "hard" ? 50000 : tier === "medium" ? 8000 : 0;
  const fail = hasIconicOverdrive(s, "MERCURY-31") ? 0 : (tier === "hard" ? 0.16 : tier === "medium" ? 0.08 : 0.02);
  if (s.credits < fee) return prev;
  s.credits -= fee;
  noteSpend(s, fee);
  const companionMission = companionBotsOf(s).reduce((m, companion) => (companion.type === "vanguard" && !companion.iconic ? m * companionBonus(companion) : m), 1);
  const reward = Math.floor(
    missionRewardBasis(s, d) *
      12 *
      MISSION_PAYOUT_MULT *
      (tier === "hard" ? 2.4 : tier === "medium" ? 1.6 : 1) *
      companionMission *
      missionRewardMult(s)
  );
  const total = Math.max(1, Math.floor((40 + d.variant * 8) * mercuryMissionDurationMult(s)));
  d.duty = "job";
  if (s.missionQueue) s.missionQueue = s.missionQueue.filter((q) => q !== botId);
  s.minigames.push({
    id: `m${s.serial++}`,
    role,
    title: `${tier} ${role === "vanguard" ? "Raid" : role === "navigator" ? "Survey" : "Haul"}`,
    left: total,
    total,
    assigned: [botId],
    reward,
    fee,
    fail,
  });
  return s;
}

export function removeMissionQueue(prev: GameState, botId: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  s.missionQueue = s.missionQueue!.filter((q) => q !== botId);
  return s;
}

export function moveMissionQueueFront(prev: GameState, botId: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  s.missionQueue = moveIdFront(s.missionQueue!, botId);
  return s;
}

export function clearMissionQueue(prev: GameState): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  s.missionQueue = [];
  return s;
}

export function queueMission(prev: GameState, botId: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  const d = s.bots.find((x) => x.id === botId);
  if (!d || d.duty !== "floor") return prev;
  if (!s.missionQueue!.includes(botId)) s.missionQueue!.push(botId);
  return s;
}
