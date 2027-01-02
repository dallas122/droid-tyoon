import { noteWeeklyEventTap } from "./events";
import type { GameState, MiniGame } from "../types";
import {
  ALL_BOTS,
  ICONIC_BOTS,
  findBotDef,
  findByName,
  rarityBuildTime,
} from "../catalog";
import { consumeHandForgeCharge } from "../handForge";

import { getCurrentWeeklyEvent } from "../weeklyEvents";
import {
  OVERDRIVE_MULT,
  OVERDRIVE_SECONDS,
  OVERDRIVE_TAPS,
  bumpStat,
  ensureMeta,
  isIconicEntry,
  missionsOf,
  moveIdFront,
  normalizeOverdrive,
  overdriveActive,
  overdriveMult,
  rand,
  typeOwned,
} from "./helpers";
import { prismRerollCount } from "./variants";
import {
  companionBonus,
  companionBotsOf,
  effectiveCritChance,
  effectiveCritMult,
  floorSynergies,
  hasIconicOverdrive,
  indexCollectionBonus,
  kivoBuildSpeedMult,
  rustSparkTapMult,
} from "./economy";
import { bumpQuest, trackCredits } from "./progression";

export function startBuild(prev: GameState, storageId: string, _station: number, handForgeOpt?: { quality: 0 | 1 | 2; nowMs?: number }): GameState {
  const s = structuredClone(prev);
  const item = s.storage.find((x) => x.id === storageId);
  if (!item) return prev;
  if (typeOwned(s, item.type) >= 20) return prev;
  const maxSlots = s.upgrades.slots ?? 3;
  if (s.builds.length >= maxSlots) return prev;
  if (handForgeOpt) {
    const ok = consumeHandForgeCharge(s, handForgeOpt.quality, handForgeOpt.nowMs ?? Date.now());
    if (!ok) return prev;
  }
  const baseOut = ALL_BOTS.find((d) => d.name === item.name)?.output ?? findBotDef(item.type, 1)?.output ?? 5;
  const total = rarityBuildTime(item.rarity, item.variant, baseOut);
  const speed = 1 + (s.rebirth ?? 0) * 0.25;
  s.builds.push({
    type: item.type,
    variant: item.variant,
    rarity: item.rarity,
    name: item.name ?? findByName(item.name ?? "")?.name ?? "Frame",
    left: total / speed,
    total: total / speed,
    section: item.type === "vanguard" ? "vanguard" : item.type === "navigator" ? "navigator" : "building",
    // Builds used to drop the Iconic flag and trait, so a finished Iconic came out as a plain bot.
    ...(isIconicEntry(item) ? { iconic: true, boost: item.boost ?? ICONIC_BOTS.find((d) => d.name === item.name)?.boost } : {}),
    ...(item.prismInactive ? { prismInactive: true } : {}),
    ...(prismRerollCount(item) > 0 ? { prismRerolls: prismRerollCount(item) } : {}),
    ...(handForgeOpt ? { handForged: true, ...(handForgeOpt.quality === 1 || handForgeOpt.quality === 2 ? { quality: handForgeOpt.quality } : {}) } : {}),
  });
  s.storage = s.storage.filter((x) => x.id !== storageId);
  if (s.buildQueue) s.buildQueue = s.buildQueue.filter((q) => q !== storageId);
  // The "Build or buy" daily quest only counted builds started from the queue before.
  bumpQuest(s, "build");
  return s;
}

export function tapBuild(prev: GameState): GameState {
  const s = structuredClone(prev);
  if (s.builds.length === 0 && s.fusionBuilds.length === 0) return prev;
  const gain = (0.45 + s.tapLevel * 0.1) * overdriveMult(s);
  for (const b of s.builds) b.left = Math.max(0, b.left - gain);
  for (const b of s.fusionBuilds) b.left = Math.max(0, b.left - gain * 0.7);
  s.feedback.push({ text: "Build", amount: Math.round(gain), at: Date.now() });
  return s;
}

/**
 * Lightweight copy for the tap hot path. Copies only the slices tapAction (and
 * the helpers it calls) may mutate, so the previous state stays untouched
 * exactly like structuredClone, without cloning bots, storage, shop, etc.
 * Nested objects that auto-tap does NOT copy back (stats, achievements, quests)
 * are copied too, so auto-tap keeps the same behavior as before.
 */
