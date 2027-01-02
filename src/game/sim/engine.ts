import type { GameState } from "../types";
import { grantHandForgeCharge, normalizeHandForge } from "../handForge";
import {
  INCIDENT_DAILY_SHARD_CAP,
  INCIDENT_DEFS,
  incidentBuildSpeedMult,
  normalizeIncidents,
  tickIncidents,
} from "../incidents";
import { grantNextChronicleFragment } from "../story";

import {
  bumpStat,
  ensureMeta,
  overdriveMult,
  rand,
  tickOverdrive,
} from "./helpers";
import { maybeStartVariantBoost } from "./variants";
import {
  companionBonus,
  companionBotsOf,
  doFusionSpeedMult,
  floorSynergies,
  indexCollectionBonus,
  kivoBuildSpeedMult,
  lineRates,
} from "./economy";
import { settleQuests, syncWeeklyGoals, trackCredits } from "./progression";
import { syncWeeklyEvent } from "./events";
import { advanceExpeditionTimer } from "./expedition";
import { advanceArenaRegen } from "./arenaEvents";
import { addBot } from "./bots";
import { drainBuildQueue, repairQueues, tapAction } from "./builds";
import {
  drainMissionQueue,
  resolveJob,
  resolveMission,
  sanitizeMissions,
} from "./missions";
import { rollRebirthNeed } from "./prestige";

export function maybeStartEvent(s: GameState, dt: number) {
  if (s.event) return;
  s.eventCooldown = (s.eventCooldown ?? 600) - dt;
  if (s.eventCooldown > 0) return;
  const kinds: Array<"credits" | "shop" | "build" | "shards" | "chips"> = ["credits", "shop", "build", "shards", "chips"];
  const kind = kinds[Math.floor(rand(s) * kinds.length)]!;
  const mult = kind === "credits" ? 1.8 : kind === "shop" ? 1 : kind === "build" ? 1.6 : 1;
  s.event = { kind, left: 50 + Math.floor(rand(s) * 40), multiplier: mult };
  s.eventCooldown = 600 + Math.floor(rand(s) * 300); // 10-15 min
}

