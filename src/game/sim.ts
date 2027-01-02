import {
  QUALITY_CORRUPTED_CHANCE,
  QUALITY_SHINY_CHANCE,
  consumeHandForgeCharge,
  defaultHandForgeState,
  grantHandForgeCharge,
  normalizeHandForge,
  qualityIncomeMult,
} from "./handForge";
import {
  INCIDENT_DAILY_SHARD_CAP,
  INCIDENT_DEFS,
  incidentBuildSpeedMult,
  incidentIncomeMultForBot,
  normalizeIncidents,
  tickIncidents,
} from "./incidents";
import {
  defaultOnboardingState,
  defaultProfile,
  defaultStoryState,
  grantNextChronicleFragment,
  normalizeStoryAndOnboarding,
} from "./story";
import type { GameState, TypeId, Variant, Rarity, Bot, StoredBot, MiniGame, MissionNotice, DailyQuest, VariantBoostTarget, OfflineSummary, QuestKind, WeeklyGoal, WeeklyGoalKind, CorruptionEventState, ExpeditionEventState, ExpeditionRouteId, ActiveExpedition, ExpeditionResult, ArenaAction, ArenaEventState } from "./types";
import {
  ARENA_ATTEMPT_REGEN_SEC,
  ARENA_BOSSES,
  ARENA_MAX_ATTEMPTS,
  ARENA_MAX_ROUNDS,
  ARENA_MAX_SQUAD,
  ARENA_RARITY_BASE,
  ARENA_SPECIAL_COOLDOWN,
  ARENA_VARIANT_MULT,
  computeArenaUnitStats,
  createArenaBattle,
  findArenaBoss,
  isQualifyingArenaBot,
  stepArenaBattle,
} from "./arena";
export {
  ARENA_ATTEMPT_REGEN_SEC,
  ARENA_BOSSES,
  ARENA_MAX_ATTEMPTS,
  ARENA_MAX_ROUNDS,
  ARENA_MAX_SQUAD,
  ARENA_RARITY_BASE,
  ARENA_SPECIAL_COOLDOWN,
  ARENA_VARIANT_MULT,
  computeArenaUnitStats,
  findArenaBoss,
  isQualifyingArenaBot,
};
import {
  EVENT_POINT_VALUES,
  WEEKLY_EVENT_TIERS,
  getCurrentWeeklyEvent,
  getWeekIndex,
  WEEK_EPOCH_MS,
  WEEK_MS,
  getEventWeekIndex,
  isEventWindowOpen,
  getScheduledWeeklyEvent,
  getWeeklyEventForWeek,
  isWeeklyEventActive,
  splitOfflineByWeek,
} from "./weeklyEvents";
import { ALL_BOTS, ICONIC_BOTS, GACHA_BOTS, CORRUPTION_BOTS, CORRUPTION_INDEX_BOTS, EXPEDITION_BOTS, findBotDef, findByName, findRecipe, nextRarity, SHOP_ODDS, rarityBuildTime, variantMult, variantIncome, rarityIncome, VARIANT_LABELS, VARIANT_INCOME, FUSION_RECIPES, FUSION_ONLY } from "./catalog";
import { CURRENT_VERSION } from "./patchNotes";
import {
  PULLABLE_COSMETICS,
  STARTER_COSMETIC_IDS,
  DEFAULT_EQUIPPED_COSMETICS,
  findCosmetic,
  normalizeUnlockedCosmetics,
  normalizeEquippedCosmetics,
  type CosmeticDef,
} from "./cosmetics";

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

export const FREE_SHARDS = false;
function shardCost(n: number) {
  return FREE_SHARDS ? 0 : n;
}

function rand(s: GameState) {
  s.rng = (s.rng * 1664525 + 1013904223) >>> 0;
  return s.rng / 2 ** 32;
}

const EXTRA_STAT_KEYS = [
  "creditsSpent", "peakIncomePerSec", "totalShardsEarned", "totalChipsEarned", "totalPrismsEarned", "totalTaps", "critTaps", "playTimeSec",
  "botsBought", "botsBuilt", "botsSold", "botsScrapped", "pulls", "highestVariant",
  "missionsWon", "missionsFailed", "upgradesAttempted", "upgradesWon", "upgradesFailed",
] as const;

/** Fill in any stat added in v1.0.60 (or corrupted) so older saves keep working. */
export function normalizeStats(s: GameState) {
  if (!s.stats || typeof s.stats !== "object") s.stats = { lifetimeCredits: 0, periodIncome: 0, superIncome: [], rebirths: s.rebirth ?? 0, fusions: 0, missions: 0 };
  const st = s.stats;
  if (!Array.isArray(st.superIncome)) st.superIncome = [];
  for (const k of ["lifetimeCredits", "periodIncome", "rebirths", "fusions", "missions"] as const) {
    if (!Number.isFinite(st[k])) st[k] = 0;
  }
  for (const k of EXTRA_STAT_KEYS) {
    if (!Number.isFinite(st[k])) st[k] = 0;
  }
}

function bumpStat(s: GameState, key: (typeof EXTRA_STAT_KEYS)[number], n = 1) {
  ensureMeta(s);
  if (!Number.isFinite(n) || n === 0) return;
  s.stats![key] = (s.stats![key] ?? 0) + n;
}

function noteHighestVariant(s: GameState, variant: number) {
  ensureMeta(s);
  if (Number.isFinite(variant) && variant > (s.stats!.highestVariant ?? 0)) s.stats!.highestVariant = variant;
}

function noteSpend(s: GameState, amount: number) {
  if (amount > 0) bumpStat(s, "creditsSpent", amount);
}

export function normalizeCosmetics(s: GameState) {
  s.unlockedCosmetics = normalizeUnlockedCosmetics(s.unlockedCosmetics);
  s.equippedCosmetics = normalizeEquippedCosmetics(s.equippedCosmetics, s.unlockedCosmetics);
  if (s.lastCosmeticPull === undefined) s.lastCosmeticPull = null;
}

function ensureMeta(s: GameState) {
  normalizeStats(s);
  if (!Number.isFinite(s.prisms)) s.prisms = 0;
  if (!s.achievements) s.achievements = [];
  if (!s.buildQueue) s.buildQueue = [];
  if (!s.missionQueue) s.missionQueue = [];
  if (!s.ownedIconics) s.ownedIconics = [];
  s.companion = s.companion ?? null;
  normalizeCosmetics(s);
}

const ICONIC_NAMES = new Set(ICONIC_BOTS.map((d) => d.name));

/** True for an Iconic bot, stored bot, or build. Builds finished before v1.0.65 lost the
 * `iconic` flag, so the iconic rarity or an Iconic-only name also counts. */
function isIconicEntry(x: { name?: string; iconic?: boolean; rarity?: string } | null | undefined) {
  if (!x) return false;
  return !!x.iconic || x.rarity === "iconic" || (!!x.name && ICONIC_NAMES.has(x.name));
}

/**
 * v1.0.65: true when this Iconic is anywhere the player holds it: on the floor (bot area),
 * in storage, or still building (build or fusion station). One copy of each Iconic at a time.
 */
export function ownsIconic(s: GameState, name: string): boolean {
  const hit = (x: { name?: string; iconic?: boolean; rarity?: string }) => x?.name === name && isIconicEntry(x);
  return (s.bots ?? []).some(hit)
    || (s.storage ?? []).some(hit)
    || (s.builds ?? []).some(hit)
    || (s.fusionBuilds ?? []).some(hit);
}

/** How many of the 10 Iconics the player currently holds (each counted once). */
export function ownedIconicCount(s: GameState): number {
  return ICONIC_BOTS.filter((d) => ownsIconic(s, d.name)).length;
}

/**
 * Restore the Iconic flag and trait on Iconics that finished building before v1.0.65, when
 * builds dropped both. Does not remove anything, so existing saves keep every bot.
 */
export function restoreIconicFlags(s: GameState) {
  const fix = (x: { name?: string; iconic?: boolean; rarity?: string; boost?: string } | null | undefined) => {
    if (!x || !isIconicEntry(x)) return;
    x.iconic = true;
    if (!x.boost) {
      const def = ICONIC_BOTS.find((d) => d.name === x.name);
      if (def?.boost) x.boost = def.boost;
    }
  };
  for (const d of s.bots ?? []) fix(d);
  for (const d of s.storage ?? []) fix(d);
  for (const b of s.builds ?? []) fix(b);
  for (const b of s.fusionBuilds ?? []) fix(b);
  return s;
}

function trackCredits(s: GameState, amount: number) {
  ensureMeta(s);
  if (amount <= 0) return;
  s.stats!.lifetimeCredits += amount;
  s.stats!.periodIncome += amount;
  checkAchievements(s);
}

function checkAchievements(s: GameState) {
  ensureMeta(s);
  const have = new Set(s.achievements);
  const grant = (id: string) => { if (!have.has(id)) { have.add(id); s.achievements!.push(id); } };
  const credits = s.stats!.lifetimeCredits;
  if (credits >= 1000) grant("credits_1k");
  if (credits >= 10000) grant("credits_10k");
  if (credits >= 100000) grant("credits_100k");
  if (credits >= 1000000) grant("credits_1m");
  if (credits >= 100000000) grant("credits_100m");
  if (credits >= 1000000000) grant("credits_1b");
  if (credits >= 1000000000000) grant("credits_1t");
  if (s.stats!.fusions >= 1) grant("fuse_1");
  if (s.stats!.fusions >= 5) grant("fuse_5");
  if (s.stats!.fusions >= 10) grant("fuse_10");
  if (s.stats!.fusions >= 25) grant("fuse_25");
  if (s.stats!.fusions >= 50) grant("fuse_50");
  if (s.stats!.fusions >= 100) grant("fuse_100");
  if (s.stats!.missions >= 1) grant("mission_1");
  if (s.stats!.missions >= 10) grant("mission_10");
  if (s.stats!.missions >= 25) grant("mission_25");
  if (s.stats!.missions >= 50) grant("mission_50");
  if (s.stats!.missions >= 100) grant("mission_100");
  if (s.stats!.rebirths >= 1) grant("rebirth_1");
  if (s.stats!.rebirths >= 5) grant("rebirth_5");
  if (s.stats!.rebirths >= 10) grant("rebirth_10");
  if (s.stats!.rebirths >= 25) grant("rebirth_25");
  if ((s.archive ?? 0) >= 1) grant("super_1");
  if ((s.archive ?? 0) >= 5) grant("super_5");
  const seen = Object.values(s.seen ?? {}).reduce((n, v) => n + v.length, 0);
  if (seen >= 10) grant("dex_10");
  if (seen >= 25) grant("dex_25");
  if (seen >= 50) grant("dex_50");
  if (seen >= 100) grant("dex_100");
  if (seen >= 150) grant("dex_150");
  if (seen >= 300) grant("dex_300");
}

export function restoreAchievements(s: GameState): GameState {
  ensureMeta(s);
  if (!s.claimedAchievements) s.claimedAchievements = [];
  checkAchievements(s);
  return s;
}

export function claimAchievement(prev: GameState, id: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  if (!s.achievements!.includes(id)) return prev;
  if (!s.claimedAchievements) s.claimedAchievements = [];
  if (s.claimedAchievements.includes(id)) return prev;
  s.claimedAchievements.push(id);
  const reward = ACHIEVEMENT_REWARDS[id] ?? 1;
  s.shards += reward;
  bumpStat(s, "totalShardsEarned", reward);
  s.feedback.push({ text: `Achievement +${reward} shards`, amount: reward, at: Date.now() });
  return s;
}

export const ACHIEVEMENT_REWARDS: Record<string, number> = {
  credits_1k: 1, credits_10k: 2, credits_100k: 4, credits_1m: 8, credits_100m: 15, credits_1b: 25, credits_1t: 40,
  fuse_1: 2, fuse_5: 4, fuse_10: 8, fuse_25: 12, fuse_50: 20, fuse_100: 35,
  mission_1: 2, mission_10: 5, mission_25: 10, mission_50: 18, mission_100: 30,
  rebirth_1: 5, rebirth_5: 12, rebirth_10: 20, rebirth_25: 40,
  super_1: 15, super_5: 40,
  dex_10: 3, dex_25: 6, dex_50: 12, dex_100: 20, dex_150: 30, dex_300: 50,
};

/** Local calendar day (YYYY-MM-DD). Daily quests used to roll over at UTC midnight, which is late afternoon in the Americas. */
export function questDay(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + d;
}

export type DailyQuestPoolDef = {
  id: string;
  tier: "easy" | "medium" | "hard";
  kind: QuestKind;
  text: string;
  goal: number;
  rewardKind: "credits" | "shards" | "prisms";
  /** For credit quests: seconds of live income/sec (with a floor). For shard/prism quests: fixed count. */
  rewardSeconds?: number;
  minCredits?: number;
  fixedAmount?: number;
  requiresPrism?: boolean;
};

/**
 * v1.2.0: 10-quest daily pool (3 easy, 3 medium, 4 hard).
 * Credit rewards scale modestly with live income/sec:
 *   easy   = max(200, floor(incomePerSec * 45))   (45s of live income)
 *   medium = max(2000, floor(incomePerSec * 120)) (2m of live income)
 * Hard quests pay fixed modest shards (8-10) so late-game shard economy stays balanced.
 */
export const DAILY_QUEST_POOL: readonly DailyQuestPoolDef[] = [
  { id: "q_tap", tier: "easy", kind: "tap", text: "Tap 40 times", goal: 40, rewardKind: "credits", rewardSeconds: 45, minCredits: 200 },
  { id: "q_buy", tier: "easy", kind: "buy", text: "Buy 3 bots from the belt", goal: 3, rewardKind: "credits", rewardSeconds: 45, minCredits: 250 },
  { id: "q_build", tier: "easy", kind: "build", text: "Build 2 bots", goal: 2, rewardKind: "credits", rewardSeconds: 45, minCredits: 250 },

  { id: "q_build_buy", tier: "medium", kind: "build_buy", text: "Build or buy 4 bots", goal: 4, rewardKind: "credits", rewardSeconds: 120, minCredits: 2000 },
  { id: "q_upgrade", tier: "medium", kind: "upgrade", text: "Attempt 2 bot upgrades", goal: 2, rewardKind: "credits", rewardSeconds: 120, minCredits: 2000 },
  { id: "q_pull", tier: "medium", kind: "pull", text: "Do 3 capsule pulls", goal: 3, rewardKind: "credits", rewardSeconds: 120, minCredits: 2500 },

  { id: "q_mission", tier: "hard", kind: "mission", text: "Finish 2 missions", goal: 2, rewardKind: "shards", fixedAmount: 8 },
  { id: "q_mission_win", tier: "hard", kind: "mission_win", text: "Win 2 missions", goal: 2, rewardKind: "shards", fixedAmount: 9 },
  { id: "q_fuse", tier: "hard", kind: "fuse", text: "Fuse 1 bot", goal: 1, rewardKind: "shards", fixedAmount: 9 },
  { id: "q_prism", tier: "hard", kind: "prism", text: "Awaken 1 Prism bot", goal: 1, rewardKind: "shards", fixedAmount: 10, requiresPrism: true },
];

