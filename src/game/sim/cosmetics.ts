import type { GameState } from "../types";
import { ICONIC_BOTS } from "../catalog";
import {
  PULLABLE_COSMETICS,
  findCosmetic,
  normalizeUnlockedCosmetics,
  type CosmeticDef,
} from "../cosmetics";
import {
  bumpStat,
  ensureMeta,
  isBotOnExpedition,
  normalizeCosmetics,
  noteSpend,
  ownsIconic,
  pushFeedback,
  rand,
  shardCost,
  storageFull,
} from "./helpers";

export const COSMETIC_PULL_COST = 30;
export const COSMETIC_PULL_ODDS = { rare: 0.60, epic: 0.28, legendary: 0.12 } as const;

export function equipCosmetic(prev: GameState, cosmeticId: string): GameState {
  const def = findCosmetic(cosmeticId);
  if (!def) return prev;
  const unlocked = normalizeUnlockedCosmetics(prev.unlockedCosmetics);
  if (!unlocked.includes(def.id)) return prev;
  const s = structuredClone(prev);
  normalizeCosmetics(s);
  s.equippedCosmetics![def.slot] = def.id;
  return s;
}

export function cosmeticPull(prev: GameState): { state: GameState; item: CosmeticDef | null } {
  const unlocked = normalizeUnlockedCosmetics(prev.unlockedCosmetics);
  const unowned = PULLABLE_COSMETICS.filter((c) => !unlocked.includes(c.id));
  if (unowned.length === 0) return { state: prev, item: null };
  const cost = shardCost(COSMETIC_PULL_COST);
  if ((prev.shards ?? 0) < cost) return { state: prev, item: null };

  const s = structuredClone(prev);
  ensureMeta(s);
  s.shards -= cost;

  const r = rand(s);
  const rolledRarity: "rare" | "epic" | "legendary" =
    r < COSMETIC_PULL_ODDS.rare
      ? "rare"
      : r < COSMETIC_PULL_ODDS.rare + COSMETIC_PULL_ODDS.epic
        ? "epic"
        : "legendary";

  const rarityPool = unowned.filter((c) => c.rarity === rolledRarity);
  const pool = rarityPool.length > 0 ? rarityPool : unowned;
  const item = pool[Math.floor(rand(s) * pool.length)]!;

  s.unlockedCosmetics = [...new Set([...(s.unlockedCosmetics ?? []), item.id])];
  s.lastCosmeticPull = { id: item.id, at: Date.now() };
  bumpStat(s, "pulls", 1);
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `✦ Unlocked ${item.name} (${item.rarity})!`, amount: 0, at: Date.now() });
  return { state: s, item };
}

export const COMPANION_SLOT_2_COST = 250;
export const FUSION_INSURANCE_COST = 40;
export const REBIRTH_SKIP_COST = 60;
export const MUTATION_UPGRADE_COST = 150;

export function buyCompanionSlot2(prev: GameState): GameState {
  if (prev.companionSlot2) return prev;
  if ((prev.shards ?? 0) < COMPANION_SLOT_2_COST) return prev;
  const s = structuredClone(prev);
  s.shards -= COMPANION_SLOT_2_COST;
  s.companionSlot2 = true;
  if (s.companion2 === undefined) s.companion2 = null;
  pushFeedback(s, "2nd Companion Slot unlocked");
  return s;
}

/** Consumable: +1 Fusion Insurance charge. */
export function buyFusionInsurance(prev: GameState): GameState {
  if ((prev.shards ?? 0) < FUSION_INSURANCE_COST) return prev;
  const s = structuredClone(prev);
  s.shards -= FUSION_INSURANCE_COST;
  s.fusionInsurance = Math.max(0, Math.floor(s.fusionInsurance ?? 0)) + 1;
  pushFeedback(s, "Fusion Insurance +1 · " + s.fusionInsurance + " owned");
  return s;
}

export function fusionInsuranceCount(s: GameState): number {
  const n = Math.floor(s.fusionInsurance ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Which requirement index the skip covers right now, or -1 if no skip is active. */
export function rebirthSkipCoverage(s: GameState): number {
  if (!s.rebirthSkip) return -1;
  const need = s.rebirthNeed ?? [];
  const idx = s.rebirthSkipIndex;
  if (typeof idx === "number" && Number.isInteger(idx) && idx >= 0 && idx < need.length) return idx;
  return need.findIndex((n) => !s.bots.some((d) => d.name === n.name && d.variant >= n.variant));
}

/** Buy a Rebirth Bot Skip for the current rebirth (max 1 per rebirth). Optionally choose the requirement index. */
export function buyRebirthSkip(prev: GameState, index: number | null = null): GameState {
  if (prev.rebirthSkip) return prev;
  if ((prev.shards ?? 0) < REBIRTH_SKIP_COST) return prev;
  const need = prev.rebirthNeed ?? [];
  if (index !== null && (!Number.isInteger(index) || index < 0 || index >= need.length)) return prev;
  const s = structuredClone(prev);
  s.shards -= REBIRTH_SKIP_COST;
  s.rebirthSkip = true;
  s.rebirthSkipIndex = index;
  pushFeedback(s, "Rebirth Bot Skip ready · covers 1 required bot");
  return s;
}

/** Choose (or change) which required bot the active skip covers. */
export function setRebirthSkipIndex(prev: GameState, index: number | null): GameState {
  if (!prev.rebirthSkip) return prev;
  const need = prev.rebirthNeed ?? [];
  if (index !== null && (!Number.isInteger(index) || index < 0 || index >= need.length)) return prev;
  const s = structuredClone(prev);
  s.rebirthSkipIndex = index;
  return s;
}

/** Why a bot cannot receive the Mutation upgrade, or null if it can. */
export function mutationUpgradeBlocker(s: GameState, botId: string): string | null {
  const d = (s.bots ?? []).find((x) => x.id === botId);
  if (!d) return "Bot not found";
  if (d.mutated) return "Already Shiny";
  if (d.iconic || d.rarity === "iconic") return "Iconic bots can't be mutated";
  if (d.prismInactive) return "Awaken this Inactive Prism first";
  if (isBotOnExpedition(s, botId)) return "Away on an expedition";
  return null;
}

/** Apply the Shiny mutation (×2 base income) to one owned floor bot. */
export function buyMutationUpgrade(prev: GameState, botId: string): GameState {
  if ((prev.shards ?? 0) < MUTATION_UPGRADE_COST) return prev;
  if (mutationUpgradeBlocker(prev, botId)) return prev;
  const s = structuredClone(prev);
  const d = s.bots.find((x) => x.id === botId)!;
  s.shards -= MUTATION_UPGRADE_COST;
  d.mutated = true;
  pushFeedback(s, "✦ MUTATED! " + d.name + " is now Shiny (×2 income)");
  return s;
}

export function buyBackIconic(prev: GameState, name: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  if (!s.ownedIconics!.includes(name)) return prev;
  if (ownsIconic(s, name)) return prev;
  if (storageFull(s)) return prev;
  const def = ICONIC_BOTS.find((d) => d.name === name);
  if (!def) return prev;
  const cost = Math.floor((def.price || 200000) * 4);
  if (s.credits < cost) return prev;
  s.credits -= cost;
  noteSpend(s, cost);
  bumpStat(s, "botsBought");
  s.storage.push({
    id: `ic${s.serial++}`,
    type: def.type,
    variant: 1,
    rarity: "iconic",
    price: cost,
    name: def.name,
    iconic: true,
    boost: def.boost,
    boughtAt: Date.now(),
  });
  return s;
}
