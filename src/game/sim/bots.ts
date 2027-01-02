import type {
  Bot,
  GameState,
  Rarity,
  TypeId,
  Variant,
} from "../types";
import {
  VARIANT_LABELS,
  findBotDef,
  findByName,
  variantIncome,
} from "../catalog";
import { QUALITY_CORRUPTED_CHANCE, QUALITY_SHINY_CHANCE } from "../handForge";
import { EVENT_POINT_VALUES, getCurrentWeeklyEvent } from "../weeklyEvents";
import {
  CORRUPTED_VARIANT,
  UPGRADE_PITY_LIMIT,
  bumpStat,
  markSeen,
  noteHighestVariant,
  rand,
} from "./helpers";
import { SHINY_MUTATION_CHANCE, prismRerollCount } from "./variants";
import {
  clearCompanionRef,
  hasIconicOverdrive,
  upgradePityLimit,
  upgradeSuccessChance,
} from "./economy";
import { bumpQuest, bumpWeeklyGoal } from "./progression";
import { addWeeklyEventPoints } from "./events";
import { markCorruptionSeen } from "./corruption";

export function addBot(
  s: GameState,
  type: TypeId,
  variant: Variant,
  name?: string,
  iconic = false,
  boost?: string,
  rarity?: Rarity,
  rollMutation = false,
  prismInactive = false,
  corruptedBuildChanceOverride?: number,
  prismRerolls?: number,
  quality?: 1 | 2
) {
  const named = name ? findByName(name) : undefined;
  const def = named ?? findBotDef(type, variant);
  const curEv = getCurrentWeeklyEvent();
  const baseShiny = quality ? QUALITY_SHINY_CHANCE[quality] : SHINY_MUTATION_CHANCE;
  const mutationChance = baseShiny * curEv.modifiers.mutationMult;
  const mutated = rollMutation && rand(s) < mutationChance;
  let finalVariant: Variant = variant;
  let corruptedProc = false;
  const baseCorrupt = corruptedBuildChanceOverride ?? curEv.modifiers.corruptedBuildChance;
  const cChance = quality && baseCorrupt > 0 ? QUALITY_CORRUPTED_CHANCE[quality] : baseCorrupt;
  if (rollMutation && !iconic && !prismInactive && finalVariant < 8 && cChance > 0 && rand(s) < cChance) {
    finalVariant = CORRUPTED_VARIANT;
    corruptedProc = true;
  }
  const d: Bot = {
    id: `d${s.serial++}`,
    name: name ?? def?.name ?? "Frame",
    type,
    variant: finalVariant,
    rarity: rarity ?? named?.rarity ?? def?.rarity ?? "common",
    condition: 100,
    duty: "floor",
    jobId: null,
    iconic,
    boost,
    ...(mutated ? { mutated: true } : {}),
    ...(prismInactive ? { prismInactive: true } : {}),
    ...(prismRerollCount({ prismRerolls }) > 0 ? { prismRerolls: prismRerollCount({ prismRerolls }) } : {}),
    ...(quality === 1 || quality === 2 ? { quality } : {}),
  };
  s.bots.push(d);
  if (d.variant === CORRUPTED_VARIANT) {
    markCorruptionSeen(s, d.name);
  } else {
    markSeen(s, type, d.name, d.variant);
  }
  if (corruptedProc) {
    if (!Array.isArray(s.feedback)) s.feedback = [];
    s.feedback.push({ text: `◈ CORRUPTED! Void anomaly altered ${d.name}!`, amount: 0, at: Date.now(), crit: true });
  }
  bumpStat(s, "botsBuilt");
  noteHighestVariant(s, d.variant);
  if (rollMutation) {
    bumpWeeklyGoal(s, "build", 1);
    addWeeklyEventPoints(s, EVENT_POINT_VALUES.build);
  }
  if (mutated) {
    if (!Array.isArray(s.feedback)) s.feedback = [];
    s.feedback.push({ text: `✦ MUTATED! Shiny ${d.name} built!`, amount: 0, at: Date.now(), crit: true });
  }
}

export function scrapStorage(prev: GameState, id: string): GameState {
  const s = structuredClone(prev);
  const item = s.storage.find((x) => x.id === id);
  if (!item || item.iconic) return prev;
  const def = findBotDef(item.type, item.variant);
  s.credits += Math.floor((def?.price ?? item.price) * 0.35);
  bumpStat(s, "botsScrapped");
  s.storage = s.storage.filter((x) => x.id !== id);
  if (s.buildQueue) s.buildQueue = s.buildQueue.filter((q) => q !== id);
  return s;
}

export function chipRoll(rarity: string, s: GameState) {
  const ranges: Record<string, [number, number]> = {
    common: [2, 5],
    uncommon: [5, 10],
    rare: [10, 15],
    epic: [15, 20],
    legendary: [20, 25],
  };
  const [lo, hi] = ranges[rarity] ?? [2, 5];
  return lo + Math.floor(rand(s) * (hi - lo + 1));
}

export function chipRange(rarity: string) {
  const ranges: Record<string, string> = {
    common: "2–5",
    uncommon: "5–10",
    rare: "10–15",
    epic: "15–20",
    legendary: "20–25",
  };
  return ranges[rarity] ?? "2–5";
}

export function chipCost(variant: number, rarity: string) {
  const rarityMult: Record<string, number> = { common: 1, uncommon: 2, rare: 3, epic: 5, legendary: 8 };
  return 6 * variant * (rarityMult[rarity] ?? 1);
}