export const DAILY_QUEST_ALL3_BONUS = { shards: 6, prisms: 1 } as const;

function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function formatQuestReward(kind: "credits" | "shards" | "prisms", amount: number): string {
  if (kind === "credits") return `${fmtCredits(amount)} credits`;
  if (kind === "prisms") return `${amount} prism${amount === 1 ? "" : "s"}`;
  return `${amount} shard${amount === 1 ? "" : "s"}`;
}

function buildQuestFromDef(def: DailyQuestPoolDef, slot: "easy" | "medium" | "hard", incomePerSec: number, goalOverride?: number): DailyQuest {
  const goal = goalOverride ?? def.goal;
  let amount = def.fixedAmount ?? 0;
  if (def.rewardKind === "credits") {
    const scaled = Math.floor(Math.max(0, incomePerSec) * (def.rewardSeconds ?? 45));
    amount = Math.max(def.minCredits ?? 200, scaled);
  }
  return {
    id: slot,
    kind: def.kind,
    text: def.text,
    progress: 0,
    goal,
    done: false,
    rewardKind: def.rewardKind,
    rewardAmount: amount,
    reward: formatQuestReward(def.rewardKind, amount),
  };
}

function inferLegacyQuestKind(slot: "easy" | "medium" | "hard", q?: DailyQuest): QuestKind {
  if (q?.kind) return q.kind;
  if (slot === "easy") return "tap";
  if (slot === "medium") return "build_buy";
  return "mission";
}

function cleanQuest(slot: "easy" | "medium" | "hard", q: DailyQuest | undefined, incomePerSec: number): DailyQuest {
  const fallbackDef = DAILY_QUEST_POOL.find(
    (d) => d.kind === (slot === "easy" ? "tap" : slot === "medium" ? "build_buy" : "mission")
  )!;
  if (!q || typeof q !== "object") {
    return buildQuestFromDef(fallbackDef, slot, incomePerSec, slot === "medium" ? 3 : undefined);
  }
  const kind = inferLegacyQuestKind(slot, q);
  const def = DAILY_QUEST_POOL.find((d) => d.kind === kind) ?? fallbackDef;
  const goal = Number.isFinite(q.goal) && q.goal > 0 ? Math.floor(q.goal) : def.goal;
  const progress = Number.isFinite(q.progress) ? Math.max(0, Math.min(goal, Math.floor(q.progress))) : 0;
  const rewardKind = q.rewardKind ?? def.rewardKind;
  const rewardAmount =
    typeof q.rewardAmount === "number" && Number.isFinite(q.rewardAmount) && q.rewardAmount > 0
      ? Math.floor(q.rewardAmount)
      : rewardKind === "credits"
      ? (slot === "easy" ? 200 : 2000)
      : (def.fixedAmount ?? 8);
  const reward = typeof q.reward === "string" && q.reward ? q.reward : formatQuestReward(rewardKind, rewardAmount);
  const text = typeof q.text === "string" && q.text ? q.text : def.text;
  return {
    id: slot,
    kind,
    text,
    progress,
    goal,
    done: !!q.done,
    rewardKind,
    rewardAmount,
    reward,
  };
}

function isFreshStarterSave(s: GameState): boolean {
  const st = s.stats;
  return (
    (s.rebirth ?? 0) === 0 &&
    (s.archive ?? 0) === 0 &&
    (st?.botsBuilt ?? 0) === 0 &&
    (st?.missions ?? 0) === 0 &&
    (st?.pulls ?? 0) === 0 &&
    (st?.fusions ?? 0) === 0 &&
    (st?.upgradesAttempted ?? 0) === 0
  );
}

/** Start today's quests if the day changed, and repair missing or broken quest entries. */
export function rollQuests(s: GameState, now = new Date()) {
  const day = questDay(now);
  const q = s.quests;
  const ips = lineRates(s, now.getTime());
  if (!q || typeof q !== "object" || q.day !== day) {
    if (!q && isFreshStarterSave(s)) {
      const easyDef = DAILY_QUEST_POOL.find((d) => d.kind === "tap")!;
      const medDef = DAILY_QUEST_POOL.find((d) => d.kind === "build_buy")!;
      const hardDef = DAILY_QUEST_POOL.find((d) => d.kind === "mission")!;
      s.quests = {
        day,
        easy: buildQuestFromDef(easyDef, "easy", ips),
        medium: { ...buildQuestFromDef(medDef, "medium", ips, 3), text: "Build or buy 3 bots" },
        hard: buildQuestFromDef(hardDef, "hard", ips),
        bonusPaid: false,
      };
      return;
    }
    const seedKey = `${day}:${s.seed ?? 1}`;
    const easyPool = DAILY_QUEST_POOL.filter((d) => d.tier === "easy");
    const medPool = DAILY_QUEST_POOL.filter((d) => d.tier === "medium");
    const canPrism =
      (s.prisms ?? 0) > 0 ||
      (s.rebirth ?? 0) >= 1 ||
      (s.bots ?? []).some((d) => d.prismInactive) ||
      (s.storage ?? []).some((d) => d.prismInactive);
    const hardPool = DAILY_QUEST_POOL.filter((d) => d.tier === "hard" && (!d.requiresPrism || canPrism));

    const easyDef = easyPool[hashString(seedKey + ":e") % easyPool.length]!;
    const medDef = medPool[hashString(seedKey + ":m") % medPool.length]!;
    const hardDef = hardPool[hashString(seedKey + ":h") % hardPool.length]!;
    s.quests = {
      day,
      easy: buildQuestFromDef(easyDef, "easy", ips),
      medium: buildQuestFromDef(medDef, "medium", ips),
      hard: buildQuestFromDef(hardDef, "hard", ips),
      bonusPaid: false,
    };
    return;
  }
  s.quests = {
    day,
    easy: cleanQuest("easy", q.easy, ips),
    medium: cleanQuest("medium", q.medium, ips),
    hard: cleanQuest("hard", q.hard, ips),
    bonusPaid: !!q.bonusPaid,
  };
}

function payQuest(s: GameState, q: DailyQuest) {
  q.done = true;
  const rKind = q.rewardKind ?? (q.id === "hard" ? "shards" : "credits");
  const amt =
    typeof q.rewardAmount === "number" && Number.isFinite(q.rewardAmount) && q.rewardAmount > 0
      ? Math.floor(q.rewardAmount)
      : rKind === "shards"
      ? 8
      : q.id === "easy"
      ? 200
      : 2000;
  if (rKind === "credits") {
    s.credits += amt;
    trackCredits(s, amt);
  } else if (rKind === "prisms") {
    s.prisms = (s.prisms ?? 0) + amt;
    bumpStat(s, "totalPrismsEarned", amt);
  } else {
    s.shards = (s.shards ?? 0) + amt;
    bumpStat(s, "totalShardsEarned", amt);
  }
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `Quest done · ${q.reward}`, amount: 0, at: Date.now() });
}

function maybePayAll3QuestBonus(s: GameState) {
  const q = s.quests;
  if (!q || q.bonusPaid) return;
  if (q.easy?.done && q.medium?.done && q.hard?.done) {
    q.bonusPaid = true;
    s.shards = (s.shards ?? 0) + DAILY_QUEST_ALL3_BONUS.shards;
    s.prisms = (s.prisms ?? 0) + DAILY_QUEST_ALL3_BONUS.prisms;
    bumpStat(s, "totalShardsEarned", DAILY_QUEST_ALL3_BONUS.shards);
    bumpStat(s, "totalPrismsEarned", DAILY_QUEST_ALL3_BONUS.prisms);
    if (!Array.isArray(s.feedback)) s.feedback = [];
    s.feedback.push({
      text: `All 3 Quests! +${DAILY_QUEST_ALL3_BONUS.shards} shards & +${DAILY_QUEST_ALL3_BONUS.prisms} Prism`,
      amount: 0,
      at: Date.now(),
      crit: true,
    });
  }
}

/**
 * v1.0.65: a quest whose progress already reached its goal is marked done and paid, even if
 * something set the progress without going through bumpQuest. `done` doubles as the paid flag,
 * so the reward is never paid twice.
 */
function settleQuests(s: GameState, now = new Date()) {
  rollQuests(s, now);
  const q = s.quests!;
  for (const entry of [q.easy, q.medium, q.hard]) {
    if (entry && !entry.done && entry.progress >= entry.goal) payQuest(s, entry);
  }
  maybePayAll3QuestBonus(s);
}

function questMatchesAction(questKind: QuestKind, action: QuestKind): boolean {
  if (questKind === action) return true;
  if (questKind === "build_buy" && (action === "build" || action === "buy")) return true;
  return false;
}

function bumpQuest(s: GameState, action: QuestKind, n = 1, now = new Date()) {
  rollQuests(s, now);
  const qs = s.quests!;
  let anyPaid = false;
  for (const entry of [qs.easy, qs.medium, qs.hard]) {
    if (!entry || entry.done) continue;
    const qKind = entry.kind ?? inferLegacyQuestKind(entry.id as "easy" | "medium" | "hard", entry);
    if (!questMatchesAction(qKind, action)) continue;
    entry.progress = Math.min(entry.goal, (Number.isFinite(entry.progress) ? entry.progress : 0) + n);
    if (entry.progress >= entry.goal) {
      payQuest(s, entry);
      anyPaid = true;
    }
  }
  if (anyPaid) maybePayAll3QuestBonus(s);
}

/** Count one finished mission toward daily quests, weekly goals, and weekly event points. Never throws. */
function noteMissionFinished(s: GameState, won = true) {
  try {
    bumpQuest(s, "mission");
    if (won) bumpQuest(s, "mission_win");
    bumpWeeklyGoal(s, "mission", 1);
    addWeeklyEventPoints(s, EVENT_POINT_VALUES.mission);
  } catch {
    // Keep the mission result even if quest bookkeeping fails; settle on the next tick.
  }
}

// =========================================================
// v1.2.0 Weekly Goals (reset Monday 00:00 UTC)
// =========================================================

export const WEEKLY_GOAL_POOL: readonly {
  id: string;
  kind: WeeklyGoalKind;
  text: string;
  goal: number;
  rewardKind: "shards" | "prisms";
  rewardAmount: number;
  rewardText: string;
}[] = [
  { id: "wg_build", kind: "build", text: "Build 25 bots", goal: 25, rewardKind: "shards", rewardAmount: 20, rewardText: "20 shards" },
  { id: "wg_mission", kind: "mission", text: "Finish 15 missions", goal: 15, rewardKind: "shards", rewardAmount: 25, rewardText: "25 shards" },
  { id: "wg_upgrade", kind: "upgrade", text: "Attempt 15 upgrades", goal: 15, rewardKind: "prisms", rewardAmount: 4, rewardText: "4 Prisms" },
  { id: "wg_fuse", kind: "fuse", text: "Fuse 5 bots", goal: 5, rewardKind: "prisms", rewardAmount: 5, rewardText: "5 Prisms" },
  { id: "wg_pull", kind: "pull", text: "Do 20 capsule pulls", goal: 20, rewardKind: "shards", rewardAmount: 20, rewardText: "20 shards" },
];

function freshWeeklyGoals(weekIndex: number): WeeklyGoal[] {
  const n = WEEKLY_GOAL_POOL.length;
  const start = ((weekIndex % n) + n) % n;
  const picked: WeeklyGoal[] = [];
  for (let i = 0; i < 3; i += 1) {
    const def = WEEKLY_GOAL_POOL[(start + i * 2) % n]!;
    picked.push({
      id: def.id,
      kind: def.kind,
      text: def.text,
      progress: 0,
      goal: def.goal,
      claimed: false,
      rewardKind: def.rewardKind,
      rewardAmount: def.rewardAmount,
      rewardText: def.rewardText,
    });
  }
  return picked;
}

export function syncWeeklyGoals(s: GameState, nowMs = Date.now()) {
  const weekIndex = getWeekIndex(nowMs);
  if (!s.weeklyGoals || typeof s.weeklyGoals !== "object" || s.weeklyGoals.weekIndex !== weekIndex || !Array.isArray(s.weeklyGoals.goals) || s.weeklyGoals.goals.length === 0) {
    s.weeklyGoals = { weekIndex, goals: freshWeeklyGoals(weekIndex) };
    return;
  }
  s.weeklyGoals.goals = s.weeklyGoals.goals.map((g) => ({
    ...g,
    progress: Number.isFinite(g.progress) ? Math.max(0, Math.min(g.goal, Math.floor(g.progress))) : 0,
    claimed: !!g.claimed,
  }));
}

function bumpWeeklyGoal(s: GameState, kind: WeeklyGoalKind, n = 1, nowMs = Date.now()) {
  syncWeeklyGoals(s, nowMs);
  for (const g of s.weeklyGoals!.goals) {
    if (g.kind !== kind || g.claimed) continue;
    g.progress = Math.min(g.goal, (Number.isFinite(g.progress) ? g.progress : 0) + n);
  }
}

export function claimWeeklyGoal(prev: GameState, goalId: string, nowMs = Date.now()): GameState {
  const s = structuredClone(prev);
  syncWeeklyGoals(s, nowMs);
  const g = s.weeklyGoals!.goals.find((x) => x.id === goalId);
  if (!g || g.claimed || g.progress < g.goal) return prev;
  g.claimed = true;
  if (g.rewardKind === "prisms") {
    s.prisms = (s.prisms ?? 0) + g.rewardAmount;
    bumpStat(s, "totalPrismsEarned", g.rewardAmount);
  } else {
    s.shards = (s.shards ?? 0) + g.rewardAmount;
    bumpStat(s, "totalShardsEarned", g.rewardAmount);
  }
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `Weekly Goal · +${g.rewardText}`, amount: 0, at: Date.now(), crit: true });
  return s;
}

