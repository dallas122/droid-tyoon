import type { GameState, OfflineSummary } from "../types";
import { normalizeHandForge } from "../handForge";
import { getCurrentWeeklyEvent, getEventWeekIndex, splitOfflineByWeek } from "../weeklyEvents";
import { overdriveMult, tickOverdrive } from "./helpers";
import { VARIANT_BOOST_MAX_COOLDOWN, VARIANT_BOOST_MIN_COOLDOWN } from "./variants";
import {
  companionBonus,
  companionBotsOf,
  doFusionSpeedMult,
  floorSynergies,
  indexCollectionBonus,
  kivoBuildSpeedMult,
  lineRates,
  offlineEarningsRate,
} from "./economy";
import { settleQuests, syncWeeklyGoals, trackCredits } from "./progression";
import { syncWeeklyEvent } from "./events";
import { advanceExpeditionTimer } from "./expedition";
import { advanceArenaRegen } from "./arenaEvents";
import { addBot } from "./bots";
import { drainBuildQueue, repairQueues } from "./builds";
import { advanceMissions, resolveJob } from "./missions";

export function offlineStationBuildSpeed(s: GameState, weeklyBuildMult: number) {
  let speed = companionBotsOf(s).reduce((m, companion) => (companion.type === "building" ? m * companionBonus(companion) : m), 1);
  speed *= floorSynergies(s).buildSpeedMult;
  speed *= indexCollectionBonus(s).buildSpeedMult;
  speed *= kivoBuildSpeedMult(s);
  speed *= weeklyBuildMult;
  return Number.isFinite(speed) && speed > 0 ? speed : 1;
}

export function offlineBuildEventActive(s: GameState) {
  return !!s.event && s.event.kind === "build" && Number.isFinite(s.event.multiplier) && s.event.multiplier > 0 && s.event.left > 0;
}

export function offlineTempBuildMult(s: GameState) {
  return (offlineBuildEventActive(s) ? s.event!.multiplier : 1) * overdriveMult(s);
}

/** Wall seconds until the next temporary build boost ends (Infinity if none is active). */
export function offlineTempBoostLeft(s: GameState) {
  let left = Infinity;
  if (s.event && s.event.left > 0) left = Math.min(left, s.event.left);
  if ((s.overdriveLeft ?? 0) > 0) left = Math.min(left, s.overdriveLeft!);
  return left;
}

/** Count offline wall time against the random event timer and Tap Overdrive. */
export function tickOfflineTempBoosts(s: GameState, seconds: number) {
  if (!(seconds > 0)) return;
  if (s.event) {
    s.event.left -= seconds;
    if (s.event.left <= 0) s.event = null;
  }
  if ((s.overdriveLeft ?? 0) > 0) tickOverdrive(s, seconds);
}

