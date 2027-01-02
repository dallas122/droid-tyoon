import { isPrismVariant } from "./helpers";
import type {
  Bot,
  GameState,
  Variant,
  VariantBoostTarget,
} from "../types";
import { VARIANT_INCOME, VARIANT_LABELS, findByName } from "../catalog";
import {
  isBotOnExpedition,
  markSeen,
  noteHighestVariant,
  noteSpend,
  rand,
  shardCost,
} from "./helpers";
import { bumpQuest, checkAchievements } from "./progression";

/** v1.0.68: 0.05% (1 in 2,000) chance on build completion to create a rare shiny/mutated bot (2x base income). */
export const SHINY_MUTATION_CHANCE = 0.0005;

export type PrismTierInfo = {
  tier: 1 | 2 | 3;
  variant: 8 | 9 | 10;
  name: "Solar Prism" | "Nova Prism" | "Radiant Prism";
  cost: number;
  incomeMult: number;
};

/** v1.0.68: Unlockable Prism variant tiers (start inactive; unlocked sequentially Solar → Nova → Radiant). */
export const PRISM_TIERS: readonly PrismTierInfo[] = [
  { tier: 1, variant: 8, name: "Solar Prism", cost: 5_000_000, incomeMult: VARIANT_INCOME[8] },
  { tier: 2, variant: 9, name: "Nova Prism", cost: 50_000_000, incomeMult: VARIANT_INCOME[9] },
  { tier: 3, variant: 10, name: "Radiant Prism", cost: 500_000_000, incomeMult: VARIANT_INCOME[10] },
] as const;

export function prismTierOf(s: GameState): 0 | 1 | 2 | 3 {
  const raw = Math.floor(Number.isFinite(s.prismTier) ? (s.prismTier ?? 0) : 0);
  if (raw >= 3) return 3;
  if (raw === 2) return 2;
  if (raw === 1) return 1;
  return 0;
}

export function maxUnlockedVariant(s: GameState): Variant {
  return (7 + prismTierOf(s)) as Variant;
}

export function isPrismUnlocked(s: GameState, variant: number): boolean {
  return variant >= 1 && variant <= maxUnlockedVariant(s);
}

export function unlockPrismTier(prev: GameState, tier: 1 | 2 | 3): GameState {
  const cur = prismTierOf(prev);
  if (tier !== cur + 1) return prev;
  const info = PRISM_TIERS.find((t) => t.tier === tier);
  if (!info) return prev;
  if (prev.credits < info.cost) return prev;
  const s = structuredClone(prev);
  s.credits -= info.cost;
  noteSpend(s, info.cost);
  s.prismTier = tier;
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `✦ Unlocked ${info.name} variant!`, amount: info.cost, at: Date.now(), crit: true });
  s.feedback = s.feedback.slice(-4);
  return s;
}

export function unlockNextPrism(prev: GameState): GameState {
  const next = prismTierOf(prev) + 1;
  if (next > 3) return prev;
  return unlockPrismTier(prev, next as 1 | 2 | 3);
}

/** v1.0.69: Inactive Prism belt spawns, set inactive income, and random Prism awakening rolls. */
export const INACTIVE_PRISM_SPAWN_CHANCE = 0.04;
export const PRISM_ROLL_COST = 5;
export const PRISM_REROLL_STEP = 2;
export const PRISM_PACK_SHARDS = 40;
export const PRISM_PACK_AMOUNT = 5;

/** v1.0.70: Per-variant boost events (every 30–60 min) for each non-default variant (v2–v7 & Prism). */
export const VARIANT_BOOST_MIN_COOLDOWN = 1800; // 30 minutes
export const VARIANT_BOOST_MAX_COOLDOWN = 3600; // 60 minutes
export const VARIANT_BOOST_DURATION = 120;      // 2 minutes
export const VARIANT_BOOST_DIRECT_CHANCE = 0.30; // +30% direct belt roll for boosted variant (v2–v7)
export const PRISM_BOOST_SPAWN_CHANCE = 0.20;    // 20% (5× normal 4%) Inactive Prism spawn chance during Prism surge