export function cloneForTap(prev: GameState): GameState {
  const s: GameState = { ...prev };
  if (prev.stats) s.stats = { ...prev.stats };
  if (prev.achievements) s.achievements = prev.achievements.slice();
  if (prev.quests) {
    s.quests = {
      ...prev.quests,
      easy: { ...prev.quests.easy },
      medium: { ...prev.quests.medium },
      hard: { ...prev.quests.hard },
    };
  }
  if (prev.weeklyEvent) {
    s.weeklyEvent = {
      ...prev.weeklyEvent,
      claimedTiers: prev.weeklyEvent.claimedTiers ? prev.weeklyEvent.claimedTiers.slice() : [],
      pendingClaim: prev.weeklyEvent.pendingClaim ? { ...prev.weeklyEvent.pendingClaim, tierIds: prev.weeklyEvent.pendingClaim.tierIds.slice() } : null,
    };
  }
  s.builds = prev.builds.map((b) => ({ ...b }));
  s.fusionBuilds = prev.fusionBuilds.map((b) => ({ ...b }));
  s.feedback = prev.feedback ? prev.feedback.slice() : [];
  return s;
}

/**
 * One tap. `manual` is true for a real player tap (the TAP button) and false for auto-tap.
 * Only manual taps charge Tap Overdrive.
 */
export function tapAction(prev: GameState, manual = true): GameState {
  const s = cloneForTap(prev);
  normalizeOverdrive(s);
  const activeBefore = overdriveActive(s);
  let triggered = false;
  if (manual && !activeBefore) {
    s.overdriveTaps = Math.min(OVERDRIVE_TAPS, (s.overdriveTaps ?? 0) + 1);
    if (s.overdriveTaps >= OVERDRIVE_TAPS) {
      // 100 taps: start 15 s of Overdrive and empty the meter.
      s.overdriveTaps = 0;
      s.overdriveLeft = OVERDRIVE_SECONDS;
      triggered = true;
    }
  }
  // The tap that fills the meter already gets the 2x boost.
  const od = activeBefore || triggered ? OVERDRIVE_MULT : 1;
  const base = 4 + s.tapLevel * 2;
  const progress = 1 + (s.rebirth ?? 0) * 0.28;
  const rustSparkMult = rustSparkTapMult(s);
  const amount = Math.floor(base * progress * rustSparkMult);
  const critChance = effectiveCritChance(s);
  const isCrit = rand(s) < critChance;
  const critMult = effectiveCritMult(s);
  const combo = Math.min(12, (s.combo || 0) + 1);
  const comboMult = Math.min(3, 1 + Math.max(0, combo - 1) * 0.18);
  const finalAmount = Math.floor((isCrit ? amount * critMult * 3 : amount) * comboMult * od);
  s.credits += finalAmount;
  trackCredits(s, finalAmount);
  bumpStat(s, "totalTaps");
  if (isCrit) bumpStat(s, "critTaps");
  s.combo = combo;
  s.comboTimer = 3.2;
  bumpQuest(s, "tap");
  if (manual) noteWeeklyEventTap(s);
  // Speed up active builds. Each tap removes a small flat amount plus a share of
  // that build's full length, so tapping stays worthwhile on long builds without
  // finishing short ones instantly. Crits and combos cut more.
  const fortuneCritBuildBonus = isCrit && hasIconicOverdrive(s, "FORTUNE-CORE") ? 1.5 : 1;
  const tapPower = (1 + s.tapLevel * 0.2) * rustSparkMult * (isCrit ? critMult * 1.6 : 1) * fortuneCritBuildBonus * comboMult * od;
  let cut = 0;
  for (const b of s.builds) {
    const gain = tapBuildCut(b.total, tapPower);
    const before = b.left;
    b.left = Math.max(0, b.left - gain);
    cut += before - b.left;
  }
  for (const b of s.fusionBuilds) {
    const gain = tapBuildCut(b.total, tapPower) * 0.75;
    const before = b.left;
    b.left = Math.max(0, b.left - gain);
    cut += before - b.left;
  }
  const buildNote = cut > 0 ? " · build -" + formatCut(cut) : "";
  let shardNote = "";
  if (s.event?.kind === "shards") {
    s.eventTaps = (s.eventTaps ?? 0) + 1;
    if (s.eventTaps >= 20) {
      s.shards += 1;
      bumpStat(s, "totalShardsEarned", 1);
      s.eventTaps = 0;
      shardNote = " +shard";
    }
  }
  if (s.event?.kind === "chips") {
    s.eventTaps = (s.eventTaps ?? 0) + 1;
    if (s.eventTaps >= 10) {
      s.chips = (s.chips ?? 0) + 1;
      bumpStat(s, "totalChipsEarned", 1);
      s.eventTaps = 0;
      shardNote = " +chip";
    }
  }
  const odNote = triggered ? " · OVERDRIVE 2x!" : od > 1 ? " · OD 2x" : "";
  s.feedback.push({ text: (isCrit ? "CRIT +" : "+") + finalAmount + (combo > 1 ? ` x${combo}` : "") + buildNote + shardNote + odNote, amount: finalAmount, at: Date.now(), crit: isCrit });
  s.feedback = s.feedback.slice(-4);
  return s;
}