export function applyOffline(prev: GameState, seconds: number, nowMs = Date.now()): GameState {
  const s = structuredClone(prev);
  const awaySec = Math.max(0, seconds);
  const capped = Math.min(awaySec, s.offlineCap ?? 21600);
  const startMs = nowMs - capped * 1000;
  const segments = splitOfflineByWeek(startMs, nowMs);

  const currentEv = getCurrentWeeklyEvent(nowMs);
  const liveNow = lineRates(s, nowMs);
  const randomEventBoost = s.event?.kind === "credits" ? (s.event.multiplier || 1) : 1;
  const weeklyIncomeNow = currentEv.modifiers.incomeMult || 1;
  const baseRate = liveNow / (randomEventBoost > 0 ? randomEventBoost : 1) / (weeklyIncomeNow > 0 ? weeklyIncomeNow : 1);
  const offRate = offlineEarningsRate(s);

  let earned = 0;
  let eventName: string | null = null;
  let eventActiveSec = 0;
  if (segments.length > 0) {
    for (const seg of segments) {
      earned += baseRate * seg.seconds * offRate * seg.event.modifiers.incomeMult;
      const hasOfflineMod =
        seg.event.modifiers.incomeMult !== 1 ||
        seg.event.modifiers.buildSpeedMult !== 1 ||
        seg.event.modifiers.missionSpeedMult !== 1;
      if (hasOfflineMod) {
        eventName = seg.event.name;
        eventActiveSec += Math.round(seg.seconds);
      }
    }
  } else {
    earned = baseRate * capped * offRate * weeklyIncomeNow;
  }

  if (capped > 8) {
    s.credits += earned;
    // v1.7.4: offline credits count toward lifetime credits, period income and achievements.
    trackCredits(s, earned);
    s.offlineEarned = Math.floor(earned);
  } else {
    s.offlineEarned = 0;
  }

  const wonBefore = s.stats?.missionsWon ?? 0;
  const failedBefore = s.stats?.missionsFailed ?? 0;
  const noticeSeqBefore = s.missionNoticeSeq ?? (s.missionNotices?.length ?? 0);

  let built = 0;
  const syn = floorSynergies(s);
  const idxBonus = indexCollectionBonus(s);
  // v1.7.4: the temporary 2x build event is applied per slice below, only while it lasts.
  const baseFusionBuildSpeed =
    syn.buildSpeedMult *
    idxBonus.buildSpeedMult *
    doFusionSpeedMult(s);

  const runSegments = segments.length > 0 ? segments : [{ weekIndex: getEventWeekIndex(nowMs), seconds: capped, event: currentEv }];
  for (const seg of runSegments) {
    // v1.7.4: advance builds in slices so short-lived boosts (2x build event, Tap Overdrive)
    // only speed up the seconds they are actually active, and so queued builds start and
    // use whatever offline time is left after the builds ahead of them finish.
    let budget = Math.max(0, seg.seconds);
    for (let guard = 0; guard < 5000; guard++) {
      repairQueues(s);
      drainBuildQueue(s);
      const tempMult = offlineTempBuildMult(s);
      const stationBase = offlineStationBuildSpeed(s, seg.event.modifiers.buildSpeedMult);
      const buildSpeed = stationBase * tempMult;
      const fusionSpeed = baseFusionBuildSpeed * seg.event.modifiers.buildSpeedMult * tempMult;
      let slice = Math.min(budget, offlineTempBoostLeft(s));
      if (buildSpeed > 0) for (const b of s.builds) if (b.left > 0) slice = Math.min(slice, b.left / buildSpeed);
      if (fusionSpeed > 0) for (const b of s.fusionBuilds) if (b.left > 0) slice = Math.min(slice, b.left / fusionSpeed);
      if (!(slice > 0)) slice = budget;
      slice = Math.min(slice, budget);
      for (const b of s.builds) {
        b.left = Math.max(0, b.left - slice * buildSpeed);
        if (b.left <= 1e-9) {
          b.left = 0;
          addBot(s, b.type, b.variant, b.name, !!b.iconic, b.boost, b.rarity, true, !!b.prismInactive, seg.event.modifiers.corruptedBuildChance, b.prismRerolls, b.quality);
          built++;
        }
      }
      s.builds = s.builds.filter((b) => b.left > 0);
      for (const b of s.fusionBuilds) {
        b.left = Math.max(0, b.left - slice * fusionSpeed);
        if (b.left <= 1e-9) {
          b.left = 0;
          addBot(s, b.type, b.variant, b.name, !!b.iconic, b.boost, b.rarity, true, !!b.prismInactive, seg.event.modifiers.corruptedBuildChance, b.prismRerolls);
          built++;
        }
      }
      s.fusionBuilds = s.fusionBuilds.filter((b) => b.left > 0);
      tickOfflineTempBoosts(s, slice);
      budget -= slice;
      if (budget <= 1e-9) break;
    }
    if (budget > 1e-9) tickOfflineTempBoosts(s, budget);
    repairQueues(s);
    drainBuildQueue(s);
    for (const j of s.jobs ?? []) {
      j.left = Math.max(0, (j.left ?? 0) - seg.seconds * syn.missionSpeedMult * seg.event.modifiers.missionSpeedMult);
      if (j.left <= 0) resolveJob(s, j);
    }
    if (s.jobs) s.jobs = s.jobs.filter((j) => j.left > 0);
    repairQueues(s);
    drainBuildQueue(s);
    advanceMissions(s, seg.seconds, seg.event.modifiers.missionSpeedMult);
    advanceExpeditionTimer(s, seg.seconds);
    advanceArenaRegen(s, seg.seconds, nowMs);
  }

  settleQuests(s, new Date(nowMs));
  syncWeeklyGoals(s, nowMs);
  syncWeeklyEvent(s, nowMs);
  normalizeHandForge(s, nowMs);
  drainBuildQueue(s);

  let surgesMissed = 0;
  const avgSurgeInterval = (VARIANT_BOOST_MIN_COOLDOWN + VARIANT_BOOST_MAX_COOLDOWN) / 2;
  if (s.variantBoost) {
    const remainingAfterBoost = Math.max(0, awaySec - Math.max(0, s.variantBoost.left));
    s.variantBoost.left -= capped;
    if (s.variantBoost.left <= 0) s.variantBoost = null;
    if (remainingAfterBoost >= avgSurgeInterval) {
      surgesMissed = Math.floor(remainingAfterBoost / avgSurgeInterval);
    }
  } else if (typeof s.variantBoostCooldown === "number" && Number.isFinite(s.variantBoostCooldown)) {
    if (awaySec >= s.variantBoostCooldown && s.variantBoostCooldown > 0) {
      surgesMissed = 1 + Math.floor((awaySec - s.variantBoostCooldown) / avgSurgeInterval);
    }
    s.variantBoostCooldown = Math.max(0, s.variantBoostCooldown - capped);
  } else if (awaySec >= avgSurgeInterval) {
    surgesMissed = Math.floor(awaySec / avgSurgeInterval);
  }

  if (built > 0) s.offlineBuilt = built;

  const missionsWon = Math.max(0, (s.stats?.missionsWon ?? 0) - wonBefore);
  const missionsFailed = Math.max(0, (s.stats?.missionsFailed ?? 0) - failedBefore);
  const newNoticeCount = Math.max(0, (s.missionNoticeSeq ?? 0) - noticeSeqBefore);
  const recentNotices = (s.missionNotices ?? []).slice(0, Math.min(5, newNoticeCount)).map((n) => ({
    text: n.text,
    success: n.success,
  }));

  if (capped > 8 && (s.offlineEarned > 0 || built > 0 || missionsWon + missionsFailed > 0 || surgesMissed > 0)) {
    const summary: OfflineSummary = {
      awaySec: Math.floor(awaySec),
      cappedSec: Math.floor(capped),
      credits: s.offlineEarned,
      built,
      missionsWon,
      missionsFailed,
      missionResults: recentNotices,
      surgesMissed,
      eventName,
      eventActiveSec,
    };
    s.offlineSummary = summary;
  } else {
    s.offlineSummary = null;
  }

  s.lastWall = nowMs;
  return s;
}

export function clearOfflineNotice(prev: GameState): GameState {
  const s = structuredClone(prev);
  s.offlineEarned = 0;
  s.offlineBuilt = 0;
  s.offlineSummary = null;
  return s;
}