export const VARIANT_BOOST_TARGETS: VariantBoostTarget[] = [2, 3, 4, 5, 6, 7, "prism"];

export const VARIANT_BOOST_COSTS: Record<VariantBoostTarget, number> = {
  2: 15,
  3: 20,
  4: 25,
  5: 35,
  6: 45,
  7: 60,
  prism: 75,
};

export function variantBoostName(target: VariantBoostTarget): string {
  return target === "prism" ? "Prism" : (VARIANT_LABELS[target] ?? `Variant ${target}`);
}

export function nextVariantBoostCooldown(s: GameState): number {
  return VARIANT_BOOST_MIN_COOLDOWN + Math.floor(rand(s) * (VARIANT_BOOST_MAX_COOLDOWN - VARIANT_BOOST_MIN_COOLDOWN + 1));
}

export const PRISM_ROLL_ODDS = [
  { variant: 8 as Variant, name: "Solar Prism", weight: 0.60 },
  { variant: 9 as Variant, name: "Nova Prism", weight: 0.30 },
  { variant: 10 as Variant, name: "Radiant Prism", weight: 0.10 },
] as const;

export function rollPrismVariant(prev: GameState, botId: string): { state: GameState; rolled: Variant | null } {
  const existing = prev.bots.find((x) => x.id === botId);
  if (!existing || !existing.prismInactive || existing.iconic || (prev.prisms ?? 0) < PRISM_ROLL_COST || isBotOnExpedition(prev, botId)) {
    return { state: prev, rolled: null };
  }
  const s = structuredClone(prev);
  const d = s.bots.find((x) => x.id === botId);
  if (!d) return { state: prev, rolled: null };
  s.prisms = (s.prisms ?? 0) - PRISM_ROLL_COST;
  const r = rand(s);
  let rolled: Variant = 10;
  let acc = 0;
  for (const o of PRISM_ROLL_ODDS) {
    acc += o.weight;
    if (r < acc) {
      rolled = o.variant;
      break;
    }
  }
  d.prismInactive = false;
  d.variant = rolled;
  markSeen(s, d.type, d.name, rolled);
  noteHighestVariant(s, rolled);
  s.prismRoll = { id: d.id, name: d.name, variant: rolled, at: Date.now() };
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `◆ Awakened ${VARIANT_LABELS[rolled]}!`, amount: PRISM_ROLL_COST, at: Date.now(), crit: true });
  s.feedback = s.feedback.slice(-4);
  bumpQuest(s, "prism");
  checkAchievements(s);
  return { state: s, rolled };
}