/**
 * Failed upgrade spins for one specific bot (keyed by bot id). Pity used to be
 * one shared counter for the whole game. A bot with no entry yet inherits the
 * old shared counter, so existing saves keep the pity they had built up.
 */
export function botUpgradePity(s: GameState, id: string) {
  const own = s.upgradePityById?.[id];
  const v = own === undefined ? s.upgradePity ?? 0 : own;
  return Math.min(UPGRADE_PITY_LIMIT, Math.max(0, Math.floor(Number.isFinite(v) ? v : 0)));
}

/** Give every owned bot its own pity entry, seeded from the old shared counter. */
export function migrateUpgradePity(s: GameState) {
  const shared = Math.min(UPGRADE_PITY_LIMIT, Math.max(0, Math.floor(Number.isFinite(s.upgradePity) ? s.upgradePity! : 0)));
  const prev = s.upgradePityById && typeof s.upgradePityById === "object" ? s.upgradePityById : {};
  const next: Record<string, number> = {};
  for (const d of s.bots ?? []) {
    const own = prev[d.id];
    next[d.id] = own === undefined || !Number.isFinite(own) ? shared : Math.min(UPGRADE_PITY_LIMIT, Math.max(0, Math.floor(own)));
  }
  s.upgradePityById = next;
  // The shared counter has been handed to each bot; bots built later start at 0.
  s.upgradePity = 0;
  return s;
}

export function upgradeBot(prev: GameState, id: string): GameState {
  const s = structuredClone(prev);
  const d = s.bots.find((x) => x.id === id);
  if (!d || d.duty !== "floor" || d.iconic || d.prismInactive || d.variant >= 7) return prev;
  const cost = chipCost(d.variant, d.rarity);
  if ((s.chips ?? 0) < cost) return prev;
  s.chips -= cost;
  bumpStat(s, "upgradesAttempted");
  bumpQuest(s, "upgrade");
  bumpWeeklyGoal(s, "upgrade");
  addWeeklyEventPoints(s, EVENT_POINT_VALUES.upgrade);
  // Pity belongs to this bot only, so two bots with the same name upgrade independently.
  const pity = botUpgradePity(s, d.id);
  const pityLimit = upgradePityLimit(s);
  const odds = upgradeSuccessChance(s);
  const success = pity >= pityLimit || rand(s) < odds;
  if (!s.upgradePityById || typeof s.upgradePityById !== "object") s.upgradePityById = {};
  s.upgradePityById[d.id] = success ? 0 : Math.min(UPGRADE_PITY_LIMIT, pity + 1);
  s.upgradeRoll = { name: d.name, success, at: Date.now(), id: d.id };
  if (!success) {
    bumpStat(s, "upgradesFailed");
    const refund = hasIconicOverdrive(s, "IRON-RATTLE") ? Math.floor(cost * 0.25) : 0;
    if (refund > 0) s.chips += refund;
    const note = refund > 0 ? `${d.name} upgrade failed (+${refund} chips refunded)` : `${d.name} upgrade failed`;
    s.feedback.push({ text: note, amount: cost - refund, at: Date.now() });
    s.feedback = s.feedback.slice(-4);
    return s;
  }
  d.variant = (d.variant + 1) as Variant;
  bumpStat(s, "upgradesWon");
  noteHighestVariant(s, d.variant);
  markSeen(s, d.type, d.name, d.variant);
  s.feedback.push({ text: `${d.name} → ${VARIANT_LABELS[d.variant]}`, amount: cost, at: Date.now() });
  return s;
}

export function moveBot(prev: GameState, id: string, dir: -1 | 1): GameState {
  const s = structuredClone(prev);
  const i = s.bots.findIndex((d) => d.id === id);
  if (i < 0) return prev;
  const type = s.bots[i].type;
  let j = i + dir;
  while (j >= 0 && j < s.bots.length && s.bots[j].type !== type) j += dir;
  if (j < 0 || j >= s.bots.length) return prev;
  const tmp = s.bots[i];
  s.bots[i] = s.bots[j];
  s.bots[j] = tmp;
  return s;
}

export function sortBots(prev: GameState, by: "name" | "output" | "variant" | "rarity"): GameState {
  const s = structuredClone(prev);
  const rank: Record<string, number> = { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5, iconic: 6 };
  const out = (d: Bot) => (findByName(d.name)?.output ?? 2) * variantIncome(d.variant);
  const seen = new Set<string>();
  s.bots = s.bots.filter((d) => {
    if (seen.has(d.id)) return false;
    seen.add(d.id);
    return true;
  });
  s.bots.sort((a, b) => {
    if (a.type !== b.type) return a.type.localeCompare(b.type);
    let cmp = 0;
    if (by === "name") cmp = a.name.localeCompare(b.name);
    else if (by === "variant") cmp = b.variant - a.variant;
    else if (by === "rarity") cmp = (rank[b.rarity] ?? 0) - (rank[a.rarity] ?? 0);
    else cmp = out(b) - out(a);
    return cmp || a.id.localeCompare(b.id);
  });
  return s;
}

export function sellBot(prev: GameState, id: string): GameState {
  const s = structuredClone(prev);
  const d = s.bots.find((x) => x.id === id);
  if (!d || d.duty !== "floor") return prev;
  const def = findBotDef(d.type, d.variant);
  s.credits += Math.floor((def?.price ?? 50) * 0.35);
  bumpStat(s, "botsSold");
  s.bots = s.bots.filter((x) => x.id !== id);
  if (s.upgradePityById) delete s.upgradePityById[id];
  if (s.missionQueue) s.missionQueue = s.missionQueue.filter((q) => q !== id);
  clearCompanionRef(s, [id]);
  return s;
}