// =========================================================
// v1.2.0 Weekly Event Track & Rollover
// =========================================================

function queueTrackAsPending(s: GameState, cur: NonNullable<GameState["weeklyEvent"]>, oldEvent: ReturnType<typeof getWeeklyEventForWeek>) {
  const unclaimed = WEEKLY_EVENT_TIERS
    .filter((t) => cur.points >= t.goal && !cur.claimedTiers.includes(t.id))
    .map((t) => t.id);
  if (unclaimed.length === 0) return cur.pendingClaim ?? null;
  // Never overwrite an earlier unclaimed last-chance reward.
  if (cur.pendingClaim && cur.pendingClaim.tierIds.length > 0) return cur.pendingClaim;
  return {
    weekIndex: cur.weekIndex,
    eventId: oldEvent.id,
    eventName: oldEvent.name,
    cosmeticId: oldEvent.exclusiveCosmeticId,
    tierIds: unclaimed,
  };
}

/**
 * v1.5.3: convert a pre-v1.5.3 Monday-00:00-UTC week index to the local-Sunday event week index.
 * The old week starting Monday 00:00 UTC belongs to the local week whose Sunday precedes (or equals) that Monday.
 */
function migrateEventSchedule(s: GameState) {
  const cur = s.weeklyEvent;
  if (!cur || typeof cur !== "object" || cur.schedule === "sun-tue-local") return;
  if (typeof cur.weekIndex === "number" && Number.isFinite(cur.weekIndex)) {
    const oldStart = WEEK_EPOCH_MS + cur.weekIndex * WEEK_MS;
    cur.weekIndex = getEventWeekIndex(oldStart);
  }
  if (cur.pendingClaim && typeof cur.pendingClaim.weekIndex === "number") {
    cur.pendingClaim.weekIndex = getEventWeekIndex(WEEK_EPOCH_MS + cur.pendingClaim.weekIndex * WEEK_MS);
  }
  const arena = s.eventData?.arena;
  if (arena && typeof arena.weekIndex === "number" && Number.isFinite(arena.weekIndex)) {
    arena.weekIndex = getEventWeekIndex(WEEK_EPOCH_MS + arena.weekIndex * WEEK_MS);
  }
  cur.schedule = "sun-tue-local";
}

export function syncWeeklyEvent(s: GameState, nowMs = Date.now()) {
  migrateEventSchedule(s);
  const weekIndex = getEventWeekIndex(nowMs);
  const open = isEventWindowOpen(nowMs);
  const cur = s.weeklyEvent;
  if (!cur || typeof cur !== "object" || typeof cur.weekIndex !== "number" || !Number.isFinite(cur.weekIndex)) {
    s.weeklyEvent = { weekIndex, points: 0, tapProgress: 0, claimedTiers: [], pendingClaim: null, windowClosed: !open, schedule: "sun-tue-local" };
    normalizeArenaData(s, nowMs);
    return;
  }
  if (!Array.isArray(cur.claimedTiers)) cur.claimedTiers = [];
  if (!Number.isFinite(cur.points) || cur.points < 0) cur.points = 0;
  if (!Number.isFinite(cur.tapProgress) || (cur.tapProgress ?? 0) < 0) cur.tapProgress = 0;

  if (cur.weekIndex !== weekIndex) {
    const oldEvent = getWeeklyEventForWeek(cur.weekIndex);
    const pendingClaim = cur.windowClosed ? (cur.pendingClaim ?? null) : queueTrackAsPending(s, cur, oldEvent);
    s.weeklyEvent = {
      weekIndex,
      points: 0,
      tapProgress: 0,
      claimedTiers: [],
      pendingClaim,
      windowClosed: !open,
      schedule: "sun-tue-local",
    };
    normalizeArenaData(s, nowMs);
    return;
  }

  if (!open && !cur.windowClosed) {
    // Window ended (Wednesday 00:00 local): settle earned-unclaimed tiers into last-chance claim and reset the track.
    const oldEvent = getWeeklyEventForWeek(cur.weekIndex);
    cur.pendingClaim = queueTrackAsPending(s, cur, oldEvent);
    cur.points = 0;
    cur.tapProgress = 0;
    cur.claimedTiers = [];
    cur.windowClosed = true;
    normalizeArenaData(s, nowMs);
  } else if (open && cur.windowClosed) {
    // Clock moved back into the same window; reopen without restoring the settled track.
    cur.windowClosed = false;
  }
}

function addWeeklyEventPoints(s: GameState, pts: number, nowMs = Date.now()) {
  if (!Number.isFinite(pts) || pts <= 0) return;
  syncWeeklyEvent(s, nowMs);
  // v1.5.1: Corruption rewards come from Corruption Index completion, so no activity feeds points that week.
  if (!isEventWindowOpen(nowMs)) return;
  if (getWeeklyEventForWeek(s.weeklyEvent!.weekIndex).id === "corruption") return;
  s.weeklyEvent!.points = Math.floor((s.weeklyEvent!.points ?? 0) + pts);
}

function noteWeeklyEventTap(s: GameState, nowMs = Date.now()) {
  syncWeeklyEvent(s, nowMs);
  if (!isEventWindowOpen(nowMs)) return;
  if (getWeeklyEventForWeek(s.weeklyEvent!.weekIndex).id === "corruption") return;
  const next = (s.weeklyEvent!.tapProgress ?? 0) + 1;
  if (next >= EVENT_POINT_VALUES.tapsPerPoint) {
    s.weeklyEvent!.tapProgress = next - EVENT_POINT_VALUES.tapsPerPoint;
    s.weeklyEvent!.points += 1;
  } else {
    s.weeklyEvent!.tapProgress = next;
  }
}

function payEventTierReward(s: GameState, tierId: string, cosmeticId: string | null): string {
  const tier = WEEKLY_EVENT_TIERS.find((t) => t.id === tierId);
  if (!tier) return "";
  const parts: string[] = [];
  if (tier.shards > 0) {
    s.shards = (s.shards ?? 0) + tier.shards;
    bumpStat(s, "totalShardsEarned", tier.shards);
    parts.push(`+${tier.shards} shards`);
  }
  if (tier.prisms > 0) {
    s.prisms = (s.prisms ?? 0) + tier.prisms;
    bumpStat(s, "totalPrismsEarned", tier.prisms);
    parts.push(`+${tier.prisms} Prisms`);
  }
  if (tier.cosmeticReward) {
    normalizeCosmetics(s);
    const owned = s.unlockedCosmetics ?? [];
    if (cosmeticId && findCosmetic(cosmeticId) && !owned.includes(cosmeticId)) {
      s.unlockedCosmetics = [...owned, cosmeticId];
      const def = findCosmetic(cosmeticId);
      parts.push(`Unlocked ${def?.name ?? cosmeticId}`);
    } else {
      const fs = tier.fallbackShards ?? 15;
      const fp = tier.fallbackPrisms ?? 3;
      s.shards = (s.shards ?? 0) + fs;
      s.prisms = (s.prisms ?? 0) + fp;
      bumpStat(s, "totalShardsEarned", fs);
      bumpStat(s, "totalPrismsEarned", fp);
      parts.push(`+${fs} shards & +${fp} Prisms`);
    }
  }
  return parts.join(" · ");
}

export function claimWeeklyEventTier(prev: GameState, tierId: string, nowMs = Date.now()): GameState {
  const s = structuredClone(prev);
  syncWeeklyEvent(s, nowMs);
  const tier = WEEKLY_EVENT_TIERS.find((t) => t.id === tierId);
  if (!tier) return prev;
  // v1.5.1: Corruption weeks use Corruption Index completion tiers instead of the points track.
  if (!isEventWindowOpen(nowMs)) return prev;
  if (getWeeklyEventForWeek(s.weeklyEvent!.weekIndex).id === "corruption") return prev;
  const evState = s.weeklyEvent!;
  if (evState.points < tier.goal || evState.claimedTiers.includes(tierId)) return prev;
  evState.claimedTiers = [...evState.claimedTiers, tierId];
  const ev = getWeeklyEventForWeek(evState.weekIndex);
  const summary = payEventTierReward(s, tierId, ev.exclusiveCosmeticId);
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `Event ${tier.label} · ${summary}`, amount: 0, at: Date.now(), crit: true });
  return s;
}

export function claimPendingWeeklyEventRewards(prev: GameState): GameState {
  const pending = prev.weeklyEvent?.pendingClaim;
  if (!pending || !pending.tierIds.length) return prev;
  const s = structuredClone(prev);
  const p = s.weeklyEvent!.pendingClaim!;
  const summaries: string[] = [];
  for (const tierId of p.tierIds) {
    const msg = payEventTierReward(s, tierId, p.cosmeticId);
    if (msg) summaries.push(msg);
  }
  if (p.eventId === "corruption") markMappedCorruptionIndexTiers(s, p.tierIds);
  s.weeklyEvent!.pendingClaim = null;
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `Last Event Claimed · ${summaries.join(", ")}`, amount: 0, at: Date.now(), crit: true });
  return s;
}

export function dismissPendingWeeklyEventRewards(prev: GameState): GameState {
  if (!prev.weeklyEvent?.pendingClaim) return prev;
  const s = structuredClone(prev);
  s.weeklyEvent!.pendingClaim = null;
  return s;
}

// =========================================================
// v1.3.0 Corruption Weekly Event (9th Variant, Separate Index, Event Pull)
// =========================================================

export const CORRUPTED_VARIANT: Variant = 11;
export const CORRUPTION_PULL_COST = 15; // Shards for 1× Corruption Pull
export const CORRUPTION_PULL_FIVE = 65; // Shards for 5× Corruption Pull
export const CORRUPTION_EXCLUSIVE_CHANCE = 0.35; // 35% pull-only Corrupted bot, 65% Corrupted catalog bot

export const CORRUPTION_INDEX_ENTRY_REWARDS: Record<Exclude<Rarity, "iconic">, number> = {
  common: 2,
  uncommon: 3,
  rare: 5,
  epic: 8,
  legendary: 12,
};

export type CorruptionMilestoneDef = {
  id: string;
  label: string;
  goal: number;
  shards: number;
  prisms: number;
};

export const CORRUPTION_INDEX_MILESTONES: readonly CorruptionMilestoneDef[] = [
  { id: "c_5", label: "5 Corrupted Bots", goal: 5, shards: 10, prisms: 0 },
  { id: "c_10", label: "10 Corrupted Bots", goal: 10, shards: 20, prisms: 2 },
  { id: "c_25", label: "25 Corrupted Bots", goal: 25, shards: 40, prisms: 4 },
  { id: "c_50", label: "50 Corrupted Bots", goal: 50, shards: 75, prisms: 6 },
  { id: "c_all", label: "Full Corruption Index", goal: CORRUPTION_INDEX_BOTS.length, shards: 150, prisms: 12 },
];

export function isCorruptedVariant(v: number): boolean {
  return v === CORRUPTED_VARIANT;
}

export function normalizeEventData(s: GameState): CorruptionEventState {
  if (!s.eventData || typeof s.eventData !== "object") {
    s.eventData = {};
  }
  const raw = s.eventData.corruption;
  const seenSet = new Set<string>(
    Array.isArray(raw?.seen) ? raw!.seen.filter((n): n is string => typeof n === "string" && n.length > 0) : []
  );
  // Sync any existing Corrupted bots already on the floor into the Corruption Index.
  for (const d of s.bots ?? []) {
    if (d.variant === CORRUPTED_VARIANT && d.name) {
      seenSet.add(d.name);
    }
  }
  const claimedEntries = Array.from(
    new Set(
      Array.isArray(raw?.claimedEntries)
        ? raw!.claimedEntries.filter((n): n is string => typeof n === "string" && seenSet.has(n))
        : []
    )
  );
  const validMilestoneIds = new Set(CORRUPTION_INDEX_MILESTONES.map((m) => m.id));
  const claimedMilestones = Array.from(
    new Set(
      Array.isArray(raw?.claimedMilestones)
        ? raw!.claimedMilestones.filter((id): id is string => typeof id === "string" && validMilestoneIds.has(id))
        : []
    )
  );
  const pulls = typeof raw?.pulls === "number" && Number.isFinite(raw.pulls) && raw.pulls >= 0 ? Math.floor(raw.pulls) : 0;
  const normalized: CorruptionEventState = {
    seen: Array.from(seenSet),
    claimedEntries,
    claimedMilestones,
    pulls,
  };
  if (raw && typeof raw === "object") {
    const validTierIds = new Set(CORRUPTION_INDEX_TIERS.map((t) => t.id));
    if (Array.isArray(raw.claimedIndexTiers)) {
      normalized.claimedIndexTiers = Array.from(
        new Set(raw.claimedIndexTiers.filter((id): id is string => typeof id === "string" && validTierIds.has(id)))
      );
    }
    if (raw.indexTiersMigrated === true) normalized.indexTiersMigrated = true;
    if (Array.isArray(raw.legacyTrackPending)) {
      const oldIds = new Set(WEEKLY_EVENT_TIERS.map((t) => t.id));
      const legacy = Array.from(new Set(raw.legacyTrackPending.filter((id): id is string => typeof id === "string" && oldIds.has(id))));
      if (legacy.length) normalized.legacyTrackPending = legacy;
    }
  }
  s.eventData.corruption = normalized;
  normalizeExpeditionData(s);
  normalizeArenaData(s);
  return normalized;
}


// =========================================================
// v1.5.1 Corruption Index Completion Tiers (replace the points track for Corruption)
// =========================================================

export type CorruptionIndexTierDef = {
  id: string;
  label: string;
  pct: number;
  goal: number;
  shards: number;
  prisms: number;
  cosmeticReward?: boolean;
  fallbackShards?: number;
  fallbackPrisms?: number;
};

export const CORRUPTION_INDEX_TOTAL = CORRUPTION_INDEX_BOTS.length;