export function prismRerollCount(d: { prismRerolls?: number } | null | undefined): number {
  const n = d?.prismRerolls;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** First reroll costs 7 Prisms, then 9, 11, 13… (+2 per reroll, per bot). */
export function prismRerollCost(d: { prismRerolls?: number }): number {
  return PRISM_ROLL_COST + PRISM_REROLL_STEP * (prismRerollCount(d) + 1);
}

export function canRerollPrism(d: Bot | null | undefined): d is Bot {
  if (!d || d.prismInactive || d.iconic || d.rarity === "iconic") return false;
  if (findByName(d.name)?.iconic) return false;
  return isPrismVariant(d.variant);
}

export function normalizePrismRerolls(s: GameState): void {
  const groups: Array<Array<{ prismRerolls?: number }> | undefined> = [
    s.bots,
    s.storage,
    s.builds,
    s.fusionBuilds,
    s.shop?.offers,
  ];
  for (const g of groups) {
    if (!Array.isArray(g)) continue;
    for (const item of g) {
      if (!item || typeof item !== "object" || item.prismRerolls === undefined) continue;
      const n = prismRerollCount(item);
      if (n > 0) item.prismRerolls = n;
      else if (item.prismRerolls !== 0) delete item.prismRerolls;
    }
  }
}

/** v1.5.2: reroll an already-awakened, non-Iconic Prism bot with the same 60/30/10 odds. Same tier can repeat. */
export function rerollPrismVariant(prev: GameState, botId: string): { state: GameState; rolled: Variant | null } {
  const existing = prev.bots.find((x) => x.id === botId);
  if (!existing || !canRerollPrism(existing) || isBotOnExpedition(prev, botId)) {
    return { state: prev, rolled: null };
  }
  const cost = prismRerollCost(existing);
  const have = prev.prisms ?? 0;
  if (!Number.isFinite(have) || have < cost || cost <= 0) {
    return { state: prev, rolled: null };
  }
  const s = structuredClone(prev);
  const d = s.bots.find((x) => x.id === botId);
  if (!d) return { state: prev, rolled: null };
  const previous = d.variant;
  s.prisms = Math.max(0, have - cost);
  const r = rand(s);
  let rolled: Variant = 10;
  let acc = 0;
  for (const o of PRISM_ROLL_ODDS) {
    acc += o.weight;
    if (r < acc) {
      rolled = o.variant;
      break;
    }
  }
  d.variant = rolled;
  d.prismRerolls = prismRerollCount(d) + 1;
  markSeen(s, d.type, d.name, rolled);
  noteHighestVariant(s, rolled);
  s.prismRoll = { id: d.id, name: d.name, variant: rolled, at: Date.now(), previousVariant: previous, reroll: true, cost };
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({
    text: rolled === previous ? `◆ Rerolled ${VARIANT_LABELS[rolled]} (same tier)` : `◆ Rerolled ${VARIANT_LABELS[previous]} → ${VARIANT_LABELS[rolled]}!`,
    amount: cost,
    at: Date.now(),
    crit: true,
  });
  s.feedback = s.feedback.slice(-4);
  checkAchievements(s);
  return { state: s, rolled };
}

export function maybeStartVariantBoost(s: GameState, dt: number) {
  if (s.variantBoost) return;
  if (typeof s.variantBoostCooldown !== "number" || !Number.isFinite(s.variantBoostCooldown)) {
    s.variantBoostCooldown = nextVariantBoostCooldown(s);
  }
  s.variantBoostCooldown -= dt;
  if (s.variantBoostCooldown > 0) return;
  const target = VARIANT_BOOST_TARGETS[Math.floor(rand(s) * VARIANT_BOOST_TARGETS.length)]!;
  s.variantBoost = {
    target,
    left: VARIANT_BOOST_DURATION,
    duration: VARIANT_BOOST_DURATION,
    source: "auto",
  };
  s.variantBoostCooldown = nextVariantBoostCooldown(s);
}

export function buyVariantBoost(prev: GameState, target: VariantBoostTarget): GameState {
  if (!VARIANT_BOOST_TARGETS.includes(target)) return prev;
  const cost = shardCost(VARIANT_BOOST_COSTS[target]);
  if (prev.shards < cost) return prev;
  const s = structuredClone(prev);
  s.shards -= cost;
  if (s.variantBoost && s.variantBoost.target === target && s.variantBoost.left > 0) {
    s.variantBoost.left += VARIANT_BOOST_DURATION;
    s.variantBoost.duration = Math.max(s.variantBoost.duration, s.variantBoost.left);
    s.variantBoost.source = "shop";
  } else {
    s.variantBoost = {
      target,
      left: VARIANT_BOOST_DURATION,
      duration: VARIANT_BOOST_DURATION,
      source: "shop",
    };
  }
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({
    text: `${target === "prism" ? "◆ " : "★ "}${variantBoostName(target)} Surge active (${Math.round(s.variantBoost.left / 60)}m)!`,
    amount: cost,
    at: Date.now(),
    crit: true,
  });
  s.feedback = s.feedback.slice(-4);
  return s;
}
