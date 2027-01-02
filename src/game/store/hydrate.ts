import {
  freeStuckBots,
  repairIds,
  restoreAchievements,
  normalizeStats,
  migrateUpgradePity,
  restoreIconicFlags,
  normalizeOverdrive,
  normalizeCosmetics,
  syncWeeklyEvent,
  syncWeeklyGoals,
  normalizeEventData,
  migrateCorruptionIndexTiers,
  normalizePrismRerolls,
} from "../sim";
import type { GameState } from "../types";
import { migrateLegacySaveData } from "../legacyMigration";
import { normalizeStoryAndOnboarding } from "../story";
import { normalizeHandForge } from "../handForge";
import { normalizeIncidents } from "../incidents";
import type { SaveSummary } from "./types";

export function summarizeSave(game: GameState): SaveSummary {
  return {
    credits: Number.isFinite(game.credits) ? game.credits : 0,
    bots: Array.isArray(game.bots) ? game.bots.length : 0,
    rebirth: Number.isFinite(game.rebirth) ? game.rebirth : 0,
    archive: Number.isFinite(game.archive) ? game.archive : 0,
    lastWall: Number.isFinite(game.lastWall) ? game.lastWall : 0,
  };
}

/**
 * Single shared hydration path for boot load, import, and backup restore.
 * Returns null if the data is not a valid Bot Tycoon save.
 */
