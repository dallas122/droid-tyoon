import { addWeeklyEventPoints } from "./events";
import type {
  GameState,
  Rarity,
  StoredBot,
  Variant,
} from "../types";
import {
  ALL_BOTS,
  FUSION_ONLY,
  FUSION_RECIPES,
  GACHA_BOTS,
  ICONIC_BOTS,
  SHOP_ODDS,
  VARIANT_LABELS,
} from "../catalog";
import { EVENT_POINT_VALUES, getCurrentWeeklyEvent } from "../weeklyEvents";
import {
  CORRUPTED_VARIANT,
  STORAGE_MAX,
  bumpStat,
  ensureMeta,
  noteHighestVariant,
  noteSpend,
  ownsIconic,
  rand,
  shardCost,
  storageFull,
} from "./helpers";
import {
  INACTIVE_PRISM_SPAWN_CHANCE,
  PRISM_BOOST_SPAWN_CHANCE,
  PRISM_PACK_AMOUNT,
  PRISM_PACK_SHARDS,
  VARIANT_BOOST_DIRECT_CHANCE,
} from "./variants";
import {
  OFFLINE_CAP_MAX,
  OFFLINE_CAP_STEP_SHARDS,
  autoTapDurationMs,
  beltPriceMult,
  buyOfflineEfficiency,
  creditPackAmount,
  hasIconicOverdrive,
  hasIconicPassive,
  inactivePrismOfferPrice,
  offerPriceFor,
} from "./economy";
import { bumpQuest, bumpWeeklyGoal } from "./progression";

