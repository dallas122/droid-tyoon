import type {
  Bot,
  GameState,
  Rarity,
  TypeId,
  Variant,
} from "../types";
import {
  ALL_BOTS,
  FUSION_ONLY,
  GACHA_BOTS,
  findBotDef,
  findByName,
  rarityIncome,
  variantIncome,
  variantMult,
} from "../catalog";
import { qualityIncomeMult } from "../handForge";
import { incidentIncomeMultForBot } from "../incidents";
import { getCurrentWeeklyEvent } from "../weeklyEvents";
import {
  INACTIVE_PRISM_INCOME,
  RELIC_MUTATION_MULT,
  UPGRADE_PITY_LIMIT,
  botIndexProgress,
  isBotOnExpedition,
  missionsOf,
  shardCost,
} from "./helpers";

/** v1.6.0: ids of all active companions (slot 1, plus slot 2 when purchased). */
export function companionIds(s: { companion?: string | null; companion2?: string | null; companionSlot2?: boolean }): string[] {
  const ids: string[] = [];
  if (s.companion) ids.push(s.companion);
  if (s.companionSlot2 && s.companion2 && s.companion2 !== s.companion) ids.push(s.companion2);
  return ids;
}

export function isCompanionBot(s: { companion?: string | null; companion2?: string | null; companionSlot2?: boolean }, id: string): boolean {
  return companionIds(s).includes(id);
}

export function companionBotsOf(s: GameState): Bot[] {
  return companionIds(s)
    .map((id) => (s.bots ?? []).find((d) => d.id === id))
    .filter((d): d is Bot => !!d);
}

/** Clear a bot from whichever companion slot holds it. */
export function clearCompanionRef(s: GameState, ids: string[]) {
  if (s.companion && ids.includes(s.companion)) s.companion = null;
  if (s.companion2 && ids.includes(s.companion2)) s.companion2 = null;
}

export function companionBonus(d: { type: string; rarity: string; variant: number; iconic?: boolean }) {
  if (d.iconic) return 1;
  const rarityScale: Record<string, number> = { common: 1, uncommon: 1.2, rare: 1.45, epic: 1.75, legendary: 2.15 };
  const base: Record<string, number> = { building: 0.12, navigator: 0.1, vanguard: 0.15 };
  const variantScale = 1 + (Math.max(1, d.variant) - 1) * 0.08;
  const amount = (base[d.type] ?? 0.1) * (rarityScale[d.rarity] ?? 1) * variantScale;
  return 1 + amount;
}

export const ICONIC_TRAITS: Record<string, string> = {
  double_job_rewards: "×2.5 mission rewards & +1 slot",
  double_building_speed: "×2.5 build speed & auto-build",
  double_credits: "×2.5 income & +25% offline",
  shards: "100% shard drop & ×2 shards",
  gives_shards_from_jobs: "+10% upgrade odds & 25% refund",
  double_tap_power: "×2.5 tap power & +50% Auto-Tap",
  double_fusion_building_speed: "×2.5 fusion speed & +1 slot",
  halves_job_speed: "½ mission time & never fail",
  doubles_critical_chance: "×2 crit & extra crit build cut",
  halves_shop_price: "50% off belt & slower scroll",
};

export function companionLabel(d: { type: string; rarity: string; variant: number; iconic?: boolean; boost?: string; name?: string }) {
  if (d.iconic || d.rarity === "iconic") {
    const def = findByName(d.name ?? "");
    if (def?.overdrive) return def.overdrive;
    const trait = ICONIC_TRAITS[d.boost ?? ""] ?? def?.boost;
    return ICONIC_TRAITS[trait ?? ""] ?? "Iconic Overdrive";
  }
  const bonus = Math.round((companionBonus(d) - 1) * 100);
  const kind = d.type === "building" ? "Build speed" : d.type === "navigator" ? "Credits" : "Mission pay";
  return `${kind} +${bonus}%`;
}

/** v1.0.67: true when the named Iconic bot is owned on the floor (s.bots). */
export function hasIconicPassive(s: GameState, name: string): boolean {
  const key = name.trim().toLowerCase();
  return (s.bots ?? []).some(
    (d) => (!!d.iconic || d.rarity === "iconic") && d.name.trim().toLowerCase() === key
  );
}

/** v1.0.67: true when the named Iconic bot is currently equipped as Companion. */
export function hasIconicOverdrive(s: GameState, name: string): boolean {
  const ids = companionIds(s);
  if (!ids.length) return false;
  const key = name.trim().toLowerCase();
  const c = (s.bots ?? []).find((d) => ids.includes(d.id) && (!!d.iconic || d.rarity === "iconic") && d.name.trim().toLowerCase() === key);
  return !!c && (!!c.iconic || c.rarity === "iconic") && c.name.trim().toLowerCase() === key;
}

