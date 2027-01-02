import { VARIANT_BOOST_MAX_COOLDOWN, VARIANT_BOOST_MIN_COOLDOWN } from "./variants";
import type { GameState } from "../types";
import { ALL_BOTS, VARIANT_LABELS } from "../catalog";
import {
  DEFAULT_EQUIPPED_COSMETICS,
  STARTER_COSMETIC_IDS,
  normalizeEquippedCosmetics,
  normalizeUnlockedCosmetics,
} from "../cosmetics";
import { CURRENT_VERSION } from "../patchNotes";
import { defaultHandForgeState } from "../handForge";

import {
  defaultOnboardingState,
  defaultProfile,
  defaultStoryState,
  normalizeStoryAndOnboarding,
} from "../story";

import {
  CORE_REFORGING_MIN_REBIRTH,
  coreReforgingPreview,
  ensureMeta,
  rand,
} from "./helpers";
import { prismTierOf } from "./variants";
import { offlineEfficiencyLevelOf } from "./economy";
import { restoreAchievements } from "./progression";
import { fusionInsuranceCount, rebirthSkipCoverage } from "./cosmetics";
import { CORE_REFORGING_CREDITS, fillShop } from "./shop";
import { repairIds } from "./builds";

export function createGame(seed = Math.floor(Math.random() * 1e9) || 1, company = "Tavren Forge"): GameState {
  const s: GameState = {
    version: 5,
    company,
    seed,
    rng: seed,
    serial: 1,
    seenIntro: false,
    lastSeenVersion: CURRENT_VERSION,
    tutorialDone: false,
    credits: 120,
    shards: 0,
    chips: 0,
    prisms: 0,
    archive: 0,
    rebirth: 0,
    tick: 0,
    speed: 1,
    sound: true,
    bots: [],
    storage: [],
    shop: { offers: [], nextRefresh: 4, iconic: null, iconicUntil: 0 },
    builds: [],
    fusionBuilds: [],
    upgrades: { tap: 0, money: 0, shop: 0, slots: 1, fusionSlots: 1 },
    unlockedRecipes: [],
    tapLevel: 0,
    critLevel: 0,
    critMultLevel: 0,
    multiTap: false,
    autoTapUntil: 0,
    autoTapReady: 0,
    autoAcc: 0,
    seen: {},
    daily: { day: "", done: false, streak: 0, cycle: 0, nextAt: 0 },
    jobs: [],
    minigames: [],
    goals: [
      { id: "g1", text: "Own 3 bots", met: false },
      { id: "g2", text: "Reach 500 credits", met: false },
    ],
    offlineCap: 6 * 3600,
    offlineEfficiencyLevel: 0,
    comeBack: 0,
    offlineEarned: 0,
    offlineSummary: null,
    event: null,
    combo: 0,
    comboTimer: 0,
    overdriveTaps: 0,
    overdriveLeft: 0,
    prismTier: 0,
    prismRoll: null,
    milestones: [],
    challenge: { text: "", progress: 0, goal: 0, done: false },
    maxBots: 10,
    rebirthNeed: [],
    lastWall: Date.now(),
    lesson: 0,
    notifiedRebirth: false,
    notifiedIconic: false,
    feedback: [],
    eventCooldown: 600 + Math.floor(Math.random() * 300),
    variantBoost: null,
    variantBoostCooldown: VARIANT_BOOST_MIN_COOLDOWN + Math.floor(Math.random() * (VARIANT_BOOST_MAX_COOLDOWN - VARIANT_BOOST_MIN_COOLDOWN + 1)),
    unlockedCosmetics: [...STARTER_COSMETIC_IDS],
    equippedCosmetics: { ...DEFAULT_EQUIPPED_COSMETICS },
    lastCosmeticPull: null,
    profile: defaultProfile(),
    story: defaultStoryState(),
    onboarding: defaultOnboardingState(),
    handForge: defaultHandForgeState(),
    gachaPity: 0,
    upgradePity: 0,
    missionNotices: [],
    eventData: {
      corruption: { seen: [], claimedEntries: [], claimedMilestones: [], pulls: 0 },
      expedition: { active: null, completed: 0, discoveredBots: [], mutationsEarned: 0, lastResult: null },
    },
  };
  rollRebirthNeed(s);
  fillShop(s);
  return s;
}