export function addShopOffer(s: GameState, nowMs = Date.now()) {
  const tutorial = s.tutorialDone === false;
  let rarity: Rarity = "common";
  if (!tutorial) {
    const r = rand(s);
    let acc = 0;
    const odds = { ...SHOP_ODDS };
    const shopLv = Math.min(5, s.upgrades?.shop ?? 0);
    if (shopLv > 0) {
      odds.uncommon = 0.23 + shopLv * 0.006;
      odds.rare = 0.12 + shopLv * 0.004;
      odds.epic = 0.08 + shopLv * 0.004;
      odds.legendary = 0.01 + shopLv * 0.005;
      odds.common = Math.max(0.3, 1 - odds.uncommon - odds.rare - odds.epic - odds.legendary);
    }
    const hasSonata = hasIconicPassive(s, "SONATA-V5") || hasIconicOverdrive(s, "SONATA-V5");
    if (s.event?.kind === "shop") {
      odds.rare *= 1.6;
      odds.epic *= 1.8;
      odds.legendary *= 2.2;
    }
    if (hasSonata) {
      odds.rare *= 1.35;
      odds.epic *= 1.5;
      odds.legendary *= 1.75;
    }
    if (s.event?.kind === "shop" || hasSonata) {
      // Boosting without renormalizing pushed the cumulative odds past 1, so
      // legendary could never be rolled and epic got squeezed. Rescale to 1.
      const sum = odds.common + odds.uncommon + odds.rare + odds.epic + odds.legendary;
      if (sum > 0) {
        odds.common /= sum;
        odds.uncommon /= sum;
        odds.rare /= sum;
        odds.epic /= sum;
        odds.legendary /= sum;
      }
    }
    for (const [rar, o] of Object.entries(odds) as [Rarity, number][]) {
      acc += o;
      if (r <= acc) { rarity = rar; break; }
    }
  }
  const pool = ALL_BOTS.filter((d) => d.rarity === rarity);
  if (!pool.length) return;
  let def = pool[Math.floor(rand(s) * pool.length)]!;
  let variant: Variant = 1;
  if (!tutorial) {
    const activeBoost = s.variantBoost && s.variantBoost.left > 0 ? s.variantBoost.target : null;
    const weeklyEv = getCurrentWeeklyEvent(nowMs);
    if (activeBoost && activeBoost !== "prism" && rand(s) < VARIANT_BOOST_DIRECT_CHANCE) {
      variant = activeBoost;
    } else if (weeklyEv.modifiers.beltVariantBoost && rand(s) < weeklyEv.modifiers.beltVariantChance) {
      variant = weeklyEv.modifiers.beltVariantBoost;
    } else {
      // Higher variants get more common as the shop is upgraded and rebirths add up.
      const lift = Math.min(0.12, Math.min(5, s.upgrades?.shop ?? 0) * 0.012 + Math.min(10, s.rebirth ?? 0) * 0.008);
      const vr = rand(s);
      if (vr < 0.01 + lift * 0.04) variant = 7;
      else if (vr < 0.03 + lift * 0.1) variant = 6;
      else if (vr < 0.06 + lift * 0.18) variant = 5;
      else if (vr < 0.11 + lift * 0.3) variant = 4;
      else if (vr < 0.19 + lift * 0.45) variant = 3;
      else if (vr < 0.35 + lift * 0.6) variant = 2;
    }
  }
  // Rebirth help: sometimes stock a bot the next rebirth still needs (and the
  // player does not own yet), at the variant it needs, so the hunt stays realistic.
  let forcedVariant = 0;
  if (!tutorial && s.rebirthNeed?.length) {
    const missing = s.rebirthNeed.filter((n) => {
      const need = typeof n === "string" ? { name: n, variant: 1 } : n;
      const minV = need.variant ?? 1;
      return !s.bots.some((d) => d.name === need.name && d.variant >= minV)
        && !s.storage.some((d) => d.name === need.name && d.variant >= minV)
        && !s.builds.some((b) => b.name === need.name && b.variant >= minV)
        && !s.shop.offers.some((o) => o.name === need.name && o.variant >= minV);
    });
    // v1.0.65: rebirth-needed bots appear on the belt 1% of the time (flat).
    const chance = REBIRTH_BOT_SPAWN_CHANCE;
    if (missing.length && rand(s) < chance) {
      const pick = missing[Math.floor(rand(s) * missing.length)]!;
      const need = typeof pick === "string" ? { name: pick, variant: 1 } : pick;
      const wanted = ALL_BOTS.find((d) => d.name === need.name);
      if (wanted) {
        def = wanted;
        forcedVariant = Math.max(1, need.variant ?? 1);
      }
    }
  }
  if (forcedVariant) variant = Math.max(variant, Math.min(7, forcedVariant)) as Variant;
  let prismInactive = false;
  const prismChance = s.variantBoost && s.variantBoost.left > 0 && s.variantBoost.target === "prism"
    ? PRISM_BOOST_SPAWN_CHANCE
    : INACTIVE_PRISM_SPAWN_CHANCE;
  if (!tutorial && !forcedVariant && rand(s) < prismChance) {
    prismInactive = true;
    variant = 1;
  }
  const beltCorruptChance = getCurrentWeeklyEvent(nowMs).modifiers.corruptedBeltChance;
  if (!tutorial && !forcedVariant && !prismInactive && beltCorruptChance > 0 && rand(s) < beltCorruptChance) {
    variant = CORRUPTED_VARIANT;
  }
  // Price by the bot actually stocked (a rebirth-help bot can differ from the rolled rarity).
  const priced = prismInactive
    ? inactivePrismOfferPrice(def)
    : offerPriceFor(def, variant, tutorial);
  s.shop.offers.push({
    id: `o${s.serial++}`,
    type: def.type,
    variant,
    rarity: def.rarity,
    price: Math.floor(priced * beltPriceMult(s)),
    name: def.name,
    seq: s.serial,
    ...(prismInactive ? { prismInactive: true } : {}),
  });
  const added = s.shop.offers[s.shop.offers.length - 1];
  const matches = (o: { name?: string; variant?: number } | undefined) =>
    !!o && s.rebirthNeed.some((n) => {
      const need = typeof n === "string" ? { name: n, variant: 1 } : n;
      return need.name === o.name && (o.variant ?? 1) >= (need.variant ?? 1);
    });
  if (matches(added) && s.rebirthAlerts) {
    s.rebirthPing = `${added!.name} ${VARIANT_LABELS[added!.variant] ?? ""}|${Date.now()}|${s.serial}`;
  }
}