export function missionRewardMult(s: GameState, nowMs = Date.now()): number {
  const iconic = hasIconicOverdrive(s, "ORRIN-STAR") ? 2.5 : hasIconicPassive(s, "ORRIN-STAR") ? 1.5 : 1;
  return iconic * getCurrentWeeklyEvent(nowMs).modifiers.missionRewardMult;
}

export function canStartMissionForRole(s: GameState, role: TypeId): boolean {
  const missions = missionsOf(s);
  if (hasIconicOverdrive(s, "ORRIN-STAR")) {
    const roleCount = missions.filter((m) => m.role === role).length;
    return missions.length < 4 && roleCount < 2;
  }
  return !missions.some((m) => m.role === role);
}

export function kivoBuildSpeedMult(s: GameState): number {
  if (hasIconicOverdrive(s, "KIVO-ORBIT")) return 2.5;
  if (hasIconicPassive(s, "KIVO-ORBIT")) return 1.4;
  return 1;
}

export function aureliaIncomeMult(s: GameState): number {
  if (hasIconicOverdrive(s, "AURELIA-9")) return 2.5;
  if (hasIconicPassive(s, "AURELIA-9")) return 1.35;
  return 1;
}

export const OFFLINE_CAP_MAX = 86400; // 24 hours max
export const OFFLINE_CAP_STEP_SHARDS = 50;
export const OFFLINE_EFFICIENCY_STEPS = [0.25, 0.35, 0.50] as const;
export const OFFLINE_EFFICIENCY_COSTS = [60, 120] as const;

export function offlineEfficiencyLevelOf(s: GameState): 0 | 1 | 2 {
  const raw = Math.floor(s.offlineEfficiencyLevel ?? 0);
  if (raw >= 2) return 2;
  if (raw === 1) return 1;
  return 0;
}

export function offlineEarningsRate(s: GameState): number {
  const base = OFFLINE_EFFICIENCY_STEPS[offlineEfficiencyLevelOf(s)];
  return base + (hasIconicOverdrive(s, "AURELIA-9") ? 0.25 : 0);
}

export function buyOfflineEfficiency(prev: GameState): GameState {
  const lv = offlineEfficiencyLevelOf(prev);
  if (lv === 2) return prev;
  const cost = shardCost(OFFLINE_EFFICIENCY_COSTS[lv]);
  if (prev.shards < cost) return prev;
  const s = structuredClone(prev);
  s.shards -= cost;
  s.offlineEfficiencyLevel = lv + 1;
  return s;
}

export function missionShardDropMult(s: GameState): number {
  return hasIconicOverdrive(s, "VANTA-JUDGE") ? 2 : 1;
}

export function rustSparkTapMult(s: GameState): number {
  if (hasIconicOverdrive(s, "RUST-SPARK")) return 2.5;
  if (hasIconicPassive(s, "RUST-SPARK")) return 1.5;
  return 1;
}

export function autoTapDurationMs(s: GameState): number {
  return Math.round(5 * 60 * 1000 * (hasIconicOverdrive(s, "RUST-SPARK") ? 1.5 : 1));
}

export function doFusionSpeedMult(s: GameState): number {
  if (hasIconicOverdrive(s, "WOBBLE-NIX")) return 2.5;
  if (hasIconicPassive(s, "WOBBLE-NIX")) return 1.5;
  return 1;
}

export function effectiveFusionSlots(s: GameState): number {
  return (s.upgrades?.fusionSlots ?? 1) + (hasIconicOverdrive(s, "WOBBLE-NIX") ? 1 : 0);
}

export function upgradeSuccessChance(s: GameState): number {
  if (hasIconicOverdrive(s, "IRON-RATTLE")) return 0.25;
  if (hasIconicPassive(s, "IRON-RATTLE")) return 0.20;
  return 0.15;
}

export function upgradePityLimit(s: GameState): number {
  return hasIconicOverdrive(s, "IRON-RATTLE") || hasIconicPassive(s, "IRON-RATTLE") ? 8 : UPGRADE_PITY_LIMIT;
}

export function mercuryMissionDurationMult(s: GameState): number {
  if (hasIconicOverdrive(s, "MERCURY-31")) return 0.5;
  if (hasIconicPassive(s, "MERCURY-31")) return 0.75;
  return 1;
}