/** Seconds one tap removes from a build of the given full length. */
export function tapBuildCut(total: number, tapPower = 1) {
  const t = Number.isFinite(total) && total > 0 ? total : 0;
  const p = Number.isFinite(tapPower) && tapPower > 0 ? tapPower : 1;
  return (0.6 + t * 0.004) * p;
}

export function formatCut(sec: number) {
  if (sec >= 60) {
    const m = Math.floor(sec / 60);
    const r = Math.round(sec % 60);
    return m + "m" + (r ? " " + r + "s" : "");
  }
  return (sec >= 10 ? Math.round(sec).toString() : (Math.round(sec * 10) / 10).toString()) + "s";
}

/**
 * Clean both queues and free bots that are marked busy but are not in any
 * active mission or job.
 */
export function repairQueues(s: GameState) {
  ensureMeta(s);
  const missions = missionsOf(s);
  const storageIds = new Set((s.storage ?? []).map((x) => x.id));
  const seenB = new Set<string>();
  s.buildQueue = (s.buildQueue ?? []).filter((id) => {
    if (typeof id !== "string" || !storageIds.has(id) || seenB.has(id)) return false;
    seenB.add(id);
    return true;
  });
  const botIds = new Set((s.bots ?? []).map((d) => d.id));
  const seenM = new Set<string>();
  s.missionQueue = (s.missionQueue ?? []).filter((id) => {
    if (typeof id !== "string" || !botIds.has(id) || seenM.has(id)) return false;
    seenM.add(id);
    return true;
  });
  const busy = new Set<string>([
    ...missions.flatMap((m) => m.assigned ?? []),
    ...(s.jobs ?? []).filter((j) => (j.left ?? 0) > 0).flatMap((j) => j.assigned ?? []),
    ...(s.eventData?.expedition?.active?.botIds ?? []),
  ]);
  for (const d of s.bots ?? []) {
    if (d.duty !== "floor" && !busy.has(d.id)) {
      d.duty = "floor";
      d.jobId = null;
    }
  }
  for (const id of busy) {
    const d = s.bots.find((x) => x.id === id);
    if (d && d.duty === "floor") d.duty = "job";
  }
}

export function drainBuildQueue(s: GameState) {
  ensureMeta(s);
  const slots = s.upgrades?.slots ?? 1;
  const queue = s.buildQueue!;
  if (queue.length) {
    const kept: string[] = [];
    for (const id of queue) {
      const item = s.storage.find((x) => x.id === id);
      if (!item) continue;
      if (s.builds.length >= slots || typeOwned(s, item.type) >= 20) {
        kept.push(id);
        continue;
      }
      const before = s.builds.length;
      const next = startBuild(s, id, 0);
      if (next !== s && next.builds.length > before) {
        s.storage = next.storage;
        s.builds = next.builds;
        if (next.quests) s.quests = next.quests;
        // Quest completion rewards (credits/shards) and counters live on the copy.
        s.credits = next.credits;
        s.shards = next.shards;
        if (next.stats) s.stats = next.stats;
        s.feedback = next.feedback;
      } else {
        kept.push(id);
      }
    }
    s.buildQueue = kept;
  }
  // v1.0.67 KIVO-ORBIT Companion Overdrive: auto-starts the next Storage bot when a station is open.
  if (hasIconicOverdrive(s, "KIVO-ORBIT")) {
    let guard = 0;
    while (s.builds.length < slots && guard++ < 10) {
      const candidate = (s.storage ?? []).find((item) => typeOwned(s, item.type) < 20);
      if (!candidate) break;
      const before = s.builds.length;
      const next = startBuild(s, candidate.id, 0);
      if (next !== s && next.builds.length > before) {
        s.storage = next.storage;
        s.builds = next.builds;
        if (next.buildQueue) s.buildQueue = next.buildQueue;
        if (next.quests) s.quests = next.quests;
        s.credits = next.credits;
        s.shards = next.shards;
        if (next.stats) s.stats = next.stats;
        s.feedback = next.feedback;
      } else {
        break;
      }
    }
  }
}