export function rollRebirthNeed(s: GameState) {
  const order = ["common", "uncommon", "rare", "epic", "legendary"];
  const steps: { slots: { rarity: string; variant: number }[] }[] = [];
  for (let i = 0; i < order.length; i++) {
    const cur = order[i]!;
    const next = order[i + 1];
    for (let v = 1; v <= 3; v++) {
      steps.push({ slots: [
        { rarity: cur, variant: v },
        { rarity: cur, variant: v },
        { rarity: cur, variant: v },
      ]});
    }
    if (next) {
      steps.push({ slots: [
        { rarity: cur, variant: 4 },
        { rarity: cur, variant: 4 },
        { rarity: next, variant: 1 },
      ]});
      steps.push({ slots: [
        { rarity: cur, variant: 5 },
        { rarity: next, variant: 1 },
        { rarity: next, variant: 1 },
      ]});
    }
  }
  const climbStart = steps.length;
  const need: { name: string; variant: number }[] = [];
  if (s.rebirth >= 26) {
    for (let i = 0; i < 3; i++) {
      const pool = ALL_BOTS.filter((d) => !need.some((n) => n.name === d.name));
      if (!pool.length) break;
      const def = pool[Math.floor(rand(s) * pool.length)]!;
      need.push({ name: def.name, variant: 7 });
    }
    s.rebirthNeed = need;
    s.notifiedRebirth = false;
    return;
  }
  if (s.rebirth >= climbStart) {
    const variant = Math.min(7, 4 + (s.rebirth - climbStart));
    for (let i = 0; i < 3; i++) {
      const pool = ALL_BOTS.filter((d) => d.rarity === "legendary" && !need.some((n) => n.name === d.name));
      if (!pool.length) break;
      const def = pool[Math.floor(rand(s) * pool.length)]!;
      need.push({ name: def.name, variant });
    }
    s.rebirthNeed = need;
    s.notifiedRebirth = false;
    return;
  }
  const step = steps[s.rebirth]!;
  for (const slot of step.slots) {
    const pool = ALL_BOTS.filter((d) => d.rarity === slot.rarity && !need.some((n) => n.name === d.name));
    if (!pool.length) continue;
    const def = pool[Math.floor(rand(s) * pool.length)]!;
    need.push({ name: def.name, variant: slot.variant });
  }
  s.rebirthNeed = need;
  s.notifiedRebirth = false;
}

/**
 * v1.0.65: normal rebirth credit gate. Early loops (0..3) stay approachable, then scaling
 * steepens sharply past rebirth 3 (x5 per loop) so credits matter on every rebirth.
 */
export function rebirthCreditNeed(rebirth: number): number {
  const r = Math.max(0, Math.floor(rebirth || 0));
  if (r <= 3) return Math.floor(1100 * Math.pow(1.88, r));
  return Math.floor(10_000 * Math.pow(5, r - 3));
}

export function reforgeRequirements(s: GameState) {
  const first = s.rebirthNeed?.[0] as { name?: string; variant?: number } | string | undefined;
  if (!s.rebirthNeed || s.rebirthNeed.length === 0 || typeof first === "string" || !first?.name) {
    rollRebirthNeed(s);
  }
  const need = s.rebirthNeed;
  const ownedAt = (n: { name: string; variant: number }) => s.bots.some((d) => d.name === n.name && d.variant >= n.variant);
  const have = need.filter(ownedAt);
  // v1.6.0: a Rebirth Bot Skip waives exactly one required bot (never credits).
  const skipIndex = rebirthSkipCoverage(s);
  const satisfied = need.filter((n, idx) => ownedAt(n) || idx === skipIndex);
  const creditNeed = rebirthCreditNeed(s.rebirth);
  const met = satisfied.length === need.length && need.length > 0 && s.credits >= creditNeed;
  const text = need.map((n) => `${n.name} ${VARIANT_LABELS[n.variant] ?? "Default"}+`).join(", ");
  return { need, have, met, creditNeed, skipIndex, text: `Need: ${text} and ${creditNeed} credits` };
}

