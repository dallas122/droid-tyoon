import { addWeeklyEventPoints } from "./events";
import type {
  Bot,
  GameState,
  Rarity,
  TypeId,
  Variant,
} from "../types";
import {
  ALL_BOTS,
  findBotDef,
  findByName,
  findRecipe,
  nextRarity,
  rarityBuildTime,
  variantIncome,
  variantMult,
} from "../catalog";
import { EVENT_POINT_VALUES } from "../weeklyEvents";
import {
  ensureMeta,
  isPrismVariant,
  noteSpend,
  pushFeedback,
  rand,
  typeOwned,
} from "./helpers";
import { prismRerollCount } from "./variants";
import { clearCompanionRef, effectiveFusionSlots } from "./economy";
import { bumpQuest, bumpWeeklyGoal, checkAchievements } from "./progression";
import { fusionInsuranceCount } from "./cosmetics";

export function fusionPriceOf(d: { name: string; type: TypeId; variant: Variant; rarity?: string }) {
  const named = findByName(d.name);
  const rarity = d.rarity || named?.rarity || "common";
  const floors: Record<string, number> = { common: 800, uncommon: 6_000, rare: 50_000, epic: 400_000, legendary: 4_000_000, iconic: 2_000_000 };
  const listed = named?.price ?? 0;
  const base = Math.max(listed, floors[rarity] ?? 800);
  return Math.floor(base * variantMult(d.variant));
}

export function fuseBots(prev: GameState, ids: [string, string, string], insure = false): GameState {
  const s = structuredClone(prev);
  // v1.6.0: Fusion Insurance. Only applies when requested and a charge is held; all normal requirements still apply.
  const insured = insure && fusionInsuranceCount(prev) >= 1;
  const bots = ids.map((id) => s.bots.find((d) => d.id === id)).filter(Boolean) as Bot[];
  if (bots.length !== 3) return prev;
  if (new Set(ids).size !== 3) return prev;
  if (bots.some((d) => d.duty !== "floor")) return prev;
  const maxF = effectiveFusionSlots(s);
  if (s.fusionBuilds.length >= maxF) return prev;

  const names = bots.map((d) => d.name);
  const recipeResult = findRecipe(names);
  const cost = bots.reduce((sum, d) => sum + fusionPriceOf(d), 0);

  let resultName = "";
  let resultType: TypeId = "vanguard";
  let resultVariant: Variant = 1;
  let resultRarity: Rarity = "common";
  let resultOutput = 5;

  // 1. Recipe fusion
  if (recipeResult) {
    const def = findByName(recipeResult);
    if (!def) return prev;
    const shared = new Set(bots.map((d) => d.variant)).size === 1;
    resultName = def.name;
    resultType = def.type;
    resultVariant = shared ? bots[0].variant : def.variant;
    resultRarity = def.rarity;
    resultOutput = Math.round(def.output * variantIncome(resultVariant) * 10) / 10;
    if (!(s.unlockedRecipes ?? []).includes(recipeResult)) {
      s.unlockedRecipes = [...(s.unlockedRecipes ?? []), recipeResult];
    }
  }
  // 2. Same name + same variant → next variant of that bot
  else if (new Set(names).size === 1 && new Set(bots.map((d) => d.variant)).size === 1) {
    const base = bots[0];
    if (base.prismInactive || base.variant >= 7) return prev;
    const nextV = (base.variant + 1) as Variant;
    const def = findBotDef(base.type, nextV) ?? findByName(base.name);
    resultName = base.name;
    resultType = base.type;
    resultVariant = nextV;
    resultRarity = base.rarity || findByName(base.name)?.rarity || "common";
    resultOutput = def?.output ?? Math.floor((findByName(base.name)?.output ?? 5) * variantIncome(nextV));
  }
  // 3. Same rarity → random next rarity
  else {
    const rarities = bots.map((d) => d.rarity || findByName(d.name)?.rarity || "common");
    if (new Set(rarities).size !== 1) return prev;
    const next = nextRarity(rarities[0]);
    if (!next) return prev;
    const pool = ALL_BOTS.filter((d) => d.rarity === next && !d.fusionOnly);
    if (!pool.length) return prev;
    const def = pool[Math.floor(rand(s) * pool.length)]!;
    const sharedVariant = new Set(bots.map((d) => d.variant)).size === 1;
    resultName = def.name;
    resultType = def.type;
    resultVariant = sharedVariant ? bots[0].variant : 1;
    resultRarity = next;
    resultOutput = def.output;
  }

  if (s.credits < cost) {
    s.feedback.push({ text: `Need ${cost.toLocaleString()} credits to fuse`, amount: cost, at: Date.now() });
    return s;
  }
  if (typeOwned(s, resultType) >= 20) {
    s.feedback.push({ text: `${resultType} is full. Sell one first.`, amount: 0, at: Date.now() });
    return s;
  }
  s.credits -= cost;
  noteSpend(s, cost);
  if (insured) {
    s.fusionInsurance = fusionInsuranceCount(s) - 1;
  } else {
    for (const id of ids) {
      s.bots = s.bots.filter((d) => d.id !== id);
      if (s.upgradePityById) delete s.upgradePityById[id];
    }
  }
  if (s.missionQueue) s.missionQueue = s.missionQueue.filter((q) => !ids.includes(q));
  // v1.6.0: insured fusions return the inputs, so companions among them stay companions.
  if (!insured) clearCompanionRef(s, ids);
  const total = rarityBuildTime(resultRarity, resultVariant, resultOutput) * 0.6;
  const fusionSpeed = 1 + (s.rebirth ?? 0) * 0.25;
  s.fusionBuilds.push({
    type: resultType,
    variant: resultVariant,
    rarity: resultRarity,
    name: resultName,
    left: total / fusionSpeed,
    total: total / fusionSpeed,
    ...(isPrismVariant(resultVariant) && Math.max(0, ...bots.map((d) => prismRerollCount(d))) > 0
      ? { prismRerolls: Math.max(0, ...bots.map((d) => prismRerollCount(d))) }
      : {}),
  });
  ensureMeta(s);
  s.stats!.fusions += 1;
  if (insured) pushFeedback(s, "Fusion Insurance used · input bots returned · " + s.fusionInsurance + " left");
  bumpQuest(s, "fuse");
  bumpWeeklyGoal(s, "fuse");
  addWeeklyEventPoints(s, EVENT_POINT_VALUES.fuse);
  checkAchievements(s);
  return s;
}