export const CORRUPTION_INDEX_TIERS: readonly CorruptionIndexTierDef[] = [
  { id: "ci_25", label: "Tier 1", pct: 25, goal: Math.ceil(CORRUPTION_INDEX_TOTAL * 0.25), shards: 10, prisms: 0 },
  { id: "ci_50", label: "Tier 2", pct: 50, goal: Math.ceil(CORRUPTION_INDEX_TOTAL * 0.5), shards: 0, prisms: 2 },
  { id: "ci_75", label: "Tier 3", pct: 75, goal: Math.ceil(CORRUPTION_INDEX_TOTAL * 0.75), shards: 20, prisms: 2 },
  {
    id: "ci_100",
    label: "Tier 4",
    pct: 100,
    goal: CORRUPTION_INDEX_TOTAL,
    shards: 0,
    prisms: 0,
    cosmeticReward: true,
    fallbackShards: 15,
    fallbackPrisms: 3,
  },
];

export const CORRUPTION_VOID_THEME_ID = "theme-corrupted-void";

/** Old points-track tier -> equivalent Corruption Index tier (T4 is handled by theme ownership + fallback). */
const OLD_TRACK_TO_INDEX_TIER: Record<string, string> = { t1: "ci_25", t2: "ci_50", t3: "ci_75" };

function corruptionIndexCount(c: CorruptionEventState): number {
  const valid = new Set(CORRUPTION_INDEX_BOTS.map((d) => d.name));
  return c.seen.filter((n) => valid.has(n)).length;
}

export function corruptionIndexProgress(s: GameState): number {
  const c = s.eventData?.corruption;
  if (!c) return 0;
  return corruptionIndexCount(c);
}

function markMappedCorruptionIndexTiers(s: GameState, oldTierIds: string[]) {
  const c = normalizeEventData(s);
  const claimed = new Set(c.claimedIndexTiers ?? []);
  for (const old of oldTierIds) {
    const mapped = OLD_TRACK_TO_INDEX_TIER[old];
    if (mapped) claimed.add(mapped);
  }
  c.claimedIndexTiers = Array.from(claimed);
}

/** Claim a Corruption Index completion tier. Allowed any week; once only; never resets. */
export function claimCorruptionIndexTier(prev: GameState, tierId: string): GameState {
  const tier = CORRUPTION_INDEX_TIERS.find((t) => t.id === tierId);
  if (!tier) return prev;
  const prevC = prev.eventData?.corruption;
  if (prevC && (prevC.claimedIndexTiers ?? []).includes(tier.id)) return prev;
  if (corruptionIndexProgress(prev) < tier.goal && !(prevC && corruptionIndexCount(prevC) >= tier.goal)) {
    // seen may include names not yet synced from floor; normalize below re-checks.
  }
  const s = structuredClone(prev);
  const c = normalizeEventData(s);
  if ((c.claimedIndexTiers ?? []).includes(tier.id)) return prev;
  if (corruptionIndexCount(c) < tier.goal) return prev;
  c.claimedIndexTiers = [...(c.claimedIndexTiers ?? []), tier.id];

  const parts: string[] = [];
  if (tier.shards > 0) {
    s.shards = Math.max(0, (s.shards ?? 0) + tier.shards);
    bumpStat(s, "totalShardsEarned", tier.shards);
    parts.push(`+${tier.shards} shards`);
  }
  if (tier.prisms > 0) {
    s.prisms = Math.max(0, (s.prisms ?? 0) + tier.prisms);
    bumpStat(s, "totalPrismsEarned", tier.prisms);
    parts.push(`+${tier.prisms} Prisms`);
  }
  if (tier.cosmeticReward) {
    normalizeCosmetics(s);
    const owned = s.unlockedCosmetics ?? [];
    if (!owned.includes(CORRUPTION_VOID_THEME_ID) && findCosmetic(CORRUPTION_VOID_THEME_ID)) {
      s.unlockedCosmetics = [...owned, CORRUPTION_VOID_THEME_ID];
      parts.push(`Unlocked ${findCosmetic(CORRUPTION_VOID_THEME_ID)?.name ?? CORRUPTION_VOID_THEME_ID}`);
    } else {
      const fs = tier.fallbackShards ?? 15;
      const fp = tier.fallbackPrisms ?? 3;
      s.shards = Math.max(0, (s.shards ?? 0) + fs);
      s.prisms = Math.max(0, (s.prisms ?? 0) + fp);
      bumpStat(s, "totalShardsEarned", fs);
      bumpStat(s, "totalPrismsEarned", fp);
      parts.push(`+${fs} shards & +${fp} Prisms`);
    }
  }

  // Same for legacy mid-week old-track rewards carried over by the v1.5.1 migration.
  const legacy = c.legacyTrackPending;
  if (legacy && legacy.length) {
    const oldLegacy = Object.keys(OLD_TRACK_TO_INDEX_TIER).find((k) => OLD_TRACK_TO_INDEX_TIER[k] === tier.id);
    if (oldLegacy && legacy.includes(oldLegacy)) {
      const rest = legacy.filter((x) => x !== oldLegacy);
      if (rest.length) c.legacyTrackPending = rest;
      else delete c.legacyTrackPending;
    }
  }

  // If a last-chance pending claim from an ended Corruption week still holds the equivalent old tier, retire it.
  const pending = s.weeklyEvent?.pendingClaim;
  if (pending && pending.eventId === "corruption") {
    const oldId = Object.keys(OLD_TRACK_TO_INDEX_TIER).find((k) => OLD_TRACK_TO_INDEX_TIER[k] === tier.id);
    if (oldId && pending.tierIds.includes(oldId)) {
      pending.tierIds = pending.tierIds.filter((x) => x !== oldId);
      if (pending.tierIds.length === 0) s.weeklyEvent!.pendingClaim = null;
    }
  }

  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `◈ Corruption Index ${tier.pct}% · ${parts.join(" · ")}`, amount: tier.shards, at: Date.now(), crit: true });
  return s;
}

/**
 * One-time v1.5.1 migration. Must run BEFORE syncWeeklyEvent so the saved week's claimed tiers are still visible.
 * - Saved week is a Corruption week: old claimed t1/t2/t3 -> ci_25/ci_50/ci_75 marked claimed.
 *   Old t4 is not mapped; if it granted the theme, the new 100% tier pays the fallback.
 * - Still inside that Corruption week: old tiers earned by points but not claimed are paid out now
 *   (same rewards as the old track) and their mapped index tiers are marked claimed.
 * - Corruption week already rolled over: unclaimed earned old tiers flow through the existing pendingClaim
 *   last-chance prompt; claiming them marks the mapped index tiers.
 */
export function migrateCorruptionIndexTiers(s: GameState, nowMs = Date.now()): void {
  migrateEventSchedule(s);
  const rawC = s.eventData?.corruption;
  if (rawC && rawC.indexTiersMigrated === true) return;
  const c = normalizeEventData(s);
  if (c.indexTiersMigrated === true) return;
  const we = s.weeklyEvent;
  if (we && typeof we === "object" && typeof we.weekIndex === "number" && Number.isFinite(we.weekIndex)) {
    if (getWeeklyEventForWeek(we.weekIndex).id === "corruption") {
      const claimedOld = Array.isArray(we.claimedTiers) ? we.claimedTiers : [];
      markMappedCorruptionIndexTiers(s, claimedOld);
      const stillSameWeek = getEventWeekIndex(nowMs) === we.weekIndex && isEventWindowOpen(nowMs);
      if (stillSameWeek) {
        const pts = Number.isFinite(we.points) ? we.points : 0;
        const earnedUnclaimed = WEEKLY_EVENT_TIERS
          .filter((t) => pts >= t.goal && !claimedOld.includes(t.id))
          .map((t) => t.id);
        if (earnedUnclaimed.length) normalizeEventData(s).legacyTrackPending = earnedUnclaimed;
      }
    }
  }
  normalizeEventData(s).indexTiersMigrated = true;
}


/** Claim old points-track rewards earned but unclaimed mid-Corruption-week before v1.5.1. Pays old rewards once; maps t1-t3. */
export function claimLegacyCorruptionTrack(prev: GameState): GameState {
  const pendingIds = prev.eventData?.corruption?.legacyTrackPending ?? [];
  if (!pendingIds.length) return prev;
  const s = structuredClone(prev);
  const c = normalizeEventData(s);
  const ids = [...(c.legacyTrackPending ?? [])];
  if (!ids.length) return prev;
  const summaries: string[] = [];
  for (const tierId of ids) {
    const msg = payEventTierReward(s, tierId, CORRUPTION_VOID_THEME_ID);
    if (msg) summaries.push(msg);
  }
  c.legacyTrackPending = undefined;
  delete c.legacyTrackPending;
  markMappedCorruptionIndexTiers(s, ids);
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `◈ Previous Corruption track · ${summaries.join(", ")}`, amount: 0, at: Date.now(), crit: true });
  return s;
}

export function markCorruptionSeen(s: GameState, name: string) {
  if (!name) return;
  const c = normalizeEventData(s);
  if (!c.seen.includes(name)) {
    c.seen.push(name);
  }
}

export function corruptionEntryRewardFor(name: string): number {
  const def = findByName(name);
  const r = (def?.rarity && def.rarity !== "iconic" ? def.rarity : "common") as Exclude<Rarity, "iconic">;
  return CORRUPTION_INDEX_ENTRY_REWARDS[r] ?? 2;
}

export function claimCorruptionIndexEntry(prev: GameState, botName: string): GameState {
  const prevC = prev.eventData?.corruption;
  if (!prevC || !prevC.seen.includes(botName) || prevC.claimedEntries.includes(botName)) {
    return prev;
  }
  const s = structuredClone(prev);
  const c = normalizeEventData(s);
  if (!c.seen.includes(botName) || c.claimedEntries.includes(botName)) return prev;
  const reward = corruptionEntryRewardFor(botName);
  c.claimedEntries.push(botName);
  s.shards = (s.shards ?? 0) + reward;
  bumpStat(s, "totalShardsEarned", reward);
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `◈ Corruption Index · ${botName} +${reward} shards`, amount: reward, at: Date.now(), crit: true });
  return s;
}

export function claimAllCorruptionIndexEntries(prev: GameState): GameState {
  const prevC = prev.eventData?.corruption;
  if (!prevC) return prev;
  const unclaimed = prevC.seen.filter((n) => !prevC.claimedEntries.includes(n));
  if (!unclaimed.length) return prev;
  const s = structuredClone(prev);
  const c = normalizeEventData(s);
  let totalShards = 0;
  let claimedCount = 0;
  for (const name of c.seen) {
    if (!c.claimedEntries.includes(name)) {
      c.claimedEntries.push(name);
      totalShards += corruptionEntryRewardFor(name);
      claimedCount += 1;
    }
  }
  if (claimedCount === 0) return prev;
  s.shards = (s.shards ?? 0) + totalShards;
  bumpStat(s, "totalShardsEarned", totalShards);
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `◈ Claimed ${claimedCount} Corruption entries · +${totalShards} shards`, amount: totalShards, at: Date.now(), crit: true });
  return s;
}

export function claimCorruptionMilestone(prev: GameState, milestoneId: string): GameState {
  const m = CORRUPTION_INDEX_MILESTONES.find((x) => x.id === milestoneId);
  if (!m) return prev;
  const prevC = prev.eventData?.corruption;
  if (!prevC || prevC.seen.length < m.goal || prevC.claimedMilestones.includes(m.id)) {
    return prev;
  }
  const s = structuredClone(prev);
  const c = normalizeEventData(s);
  if (c.seen.length < m.goal || c.claimedMilestones.includes(m.id)) return prev;
  c.claimedMilestones.push(m.id);
  if (m.shards > 0) {
    s.shards = (s.shards ?? 0) + m.shards;
    bumpStat(s, "totalShardsEarned", m.shards);
  }
  if (m.prisms > 0) {
    s.prisms = (s.prisms ?? 0) + m.prisms;
    bumpStat(s, "totalPrismsEarned", m.prisms);
  }
  const parts = [m.shards ? `+${m.shards} shards` : "", m.prisms ? `+${m.prisms} Prisms` : ""].filter(Boolean).join(" & ");
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `◈ Milestone: ${m.label} · ${parts}`, amount: m.shards, at: Date.now(), crit: true });
  return s;
}

export function corruptionPull(
  prev: GameState,
  count: 1 | 5,
  nowMs = Date.now()
): { state: GameState; pulls: StoredBot[] } {
  if (!isWeeklyEventActive("corruption", nowMs)) {
    return { state: prev, pulls: [] };
  }
  const cost = count === 5 ? CORRUPTION_PULL_FIVE : CORRUPTION_PULL_COST;
  if ((prev.shards ?? 0) < cost) {
    return { state: prev, pulls: [] };
  }
  if (prev.storage.length + count > STORAGE_MAX) {
    const s = structuredClone(prev);
    s.feedback.push({ text: "Storage full. Build or scrap first.", amount: 0, at: Date.now() });
    return { state: s, pulls: [] };
  }
  const s = structuredClone(prev);
  s.shards = Math.max(0, (s.shards ?? 0) - cost);
  const c = normalizeEventData(s);
  const pulls: StoredBot[] = [];

  const exclusiveOdds: [Rarity, number][] = [
    ["legendary", 0.10],
    ["epic", 0.30],
    ["rare", 1.0],
  ];
  const regularOdds: [Rarity, number][] = [
    ["legendary", 0.03],
    ["epic", 0.09],
    ["rare", 0.18],
    ["uncommon", 0.30],
    ["common", 1.0],
  ];

  for (let i = 0; i < count; i += 1) {
    const isExclusive = rand(s) < CORRUPTION_EXCLUSIVE_CHANCE;
    let def;
    if (isExclusive) {
      const r = rand(s);
      let acc = 0;
      let rarity: Rarity = "rare";
      for (const [rar, w] of exclusiveOdds) {
        acc += w;
        if (r <= acc) { rarity = rar; break; }
      }
      const pool = CORRUPTION_BOTS.filter((d) => d.rarity === rarity);
      def = pool[Math.floor(rand(s) * pool.length)] ?? CORRUPTION_BOTS[0]!;
    } else {
      const r = rand(s);
      let acc = 0;
      let rarity: Rarity = "common";
      for (const [rar, w] of regularOdds) {
        acc += w;
        if (r <= acc) { rarity = rar; break; }
      }
      const pool = ALL_BOTS.filter((d) => d.rarity === rarity);
      def = pool[Math.floor(rand(s) * pool.length)] ?? ALL_BOTS[0]!;
    }
    const item: StoredBot = {
      id: `cp${s.serial++}`,
      type: def.type,
      variant: CORRUPTED_VARIANT,
      rarity: def.rarity,
      price: 0,
      name: def.name,
      boughtAt: nowMs,
    };
    s.storage.push(item);
    pulls.push(item);
  }

  c.pulls += pulls.length;
  bumpStat(s, "pulls", pulls.length);
  if (pulls.length > 0) {
    bumpQuest(s, "pull", pulls.length);
    bumpWeeklyGoal(s, "pull", pulls.length);
    addWeeklyEventPoints(s, pulls.length * EVENT_POINT_VALUES.corruptionPull, nowMs);
  }
  return { state: s, pulls };
}