export function repairIds(state: GameState): GameState {
  const s = structuredClone(state);
  let max = Number.isFinite(s.serial) ? s.serial : 1;
  const suffix = (id: unknown) => {
    const m = typeof id === "string" ? /(\d+)$/.exec(id) : null;
    return m ? Number(m[1]) : 0;
  };
  const bots = s.bots ?? [];
  const storage = s.storage ?? [];
  const refs: unknown[] = [
    s.companion,
    s.companion2,
    ...(s.buildQueue ?? []),
    ...(s.missionQueue ?? []),
    ...(s.jobs ?? []).flatMap((j) => j.assigned ?? []),
    ...((s as GameState & { minigames?: MiniGame[] }).minigames ?? []).flatMap((m) => m.assigned ?? []),
    ...(s.eventData?.expedition?.active?.botIds ?? []),
  ];
  const all: { id?: string }[] = [
    ...bots,
    ...storage,
    ...(s.shop?.offers ?? []),
    ...(s.shop?.iconic ? [s.shop.iconic] : []),
  ];
  for (const item of all) max = Math.max(max, suffix(item.id) + 1);
  for (const id of refs) max = Math.max(max, suffix(id) + 1);

  const fix = (items: { id?: string }[], prefix: string) => {
    const seen = new Set<string>();
    for (const item of items) {
      if (typeof item.id !== "string" || !item.id || seen.has(item.id)) {
        item.id = `${prefix}${max++}`;
      }
      seen.add(item.id);
    }
  };
  fix(bots, "d");
  fix(storage, "b");
  fix(s.shop?.offers ?? [], "o");
  if (s.shop?.iconic && (typeof s.shop.iconic.id !== "string" || !s.shop.iconic.id)) s.shop.iconic.id = `ic${max++}`;
  s.serial = max;
  return s;
}

/** Wall-clock speed of active builds (Builder companion bonus). */
export function buildTickSpeed(s: GameState, nowMs = Date.now(), weeklyBuildMultOverride?: number) {
  let speed = companionBotsOf(s).reduce((m, companion) => (companion.type === "building" ? m * companionBonus(companion) : m), 1);
  if (s.event?.kind === "build" && Number.isFinite(s.event.multiplier) && s.event.multiplier > 1) speed *= s.event.multiplier;
  speed *= overdriveMult(s);
  speed *= floorSynergies(s).buildSpeedMult;
  speed *= indexCollectionBonus(s).buildSpeedMult;
  speed *= kivoBuildSpeedMult(s);
  speed *= weeklyBuildMultOverride ?? getCurrentWeeklyEvent(nowMs).modifiers.buildSpeedMult;
  return Number.isFinite(speed) && speed > 0 ? speed : 1;
}

export function removeBuildQueue(prev: GameState, storageId: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  s.buildQueue = s.buildQueue!.filter((q) => q !== storageId);
  return s;
}

export function moveBuildQueueFront(prev: GameState, storageId: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  s.buildQueue = moveIdFront(s.buildQueue!, storageId);
  return s;
}

export function clearBuildQueue(prev: GameState): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  s.buildQueue = [];
  return s;
}

export function queueBuild(prev: GameState, storageId: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  if (!s.storage.some((x) => x.id === storageId)) return prev;
  if (!s.buildQueue!.includes(storageId)) s.buildQueue!.push(storageId);
  return s;
}