export function effectiveCritChance(s: GameState): number {
  const base = (s.critLevel ?? 0) * 0.05;
  if (hasIconicOverdrive(s, "FORTUNE-CORE")) return Math.min(1, (base + 0.10) * 2);
  if (hasIconicPassive(s, "FORTUNE-CORE")) return Math.min(1, base + 0.10);
  return Math.min(1, base);
}

export function effectiveCritMult(s: GameState): number {
  const base = 1 + (s.critMultLevel ?? 0) * 0.4;
  return base + (hasIconicOverdrive(s, "FORTUNE-CORE") || hasIconicPassive(s, "FORTUNE-CORE") ? 0.5 : 0);
}

export function beltPriceMult(s: GameState): number {
  if (hasIconicOverdrive(s, "SONATA-V5")) return 0.5;
  if (hasIconicPassive(s, "SONATA-V5")) return 0.8;
  return 1;
}

export function beltScrollSpeedPxPerSec(s: GameState): number {
  return hasIconicOverdrive(s, "SONATA-V5") ? 10 : 16;
}

/**
 * v1.0.68: Iconic bots earn purely 15% of combined non-Iconic floor base income (no flat 50,000/s floor).
 */
export const ICONIC_INCOME_SHARE = 0.15;

/** Credits/sec one bot adds before the global money, archive, rebirth, event, and companion multipliers. */
export function botBaseIncome(d: { name: string; type: TypeId; variant: number; rarity?: string; iconic?: boolean; boost?: string; mutated?: boolean; prismInactive?: boolean; expeditionMutation?: "relic"; quality?: 1 | 2 }) {
  const named = findByName(d.name);
  const shinyMult = d.mutated ? 2 : 1;
  if (d.iconic || d.rarity === "iconic" || named?.iconic) {
    return 0;
  }
  const qMult = qualityIncomeMult(d.quality);
  if (d.prismInactive) {
    return INACTIVE_PRISM_INCOME * shinyMult * qMult;
  }
  const def = named ?? findBotDef(d.type, d.variant as Variant);
  const rarity = d.rarity || named?.rarity || def?.rarity || "common";
  let out = (named ? named.output * variantIncome(d.variant) : def?.output ?? 2) * rarityIncome(rarity) * 0.22;
  if (named?.gachaOnly) out *= 1.75;
  if (named?.corruptionOnly) out *= 1.5;
  if (named?.expeditionOnly) out *= 1.4;
  if (d.boost === "credits") out *= 2;
  const relicMult = d.expeditionMutation === "relic" ? RELIC_MUTATION_MULT : 1;
  return out * shinyMult * relicMult * qMult;
}

/** Combined base income of all non-Iconic floor bots (before global multipliers). */
export function nonIconicCombinedBaseIncome(s: GameState): number {
  let sum = 0;
  for (const d of s.bots ?? []) {
    if (d.duty !== "floor") continue;
    if (d.iconic || d.rarity === "iconic" || findByName(d.name)?.iconic) continue;
    sum += botBaseIncome(d);
  }
  return sum;
}

/** Effective base income of one bot given the current floor (accounts for Iconic pure 15% scaling & shiny 2x). */
export function botEffectiveBaseIncome(s: GameState, d: { name: string; type: TypeId; variant: number; rarity?: string; iconic?: boolean; boost?: string; mutated?: boolean; prismInactive?: boolean; expeditionMutation?: "relic"; quality?: 1 | 2 }): number {
  const named = findByName(d.name);
  if (d.iconic || d.rarity === "iconic" || named?.iconic) {
    const base = nonIconicCombinedBaseIncome(s) * ICONIC_INCOME_SHARE;
    return base * (d.mutated ? 2 : 1) * qualityIncomeMult(d.quality);
  }
  return botBaseIncome(d);
}

export type IndexCollectionBonus = {
  completed: number;
  total: number;
  creditBonus: number;
  creditMult: number;
  buildBonus: number;
  buildSpeedMult: number;
};

/**
 * v1.0.70: Index Collection Book bonuses.
 * Each bot entry in s.seen with all 8 variants (1–7 + any Prism sub-variant 8/9/10) grants +1% credits and +0.5% build speed.
 */
export function indexCollectionBonus(s: GameState): IndexCollectionBonus {
  const seen = s.seen ?? {};
  let completed = 0;
  for (const variants of Object.values(seen)) {
    if (botIndexProgress(variants).complete) completed++;
  }
  const total = ALL_BOTS.length + GACHA_BOTS.length + FUSION_ONLY.length;
  const creditBonus = completed * 0.01;
  const buildBonus = completed * 0.005;
  return {
    completed,
    total,
    creditBonus,
    creditMult: 1 + creditBonus,
    buildBonus,
    buildSpeedMult: 1 + buildBonus,
  };
}