export function fillShop(s: GameState, keep = 8) {
  if (s.tutorialDone === false) {
    s.shop.offers = s.shop.offers.filter((o) => o.rarity === "common" && o.price <= 100);
  }
  while (s.shop.offers.length < keep) addShopOffer(s);
  while (s.shop.offers.length > keep) s.shop.offers.pop();
  const hit = s.shop.offers.find((o) => s.rebirthNeed.some((n) => {
    const need = typeof n === "string" ? { name: n, variant: 1 } : n;
    return need.name === o.name && (o.variant ?? 1) >= (need.variant ?? 1);
  }));
  if (hit && s.rebirthAlerts) s.rebirthPing = `${hit.name} ${VARIANT_LABELS[hit.variant] ?? ""}|${Date.now()}`.trim();
}

export const GACHA_COST = 750_000;
export const GACHA_FIVE = 3_300_000;
export const BELT_COST = 180_000;
export const BELT_FIVE = 780_000;
export const ICONIC_PULL_COST = 180;
/** v1.0.65: chance a belt offer is swapped for a bot the next rebirth still needs. */
export const REBIRTH_BOT_SPAWN_CHANCE = 0.01;
/** Credits needed for Core Reforging (also requires rebirth 9). */
export const CORE_REFORGING_CREDITS = 300_000;

export function beltPullCost(variant: Variant, count: 1 | 5) {
  const base = count === 5 ? BELT_FIVE : BELT_COST;
  const scale: Record<number, number> = { 1: 1, 2: 4, 3: 10, 4: 22, 5: 50, 6: 110, 7: 250, 8: 600, 9: 1500, 10: 3600 };
  return Math.floor(base * (scale[variant] ?? 1));
}

export function gachaPull(prev: GameState, count: 1 | 5, nowMs = Date.now()): { state: GameState; pulls: StoredBot[] } {
  const cost = count === 5 ? GACHA_FIVE : GACHA_COST;
  if (prev.credits < cost) return { state: prev, pulls: [] };
  if (prev.storage.length + count > STORAGE_MAX) {
    const s = structuredClone(prev);
    s.feedback.push({ text: "Storage full. Build or scrap first.", amount: 0, at: Date.now() });
    return { state: s, pulls: [] };
  }
  const s = structuredClone(prev);
  s.credits -= cost;
  noteSpend(s, cost);
  const pulls: StoredBot[] = [];
  const odds: [Rarity, number][] = [
    ["legendary", 0.005],
    ["epic", 0.055],
    ["rare", 0.13],
    ["uncommon", 0.26],
    ["common", 1],
  ];
  for (let i = 0; i < count; i++) {
    let rarity: Rarity = "common";
    const r = rand(s);
    let acc = 0;
    for (const [rar, o] of odds) {
      acc += o;
      if (r <= acc) { rarity = rar; break; }
    }
    const pool = GACHA_BOTS.filter((d) => d.rarity === rarity);
    if (!pool.length) continue;
    const def = pool[Math.floor(rand(s) * pool.length)]!;
    const vr = rand(s);
    let variant: Variant = 1;
    if (vr < 0.01) variant = 7;
    else if (vr < 0.03) variant = 6;
    else if (vr < 0.06) variant = 5;
    else if (vr < 0.11) variant = 4;
    else if (vr < 0.19) variant = 3;
    else if (vr < 0.35) variant = 2;
    let prismInactive = false;
    const prismChance = s.variantBoost && s.variantBoost.left > 0 && s.variantBoost.target === "prism"
      ? PRISM_BOOST_SPAWN_CHANCE
      : INACTIVE_PRISM_SPAWN_CHANCE;
    if (rand(s) < prismChance) {
      prismInactive = true;
      variant = 1;
    }
    const corruptPullChance = getCurrentWeeklyEvent(nowMs).modifiers.corruptedPullChance;
    if (!prismInactive && corruptPullChance > 0 && rand(s) < corruptPullChance) {
      variant = CORRUPTED_VARIANT;
    }
    const item: StoredBot = {
      id: `g${s.serial++}`,
      type: def.type,
      variant,
      rarity: def.rarity,
      price: 0,
      name: def.name,
      boughtAt: Date.now(),
      ...(prismInactive ? { prismInactive: true } : {}),
    };
    s.storage.push(item);
    pulls.push(item);
  }
  bumpStat(s, "pulls", pulls.length);
  const evBonus = getCurrentWeeklyEvent(nowMs).modifiers.pullShardBonus * pulls.length;
  if (evBonus > 0) {
    s.shards = (s.shards ?? 0) + evBonus;
    bumpStat(s, "totalShardsEarned", evBonus);
  }
  if (pulls.length > 0) {
    bumpQuest(s, "pull", pulls.length);
    bumpWeeklyGoal(s, "pull", pulls.length);
    addWeeklyEventPoints(s, pulls.length * EVENT_POINT_VALUES.pull, nowMs);
  }
  return { state: s, pulls };
}