export function step(prev: GameState, dt: number, nowMs = Date.now(), incidentSuppressed = false): GameState {
  const s = prev;
  s.tick += dt;
  const rate = lineRates(s, nowMs);
  const earned = rate * dt;
  s.credits += earned;
  trackCredits(s, earned);
  ensureMeta(s);
  if (dt > 0) s.stats!.playTimeSec = (s.stats!.playTimeSec ?? 0) + dt;
  if (rate > (s.stats!.peakIncomePerSec ?? 0)) s.stats!.peakIncomePerSec = rate;
  if (s.comboTimer > 0) {
    s.comboTimer -= dt;
    if (s.comboTimer <= 0) s.combo = 0;
  }
  const odBuild = overdriveMult(s);
  tickOverdrive(s, dt);
  // builds, synergies & collection book
  const syn = floorSynergies(s);
  const idxBonus = indexCollectionBonus(s);
  const companionBuild = companionBotsOf(s).reduce((m, companion) => (companion.type === "building" ? m * companionBonus(companion) : m), 1);
  const eventBuild = s.event?.kind === "build" && Number.isFinite(s.event.multiplier) && s.event.multiplier > 0 ? s.event.multiplier : 1;
  const stationSpeed = companionBuild * eventBuild * odBuild * syn.buildSpeedMult * idxBonus.buildSpeedMult * kivoBuildSpeedMult(s);
  for (let i = 0; i < s.builds.length; i++) {
    const b = s.builds[i]!;
    const incMult = incidentBuildSpeedMult(s, i, nowMs);
    b.left = Math.max(0, b.left - dt * stationSpeed * incMult);
    if (b.left <= 0) addBot(s, b.type, b.variant, b.name, !!b.iconic, b.boost, b.rarity, true, !!b.prismInactive, undefined, b.prismRerolls, b.quality);
  }
  s.builds = s.builds.filter((b) => b.left > 0);
  const fusionSpeed = eventBuild * odBuild * syn.buildSpeedMult * idxBonus.buildSpeedMult * doFusionSpeedMult(s);
  for (const b of s.fusionBuilds) {
    b.left = Math.max(0, b.left - dt * fusionSpeed);
    if (b.left <= 0) addBot(s, b.type, b.variant, b.name, !!b.iconic, b.boost, b.rarity, true, !!b.prismInactive, undefined, b.prismRerolls);
  }
  s.fusionBuilds = s.fusionBuilds.filter((b) => b.left > 0);
  // jobs
  for (const j of s.jobs) {
    j.left = Math.max(0, j.left - dt * syn.missionSpeedMult);
    if (j.left <= 0) resolveJob(s, j);
  }
  s.jobs = s.jobs.filter((j) => j.left > 0);
  // minigames
  if (!s.minigames) s.minigames = [];
  sanitizeMissions(s);
  const still: typeof s.minigames = [];
  for (const m of s.minigames) {
    if (!Number.isFinite(m.left) || !Number.isFinite(m.total) || m.total <= 0) {
      for (const id of m.assigned ?? []) {
        const d = s.bots.find((x) => x.id === id);
        if (d) d.duty = "floor";
      }
      continue;
    }
    m.left = Math.max(0, m.left - dt * syn.missionSpeedMult);
    if (m.left <= 0) {
      resolveMission(s, m);
      continue;
    }
    still.push(m);
  }
  s.minigames = still;
  advanceExpeditionTimer(s, dt);
  advanceArenaRegen(s, dt);
  ensureMeta(s);
  s.rebirthAlerts = true;
  settleQuests(s);
  repairQueues(s);
  drainBuildQueue(s);
  drainMissionQueue(s);
  // auto tap fires about 2.5 taps a second while the 5 minute window is open
  if ((s.autoTapUntil ?? 0) > Date.now()) {
    s.autoAcc = (s.autoAcc ?? 0) + dt;
    while (s.autoAcc >= 0.4) {
      s.autoAcc -= 0.4;
      const tapped = tapAction(s, false);
      s.credits = tapped.credits;
      s.shards = tapped.shards;
      s.chips = tapped.chips;
      s.builds = tapped.builds;
      s.fusionBuilds = tapped.fusionBuilds;
      s.combo = tapped.combo;
      s.comboTimer = tapped.comboTimer;
      s.eventTaps = tapped.eventTaps;
      s.rng = tapped.rng;
      s.feedback = tapped.feedback;
      // Auto-tap progress on the tap daily quest (and its reward) used to be thrown away.
      if (tapped.quests) s.quests = tapped.quests;
      // v1.7.4: auto-tap also pays the all-3 daily bonus (+1 Prism) and tracks credit/Prism stats.
      if (typeof tapped.prisms === "number") s.prisms = tapped.prisms;
      if (tapped.achievements) s.achievements = tapped.achievements;
      if (tapped.stats && s.stats) {
        for (const k of ["totalTaps", "critTaps", "totalShardsEarned", "totalChipsEarned", "totalPrismsEarned", "lifetimeCredits", "periodIncome"] as const) {
          s.stats[k] = Math.max(s.stats[k] ?? 0, tapped.stats[k] ?? 0);
        }
      }
    }
  } else {
    s.autoAcc = 0;
  }
  if (s.goals[0]) s.goals[0].met = s.bots.length >= 3;
  if (s.goals[1]) s.goals[1].met = s.credits >= 500;
  // event
  if (s.event) {
    s.event.left -= dt;
    if (s.event.left <= 0) s.event = null;
  } else {
    maybeStartEvent(s, dt);
  }
  syncWeeklyGoals(s, nowMs);
  syncWeeklyEvent(s, nowMs);
  normalizeHandForge(s, nowMs);
  tickIncidents(s, dt, nowMs, incidentSuppressed);
  // v1.0.70: individual non-default variant boost events (every 30-60 min)
  if (s.variantBoost) {
    s.variantBoost.left -= dt;
    if (s.variantBoost.left <= 0) s.variantBoost = null;
  } else {
    maybeStartVariantBoost(s, dt);
  }
  // daily unlocks 24 hours after the last claim, not on rebirth or midnight
  if (s.daily) s.daily.done = (s.daily.nextAt ?? 0) > Date.now();
  if (!s.rebirthNeed || s.rebirthNeed.length === 0) rollRebirthNeed(s);
  // rebirth notify
  if (!s.notifiedRebirth && s.rebirthNeed.length) {
    const hit = s.shop.offers.some((o) => s.rebirthNeed.some((n) => (typeof n === "string" ? n : n.name) === o.name));
    if (hit) s.notifiedRebirth = true;
  } else if (s.notifiedRebirth && !s.shop.offers.some((o) => s.rebirthNeed.some((n) => (typeof n === "string" ? n : n.name) === o.name))) {
    s.notifiedRebirth = false;
  }
  // clean old feedback
  s.feedback = s.feedback.filter((f) => Date.now() - f.at < 1800);
  return s;
}