export function reforge(prev: GameState): GameState {
  const req = reforgeRequirements(prev);
  if (!req.met) return prev;
  const s = createGame(prev.seed, prev.company);
  // v1.6.0: the skip is consumed by this rebirth.
  s.rebirthSkip = false;
  s.rebirthSkipIndex = null;
  s.rebirth = prev.rebirth + 1;
  s.rng = (((prev.rng || prev.seed) ^ (s.rebirth * 9973) ^ (Date.now() & 0xffffffff)) >>> 0) || 1;
  rollRebirthNeed(s);
  s.maxBots = (prev.maxBots ?? 10) + 2;
  s.shards = prev.shards + 3;
  // v1.7.4: never take away a station slot the player already bought with shards.
  s.upgrades = { ...prev.upgrades, slots: Math.max(prev.upgrades?.slots ?? 1, s.rebirth >= 3 ? 3 : s.rebirth >= 1 ? 2 : 1) };
  s.seen = prev.seen ?? {};
  s.tapLevel = 0;
  s.critLevel = prev.critLevel ?? 0;
  s.critMultLevel = prev.critMultLevel ?? 0;
  s.unlockedRecipes = [...(prev.unlockedRecipes ?? [])];
  s.multiTap = prev.multiTap ?? false;
  s.autoTapUntil = (prev.autoTapUntil ?? 0) > Date.now() ? prev.autoTapUntil! : 0;
  s.autoTapReady = prev.autoTapReady ?? 0;
  s.seenIntro = true;
  s.tutorialDone = prev.tutorialDone !== false;
  s.rebirthAlerts = prev.rebirthAlerts ?? false;
  s.chips = prev.chips ?? 0;
  s.prisms = (prev.prisms ?? 0) + 3;
  s.bots = structuredClone(prev.bots).map((d) => ({ ...d, duty: "floor", jobId: null }));
  s.storage = structuredClone(prev.storage);
  s.daily = { ...prev.daily };
  if (prev.quests) {
    s.quests = {
      day: prev.quests.day,
      easy: { ...prev.quests.easy },
      medium: { ...prev.quests.medium },
      hard: { ...prev.quests.hard },
      bonusPaid: !!prev.quests.bonusPaid,
    };
  }
  if (typeof prev.offlineCap === "number" && Number.isFinite(prev.offlineCap) && prev.offlineCap > 0) {
    s.offlineCap = prev.offlineCap;
  }
  s.offlineEfficiencyLevel = offlineEfficiencyLevelOf(prev);
  if (prev.weeklyGoals) s.weeklyGoals = structuredClone(prev.weeklyGoals);
  if (prev.weeklyEvent) s.weeklyEvent = structuredClone(prev.weeklyEvent);
  if (prev.eventData) {
    s.eventData = structuredClone(prev.eventData);
    if (s.eventData.expedition) s.eventData.expedition.active = null;
    if (s.eventData.arena) s.eventData.arena.activeBattle = null;
  }
  ensureMeta(s);
  s.stats = structuredClone(prev.stats ?? s.stats);
  s.stats!.rebirths = (s.stats!.rebirths ?? 0) + 1;
  ensureMeta(s);
  s.stats!.totalShardsEarned = (s.stats!.totalShardsEarned ?? 0) + 3;
  s.stats!.totalPrismsEarned = (s.stats!.totalPrismsEarned ?? 0) + 3;
  s.achievements = [...new Set([...(prev.achievements ?? []), ...(s.achievements ?? [])])];
  s.claimedAchievements = [...new Set([...(prev.claimedAchievements ?? [])])];
  s.ownedIconics = [...(prev.ownedIconics ?? [])];
  s.prismTier = prismTierOf(prev);
  s.variantBoost = prev.variantBoost ? { ...prev.variantBoost } : null;
  if (typeof prev.variantBoostCooldown === "number" && Number.isFinite(prev.variantBoostCooldown)) {
    s.variantBoostCooldown = prev.variantBoostCooldown;
  }
  s.unlockedCosmetics = normalizeUnlockedCosmetics(prev.unlockedCosmetics);
  s.equippedCosmetics = normalizeEquippedCosmetics(prev.equippedCosmetics, s.unlockedCosmetics);
  s.lastCosmeticPull = null;
  s.companion = prev.companion ?? null;
  s.companionSlot2 = prev.companionSlot2 === true;
  s.companion2 = s.companionSlot2 ? (prev.companion2 ?? null) : null;
  s.fusionInsurance = fusionInsuranceCount(prev);
  s.upgradePity = Math.max(0, Math.floor(prev.upgradePity ?? 0));
  if (prev.upgradePityById) s.upgradePityById = { ...prev.upgradePityById };
  s.gachaPity = Math.max(0, Math.floor(prev.gachaPity ?? 0));
  restoreAchievements(s);
  if (prev.profile) s.profile = structuredClone(prev.profile);
  if (prev.story) s.story = structuredClone(prev.story);
  if (prev.onboarding) s.onboarding = structuredClone(prev.onboarding);
  if (prev.handForge) s.handForge = structuredClone(prev.handForge);
  if (prev.incidents) {
    s.incidents = {
      active: null,
      nextAt: prev.incidents.nextAt,
      resolvedToday: prev.incidents.resolvedToday,
      day: prev.incidents.day,
      effects: [],
      settings: prev.incidents.settings ? { ...prev.incidents.settings } : undefined,
    };
  }
  normalizeStoryAndOnboarding(s);
  // Keep the id counter so bots built after rebirth never reuse a kept bot's id.
  s.serial = Number.isFinite(prev.serial) ? prev.serial : 1;
  return repairIds(s);
}