export function beltPull(prev: GameState, count: 1 | 5, variant: Variant = 1): { state: GameState; pulls: StoredBot[] } {
  if (variant < 1 || variant > 7) return { state: prev, pulls: [] };
  const cost = beltPullCost(variant, count);
  if (prev.credits < cost) return { state: prev, pulls: [] };
  if (prev.storage.length + count > STORAGE_MAX) {
    const s = structuredClone(prev);
    s.feedback.push({ text: "Storage full. Build or scrap first.", amount: 0, at: Date.now() });
    return { state: s, pulls: [] };
  }
  const s = structuredClone(prev);
  s.credits -= cost;
  noteSpend(s, cost);
  const pulls: StoredBot[] = [];
  const odds: [Rarity, number][] = [
    ["legendary", 0.01],
    ["epic", 0.08],
    ["rare", 0.12],
    ["uncommon", 0.23],
    ["common", 1],
  ];
  for (let i = 0; i < count; i++) {
    let rarity: Rarity = "common";
    const r = rand(s);
    let acc = 0;
    for (const [rar, o] of odds) {
      acc += o;
      if (r <= acc) { rarity = rar; break; }
    }
    const pool = ALL_BOTS.filter((d) => d.rarity === rarity && !d.gachaOnly && !d.fusionOnly && !d.iconic);
    if (!pool.length) continue;
    const def = pool[Math.floor(rand(s) * pool.length)]!;
    const item: StoredBot = {
      id: `b${s.serial++}`,
      type: def.type,
      variant,
      rarity: def.rarity,
      price: 0,
      name: def.name,
      boughtAt: Date.now(),
    };
    s.storage.push(item);
    pulls.push(item);
  }
  bumpStat(s, "pulls", pulls.length);
  return { state: s, pulls };
}