/**
 * v1.8.0: Resolve the active floor incident, paying its credit/shard/charge/buff reward
 * and rolling for a Chronicle fragment (~1 in 6 for normal incidents, guaranteed for Void Echo).
 */
export function resolveActiveIncident(
  prev: GameState,
  nowMs = Date.now()
): { state: GameState; summary: string; fragmentId: string | null } {
  const active = prev.incidents?.active;
  if (!active) return { state: prev, summary: "", fragmentId: null };
  const s = structuredClone(prev);
  const inc = normalizeIncidents(s, nowMs);
  const cur = inc.active;
  if (!cur) return { state: prev, summary: "", fragmentId: null };
  const def = INCIDENT_DEFS[cur.kind];
  const rate = Math.max(10, lineRates(s, nowMs));
  const creditReward = Math.floor(rate * def.creditSeconds);
  s.credits += creditReward;
  trackCredits(s, creditReward);

  const parts: string[] = [`+${creditReward.toLocaleString()} credits`];
  const canPayShard = inc.resolvedToday < INCIDENT_DAILY_SHARD_CAP;
  if (!inc.effects) inc.effects = [];

  switch (cur.kind) {
    case "bot_malfunction":
      if (cur.targetId) {
        const bot = s.bots.find((b) => b.id === cur.targetId);
        if (bot) bot.condition = 100;
        inc.effects.push({ kind: "bot_boost", targetId: cur.targetId, until: nowMs + 180_000 });
        parts.push("+25% bot income (3m)");
      }
      break;
    case "power_surge":
      if (canPayShard && rand(s) < 0.1) {
        s.shards = (s.shards ?? 0) + 1;
        bumpStat(s, "totalShardsEarned", 1);
        parts.push("+1 shard");
      }
      break;
    case "rogue_unit":
      if (rand(s) < 0.15) {
        const added = grantHandForgeCharge(s, 1, nowMs);
        if (added > 0) parts.push("+1 Hand-Forge charge");
      }
      break;
    case "station_fire": {
      const idx = Number(cur.targetId ?? 0);
      const b = s.builds[idx] ?? s.builds[0];
      if (b) {
        b.left = Math.max(0, b.left * 0.9);
        parts.push("-10% build time");
      }
      break;
    }
    case "coolant_leak":
      inc.effects.push({ kind: "build_boost", until: nowMs + 120_000 });
      parts.push("+10% build speed (2m)");
      break;
    case "void_echo":
      if (canPayShard) {
        s.shards = (s.shards ?? 0) + 1;
        bumpStat(s, "totalShardsEarned", 1);
        parts.push("+1 shard");
      }
      break;
    case "belt_jam":
      break;
  }

  let fragmentId: string | null = null;
  if (cur.kind === "void_echo" || rand(s) < 1 / 6) {
    const frag = grantNextChronicleFragment(s);
    if (frag) {
      fragmentId = frag.id;
      parts.push(`Chronicle: ${frag.title}`);
    }
  }

  inc.active = null;
  inc.resolvedToday += 1;
  return { state: s, summary: `${def.name} fixed · ${parts.join(" · ")}`, fragmentId };
}