export function hydrateSave(parsed: unknown): GameState | null {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  const raw = parsed as Partial<GameState>;
  const hasVersion = raw.version === 5;
  const hasCredits = typeof raw.credits === "number" && Number.isFinite(raw.credits);
  if (!hasVersion && !hasCredits) return null;

  try {
    const loaded = structuredClone(raw) as Partial<GameState>;
    migrateLegacySaveData(loaded as unknown as Record<string, unknown>);
    loaded.version = 5;
    if (typeof loaded.credits !== "number" || !Number.isFinite(loaded.credits)) loaded.credits = 0;
    else if (loaded.credits < 0) loaded.credits = 0;
    if (typeof loaded.shards !== "number" || !Number.isFinite(loaded.shards)) loaded.shards = 0;
    else if (loaded.shards < 0) loaded.shards = 0;
    if (typeof loaded.rebirth !== "number" || !Number.isFinite(loaded.rebirth)) loaded.rebirth = 0;
    else if (loaded.rebirth < 0) loaded.rebirth = 0;
    if (typeof loaded.archive !== "number" || !Number.isFinite(loaded.archive)) loaded.archive = 0;
    else if (loaded.archive < 0) loaded.archive = 0;
    if (typeof loaded.maxBots !== "number" || !Number.isFinite(loaded.maxBots)) loaded.maxBots = 10;
    if (typeof loaded.offlineCap !== "number" || !Number.isFinite(loaded.offlineCap) || loaded.offlineCap <= 0) {
      loaded.offlineCap = 21600;
    }
    if (typeof loaded.seed !== "number" || !Number.isFinite(loaded.seed)) loaded.seed = 1;
    if (typeof loaded.rng !== "number" || !Number.isFinite(loaded.rng)) loaded.rng = loaded.seed || 1;
    if (typeof loaded.serial !== "number" || !Number.isFinite(loaded.serial)) loaded.serial = 1;
    if (typeof loaded.lastWall !== "number" || !Number.isFinite(loaded.lastWall)) loaded.lastWall = Date.now();
    if (typeof loaded.company !== "string" || !loaded.company) loaded.company = "Tavren Forge";

    if (!Array.isArray(loaded.storage)) loaded.storage = [];
    if (!Array.isArray(loaded.builds)) loaded.builds = [];
    if (!Array.isArray(loaded.fusionBuilds)) loaded.fusionBuilds = [];
    if (!Array.isArray(loaded.bots)) loaded.bots = [];
    if (!loaded.shop || typeof loaded.shop !== "object") {
      loaded.shop = { offers: [], nextRefresh: 4, iconic: null, iconicUntil: 0 };
    }
    if (!Array.isArray(loaded.shop.offers)) loaded.shop.offers = [];
    if (typeof loaded.shop.nextRefresh !== "number" || !Number.isFinite(loaded.shop.nextRefresh)) {
      loaded.shop.nextRefresh = 4;
    }
    if (loaded.shop.iconic === undefined) loaded.shop.iconic = null;
    if (typeof loaded.shop.iconicUntil !== "number" || !Number.isFinite(loaded.shop.iconicUntil)) {
      loaded.shop.iconicUntil = 0;
    }
    if (!loaded.seen || typeof loaded.seen !== "object") loaded.seen = {};
    if (!Array.isArray(loaded.feedback)) loaded.feedback = [];
    if (!Array.isArray(loaded.jobs)) loaded.jobs = [];
    if (!Array.isArray(loaded.minigames)) loaded.minigames = [];
    if (!Array.isArray(loaded.goals)) loaded.goals = [];
    if (!Array.isArray(loaded.boughtOffers)) loaded.boughtOffers = [];
    if (typeof loaded.tapLevel !== "number" || !Number.isFinite(loaded.tapLevel)) loaded.tapLevel = 0;
    if (!loaded.upgrades || typeof loaded.upgrades !== "object") {
      loaded.upgrades = { tap: 0, money: 0, shop: 0, slots: 3, fusionSlots: 1 };
    }
    if (loaded.upgrades.fusionSlots === undefined) loaded.upgrades.fusionSlots = 1;
    if (!loaded.daily || typeof loaded.daily !== "object") {
      loaded.daily = { day: "", done: false, streak: 0, cycle: 0, nextAt: 0 };
    }
    if (loaded.daily.cycle === undefined) loaded.daily.cycle = 0;
    if (loaded.daily.nextAt === undefined) loaded.daily.nextAt = 0;
    if (loaded.notifiedRebirth === undefined) loaded.notifiedRebirth = false;
    if (loaded.notifiedIconic === undefined) loaded.notifiedIconic = false;
    if (typeof loaded.chips !== "number" || !Number.isFinite(loaded.chips)) loaded.chips = 0;
    else if (loaded.chips < 0) loaded.chips = 0;
    if (typeof loaded.prisms !== "number" || !Number.isFinite(loaded.prisms)) loaded.prisms = 0;
    else if (loaded.prisms < 0) loaded.prisms = 0;
    if (loaded.multiTap === undefined) loaded.multiTap = false;
    if (loaded.autoTapUntil === undefined) loaded.autoTapUntil = 0;
    if (loaded.autoTapReady === undefined) loaded.autoTapReady = 0;
    if (loaded.gachaPity === undefined) loaded.gachaPity = 0;
    if (loaded.upgradePity === undefined || !Number.isFinite(loaded.upgradePity)) loaded.upgradePity = 0;

    let hydrated = loaded as GameState;
    migrateUpgradePity(hydrated);
    restoreIconicFlags(hydrated);
    normalizeOverdrive(hydrated);
    normalizeCosmetics(hydrated);
    if (!Array.isArray(hydrated.missionNotices)) hydrated.missionNotices = [];
    if (!hydrated.stats || typeof hydrated.stats !== "object") {
      hydrated.stats = {
        lifetimeCredits: 0,
        periodIncome: 0,
        superIncome: [],
        rebirths: hydrated.rebirth ?? 0,
        fusions: 0,
        missions: 0,
      };
    }
    normalizeStats(hydrated);
    if (!Array.isArray(hydrated.achievements)) hydrated.achievements = [];
    if (!Array.isArray(hydrated.claimedAchievements)) hydrated.claimedAchievements = [];
    if (!Array.isArray(hydrated.buildQueue)) hydrated.buildQueue = [];
    if (!Array.isArray(hydrated.missionQueue)) hydrated.missionQueue = [];
    if (!Array.isArray(hydrated.ownedIconics)) hydrated.ownedIconics = [];
    if (hydrated.prismTier === undefined) hydrated.prismTier = 0;
    if (hydrated.companion === undefined) hydrated.companion = null;
    // v1.6.0 Shard Shop additions: sanitize, defaulting old saves to "not purchased".
    hydrated.companionSlot2 = hydrated.companionSlot2 === true;
    if (!hydrated.companionSlot2 || typeof hydrated.companion2 !== "string") hydrated.companion2 = null;
    if (hydrated.companion2 && hydrated.companion2 === hydrated.companion) hydrated.companion2 = null;
    hydrated.fusionInsurance = typeof hydrated.fusionInsurance === "number" && Number.isFinite(hydrated.fusionInsurance) ? Math.max(0, Math.floor(hydrated.fusionInsurance)) : 0;
    hydrated.rebirthSkip = hydrated.rebirthSkip === true;
    if (!hydrated.rebirthSkip || typeof hydrated.rebirthSkipIndex !== "number" || !Number.isInteger(hydrated.rebirthSkipIndex) || hydrated.rebirthSkipIndex < 0) {
      hydrated.rebirthSkipIndex = null;
    }
    if (!Array.isArray(hydrated.rebirthNeed)) hydrated.rebirthNeed = [];
    if (hydrated.combo === undefined) hydrated.combo = 0;
    if (hydrated.comboTimer === undefined) hydrated.comboTimer = 0;
    if (typeof hydrated.offlineEfficiencyLevel !== "number" || !Number.isFinite(hydrated.offlineEfficiencyLevel)) {
      hydrated.offlineEfficiencyLevel = 0;
    } else {
      hydrated.offlineEfficiencyLevel = Math.max(0, Math.min(2, Math.floor(hydrated.offlineEfficiencyLevel)));
    }
    if (hydrated.offlineSummary === undefined) hydrated.offlineSummary = null;
    syncWeeklyGoals(hydrated);
    normalizePrismRerolls(hydrated);
    migrateCorruptionIndexTiers(hydrated);
    syncWeeklyEvent(hydrated);
    normalizeEventData(hydrated);
    normalizeStoryAndOnboarding(hydrated);
    normalizeHandForge(hydrated);
    normalizeIncidents(hydrated);

    hydrated = repairIds(hydrated);
    hydrated = freeStuckBots(hydrated);
    restoreAchievements(hydrated);
    return hydrated;
  } catch {
    return null;
  }
}