export function iconicPull(prev: GameState): { state: GameState; pulls: StoredBot[] } {
  const s = structuredClone(prev);
  // Only Iconics the player does not already hold (floor, storage, or building) can be pulled.
  const pool = ICONIC_BOTS.filter((d) => !ownsIconic(s, d.name));
  if (!pool.length) {
    if (!Array.isArray(s.feedback)) s.feedback = [];
    s.feedback.push({ text: "All Iconics owned.", amount: 0, at: Date.now() });
    return { state: s, pulls: [] };
  }
  if (s.shards < ICONIC_PULL_COST) return { state: prev, pulls: [] };
  if (storageFull(s)) return { state: s, pulls: [] };
  s.shards -= ICONIC_PULL_COST;
  const def = pool[Math.floor(rand(s) * pool.length)]!;
  const item: StoredBot = {
    id: `ic${s.serial++}`,
    type: def.type,
    variant: 1,
    rarity: "iconic",
    price: ICONIC_PULL_COST,
    name: def.name,
    iconic: true,
    boost: def.boost,
    boughtAt: Date.now(),
  };
  s.storage.push(item);
  ensureMeta(s);
  if (item.name && !s.ownedIconics!.includes(item.name)) s.ownedIconics!.push(item.name);
  bumpStat(s, "pulls", 1);
  return { state: s, pulls: [item] };
}

export function buyIconic(prev: GameState, name: string): GameState {
  const s = structuredClone(prev);
  const def = ICONIC_BOTS.find((d) => d.name === name);
  if (!def) return prev;
  if (ownsIconic(s, name)) return prev;
  if (storageFull(s)) return s;
  const cost = def.shardPrice ?? 200;
  if (s.shards < shardCost(cost)) return prev;
  s.shards -= shardCost(cost);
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
  ensureMeta(s);
  if (!s.ownedIconics!.includes(def.name)) s.ownedIconics!.push(def.name);
  return s;
}

export function buyOffer(prev: GameState, offerId: string, snapshot?: StoredBot): GameState {
  const s = structuredClone(prev);
  const live = s.shop.offers.find((o) => o.id === offerId);
  // The snapshot lets a purchase finish if the belt scrolled the offer off
  // between render and click. It must not be used when the offer was already
  // bought: a second click (double tap) then found no live offer, fell back to
  // the snapshot, and put the same bot into storage again.
  if (!live && snapshot && (s.storage.some((x) => x.id === offerId) || (s.boughtOffers ?? []).includes(offerId))) return prev;
  const offer = live ?? snapshot;
  if (!offer) return prev;
  if (storageFull(s)) return s;
  if (s.credits < offer.price) return prev;
  s.credits -= offer.price;
  noteSpend(s, offer.price);
  bumpStat(s, "botsBought");
  noteHighestVariant(s, offer.variant);
  const boughtId = offer.id || `b${s.serial++}`;
  s.storage.push({ ...offer, id: boughtId, boughtAt: Date.now() });
  s.boughtOffers = [...(s.boughtOffers ?? []), boughtId].slice(-60);
  const idx = s.shop.offers.findIndex((o) => o.id === offerId);
  if (idx >= 0) s.shop.offers.splice(idx, 1);
  addShopOffer(s);
  bumpQuest(s, "buy");
  s.feedback.push({ text: `Bought ${offer.name}`, amount: offer.price, at: Date.now() });
  return s;
}

/** Credit cost of the next Tap Level when the current level is `level`. */
export function tapLevelCost(level: number) {
  return Math.floor(80 * Math.pow(1.55, Math.max(0, level)));
}

/** Exact cumulative credit cost of buying `count` Tap Levels starting from `level`. */
export function tapLevelBulkCost(level: number, count: number) {
  let total = 0;
  for (let i = 0; i < Math.max(0, Math.floor(count)); i++) total += tapLevelCost(level + i);
  return total;
}

/** How many Tap Levels `credits` can buy starting from `level`. */
export function tapLevelMaxCount(credits: number, level: number) {
  let n = 0;
  let spent = 0;
  while (n < 10_000) {
    const c = tapLevelCost(level + n);
    if (spent + c > credits) break;
    spent += c;
    n++;
  }
  return n;
}