// =========================================================
// v1.4.0 Expedition Weekly Event (Timed Routes, Relic Mutation, Event Bots, Signal Boost)
// =========================================================

export const RELIC_MUTATION_MULT = 1.35; // +35% base income for Relic-Touched bots
export const EXPEDITION_MAX_BOOSTS = 3; // Max 3 Signal Boosts per expedition (up to 30% time shave)
export const EXPEDITION_BOOST_COOLDOWN_SEC = 60; // 60s cooldown between Signal Boosts
export const EXPEDITION_BOOST_SHAVE_PCT = 0.10; // 10% base duration shaved on sweet-spot hit
export const EXPEDITION_BOOST_PARTIAL_PCT = 0.05; // 5% base duration shaved on partial hit
export const EXPEDITION_SALVAGE_SHARDS = 15; // Fallback shards if storage is full when an expedition bot drops

export type ExpeditionRouteDef = {
  id: ExpeditionRouteId;
  name: string;
  description: string;
  slots: number;
  durationSec: number;
  shards: number;
  prisms: number;
  eventPoints: number;
  mutationChance: number;
  botChance: number;
  botRarityOdds: { rare: number; epic: number; legendary: number };
};

export const EXPEDITION_ROUTES: readonly ExpeditionRouteDef[] = [
  {
    id: "drift_belt",
    name: "Drift Belt Survey",
    description: "Quick 1-bot sweep through outer salvage lanes.",
    slots: 1,
    durationSec: 20 * 60, // 20 min (1200s)
    shards: 4,
    prisms: 0,
    eventPoints: 8,
    mutationChance: 0.15,
    botChance: 0.12,
    botRarityOdds: { rare: 0.75, epic: 0.22, legendary: 0.03 },
  },
  {
    id: "nebula_vault",
    name: "Sunken Relay Vault",
    description: "2-bot excavation of an unmapped relay cache.",
    slots: 2,
    durationSec: 45 * 60, // 45 min (2700s)
    shards: 10,
    prisms: 1,
    eventPoints: 18,
    mutationChance: 0.30,
    botChance: 0.28,
    botRarityOdds: { rare: 0.55, epic: 0.35, legendary: 0.10 },
  },
  {
    id: "deep_trench",
    name: "Deep Void Trench",
    description: "3-bot deep dive with top Relic and rare bot odds.",
    slots: 3,
    durationSec: 90 * 60, // 90 min (5400s)
    shards: 22,
    prisms: 2,
    eventPoints: 35,
    mutationChance: 0.50,
    botChance: 0.50,
    botRarityOdds: { rare: 0.35, epic: 0.45, legendary: 0.20 },
  },
];

export function findExpeditionRoute(id: ExpeditionRouteId): ExpeditionRouteDef | undefined {
  return EXPEDITION_ROUTES.find((r) => r.id === id);
}

export function normalizeExpeditionData(s: GameState): ExpeditionEventState {
  if (!s.eventData || typeof s.eventData !== "object") s.eventData = {};
  const raw = s.eventData.expedition;
  const botIdsInState = new Set((s.bots ?? []).map((d) => d.id));
  let active: ActiveExpedition | null = null;
  if (raw?.active && typeof raw.active === "object" && findExpeditionRoute(raw.active.routeId)) {
    const validIds = Array.isArray(raw.active.botIds)
      ? Array.from(new Set(raw.active.botIds.filter((id): id is string => typeof id === "string" && botIdsInState.has(id))))
      : [];
    if (validIds.length > 0 && !raw.active.claimed) {
      const route = findExpeditionRoute(raw.active.routeId)!;
      const total = typeof raw.active.total === "number" && Number.isFinite(raw.active.total) && raw.active.total > 0
        ? raw.active.total
        : route.durationSec;
      const left = typeof raw.active.left === "number" && Number.isFinite(raw.active.left)
        ? Math.max(0, Math.min(total, raw.active.left))
        : total;
      const boostsUsed = typeof raw.active.boostsUsed === "number" && Number.isFinite(raw.active.boostsUsed)
        ? Math.max(0, Math.min(EXPEDITION_MAX_BOOSTS, Math.floor(raw.active.boostsUsed)))
        : 0;
      const boostCooldownLeft = typeof raw.active.boostCooldownLeft === "number" && Number.isFinite(raw.active.boostCooldownLeft)
        ? Math.max(0, raw.active.boostCooldownLeft)
        : 0;
      active = {
        id: typeof raw.active.id === "string" && raw.active.id ? raw.active.id : `exp${s.serial++}`,
        routeId: raw.active.routeId,
        botIds: validIds,
        left,
        total,
        startedAt: typeof raw.active.startedAt === "number" && Number.isFinite(raw.active.startedAt) ? raw.active.startedAt : Date.now(),
        startedWeekIndex: typeof raw.active.startedWeekIndex === "number" && Number.isFinite(raw.active.startedWeekIndex) ? raw.active.startedWeekIndex : getEventWeekIndex(),
        boostsUsed,
        boostCooldownLeft,
      };
    }
  }
  const expNames = new Set(EXPEDITION_BOTS.map((d) => d.name));
  const discovered = new Set<string>(
    Array.isArray(raw?.discoveredBots)
      ? raw!.discoveredBots.filter((n): n is string => typeof n === "string" && expNames.has(n))
      : []
  );
  for (const d of s.bots ?? []) {
    if (expNames.has(d.name)) discovered.add(d.name);
  }
  for (const item of s.storage ?? []) {
    if (item.name && expNames.has(item.name)) discovered.add(item.name);
  }
  const normalized: ExpeditionEventState = {
    active,
    completed: typeof raw?.completed === "number" && Number.isFinite(raw.completed) && raw.completed >= 0 ? Math.floor(raw.completed) : 0,
    discoveredBots: Array.from(discovered),
    mutationsEarned: typeof raw?.mutationsEarned === "number" && Number.isFinite(raw.mutationsEarned) && raw.mutationsEarned >= 0 ? Math.floor(raw.mutationsEarned) : 0,
    lastResult: raw?.lastResult ?? null,
  };
  s.eventData.expedition = normalized;
  return normalized;
}

export function isBotOnExpedition(s: GameState, botId: string): boolean {
  const active = s.eventData?.expedition?.active;
  return !!active && !active.claimed && active.botIds.includes(botId);
}

function advanceExpeditionTimer(s: GameState, seconds: number) {
  const active = s.eventData?.expedition?.active;
  if (!active || !Number.isFinite(seconds) || seconds <= 0) return;
  active.left = Math.max(0, active.left - seconds);
  if (active.boostCooldownLeft > 0) {
    active.boostCooldownLeft = Math.max(0, active.boostCooldownLeft - seconds);
  }
}

export function startExpedition(
  prev: GameState,
  routeId: ExpeditionRouteId,
  botIds: string[],
  nowMs = Date.now()
): GameState {
  if (!isWeeklyEventActive("expedition", nowMs)) return prev;
  const route = findExpeditionRoute(routeId);
  if (!route) return prev;
  if (prev.eventData?.expedition?.active) return prev;
  const uniqueIds = Array.from(new Set(botIds));
  if (uniqueIds.length !== route.slots) return prev;
  for (const id of uniqueIds) {
    const d = prev.bots.find((x) => x.id === id);
    if (!d || d.duty !== "floor" || isCompanionBot(prev, id) || isBotOnExpedition(prev, id)) {
      return prev;
    }
  }

  const s = structuredClone(prev);
  const exp = normalizeExpeditionData(s);
  if (exp.active) return prev;
  const expId = `exp${s.serial++}`;
  for (const id of uniqueIds) {
    const d = s.bots.find((x) => x.id === id);
    if (d) {
      d.duty = "job";
      d.jobId = expId;
    }
  }
  if (Array.isArray(s.missionQueue)) {
    s.missionQueue = s.missionQueue.filter((q) => !uniqueIds.includes(q));
  }
  exp.active = {
    id: expId,
    routeId,
    botIds: uniqueIds,
    left: route.durationSec,
    total: route.durationSec,
    startedAt: nowMs,
    startedWeekIndex: getEventWeekIndex(nowMs),
    boostsUsed: 0,
    boostCooldownLeft: 0,
  };
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `✦ Expedition launched: ${route.name}`, amount: 0, at: nowMs });
  return s;
}

export function playExpeditionMinigame(
  prev: GameState,
  hitSweetSpot = true
): { state: GameState; shavedSec: number } {
  const prevActive = prev.eventData?.expedition?.active;
  if (
    !prevActive ||
    prevActive.left <= 0 ||
    prevActive.boostsUsed >= EXPEDITION_MAX_BOOSTS ||
    prevActive.boostCooldownLeft > 0
  ) {
    return { state: prev, shavedSec: 0 };
  }
  const s = structuredClone(prev);
  const exp = normalizeExpeditionData(s);
  const active = exp.active;
  if (!active || active.left <= 0 || active.boostsUsed >= EXPEDITION_MAX_BOOSTS || active.boostCooldownLeft > 0) {
    return { state: prev, shavedSec: 0 };
  }
  const pct = hitSweetSpot ? EXPEDITION_BOOST_SHAVE_PCT : EXPEDITION_BOOST_PARTIAL_PCT;
  const targetShave = Math.max(1, Math.round(active.total * pct));
  const shavedSec = Math.min(active.left, targetShave);
  active.left = Math.max(0, active.left - shavedSec);
  active.boostsUsed += 1;
  active.boostCooldownLeft = EXPEDITION_BOOST_COOLDOWN_SEC;
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({
    text: hitSweetSpot ? `⚡ Perfect Signal Boost! -${shavedSec}s` : `⚡ Signal Boost! -${shavedSec}s`,
    amount: shavedSec,
    at: Date.now(),
    crit: hitSweetSpot,
  });
  return { state: s, shavedSec };
}

export function claimExpedition(prev: GameState, nowMs = Date.now()): GameState {
  const prevActive = prev.eventData?.expedition?.active;
  if (!prevActive || prevActive.claimed || prevActive.left > 0) return prev;
  const route = findExpeditionRoute(prevActive.routeId);
  if (!route) return prev;

  const s = structuredClone(prev);
  const exp = normalizeExpeditionData(s);
  const active = exp.active;
  if (!active || active.claimed || active.left > 0) return prev;

  // Release assigned bots back to the floor
  const returning: Bot[] = [];
  for (const id of active.botIds) {
    const d = s.bots.find((x) => x.id === id);
    if (d) {
      d.duty = "floor";
      d.jobId = null;
      returning.push(d);
    }
  }

  // Clear active expedition immediately so it can never be claimed twice
  exp.active = null;
  exp.completed += 1;
  if (!Array.isArray(exp.completedRoutes)) exp.completedRoutes = [];
  if (!exp.completedRoutes.includes(route.id)) exp.completedRoutes.push(route.id);

  // Guaranteed Shard & Prism rewards
  s.shards = (s.shards ?? 0) + route.shards;
  bumpStat(s, "totalShardsEarned", route.shards);
  if (route.prisms > 0) {
    s.prisms = (s.prisms ?? 0) + route.prisms;
    bumpStat(s, "totalPrismsEarned", route.prisms);
  }

  // Award Weekly Event Track points only if Expedition week is still active (rollover claims don't feed Arena)
  if (isWeeklyEventActive("expedition", nowMs)) {
    addWeeklyEventPoints(s, route.eventPoints, nowMs);
  }

  // Roll Relic-Touched expedition mutation on an eligible returning bot
  let mutatedBotName: string | null = null;
  const eligibleForRelic = returning.filter((d) => !d.iconic && !d.expeditionMutation);
  if (eligibleForRelic.length > 0 && rand(s) < route.mutationChance) {
    const target = eligibleForRelic[Math.floor(rand(s) * eligibleForRelic.length)]!;
    target.expeditionMutation = "relic";
    mutatedBotName = target.name;
    exp.mutationsEarned += 1;
  }

  // Roll rare Expedition-only bot drop
  let droppedBotName: string | null = null;
  let salvageShards = 0;
  if (rand(s) < route.botChance) {
    const r = rand(s);
    let rarity: Rarity = "rare";
    if (r < route.botRarityOdds.legendary) rarity = "legendary";
    else if (r < route.botRarityOdds.legendary + route.botRarityOdds.epic) rarity = "epic";
    const pool = EXPEDITION_BOTS.filter((d) => d.rarity === rarity);
    const def = pool[Math.floor(rand(s) * pool.length)] ?? EXPEDITION_BOTS[0]!;
    droppedBotName = def.name;
    if (!exp.discoveredBots.includes(def.name)) {
      exp.discoveredBots.push(def.name);
    }
    if (s.storage.length < STORAGE_MAX) {
      s.storage.push({
        id: `exd${s.serial++}`,
        type: def.type,
        variant: 1,
        rarity: def.rarity,
        price: 0,
        name: def.name,
        boughtAt: nowMs,
      });
    } else {
      salvageShards = EXPEDITION_SALVAGE_SHARDS;
      s.shards = (s.shards ?? 0) + salvageShards;
      bumpStat(s, "totalShardsEarned", salvageShards);
    }
  }

  const result: ExpeditionResult = {
    routeId: route.id,
    shards: route.shards,
    prisms: route.prisms,
    mutatedBotName,
    droppedBotName,
    salvageShards,
    at: nowMs,
  };
  exp.lastResult = result;

  const parts = [`+${route.shards} shards`];
  if (route.prisms > 0) parts.push(`+${route.prisms} Prisms`);
  if (mutatedBotName) parts.push(`✦ Relic: ${mutatedBotName}`);
  if (droppedBotName) parts.push(salvageShards > 0 ? `${droppedBotName} salvaged (+${salvageShards} shards)` : `Found ${droppedBotName}!`);
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text: `✦ ${route.name} Complete · ${parts.join(" · ")}`, amount: route.shards, at: nowMs, crit: true });
  return s;
}


// =========================================================
// v1.5.0 Arena Weekly Event (Turn-Based Vanguard Bot Ladder)
// =========================================================