export const MONEY_UPGRADE_STEP = 0.09;
export const REBIRTH_MULT_BASE = 1.2;
export const CORE_REFORGING_MULT_BASE = 1.5;

export type FloorSynergySummary = {
  vanguardCount: number;
  navigatorCount: number;
  builderCount: number;
  minRoleCount: number;
  balancedBonus: number;
  incomeMult: number;
  distinctRarities: number;
  missionSpeedBonus: number;
  missionSpeedMult: number;
  topVariant: Variant | null;
  topVariantCount: number;
  variantSetActive: boolean;
  buildSpeedBonus: number;
  buildSpeedMult: number;
};

/**
 * v1.0.66: Floor Synergies / Set Bonuses computed from owned bots.
 * - Balanced Squad: 1+ of Vanguard, Navigator & Builder gives +15% income, scaling +2.5% per additional set up to +25% at 5+ of each role.
 * - Rarity Diversity: 3/4/5+ distinct rarities give +5%/+10%/+20% mission completion speed.
 * - Variant Set: 3+ bots of the same variant give +10% build speed.
 */
export function floorSynergies(s: GameState): FloorSynergySummary {
  const bots = s.bots ?? [];
  let vanguardCount = 0;
  let navigatorCount = 0;
  let builderCount = 0;
  const rarities = new Set<string>();
  const variantCounts: Record<number, number> = {};

  for (const d of bots) {
    if (d.type === "vanguard") vanguardCount++;
    else if (d.type === "navigator") navigatorCount++;
    else if (d.type === "building") builderCount++;
    if (d.rarity) rarities.add(d.rarity);
    const v = d.variant ?? 1;
    variantCounts[v] = (variantCounts[v] ?? 0) + 1;
  }

  const minRoleCount = Math.min(vanguardCount, navigatorCount, builderCount);
  const balancedBonus = minRoleCount >= 1 ? 0.15 + Math.min(4, minRoleCount - 1) * 0.025 : 0;
  const incomeMult = 1 + balancedBonus;

  const distinctRarities = rarities.size;
  const missionSpeedBonus = distinctRarities >= 5 ? 0.20 : distinctRarities >= 4 ? 0.10 : distinctRarities >= 3 ? 0.05 : 0;
  const missionSpeedMult = 1 + missionSpeedBonus;

  let topVariant: Variant | null = null;
  let topVariantCount = 0;
  for (let v = 1; v <= 7; v++) {
    const cnt = variantCounts[v] ?? 0;
    if (cnt > topVariantCount) {
      topVariantCount = cnt;
      topVariant = v as Variant;
    }
  }
  const variantSetActive = topVariantCount >= 3;
  const buildSpeedBonus = variantSetActive ? 0.10 : 0;
  const buildSpeedMult = 1 + buildSpeedBonus;

  return {
    vanguardCount,
    navigatorCount,
    builderCount,
    minRoleCount,
    balancedBonus,
    incomeMult,
    distinctRarities,
    missionSpeedBonus,
    missionSpeedMult,
    topVariant,
    topVariantCount,
    variantSetActive,
    buildSpeedBonus,
    buildSpeedMult,
  };
}

export function lineRates(s: GameState, nowMs = Date.now()) {
  const nonIconicBase = nonIconicCombinedBaseIncome(s);
  const iconicBase = nonIconicBase * ICONIC_INCOME_SHARE;
  let c = 0;
  for (const d of s.bots) {
    if (d.duty !== "floor") continue;
    const isIconic = !!d.iconic || d.rarity === "iconic" || !!findByName(d.name)?.iconic;
    const out = (isIconic ? iconicBase * (d.mutated ? 2 : 1) * qualityIncomeMult(d.quality) : botBaseIncome(d)) * incidentIncomeMultForBot(s, d.id, nowMs);
    c += out;
  }
  c *= 1 + (s.upgrades?.money ?? 0) * MONEY_UPGRADE_STEP;
  c *= Math.pow(CORE_REFORGING_MULT_BASE, s.archive ?? 0);
  c *= Math.pow(REBIRTH_MULT_BASE, s.rebirth ?? 0);
  c *= floorSynergies(s).incomeMult;
  c *= indexCollectionBonus(s).creditMult;
  c *= aureliaIncomeMult(s);
  if (s.event?.kind === "credits") c *= s.event.multiplier;
  c *= getCurrentWeeklyEvent(nowMs).modifiers.incomeMult;
  for (const companion of companionBotsOf(s)) {
    if (companion.type === "navigator") c *= companionBonus(companion);
  }
  return c;
}