/** Buy `count` Tap Levels at once (paid in credits). Nothing is bought if the full cost is not affordable. */
export function buyTapLevel(prev: GameState, count = 1): GameState {
  const n = Math.max(0, Math.floor(count));
  if (n <= 0) return prev;
  const cost = tapLevelBulkCost(prev.tapLevel ?? 0, n);
  if (prev.credits < cost) return prev;
  const s = structuredClone(prev);
  s.credits -= cost;
  noteSpend(s, cost);
  s.tapLevel = (s.tapLevel ?? 0) + n;
  return s;
}

export function buyFusionSlots(prev: GameState): GameState {
  const s = structuredClone(prev);
  const slots = s.upgrades.fusionSlots ?? 1;
  if (slots >= 3) return prev;
  const cost = slots === 1 ? 300 : 500;
  if (s.shards < cost) return prev;
  s.shards -= cost;
  s.upgrades.fusionSlots = slots + 1;
  return s;
}

export const RECIPE_ORDER = ["common", "uncommon", "rare", "epic", "legendary"] as const;

export function nextRecipeOffer(s: GameState) {
  const owned = new Set(s.unlockedRecipes ?? []);
  for (const rarity of RECIPE_ORDER) {
    const next = FUSION_RECIPES.find((r) => !owned.has(r.result) && (FUSION_ONLY.find((d) => d.name === r.result)?.rarity === rarity));
    if (next) {
      const cost = 25;
      return { ...next, rarity, cost };
    }
  }
  return null;
}

export function buyRecipe(prev: GameState): GameState {
  const s = structuredClone(prev);
  const offer = nextRecipeOffer(s);
  if (!offer || s.shards < offer.cost) return prev;
  s.shards -= offer.cost;
  s.unlockedRecipes = [...(s.unlockedRecipes ?? []), offer.result];
  return s;
}

export function buyUpgrade(prev: GameState, kind: "tap" | "money" | "shop" | "slots"): GameState {
  const s = structuredClone(prev);
  const level = s.upgrades[kind] ?? 0;
  if (kind === "slots" && level >= 3) return prev;
  if (kind === "shop" && level >= 5) return prev;
  const cost = kind === "money"
    ? Math.floor(50 * Math.pow(1.25, level))
    : kind === "shop"
      ? Math.floor(75 * Math.pow(1.55, level))
      : 12 + level * 12;
  if (s.shards < cost) return prev;
  s.shards -= cost;
  s.upgrades[kind] = level + 1;
  return s;
}

export function buyMultiTap(prev: GameState): GameState {
  const s = structuredClone(prev);
  if (s.multiTap) return prev;
  if (s.shards < 100) return prev;
  s.shards -= 100;
  s.multiTap = true;
  return s;
}

export function buyAutoTap(prev: GameState): GameState {
  const s = structuredClone(prev);
  const now = Date.now();
  if ((s.autoTapUntil ?? 0) > now) return prev;
  if ((s.autoTapReady ?? 0) > now) return prev;
  if (s.shards < 60) return prev;
  s.shards -= 60;
  s.autoTapUntil = now + autoTapDurationMs(s);
  s.autoTapReady = now + 60 * 60 * 1000;
  return s;
}

export function buyRebirthAlerts(prev: GameState): GameState {
  const s = structuredClone(prev);
  s.rebirthAlerts = true;
  return s;
}

/** Seconds of belt travel per offer (72px at 16px/s). */
export const SHOP_OFFER_SECONDS = 4.5;

/**
 * Reopening the app: the saved rebirth ping belongs to the previous session, so
 * drop it (the banner must not replay it), and move the belt forward by the
 * time spent away so the shop is not frozen on the same rotation.
 */
export function refreshShopAfterAway(prev: GameState, awaySeconds: number): GameState {
  const s = structuredClone(prev);
  delete s.rebirthPing;
  const keep = Math.max(8, s.shop?.offers?.length ?? 8);
  const steps = Math.min(keep, Math.floor(Math.max(0, awaySeconds) / SHOP_OFFER_SECONDS));
  for (let i = 0; i < steps; i++) {
    if (!s.shop.offers.length) break;
    s.shop.offers.shift();
    addShopOffer(s);
    while (s.shop.offers.length < keep) addShopOffer(s);
  }
  delete s.rebirthPing;
  return s;
}