export function normalizeArenaData(s: GameState, nowMs = Date.now()): ArenaEventState {
  if (!s.eventData || typeof s.eventData !== "object") {
    s.eventData = {};
  }
  const currentWeek = getEventWeekIndex(nowMs);
  const raw = s.eventData.arena;
  const totalWins =
    typeof raw?.totalWins === "number" && Number.isFinite(raw.totalWins) && raw.totalWins >= 0
      ? Math.floor(raw.totalWins)
      : 0;
  const highestBossCleared =
    typeof raw?.highestBossCleared === "number" && Number.isFinite(raw.highestBossCleared) && raw.highestBossCleared >= 0
      ? Math.min(ARENA_BOSSES.length, Math.floor(raw.highestBossCleared))
      : 0;

  // v1.5.3: the ladder & attempts also reset once the Arena window ends (Wednesday 00:00 local).
  const windowClosedForArena =
    !!raw && raw.weekIndex === currentWeek && !isEventWindowOpen(nowMs) && getScheduledWeeklyEvent(nowMs).id === "arena";
  if (!raw || typeof raw.weekIndex !== "number" || raw.weekIndex !== currentWeek || windowClosedForArena) {
    const fresh: ArenaEventState = {
      weekIndex: currentWeek,
      clearedBossIds: [],
      claimedBossIds: [],
      attempts: ARENA_MAX_ATTEMPTS,
      regenLeft: 0,
      activeBattle: null,
      totalWins,
      highestBossCleared,
    };
    s.eventData.arena = fresh;
    return fresh;
  }

  const validBossIds = new Set(ARENA_BOSSES.map((b) => b.id));
  const clearedBossIds = Array.from(
    new Set(
      Array.isArray(raw.clearedBossIds)
        ? raw.clearedBossIds.filter((id): id is string => typeof id === "string" && validBossIds.has(id))
        : []
    )
  );
  const claimedBossIds = Array.from(
    new Set(
      Array.isArray(raw.claimedBossIds)
        ? raw.claimedBossIds.filter((id): id is string => typeof id === "string" && validBossIds.has(id))
        : []
    )
  );
  const attempts =
    typeof raw.attempts === "number" && Number.isFinite(raw.attempts)
      ? Math.max(0, Math.min(ARENA_MAX_ATTEMPTS, Math.floor(raw.attempts)))
      : ARENA_MAX_ATTEMPTS;
  const regenLeft =
    attempts >= ARENA_MAX_ATTEMPTS
      ? 0
      : typeof raw.regenLeft === "number" && Number.isFinite(raw.regenLeft) && raw.regenLeft > 0
        ? Math.min(ARENA_ATTEMPT_REGEN_SEC, raw.regenLeft)
        : ARENA_ATTEMPT_REGEN_SEC;

  const activeBattle =
    raw.activeBattle && typeof raw.activeBattle === "object" && validBossIds.has(raw.activeBattle.bossId)
      ? raw.activeBattle
      : null;

  const normalized: ArenaEventState = {
    weekIndex: currentWeek,
    clearedBossIds,
    claimedBossIds,
    attempts,
    regenLeft,
    activeBattle,
    totalWins,
    highestBossCleared,
  };
  s.eventData.arena = normalized;
  return normalized;
}

export function advanceArenaRegen(s: GameState, dt: number, nowMs = Date.now()) {
  if (!s.eventData?.arena || dt <= 0) return;
  const arena = normalizeArenaData(s, nowMs);
  if (arena.attempts >= ARENA_MAX_ATTEMPTS) {
    arena.regenLeft = 0;
    return;
  }
  let rem = dt;
  let cd = arena.regenLeft > 0 ? arena.regenLeft : ARENA_ATTEMPT_REGEN_SEC;
  while (rem > 0 && arena.attempts < ARENA_MAX_ATTEMPTS) {
    if (rem >= cd) {
      rem -= cd;
      arena.attempts += 1;
      cd = arena.attempts < ARENA_MAX_ATTEMPTS ? ARENA_ATTEMPT_REGEN_SEC : 0;
    } else {
      cd -= rem;
      rem = 0;
    }
  }
  arena.regenLeft = arena.attempts >= ARENA_MAX_ATTEMPTS ? 0 : cd;
}

export function getQualifyingArenaBots(s: GameState): Bot[] {
  return (s.bots ?? []).filter((d) => isQualifyingArenaBot(d, isBotOnExpedition(s, d.id)));
}

export function isArenaBossUnlocked(s: GameState, bossId: string, nowMs = Date.now()): boolean {
  const boss = findArenaBoss(bossId);
  if (!boss) return false;
  if (boss.tier <= 1) return true;
  const prevBoss = ARENA_BOSSES.find((b) => b.tier === boss.tier - 1);
  if (!prevBoss) return true;
  const currentWeek = getEventWeekIndex(nowMs);
  const arena = s.eventData?.arena;
  if (!arena || arena.weekIndex !== currentWeek) return false;
  return arena.clearedBossIds.includes(prevBoss.id);
}

export function startArenaBattle(
  prev: GameState,
  bossId: string,
  squadBotIds: string[],
  nowMs = Date.now(),
  seedOverride?: number
): GameState {
  if (!isWeeklyEventActive("arena", nowMs)) return prev;
  const boss = findArenaBoss(bossId);
  if (!boss) return prev;
  const uniqueIds = Array.from(new Set(squadBotIds));
  if (uniqueIds.length < 1 || uniqueIds.length > ARENA_MAX_SQUAD) return prev;

  const s = structuredClone(prev);
  syncWeeklyEvent(s, nowMs);
  const arena = normalizeArenaData(s, nowMs);
  if (arena.activeBattle && arena.activeBattle.status === "ongoing") return prev;
  if (arena.attempts < 1) return prev;
  if (!isArenaBossUnlocked(s, bossId, nowMs)) return prev;

  const qualifying = new Map(getQualifyingArenaBots(s).map((d) => [d.id, d]));
  const squad: Bot[] = [];
  for (const id of uniqueIds) {
    const d = qualifying.get(id);
    if (!d) return prev;
    squad.push(d);
  }

  arena.attempts = Math.max(0, arena.attempts - 1);
  if (arena.attempts < ARENA_MAX_ATTEMPTS && arena.regenLeft <= 0) {
    arena.regenLeft = ARENA_ATTEMPT_REGEN_SEC;
  }

  const seed =
    typeof seedOverride === "number" && Number.isFinite(seedOverride)
      ? seedOverride >>> 0
      : ((s.rng ^ Math.imul(s.serial + 1, 2654435761)) >>> 0) || 1337;
  s.serial += 1;

  arena.activeBattle = createArenaBattle(boss, squad, s.upgrades, seed);
  return s;
}

export function actInArenaBattle(prev: GameState, action: ArenaAction, nowMs = Date.now()): GameState {
  if (!isWeeklyEventActive("arena", nowMs)) return prev;
  const s = structuredClone(prev);
  syncWeeklyEvent(s, nowMs);
  const arena = normalizeArenaData(s, nowMs);
  if (!arena.activeBattle || arena.activeBattle.status !== "ongoing") return prev;

  const nextBattle = stepArenaBattle(arena.activeBattle, action);
  arena.activeBattle = nextBattle;

  if (nextBattle.status === "win" && !nextBattle.rewardClaimed) {
    nextBattle.rewardClaimed = true;
    const boss = findArenaBoss(nextBattle.bossId);
    arena.totalWins += 1;
    if (boss) {
      arena.highestBossCleared = Math.max(arena.highestBossCleared, boss.tier);
      if (!arena.clearedBossIds.includes(boss.id)) {
        arena.clearedBossIds.push(boss.id);
      }
      if (!arena.claimedBossIds.includes(boss.id)) {
        arena.claimedBossIds.push(boss.id);
        s.shards = Math.max(0, (s.shards ?? 0) + boss.rewardShards);
        bumpStat(s, "totalShardsEarned", boss.rewardShards);
        if (boss.rewardPrisms > 0) {
          s.prisms = Math.max(0, (s.prisms ?? 0) + boss.rewardPrisms);
          bumpStat(s, "totalPrismsEarned", boss.rewardPrisms);
        }
        addWeeklyEventPoints(s, boss.rewardPoints, nowMs);
        const parts = [`+${boss.rewardShards} shards`];
        if (boss.rewardPrisms > 0) parts.push(`+${boss.rewardPrisms} Prisms`);
        parts.push(`+${boss.rewardPoints} pts`);
        if (!Array.isArray(s.feedback)) s.feedback = [];
        s.feedback.push({
          text: `⚔ ${boss.name} Defeated · ${parts.join(" · ")}`,
          amount: boss.rewardShards,
          at: nowMs,
          crit: true,
        });
      }
    }
  }
  return s;
}

export function leaveArenaBattle(prev: GameState, nowMs = Date.now()): GameState {
  if (!prev.eventData?.arena?.activeBattle) return prev;
  const s = structuredClone(prev);
  const arena = normalizeArenaData(s, nowMs);
  arena.activeBattle = null;
  return s;
}

/** v1.5.5: Core Reforging opens at rebirth 9. Shards start at 30 and rise by 3 per extra rebirth, capped at 60. */
export const CORE_REFORGING_MIN_REBIRTH = 9;
export const CORE_REFORGING_SHARDS_START = 30;
export const CORE_REFORGING_SHARDS_STEP = 3;
export const CORE_REFORGING_SHARDS_CAP = 60;
export function coreReforgingShardsFor(rebirth: number): number {
  const r = Number.isFinite(rebirth) ? Math.floor(rebirth) : 0;
  const extra = Math.max(0, r - CORE_REFORGING_MIN_REBIRTH);
  return Math.min(CORE_REFORGING_SHARDS_CAP, CORE_REFORGING_SHARDS_START + CORE_REFORGING_SHARDS_STEP * extra);
}

export function coreReforgingPreview(s: GameState) {
  return coreReforgingShardsFor(s.rebirth ?? 0);
}

function markSeen(s: GameState, type: TypeId, name: string, variant: Variant) {
  const key = `${type}:${name}`;
  if (!s.seen[key]) s.seen[key] = [];
  if (!s.seen[key].includes(variant)) s.seen[key].push(variant);
}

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
export const INACTIVE_PRISM_INCOME = 500;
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

function nextVariantBoostCooldown(s: GameState): number {
  return VARIANT_BOOST_MIN_COOLDOWN + Math.floor(rand(s) * (VARIANT_BOOST_MAX_COOLDOWN - VARIANT_BOOST_MIN_COOLDOWN + 1));
}

export function isPrismVariant(v: number): boolean {
  return v === 8 || v === 9 || v === 10;
}