export function coreReforging(prev: GameState): GameState {
  if (prev.rebirth < CORE_REFORGING_MIN_REBIRTH || prev.credits < CORE_REFORGING_CREDITS) return prev;
  const payout = coreReforgingPreview(prev);
  const s = createGame(prev.seed, prev.company);
  s.archive = prev.archive + 1;
  s.rebirth = 0;
  s.shards = prev.shards + payout;
  s.upgrades = { tap: 0, money: 0, shop: prev.upgrades?.shop ?? 0, slots: 1, fusionSlots: 1 };
  s.seen = prev.seen ?? {};
  s.tapLevel = 0;
  s.critLevel = prev.critLevel ?? 0;
  s.critMultLevel = prev.critMultLevel ?? 0;
  s.unlockedRecipes = [];
  s.multiTap = false;
  const autoTapActive = (prev.autoTapUntil ?? 0) > Date.now();
  s.autoTapUntil = autoTapActive ? prev.autoTapUntil! : 0;
  s.autoTapReady = autoTapActive ? (prev.autoTapReady ?? 0) : 0;
  s.seenIntro = true;
  s.tutorialDone = prev.tutorialDone !== false;
  s.rebirthAlerts = false;
  s.chips = prev.chips ?? 0;
  s.prisms = (prev.prisms ?? 0) + 15;
  s.daily = { ...prev.daily };
  if (prev.quests) {
    s.quests = {
      day: prev.quests.day,
      easy: { ...prev.quests.easy },
      medium: { ...prev.quests.medium },
      hard: { ...prev.quests.hard },
      bonusPaid: !!prev.quests.bonusPaid,
    };
  }
  if (typeof prev.offlineCap === "number" && Number.isFinite(prev.offlineCap) && prev.offlineCap > 0) {
    s.offlineCap = prev.offlineCap;
  }
  s.offlineEfficiencyLevel = offlineEfficiencyLevelOf(prev);
  if (prev.weeklyGoals) s.weeklyGoals = structuredClone(prev.weeklyGoals);
  if (prev.weeklyEvent) s.weeklyEvent = structuredClone(prev.weeklyEvent);
  if (prev.eventData) {
    s.eventData = structuredClone(prev.eventData);
    if (s.eventData.expedition) s.eventData.expedition.active = null;
    if (s.eventData.arena) s.eventData.arena.activeBattle = null;
  }
  ensureMeta(s);
  s.stats = structuredClone(prev.stats ?? s.stats);
  s.stats!.superIncome = [...(s.stats!.superIncome ?? []), Math.floor(prev.stats?.periodIncome ?? 0)];
  s.stats!.periodIncome = 0;
  ensureMeta(s);
  s.stats!.totalShardsEarned = (s.stats!.totalShardsEarned ?? 0) + payout;
  s.stats!.totalPrismsEarned = (s.stats!.totalPrismsEarned ?? 0) + 15;
  s.achievements = [...new Set([...(prev.achievements ?? []), ...(s.achievements ?? [])])];
  s.claimedAchievements = [...new Set([...(prev.claimedAchievements ?? [])])];
  s.ownedIconics = [...(prev.ownedIconics ?? [])];
  s.prismTier = prismTierOf(prev);
  // v1.6.0 Shard Shop purchases kept across Core Reforging (bots are reset, so companion slots start empty).
  s.companionSlot2 = prev.companionSlot2 === true;
  s.companion2 = null;
  s.companion = null;
  s.fusionInsurance = fusionInsuranceCount(prev);
  s.rebirthSkip = false;
  s.rebirthSkipIndex = null;
  s.variantBoost = prev.variantBoost ? { ...prev.variantBoost } : null;
  if (typeof prev.variantBoostCooldown === "number" && Number.isFinite(prev.variantBoostCooldown)) {
    s.variantBoostCooldown = prev.variantBoostCooldown;
  }
  s.unlockedCosmetics = normalizeUnlockedCosmetics(prev.unlockedCosmetics);
  s.equippedCosmetics = normalizeEquippedCosmetics(prev.equippedCosmetics, s.unlockedCosmetics);
  s.lastCosmeticPull = null;
  s.upgradePity = Math.max(0, Math.floor(prev.upgradePity ?? 0));
  if (prev.upgradePityById) s.upgradePityById = { ...prev.upgradePityById };
  s.gachaPity = Math.max(0, Math.floor(prev.gachaPity ?? 0));
  restoreAchievements(s);
  if (prev.profile) s.profile = structuredClone(prev.profile);
  if (prev.story) s.story = structuredClone(prev.story);
  if (prev.onboarding) s.onboarding = structuredClone(prev.onboarding);
  if (prev.handForge) s.handForge = structuredClone(prev.handForge);
  if (prev.incidents) {
    s.incidents = {
      active: null,
      nextAt: prev.incidents.nextAt,
      resolvedToday: prev.incidents.resolvedToday,
      day: prev.incidents.day,
      effects: [],
      settings: prev.incidents.settings ? { ...prev.incidents.settings } : undefined,
    };
  }
  normalizeStoryAndOnboarding(s);
  // v1.7.4: mix the previous rng and the archive count so each Core Reforging rolls
  // its own rebirth requirements and shop instead of repeating the seed's opening.
  coreReforgingSeq = (coreReforgingSeq + 1) >>> 0;
  s.rng = (((prev.rng || prev.seed) ^ (s.archive * 9973) ^ (Date.now() & 0xffffffff) ^ Math.imul(coreReforgingSeq, 2654435761)) >>> 0) || 1;
  s.shop.offers = [];
  rollRebirthNeed(s);
  fillShop(s);
  return s;
}

/** Counts Core Reforgings this session so two in the same millisecond still differ. */
export let coreReforgingSeq = 0;

/** True when this bot matches a bot still needed for the next rebirth (same check as the Shop belt). */
export function isRebirthNeeded(game: GameState, name: string | undefined, variant: number): boolean {
  if (!name) return false;
  return (game.rebirthNeed ?? []).some((n) => {
    const need = typeof n === "string" ? { name: n, variant: 1 } : n;
    return need.name === name && variant >= (need.variant ?? 1);
  });
}