export const INSTANT_FINISH_SHARDS = 200;

export function buyShardPack(prev: GameState, kind: "credits_s" | "credits_m" | "credits_l" | "instant" | "offline" | "offline_eff" | "prisms"): GameState {
  const s = structuredClone(prev);
  if (kind === "credits_s") {
    if (s.shards < 15) return prev;
    s.shards -= 15;
    s.credits += creditPackAmount("credits_s", s.rebirth);
  } else if (kind === "credits_m") {
    if (s.shards < 50) return prev;
    s.shards -= 50;
    s.credits += creditPackAmount("credits_m", s.rebirth);
  } else if (kind === "credits_l") {
    if (s.shards < 300) return prev;
    s.shards -= 300;
    s.credits += creditPackAmount("credits_l", s.rebirth);
  } else if (kind === "instant") {
    if (s.builds.length === 0 && s.fusionBuilds.length === 0) return prev;
    if (s.shards < INSTANT_FINISH_SHARDS) return prev;
    s.shards -= INSTANT_FINISH_SHARDS;
    for (const b of s.builds) b.left = 0;
    for (const b of s.fusionBuilds) b.left = 0;
  } else if (kind === "offline") {
    const curCap = s.offlineCap ?? 21600;
    if (curCap >= OFFLINE_CAP_MAX) return prev;
    if (s.shards < shardCost(OFFLINE_CAP_STEP_SHARDS)) return prev;
    s.shards -= shardCost(OFFLINE_CAP_STEP_SHARDS);
    s.offlineCap = Math.min(OFFLINE_CAP_MAX, curCap + 3600);
  } else if (kind === "offline_eff") {
    return buyOfflineEfficiency(prev);
  } else if (kind === "prisms") {
    if (s.shards < shardCost(PRISM_PACK_SHARDS)) return prev;
    s.shards -= shardCost(PRISM_PACK_SHARDS);
    s.prisms = (s.prisms ?? 0) + PRISM_PACK_AMOUNT;
    bumpStat(s, "totalPrismsEarned", PRISM_PACK_AMOUNT);
  } else {
    return prev;
  }
  return s;
}

export function buyCritLevel(prev: GameState): GameState {
  const s = structuredClone(prev);
  const level = s.critLevel ?? 0;
  const cost = Math.floor(25 * Math.pow(1.45, level));
  if (level >= 20) return prev;
  // v1.7.4: never let a purchase (or a double-tap) drive shards negative.
  if (!((s.shards ?? 0) >= cost)) return prev;
  s.shards -= cost;
  s.critLevel = level + 1;
  return s;
}

export function buyCritMultLevel(prev: GameState): GameState {
  const s = structuredClone(prev);
  const level = s.critMultLevel ?? 0;
  const cost = Math.floor(45 * Math.pow(1.65, level));
  if (level >= 10) return prev;
  // v1.7.4: never let a purchase (or a double-tap) drive shards negative.
  if (!((s.shards ?? 0) >= cost)) return prev;
  s.shards -= cost;
  s.critMultLevel = level + 1;
  return s;
}

export function completeTutorial(prev: GameState): GameState {
  const s = structuredClone(prev);
  s.tutorialDone = true;
  s.seenIntro = true;
  return s;
}

export function rotateShop(prev: GameState, keep = 9, nowMs = Date.now()): GameState {
  const s = structuredClone(prev);
  if (!s.shop.offers.length) return prev;
  s.shop.offers.shift();
  addShopOffer(s, nowMs);
  while (s.shop.offers.length < keep) addShopOffer(s, nowMs);
  return s;
}

export function markPatchNotesSeen(prev: GameState, version: string): GameState {
  return { ...prev, lastSeenVersion: version };
}