export function botIndexProgress(variants: number[] | undefined): {
  count: number;
  baseCount: number;
  hasPrism: boolean;
  prismSubVariants: Variant[];
  complete: boolean;
} {
  const list = Array.isArray(variants) ? variants : [];
  const baseCount = new Set(list.filter((v) => Number.isFinite(v) && v >= 1 && v <= 7)).size;
  const prismSubVariants = ([8, 9, 10] as Variant[]).filter((v) => list.includes(v));
  const hasPrism = prismSubVariants.length > 0;
  const count = baseCount + (hasPrism ? 1 : 0);
  return { count, baseCount, hasPrism, prismSubVariants, complete: baseCount >= 7 && hasPrism };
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

function addBot(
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

function companionBotsOf(s: GameState): Bot[] {
  return companionIds(s)
    .map((id) => (s.bots ?? []).find((d) => d.id === id))
    .filter((d): d is Bot => !!d);
}

/** Clear a bot from whichever companion slot holds it. */
function clearCompanionRef(s: GameState, ids: string[]) {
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

const ICONIC_TRAITS: Record<string, string> = {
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

function addShopOffer(s: GameState, nowMs = Date.now()) {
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


function fillShop(s: GameState, keep = 8) {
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

function typeOwned(s: GameState, type: TypeId) {
  return s.bots.filter((d) => d.type === type).length;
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

const STORAGE_MAX = 100;

function storageFull(s: GameState) {
  if (s.storage.length < STORAGE_MAX) return false;
  s.feedback.push({ text: "Storage full. Build or scrap first.", amount: 0, at: Date.now() });
  return true;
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

/** v1.0.65 Tap Overdrive: 100 manual taps start 15 s of 2x build speed and 2x tap power. */
export const OVERDRIVE_TAPS = 100;
export const OVERDRIVE_SECONDS = 15;
export const OVERDRIVE_MULT = 2;

/** Fill in Tap Overdrive fields on older saves and clamp bad values. */
export function normalizeOverdrive(s: GameState) {
  const taps = Number(s.overdriveTaps);
  s.overdriveTaps = Number.isFinite(taps) ? Math.max(0, Math.min(OVERDRIVE_TAPS - 1, Math.floor(taps))) : 0;
  const left = Number(s.overdriveLeft);
  s.overdriveLeft = Number.isFinite(left) ? Math.max(0, Math.min(OVERDRIVE_SECONDS, left)) : 0;
  if (s.overdriveLeft > 0) s.overdriveTaps = 0;
}

export function overdriveActive(s: GameState) {
  return Number.isFinite(s.overdriveLeft) && (s.overdriveLeft ?? 0) > 0;
}

/** 2 while Tap Overdrive is active, otherwise 1. */
export function overdriveMult(s: GameState) {
  return overdriveActive(s) ? OVERDRIVE_MULT : 1;
}

function tickOverdrive(s: GameState, dt: number) {
  if (!((s.overdriveLeft ?? 0) > 0)) {
    if (s.overdriveLeft !== 0 && s.overdriveLeft !== undefined) s.overdriveLeft = 0;
    return;
  }
  s.overdriveLeft = Math.max(0, s.overdriveLeft! - Math.max(0, dt));
  if (s.overdriveLeft <= 1e-9) {
    // Overdrive over: meter starts empty again.
    s.overdriveLeft = 0;
    s.overdriveTaps = 0;
  }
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
function cloneForTap(prev: GameState): GameState {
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

function formatCut(sec: number) {
  if (sec >= 60) {
    const m = Math.floor(sec / 60);
    const r = Math.round(sec % 60);
    return m + "m" + (r ? " " + r + "s" : "");
  }
  return (sec >= 10 ? Math.round(sec).toString() : (Math.round(sec * 10) / 10).toString()) + "s";
}

function chipRoll(rarity: string, s: GameState) {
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

export const UPGRADE_PITY_LIMIT = 10;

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

const RECIPE_ORDER = ["common", "uncommon", "rare", "epic", "legendary"] as const;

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

export type LoginCalendarReward = {
  day: number;
  shards: number;
  prisms: number;
  label: string;
};

export const LOGIN_CALENDAR_REWARDS: readonly LoginCalendarReward[] = [
  { day: 1, shards: 3, prisms: 0, label: "3 shards" },
  { day: 2, shards: 4, prisms: 0, label: "4 shards" },
  { day: 3, shards: 5, prisms: 0, label: "5 shards" },
  { day: 4, shards: 4, prisms: 1, label: "4 shards + 1 Prism" },
  { day: 5, shards: 6, prisms: 0, label: "6 shards" },
  { day: 6, shards: 5, prisms: 2, label: "5 shards + 2 Prisms" },
  { day: 7, shards: 12, prisms: 3, label: "12 shards + 3 Prisms" },
];

export function nextDailyCalendarState(
  daily: GameState["daily"] | undefined,
  nowMs = Date.now()
): { ready: boolean; resets: boolean; nextDay: number; currentDay: number; reward: LoginCalendarReward } {
  const dayMs = 24 * 60 * 60 * 1000;
  const todayKey = questDay(new Date(nowMs));
  const nextAt = daily?.nextAt ?? 0;
  const sameDay = !!daily?.lastClaimDay && daily.lastClaimDay === todayKey;
  const ready = nextAt <= nowMs && !sameDay;
  const late = nextAt > 0 && nowMs - nextAt > dayMs;
  const resets = !nextAt || late;
  const rawCurrent =
    typeof daily?.calendarDay === "number" && Number.isFinite(daily.calendarDay)
      ? Math.max(0, Math.min(7, Math.floor(daily.calendarDay)))
      : daily?.streak
      ? ((Math.max(1, daily.streak) - 1) % 7) + 1
      : 0;
  const currentDay = resets ? 0 : rawCurrent;
  const nextDay = resets ? 1 : (rawCurrent % 7) + 1;
  const reward = LOGIN_CALENDAR_REWARDS[nextDay - 1] ?? LOGIN_CALENDAR_REWARDS[0]!;
  return { ready, resets, nextDay, currentDay, reward };
}

export function claimDaily(prev: GameState, nowMs = Date.now()): GameState {
  const status = nextDailyCalendarState(prev.daily, nowMs);
  if (!status.ready) return prev;
  const s = structuredClone(prev);
  const dayMs = 24 * 60 * 60 * 1000;
  const late = s.daily.nextAt && nowMs - s.daily.nextAt > dayMs;
  if (!s.daily.nextAt || late) {
    s.daily.streak = 1;
    if (s.daily.cycle > 0 && late) s.daily.cycle = 0;
  } else {
    s.daily.streak = Math.min(30, (s.daily.streak || 0) + 1);
  }
  s.daily.calendarDay = status.nextDay;
  s.daily.lastClaimDay = questDay(new Date(nowMs));
  s.daily.nextAt = nowMs + dayMs;
  s.daily.done = true;
  s.daily.day = new Date(s.daily.nextAt).toISOString();

  const reward = status.reward;
  if (reward.shards > 0) {
    s.shards += reward.shards;
    bumpStat(s, "totalShardsEarned", reward.shards);
  }
  if (reward.prisms > 0) {
    s.prisms = (s.prisms ?? 0) + reward.prisms;
    bumpStat(s, "totalPrismsEarned", reward.prisms);
  }
  if (s.daily.streak >= 30) {
    s.daily.streak = 0;
    s.daily.cycle += 1;
  }
  return s;
}

export function assignJob(prev: GameState, botId: string): GameState {
  const s = structuredClone(prev);
  const d = s.bots.find((x) => x.id === botId);
  if (!d || d.duty !== "floor" || s.jobs.length >= 2) return prev;
  d.duty = "job";
  const roles: Record<string, { title: string; base: number; shard: number }> = {
    vanguard: { title: "Patrol", base: 35, shard: 0.15 },
    navigator: { title: "Navigate", base: 30, shard: 0.25 },
    building: { title: "Construct", base: 28, shard: 0.12 },
  };
  const role = roles[d.type] ?? { title: "Contract", base: 30, shard: 0.15 };
  const pay = Math.floor((role.base + Math.floor(rand(s) * 25)) * MISSION_PAYOUT_MULT * missionRewardMult(s));
  const shardBase = hasIconicOverdrive(s, "VANTA-JUDGE")
    ? 1
    : Math.min(1, role.shard + (hasIconicPassive(s, "VANTA-JUDGE") ? 0.25 : 0));
  s.jobs.push({
    id: `j${s.serial++}`,
    title: role.title,
    left: Math.max(1, Math.floor(28 * mercuryMissionDurationMult(s))),
    pay,
    assigned: [botId],
    shardChance: shardBase,
    failChance: hasIconicOverdrive(s, "MERCURY-31") ? 0 : 0.12 + (d.variant === 1 ? 0.08 : 0),
  });
  return s;
}

function rollRebirthNeed(s: GameState) {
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

type SimState = GameState & { minigames?: MiniGame[] };

function missionsOf(s: GameState): MiniGame[] {
  const st = s as SimState;
  if (!st.minigames) st.minigames = [];
  return st.minigames;
}

function fmtCredits(n: number) {
  return Math.floor(n).toLocaleString("en-US");
}

/** v1.0.64: mission credit payouts are multiplied by this (was 1). */
export const MISSION_PAYOUT_MULT = 5;
/** v1.0.64: chips dropped by a successful mission are multiplied by this. */
export const MISSION_CHIP_MULT = 2;

/** Record a mission result so the UI can tell the player whether it succeeded or failed. */
function pushMissionNotice(s: GameState, success: boolean, text: string, botId?: string) {
  if (!Array.isArray(s.missionNotices)) s.missionNotices = [];
  s.missionNoticeSeq = (s.missionNoticeSeq ?? 0) + 1;
  const notice: MissionNotice = { id: "n" + s.missionNoticeSeq + "-" + Date.now(), success, text, at: Date.now() };
  if (botId) notice.botId = botId;
  s.missionNotices.push(notice);
  s.missionNotices = s.missionNotices.slice(-8);
}

export function dismissMissionNotice(prev: GameState, id?: string): GameState {
  const s = structuredClone(prev);
  s.missionNotices = id ? (s.missionNotices ?? []).filter((n) => n.id !== id) : [];
  return s;
}

function botNames(s: GameState, ids: string[] | undefined) {
  const names = (ids ?? []).map((id) => s.bots.find((d) => d.id === id)?.name).filter(Boolean) as string[];
  return names.length ? names.join(", ") : "Bot";
}

/**
 * Finish one minigame mission: roll success/failure, pay rewards on success,
 * update stats/quests, free the assigned bots, and record a notice.
 */
function resolveMission(s: GameState, m: MiniGame) {
  const who = botNames(s, m.assigned);
  const noticeBot = (m.assigned ?? []).find((id) => s.bots.some((d) => d.id === id)) ?? m.assigned?.[0];
  let missionWon = false;
  try {
    if (!Array.isArray(s.feedback)) s.feedback = [];
    s.shards = s.shards ?? 0;
    const failed = hasIconicOverdrive(s, "MERCURY-31") ? false : rand(s) < (m.fail ?? 0);
    missionWon = !failed;
    if (!failed) {
      const before = { chips: s.chips ?? 0, shards: s.shards ?? 0 };
      s.credits += m.reward ?? 0;
      trackCredits(s, m.reward ?? 0);
      const assigned = (m.assigned ?? []).map((id) => s.bots.find((d) => d.id === id)).filter(Boolean);
      const rarity = assigned[0]?.rarity ?? "common";
      s.chips = (s.chips ?? 0) + Math.round(chipRoll(rarity, s) * MISSION_CHIP_MULT * missionRewardMult(s));
      const pullBot = assigned.some((d) => findByName(d?.name ?? "")?.gachaOnly);
      const shardChance = missionShardChance(s, m.role, pullBot);
      if (rand(s) < shardChance) {
        const baseShards = pullBot ? 2 + Math.floor(rand(s) * 3) : m.role === "navigator" ? 2 : 1;
        s.shards += baseShards * missionShardDropMult(s);
      }
      const titleLower = (m.title ?? "").toLowerCase();
      const tier = titleLower.startsWith("hard") || (m.fee ?? 0) >= 50000
        ? "hard"
        : titleLower.startsWith("medium") || (m.fee ?? 0) >= 8000
        ? "medium"
        : "easy";
      let prismsDrop = 0;
      if (tier === "hard") {
        prismsDrop = 2 + Math.floor(rand(s) * 2);
      } else if (tier === "medium") {
        if (rand(s) < 0.45) prismsDrop = 1 + Math.floor(rand(s) * 2);
      } else {
        if (rand(s) < 0.20) prismsDrop = 1;
      }
      if (prismsDrop > 0) {
        prismsDrop *= getCurrentWeeklyEvent().modifiers.missionPrismMult;
        s.prisms = (s.prisms ?? 0) + prismsDrop;
      }
      const chips = (s.chips ?? 0) - before.chips;
      const shards = (s.shards ?? 0) - before.shards;
      const extras = [
        chips > 0 ? "+" + chips + " chips" : "",
        shards > 0 ? "+" + shards + " shard" + (shards === 1 ? "" : "s") : "",
        prismsDrop > 0 ? "+" + prismsDrop + " prism" + (prismsDrop === 1 ? "" : "s") : "",
      ].filter(Boolean);
      const text = "Mission succeeded: " + who + " · " + m.title + " · +" + fmtCredits(m.reward ?? 0) + " credits" + (extras.length ? " · " + extras.join(" · ") : "");
      pushMissionNotice(s, true, text, noticeBot);
      bumpStat(s, "missionsWon");
      if (chips > 0) bumpStat(s, "totalChipsEarned", chips);
      if (shards > 0) bumpStat(s, "totalShardsEarned", shards);
      if (prismsDrop > 0) bumpStat(s, "totalPrismsEarned", prismsDrop);
      s.feedback.push({ text: "Mission succeeded · +" + fmtCredits(m.reward ?? 0), amount: m.reward ?? 0, at: Date.now() });
    } else {
      const text = "Mission failed: " + who + " · " + m.title + " · no reward";
      pushMissionNotice(s, false, text, noticeBot);
      bumpStat(s, "missionsFailed");
      s.feedback.push({ text: m.title + " failed", amount: 0, at: Date.now() });
    }
  } catch { /* ignore mission resolution error */ } finally {
    ensureMeta(s);
    s.stats!.missions += 1;
    noteMissionFinished(s, missionWon);
    try { checkAchievements(s); } catch { /* ignore achievement check error */ }
  }
  for (const id of m.assigned ?? []) {
    const d = s.bots.find((x) => x.id === id);
    if (d) {
      d.duty = "floor";
      d.jobId = null;
    }
  }
}

/** Shard drop chance for a successful mission. v1.0.64 raised the base chances and amounts. */
export function missionShardChance(s: GameState, role: TypeId, pullBot = false) {
  if (hasIconicOverdrive(s, "VANTA-JUDGE")) return 1;
  const base = pullBot ? 1 : role === "navigator" ? 0.6 : 0.3;
  if (hasIconicPassive(s, "VANTA-JUDGE")) return Math.min(1, base + 0.25);
  return base;
}

function resolveJob(s: GameState, j: GameState["jobs"][number]) {
  const who = botNames(s, j.assigned);
  const noticeBot = (j.assigned ?? []).find((id) => s.bots.some((d) => d.id === id)) ?? j.assigned?.[0];
  const failed = hasIconicOverdrive(s, "MERCURY-31") ? false : rand(s) < (j.failChance ?? 0.12);
  if (!failed) {
    s.credits += j.pay ?? 0;
    const shardOdds = hasIconicOverdrive(s, "VANTA-JUDGE")
      ? 1
      : Math.min(1, (j.shardChance ?? 0.15) + (hasIconicPassive(s, "VANTA-JUDGE") ? 0.25 : 0));
    const gotShard = rand(s) < shardOdds;
    const shardGain = gotShard ? missionShardDropMult(s) : 0;
    if (shardGain > 0) s.shards += shardGain;
    if (shardGain > 0) bumpStat(s, "totalShardsEarned", shardGain);
    bumpStat(s, "missionsWon");
    pushMissionNotice(s, true, "Mission succeeded: " + who + " · " + j.title + " · +" + fmtCredits(j.pay ?? 0) + " credits" + (gotShard ? " · +1 shard" : ""), noticeBot);
  } else {
    bumpStat(s, "missionsFailed");
    pushMissionNotice(s, false, "Mission failed: " + who + " · " + j.title + " · no reward", noticeBot);
  }
  ensureMeta(s);
  s.stats!.missions += 1;
  noteMissionFinished(s);
  try { checkAchievements(s); } catch { /* ignore achievement check error */ }
  for (const id of j.assigned ?? []) {
    const d = s.bots.find((x) => x.id === id);
    if (d) {
      d.duty = "floor";
      d.jobId = null;
    }
  }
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

function drainBuildQueue(s: GameState) {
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

/**
 * Drop broken or duplicate active missions. Queued missions used to be started
 * without copying the id counter back, so several active missions could share
 * one id. The Bots tab keys mission cards by id and Cancel removes by id, so
 * duplicates made cards stick around or vanish together and left bots marked
 * "job" with no mission.
 */
export function sanitizeMissions(s: GameState) {
  const list = missionsOf(s);
  const botIds = new Set((s.bots ?? []).map((d) => d.id));
  const seenIds = new Set<string>();
  const roleCounts: Record<string, number> = {};
  const maxPerRole = hasIconicOverdrive(s, "ORRIN-STAR") ? 2 : 1;
  const maxTotal = hasIconicOverdrive(s, "ORRIN-STAR") ? 4 : 3;
  const seenBots = new Set<string>();
  const kept: MiniGame[] = [];
  let maxSerial = Number.isFinite(s.serial) ? s.serial : 1;
  for (const m of list) {
    const n = typeof m?.id === "string" ? /(\d+)$/.exec(m.id) : null;
    if (n) maxSerial = Math.max(maxSerial, Number(n[1]) + 1);
  }
  s.serial = maxSerial;
  for (const m of list) {
    if (!m || typeof m !== "object") continue;
    const assigned = (Array.isArray(m.assigned) ? m.assigned : []).filter((id) => botIds.has(id));
    if (!assigned.length) continue;
    if (kept.length >= maxTotal || (roleCounts[m.role] ?? 0) >= maxPerRole || assigned.some((id) => seenBots.has(id))) continue;
    m.assigned = assigned;
    if (!Number.isFinite(m.total) || m.total <= 0) m.total = Number.isFinite(m.left) && m.left > 0 ? m.left : 40;
    if (!Number.isFinite(m.left) || m.left < 0) m.left = 0;
    if (m.left > m.total) m.total = m.left;
    if (typeof m.id !== "string" || !m.id || seenIds.has(m.id)) m.id = "m" + s.serial++;
    seenIds.add(m.id);
    roleCounts[m.role] = (roleCounts[m.role] ?? 0) + 1;
    for (const id of assigned) seenBots.add(id);
    kept.push(m);
  }
  (s as SimState).minigames = kept;
}

function drainMissionQueue(s: GameState) {
  ensureMeta(s);
  const missions = missionsOf(s);
  const queue = s.missionQueue!;
  if (!queue.length) return;
  const kept: string[] = [];
  for (const id of queue) {
    const d = s.bots.find((x) => x.id === id);
    if (!d) continue;
    // Busy on a mission right now: keep it queued and try the bots behind it.
    if (missions.some((m) => (m.assigned ?? []).includes(id))) {
      kept.push(id);
      continue;
    }
    if (d.duty !== "floor") {
      d.duty = "floor";
      d.jobId = null;
    }
    // This role's mission slot is busy: keep it queued, try other roles behind it.
    if (!canStartMissionForRole(s, d.type)) {
      kept.push(id);
      continue;
    }
    const next = startMiniGame(s, d.type, id, "easy");
    const started = next !== s && ((next as SimState).minigames?.length ?? 0) > missions.length;
    if (!started) {
      kept.push(id);
      continue;
    }
    (s as SimState).minigames = (next as SimState).minigames;
    s.bots = next.bots;
    s.credits = next.credits;
    // startMiniGame mints the mission id from serial on its own copy. Without
    // copying serial back, the next queued mission reused the same id.
    s.serial = next.serial;
    if (next.stats) s.stats = next.stats;
  }
  s.missionQueue = kept;
}

/**
 * Give every bot, stored bot, and shop offer a unique id, and make sure
 * `serial` is past every id already in use. Rebirth used to reset `serial`
 * to 1 while keeping existing bots, so bots built afterwards reused ids
 * of bots that were kept. The Bots tab resolves the tapped bot with
 * `game.bots.find((d) => d.id === picked.id)`, which returns the first
 * match, so tapping a newer duplicate pulled up the older bot.
 *
 * The first item holding an id keeps it, so references to that id (companion,
 * mission queue, active missions, jobs, build queue) still point at the same
 * bot or stored item they resolved to before.
 */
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
let coreReforgingSeq = 0;

function maybeStartEvent(s: GameState, dt: number) {
  if (s.event) return;
  s.eventCooldown = (s.eventCooldown ?? 600) - dt;
  if (s.eventCooldown > 0) return;
  const kinds: Array<"credits" | "shop" | "build" | "shards" | "chips"> = ["credits", "shop", "build", "shards", "chips"];
  const kind = kinds[Math.floor(rand(s) * kinds.length)]!;
  const mult = kind === "credits" ? 1.8 : kind === "shop" ? 1 : kind === "build" ? 1.6 : 1;
  s.event = { kind, left: 50 + Math.floor(rand(s) * 40), multiplier: mult };
  s.eventCooldown = 600 + Math.floor(rand(s) * 300); // 10-15 min
}

function maybeStartVariantBoost(s: GameState, dt: number) {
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

/**
 * Advance missions by the given seconds, resolving finished ones and starting
 * queued ones, and letting newly started queued missions use whatever away time
 * is left. Previously queued missions only started after the offline countdown
 * and always came back with a full timer.
 */
function advanceMissions(s: GameState, seconds: number, weeklyMissionSpeedMult?: number) {
  const wMult = weeklyMissionSpeedMult ?? getCurrentWeeklyEvent().modifiers.missionSpeedMult;
  let budget = Math.max(0, seconds) * floorSynergies(s).missionSpeedMult * wMult;
  for (let guard = 0; guard < 500; guard++) {
    sanitizeMissions(s);
    repairQueues(s);
    drainMissionQueue(s);
    const missions = missionsOf(s);
    const running = missions.filter((m) => m.left > 0);
    if (!running.length) {
      const done = missions.filter((m) => m.left <= 0);
      for (const m of done) resolveMission(s, m);
      (s as SimState).minigames = [];
      if (done.length) {
        repairQueues(s);
        drainMissionQueue(s);
        if (missionsOf(s).some((m) => m.left > 0) && budget > 0) continue;
      }
      break;
    }
    if (budget <= 0) break;
    const nextEnd = Math.min(...running.map((m) => m.left));
    const slice = Math.min(budget, nextEnd);
    for (const m of missions) m.left = Math.max(0, m.left - slice);
    budget -= slice;
    const kept: MiniGame[] = [];
    for (const m of missions) {
      if (m.left <= 0) resolveMission(s, m);
      else kept.push(m);
    }
    (s as SimState).minigames = kept;
  }
  repairQueues(s);
  drainMissionQueue(s);
}

/**
 * v1.7.4 offline build helpers. Station speed without the temporary 2x build event and
 * Tap Overdrive, which applyOffline applies only for as long as they still have left.
 */
function offlineStationBuildSpeed(s: GameState, weeklyBuildMult: number) {
  let speed = companionBotsOf(s).reduce((m, companion) => (companion.type === "building" ? m * companionBonus(companion) : m), 1);
  speed *= floorSynergies(s).buildSpeedMult;
  speed *= indexCollectionBonus(s).buildSpeedMult;
  speed *= kivoBuildSpeedMult(s);
  speed *= weeklyBuildMult;
  return Number.isFinite(speed) && speed > 0 ? speed : 1;
}

function offlineBuildEventActive(s: GameState) {
  return !!s.event && s.event.kind === "build" && Number.isFinite(s.event.multiplier) && s.event.multiplier > 0 && s.event.left > 0;
}

function offlineTempBuildMult(s: GameState) {
  return (offlineBuildEventActive(s) ? s.event!.multiplier : 1) * overdriveMult(s);
}

/** Wall seconds until the next temporary build boost ends (Infinity if none is active). */
function offlineTempBoostLeft(s: GameState) {
  let left = Infinity;
  if (s.event && s.event.left > 0) left = Math.min(left, s.event.left);
  if ((s.overdriveLeft ?? 0) > 0) left = Math.min(left, s.overdriveLeft!);
  return left;
}

/** Count offline wall time against the random event timer and Tap Overdrive. */
function tickOfflineTempBoosts(s: GameState, seconds: number) {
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

export function clearOfflineNotice(prev: GameState): GameState {
  const s = structuredClone(prev);
  s.offlineEarned = 0;
  s.offlineBuilt = 0;
  s.offlineSummary = null;
  return s;
}

export function creditPackAmount(kind: "credits_s" | "credits_m" | "credits_l", rebirth: number) {
  const r = Math.max(0, rebirth);
  if (kind === "credits_s") return Math.floor(8_000 * Math.pow(2.5, r));
  if (kind === "credits_m") return Math.floor(60_000 * Math.pow(2.8, r));
  return Math.floor(400_000 * Math.pow(3.2, r));
}

/** v1.0.64: shard cost to finish all builds (was 800). Shared by the Shard Shop and buyShardPack. */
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

export function recallBot(prev: GameState, id: string): GameState {
  const s = structuredClone(prev);
  const d = s.bots.find((x) => x.id === id);
  if (!d) return prev;
  // v1.7.4: bots away on an expedition stay locked until the run is claimed.
  if (isBotOnExpedition(prev, id)) return prev;
  d.duty = "floor";
  d.jobId = null;
  s.minigames = (s.minigames ?? []).filter((m) => !m.assigned.includes(id));
  if (s.missionQueue) s.missionQueue = s.missionQueue.filter((q) => q !== id);
  return s;
}

export function freeStuckBots(prev: GameState): GameState {
  const s = structuredClone(prev);
  const snap = () => JSON.stringify([s.bots.map((d) => [d.id, d.duty, d.jobId]), s.buildQueue ?? [], s.missionQueue ?? [], (s as SimState).minigames?.length ?? 0, s.builds.length]);
  const before = snap();
  sanitizeMissions(s);
  repairQueues(s);
  drainBuildQueue(s);
  drainMissionQueue(s);
  // Resolve missions that are already finished instead of leaving them on screen.
  const done = missionsOf(s).filter((m) => m.left <= 0);
  if (done.length) {
    for (const m of done) resolveMission(s, m);
    (s as SimState).minigames = missionsOf(s).filter((m) => m.left > 0);
    repairQueues(s);
    drainMissionQueue(s);
  }
  return snap() === before ? prev : s;
}

export function cancelMiniGame(prev: GameState, id: string): GameState {
  const s = structuredClone(prev);
  sanitizeMissions(s);
  const list = s.minigames ?? [];
  const index = list.findIndex((m) => m.id === id);
  if (index < 0) return prev;
  const mission = list[index]!;
  // Remove only this mission object, even if an older save still has duplicate ids.
  s.minigames = list.filter((_, i) => i !== index);
  const stillAssigned = new Set((s.minigames ?? []).flatMap((m) => m.assigned ?? []));
  for (const botId of mission.assigned ?? []) {
    if (stillAssigned.has(botId)) continue;
    const d = s.bots.find((x) => x.id === botId);
    if (d) {
      d.duty = "floor";
      d.jobId = null;
    }
  }
  repairQueues(s);
  drainMissionQueue(s);
  return s;
}

/**
 * v1.0.75: credit payout basis for one mission.
 * Non-Iconic bots keep the catalog formula (output × variant income), unchanged.
 * Iconic bots used to read their catalog output (2), so they paid a flat ~120 credits that never grew.
 * They now use their effective floor base income (15% of combined non-Iconic floor base, ×2 if mutated),
 * converted into the same catalog units a common bot with that base income would have
 * (base income = output × variant income × rarity × 0.22, and common rarity = 1).
 */
export const MISSION_BASE_INCOME_SCALE = 0.22;

export function missionRewardBasis(s: GameState, d: Bot): number {
  const def = findByName(d.name);
  if (d.iconic || d.rarity === "iconic" || def?.iconic) {
    return botEffectiveBaseIncome(s, d) / MISSION_BASE_INCOME_SCALE;
  }
  return (def?.output ?? 5) * variantIncome(d.variant);
}

export function startMiniGame(prev: GameState, role: TypeId, botId: string, tier: "easy" | "medium" | "hard" = "easy"): GameState {
  const s = structuredClone(prev);
  if (!s.minigames) s.minigames = [];
  const d = s.bots.find((x) => x.id === botId);
  if (!d || d.type !== role || d.duty !== "floor") return prev;
  if (!canStartMissionForRole(s, role)) return prev;
  const fee = tier === "hard" ? 50000 : tier === "medium" ? 8000 : 0;
  const fail = hasIconicOverdrive(s, "MERCURY-31") ? 0 : (tier === "hard" ? 0.16 : tier === "medium" ? 0.08 : 0.02);
  if (s.credits < fee) return prev;
  s.credits -= fee;
  noteSpend(s, fee);
  const companionMission = companionBotsOf(s).reduce((m, companion) => (companion.type === "vanguard" && !companion.iconic ? m * companionBonus(companion) : m), 1);
  const reward = Math.floor(
    missionRewardBasis(s, d) *
      12 *
      MISSION_PAYOUT_MULT *
      (tier === "hard" ? 2.4 : tier === "medium" ? 1.6 : 1) *
      companionMission *
      missionRewardMult(s)
  );
  const total = Math.max(1, Math.floor((40 + d.variant * 8) * mercuryMissionDurationMult(s)));
  d.duty = "job";
  if (s.missionQueue) s.missionQueue = s.missionQueue.filter((q) => q !== botId);
  s.minigames.push({
    id: `m${s.serial++}`,
    role,
    title: `${tier} ${role === "vanguard" ? "Raid" : role === "navigator" ? "Survey" : "Haul"}`,
    left: total,
    total,
    assigned: [botId],
    reward,
    fee,
    fail,
  });
  return s;
}

/** True when this bot matches a bot still needed for the next rebirth (same check as the Shop belt). */
export function isRebirthNeeded(game: GameState, name: string | undefined, variant: number): boolean {
  if (!name) return false;
  return (game.rebirthNeed ?? []).some((n) => {
    const need = typeof n === "string" ? { name: n, variant: 1 } : n;
    return need.name === name && variant >= (need.variant ?? 1);
  });
}

function moveIdFront(queue: string[], id: string): string[] {
  if (!queue.includes(id)) return queue;
  return [id, ...queue.filter((q) => q !== id)];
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

export function removeMissionQueue(prev: GameState, botId: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  s.missionQueue = s.missionQueue!.filter((q) => q !== botId);
  return s;
}

export function moveMissionQueueFront(prev: GameState, botId: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  s.missionQueue = moveIdFront(s.missionQueue!, botId);
  return s;
}

export function clearMissionQueue(prev: GameState): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  s.missionQueue = [];
  return s;
}

export function queueBuild(prev: GameState, storageId: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  if (!s.storage.some((x) => x.id === storageId)) return prev;
  if (!s.buildQueue!.includes(storageId)) s.buildQueue!.push(storageId);
  return s;
}

export function queueMission(prev: GameState, botId: string): GameState {
  const s = structuredClone(prev);
  ensureMeta(s);
  const d = s.bots.find((x) => x.id === botId);
  if (!d || d.duty !== "floor") return prev;
  if (!s.missionQueue!.includes(botId)) s.missionQueue!.push(botId);
  return s;
}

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
// ---------------------------------------------------------------------------

export const COMPANION_SLOT_2_COST = 250;
export const FUSION_INSURANCE_COST = 40;
export const REBIRTH_SKIP_COST = 60;
export const MUTATION_UPGRADE_COST = 150;

function pushFeedback(s: GameState, text: string) {
  if (!Array.isArray(s.feedback)) s.feedback = [];
  s.feedback.push({ text, amount: 0, at: Date.now(), crit: true });
}

/** One-time permanent purchase: unlocks a second companion slot. */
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