/**
 * v1.0.66: Target payback windows (in seconds of single-bot base income)
 * so shop belt prices scale smoothly without an early-to-mid payback cliff.
 */
export const PAYBACK_WINDOWS: Record<Exclude<Rarity, "iconic">, [number, number]> = {
  common: [270, 330],        // ~4.5 - 5.5 mins (~5 mins)
  uncommon: [720, 900],      // 12 - 15 mins
  rare: [1800, 2400],        // 30 - 40 mins
  epic: [5400, 7200],        // 1.5 - 2 hrs
  legendary: [14400, 18000], // 4 - 5 hrs
};

export function targetPaybackSeconds(rarity: Rarity, name = ""): number {
  const key = (rarity === "iconic" ? "legendary" : rarity) as Exclude<Rarity, "iconic">;
  const [minSec, maxSec] = PAYBACK_WINDOWS[key] ?? PAYBACK_WINDOWS.common;
  if (!name) return (minSec + maxSec) / 2;
  let h = 0;
  for (const ch of name) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
  const curve = (h % 1000) / 999;
  return minSec + curve * (maxSec - minSec);
}

/**
 * v1.5.4: an Inactive Prism belt offer always costs more than the same bot at Obsidian (v7):
 * 1.25× the Obsidian price (previously max(5,000, 1.5× the Default price)).
 */
export const INACTIVE_PRISM_PRICE_FACTOR = 1.25;
export function inactivePrismOfferPrice(def: { name: string; type: TypeId; rarity: Rarity; price?: number }): number {
  const obsidian = offerPriceFor(def, 7, false);
  return Math.max(obsidian + 1, Math.floor(obsidian * INACTIVE_PRISM_PRICE_FACTOR));
}

export function offerPriceFor(
  def: { name: string; type: TypeId; rarity: Rarity; price?: number },
  variant: Variant,
  tutorial = false
): number {
  if (tutorial) {
    let h = 0;
    for (const ch of def.name) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
    const curve = (h % 1000) / 999;
    const base = Math.floor(25 + curve * (80 - 25));
    const rounded = Math.max(25, Math.round(base / 5) * 5);
    return Math.floor(rounded * variantMult(variant));
  }
  const income = botBaseIncome({ name: def.name, type: def.type, variant, rarity: def.rarity });
  const key = (def.rarity === "iconic" ? "legendary" : def.rarity) as Exclude<Rarity, "iconic">;
  const [minSec, maxSec] = PAYBACK_WINDOWS[key] ?? PAYBACK_WINDOWS.common;
  const payback = targetPaybackSeconds(def.rarity, def.name);
  const raw = income * payback;
  const step =
    raw >= 10_000_000 ? 500_000
    : raw >= 1_000_000 ? 50_000
    : raw >= 100_000 ? 5_000
    : raw >= 10_000 ? 500
    : raw >= 1_000 ? 50
    : 10;
  const minPrice = Math.ceil(income * minSec);
  const maxPrice = Math.floor(income * maxSec);
  const rounded = Math.round(raw / step) * step;
  return Math.max(minPrice, Math.min(maxPrice, rounded));
}

export function creditPackAmount(kind: "credits_s" | "credits_m" | "credits_l", rebirth: number) {
  const r = Math.max(0, rebirth);
  if (kind === "credits_s") return Math.floor(8_000 * Math.pow(2.5, r));
  if (kind === "credits_m") return Math.floor(60_000 * Math.pow(2.8, r));
  return Math.floor(400_000 * Math.pow(3.2, r));
}

/** v1.0.64: shard cost to finish all builds (was 800). Shared by the Shard Shop and buyShardPack. */

/** v1.6.0: set or clear a companion slot (1 or 2). Slot 2 requires the purchased 2nd companion slot. A bot can only fill one slot. */
export function setCompanion(prev: GameState, botId: string | null, slot: 1 | 2 = 1): GameState {
  if (botId !== null) {
    const d = prev.bots.find((x) => x.id === botId);
    if (!d || d.duty !== "floor" || isBotOnExpedition(prev, botId)) return prev;
  }
  if (slot === 2 && !prev.companionSlot2) return prev;
  const s = structuredClone(prev);
  if (botId !== null) {
    // Moving a bot between slots frees the other slot.
    if (slot === 1 && s.companion2 === botId) s.companion2 = null;
    if (slot === 2 && s.companion === botId) s.companion = null;
  }
  if (slot === 2) s.companion2 = botId;
  else s.companion = botId;
  return s;
}

// ---------------------------------------------------------------------------
// v1.6.0 Shard Shop additions
