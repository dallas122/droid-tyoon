import React, { useState, useEffect, useRef } from "react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { BOT_ROLE_SECTIONS, TYPES, VARIANT_LABELS, findByName, findRecipe, nextRarity, ALL_BOTS, ICONIC_BOTS, FUSION_ONLY, FUSION_RECIPES, GACHA_BOTS, CORRUPTION_BOTS, CORRUPTION_INDEX_BOTS, EXPEDITION_BOTS, variantIncome, rarityIncome, rarityBuildTime } from "@/game/catalog";
import {
  buyOffer, buyUpgrade, buyTapLevel, buyFusionSlots, buyShardPack, buyCritLevel, buyCritMultLevel,
  claimDaily, clearOfflineNotice, fuseBots, reforge, reforgeRequirements,
  sellBot, scrapStorage, startBuild, coreReforging, tapAction, startMiniGame, cancelMiniGame, rotateShop, buyRecipe, nextRecipeOffer, upgradeBot, dismissMissionNotice, chipCost, chipRange, sortBots, lineRates, buyMultiTap, buyAutoTap, gachaPull, iconicPull, fusionPriceOf, creditPackAmount, GACHA_COST, GACHA_FIVE, ICONIC_PULL_COST, queueBuild, queueMission, setCompanion, removeBuildQueue, moveBuildQueueFront, clearBuildQueue, removeMissionQueue, moveMissionQueueFront, clearMissionQueue, isRebirthNeeded, buyBackIconic, coreReforgingPreview, CORE_REFORGING_CREDITS, CORE_REFORGING_MIN_REBIRTH,
  buyCompanionSlot2, buyFusionInsurance, buyRebirthSkip, setRebirthSkipIndex, buyMutationUpgrade, mutationUpgradeBlocker, fusionInsuranceCount, isCompanionBot,
  COMPANION_SLOT_2_COST, FUSION_INSURANCE_COST, REBIRTH_SKIP_COST, MUTATION_UPGRADE_COST, claimAchievement, ACHIEVEMENT_REWARDS, companionLabel, companionBonus, ownsIconic, ownedIconicCount, OVERDRIVE_TAPS, OVERDRIVE_SECONDS, overdriveActive,
  INSTANT_FINISH_SHARDS, MISSION_PAYOUT_MULT, MISSION_CHIP_MULT, missionShardChance,
  INACTIVE_PRISM_INCOME, PRISM_ROLL_COST, PRISM_ROLL_ODDS, PRISM_REROLL_STEP, PRISM_PACK_SHARDS, PRISM_PACK_AMOUNT, rollPrismVariant, rerollPrismVariant, prismRerollCost, prismRerollCount, canRerollPrism,
  VARIANT_BOOST_TARGETS, VARIANT_BOOST_COSTS, VARIANT_BOOST_DURATION, variantBoostName, buyVariantBoost, botIndexProgress,
  tapLevelCost, tapLevelBulkCost, tapLevelMaxCount, botUpgradePity,
  floorSynergies, markPatchNotesSeen, buildTickSpeed, MONEY_UPGRADE_STEP, REBIRTH_MULT_BASE, CORE_REFORGING_MULT_BASE,
  indexCollectionBonus, botEffectiveBaseIncome, upgradePityLimit, upgradeSuccessChance, missionRewardBasis,
  effectiveFusionSlots, beltScrollSpeedPxPerSec, missionRewardMult, missionShardDropMult,
  hasIconicOverdrive, hasIconicPassive,
  COSMETIC_PULL_COST, COSMETIC_PULL_ODDS, cosmeticPull, equipCosmetic,
  OFFLINE_CAP_MAX, OFFLINE_CAP_STEP_SHARDS, OFFLINE_EFFICIENCY_STEPS, OFFLINE_EFFICIENCY_COSTS,
  offlineEfficiencyLevelOf, offlineEarningsRate, buyOfflineEfficiency,
  DAILY_QUEST_ALL3_BONUS, LOGIN_CALENDAR_REWARDS, nextDailyCalendarState,
  claimWeeklyGoal, claimWeeklyEventTier, claimPendingWeeklyEventRewards, dismissPendingWeeklyEventRewards,
  CORRUPTION_PULL_COST, CORRUPTION_PULL_FIVE, CORRUPTION_EXCLUSIVE_CHANCE, CORRUPTION_INDEX_MILESTONES,
  isCorruptedVariant, corruptionEntryRewardFor, claimCorruptionIndexEntry, claimCorruptionIndexTier, claimLegacyCorruptionTrack, corruptionIndexProgress, CORRUPTION_INDEX_TIERS, claimAllCorruptionIndexEntries, claimCorruptionMilestone, corruptionPull,
  ARENA_ATTEMPT_REGEN_SEC,
  ARENA_BOSSES,
  ARENA_MAX_ATTEMPTS,
  ARENA_MAX_SQUAD,
  computeArenaUnitStats,
  findArenaBoss,
  getQualifyingArenaBots,
  isArenaBossUnlocked,
  startArenaBattle as simStartArenaBattle,
  actInArenaBattle as simActInArenaBattle,
  leaveArenaBattle as simLeaveArenaBattle,
  EXPEDITION_ROUTES, EXPEDITION_MAX_BOOSTS, EXPEDITION_BOOST_COOLDOWN_SEC, findExpeditionRoute, isBotOnExpedition, startExpedition, playExpeditionMinigame, claimExpedition,
} from "@/game/sim";
import {
  WEEKLY_EVENT_TIERS, WEEKLY_RESET_LABEL, getCurrentWeeklyEvent, getWeekRemainingSec, isWeeklyEventActive,
  isEventWindowOpen, getEventWindowRemainingSec, getNextEventWindowSec, getNextWeeklyEvent, getScheduledWeeklyEvent,
  type ActiveWeeklyEvent,
} from "@/game/weeklyEvents";
import { nextSubTabIndex, swipeSubTabDirection } from "@/game/swipe";
import {
  COSMETIC_SLOTS, PULLABLE_COSMETICS,
  cosmeticsBySlot, findCosmetic, normalizeUnlockedCosmetics, normalizeEquippedCosmetics,
  type CosmeticDef,
} from "@/game/cosmetics";
import { PATCH_NOTES, CURRENT_VERSION } from "@/game/patchNotes";
import { commit, getGame, getSaveInfo, hardReset, subscribe, encodeSaveCode, decodeSaveInput, summarizeSave, importHydratedSave, listBackups, restoreBackup, type BackupEntry, type SaveSummary } from "@/game/store";
import { enableNotifications, scheduleAlerts, clearAlerts } from "@/game/notify";
import { createRebirthBanner, rebirthBannerPing, rebirthBannerDismiss, REBIRTH_BANNER_MS, type RebirthBannerState } from "@/game/rebirthBanner";
import { unlockAudio, playSfx, getAudioSettings, setSfxVolume, setMusicVolume } from "@/game/sound";
import { resolveActiveIncident } from "@/game/sim";
import {
  CHARGE_CELL_COST,
  HAND_FORGE_ABS_MAX,
  buyChargeCell,
  isHandForgeUnlocked,
  qualityStars,
} from "@/game/handForge";
import {
  INCIDENT_DEFS,
  isBeltPausedByIncident,
  updateIncidentSettings,
} from "@/game/incidents";
import {
  CHAPTER_BY_ID,
  PLAYER_PORTRAITS,
  STORY_TUTORIAL_STEPS,
  TIP_BY_ID,
  advanceStoryTutorialStep,
  completeChapter,
  completeSideScene,
  computeTutorialStep,
  getNextUnseenUnlockedChapter,
  markTipSeen,
  sanitizePlayerName,
  setPlayerProfile,
  skipStoryTutorial,
  type ChapterDef,
  type SideSceneDef,
} from "@/game/story";
import {
  ChapterDialogueSheet,
  ChroniclePanel,
  FirstTimeTipCard,
  PortraitAvatar,
  StoryTutorialBar,
} from "./StoryUI";
import { HandForgeSheet } from "./HandForgeSheet";
import { IncidentActionStrip, IncidentFloorMarker } from "./IncidentUI";
import type { GameState, TypeId, Rarity, StoredBot, Bot, VariantBoostEvent, CosmeticSlot, CosmeticRarity, ExpeditionRouteId } from "@/game/types";

const VARIANT_COLORS: Record<number, string> = {
  1: "#6b7280",
  2: "#d6f3ff",
  3: "#e2a14a",
  4: "#60a5fa",
  5: "#67e8f9",
  6: "#e879f9",
  7: "#18181b",
  8: "#fde68a",
  9: "#f472b6",
  10: "#a5f3fc",
  11: "#f43f5e",
};

const VARIANT_GLOW: Record<number, string> = {
  1: "0 0 10px #9ca3af",
  2: "0 0 14px #d6f3ff",
  3: "0 0 16px #e2a14a",
  4: "0 0 16px #60a5fa",
  5: "0 0 18px #67e8f9",
  6: "0 0 18px #e879f9",
  7: "0 0 18px #f5f5f5",
  8: "0 0 18px #fde68a, 0 0 26px rgba(255, 251, 235, 0.7)",
  9: "0 0 18px #f472b6, 0 0 26px rgba(192, 132, 252, 0.7)",
  10: "0 0 18px #a5f3fc, 0 0 28px rgba(244, 114, 182, 0.65)",
  11: "0 0 18px #f43f5e, 0 0 28px rgba(168, 85, 247, 0.78)",
};

function prismCardClass(variant: number): string {
  if (variant === 8) return "prism-solar ";
  if (variant === 9) return "prism-nova ";
  if (variant === 10) return "prism-radiant ";
  if (variant === 11) return "corrupted-card ";
  return "";
}

const RARITY_COLORS: Record<string, string> = {
  common: "#6b7280",
  uncommon: "#34d399",
  rare: "#60a5fa",
  epic: "#c084fc",
  legendary: "#fbbf24",
  iconic: "#fb923c",
};

const photoCache = new Map<string, string>();

function botPhoto(name?: string, type?: string, rarity?: string) {
  const key = `${name ?? ""}|${type ?? ""}|${rarity ?? ""}`;
  const cached = photoCache.get(key);
  if (cached) return cached;
  const url = buildBotPhoto(name, type, rarity);
  photoCache.set(key, url);
  return url;
}

function buildBotPhoto(name?: string, type?: string, rarity?: string) {
  const seed = hashName(name || type || "bot");
  const bg = RARITY_COLORS[rarity ?? "common"] ?? "#6b7280";
  const metal = `hsl(${seed % 360} 18% ${28 + (seed % 18)}%)`;
  const accent = `hsl(${(seed * 7) % 360} 70% 62%)`;
  const eye = `hsl(${(seed * 13) % 360} 80% 70%)`;
  const kind = type === "navigator" ? 0 : type === "building" ? 1 : 2;
  const head = 18 + (seed % 10);
  const bodyW = 28 + (seed % 16);
  const antenna = seed % 3;
  const eyes = 1 + (seed % 3);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <rect width="80" height="80" rx="8" fill="${bg}"/>
    <rect x="6" y="6" width="68" height="68" rx="6" fill="${shade(bg, -28)}" opacity="0.35"/>
    ${kind === 0 ? astroBody(seed, metal, accent, eye, head) : kind === 1 ? workerBody(seed, metal, accent, eye, bodyW) : battleBody(seed, metal, accent, eye, head, bodyW, antenna, eyes)}
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function hashName(name: string) {
  let h = 2166136261;
  for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function shade(hex: string, amt: number) {
  const n = hex.replace("#", "");
  const num = parseInt(n.length === 3 ? n.split("").map((c) => c + c).join("") : n, 16);
  const c = (i: number) => Math.max(0, Math.min(255, ((num >> i) & 255) + amt));
  return `#${[16, 8, 0].map((i) => c(i).toString(16).padStart(2, "0")).join("")}`;
}

function battleBody(seed: number, metal: string, accent: string, eye: string, head: number, bodyW: number, antenna: number, eyes: number) {
  const arm = seed % 2 ? "gun" : "claw";
  return `
    <rect x="${40 - bodyW / 2}" y="34" width="${bodyW}" height="28" rx="5" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    <rect x="${42 - bodyW / 2}" y="40" width="${bodyW - 8}" height="8" rx="2" fill="${accent}"/>
    <circle cx="40" cy="${22}" r="${head / 2}" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    ${eyes === 1 ? `<rect x="33" y="18" width="14" height="6" rx="2" fill="${eye}"/>` : `<circle cx="35" cy="21" r="2.4" fill="${eye}"/><circle cx="45" cy="21" r="2.4" fill="${eye}"/>`}
    ${antenna ? `<rect x="39" y="6" width="2" height="8" fill="${accent}"/><circle cx="40" cy="6" r="2" fill="${eye}"/>` : ""}
    <rect x="${40 - bodyW / 2 - 6}" y="38" width="6" height="14" rx="2" fill="${metal}"/>
    <rect x="${40 + bodyW / 2}" y="38" width="6" height="14" rx="2" fill="${metal}"/>
    ${arm === "gun" ? `<rect x="${40 + bodyW / 2 + 4}" y="40" width="8" height="3" rx="1" fill="${accent}"/>` : `<circle cx="${40 - bodyW / 2 - 3}" cy="54" r="3" fill="${accent}"/>`}
    <rect x="${38 - bodyW / 4}" y="60" width="6" height="12" rx="2" fill="${metal}"/>
    <rect x="${36 + bodyW / 4}" y="60" width="6" height="12" rx="2" fill="${metal}"/>
  `;
}

function astroBody(seed: number, metal: string, accent: string, eye: string, _head: number) {
  const dome = 16 + (seed % 8);
  return `
    <ellipse cx="40" cy="58" rx="16" ry="8" fill="${shade(metal, -20)}"/>
    <circle cx="40" cy="42" r="16" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    <path d="M24 42 A16 16 0 0 1 56 42" fill="${accent}" opacity="0.85"/>
    <circle cx="40" cy="28" r="${dome / 2}" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    <circle cx="40" cy="28" r="4" fill="${eye}"/>
    <rect x="38" y="12" width="4" height="8" rx="1" fill="${accent}"/>
    <circle cx="40" cy="11" r="2.2" fill="${eye}"/>
    <rect x="22" y="40" width="8" height="5" rx="2" fill="${accent}"/>
    <rect x="50" y="40" width="8" height="5" rx="2" fill="${accent}"/>
    <circle cx="28" cy="62" r="5" fill="${metal}" stroke="#111"/>
    <circle cx="52" cy="62" r="5" fill="${metal}" stroke="#111"/>
  `;
}

function workerBody(seed: number, metal: string, accent: string, eye: string, bodyW: number) {
  const tool = seed % 3;
  return `
    <rect x="${38 - bodyW / 2}" y="32" width="${bodyW + 4}" height="30" rx="4" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    <rect x="${40 - bodyW / 2}" y="38" width="10" height="8" rx="1" fill="${accent}"/>
    <rect x="30" y="16" width="20" height="16" rx="3" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    <rect x="34" y="21" width="12" height="5" rx="1" fill="${eye}"/>
    <rect x="18" y="36" width="8" height="6" rx="2" fill="${metal}"/>
    <rect x="54" y="36" width="8" height="6" rx="2" fill="${metal}"/>
    ${tool === 0 ? `<rect x="60" y="30" width="4" height="16" fill="${accent}"/>` : tool === 1 ? `<path d="M62 34 L70 42 L66 46 L58 38 Z" fill="${accent}"/>` : `<circle cx="64" cy="40" r="5" fill="none" stroke="${accent}" stroke-width="2"/>`}
    <rect x="30" y="60" width="7" height="12" rx="2" fill="${metal}"/>
    <rect x="43" y="60" width="7" height="12" rx="2" fill="${metal}"/>
  `;
}

function VariantTag({ v }: { v: number }) {
  return (
    <span style={{ color: VARIANT_COLORS[v] ?? "#b7b6ae", textShadow: VARIANT_GLOW[v] }}>
      {VARIANT_LABELS[v] ?? `v${v}`}
    </span>
  );
}

function compact(n: number) {
  const v = Math.floor(Math.abs(n));
  const sign = n < 0 ? "-" : "";
  const units = ["", "K", "M", "B", "T", "Qa", "Qi"];
  let x = v;
  let i = 0;
  while (x >= 1000 && i < units.length - 1) { x /= 1000; i += 1; }
  if (i === 0) return `${sign}${v}`;
  const text = x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2);
  return `${sign}${text.replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1")}${units[i]}`;
}

function eventBonusText(event: { kind: string; multiplier: number }) {
  switch (event.kind) {
    case "credits": return `Event: credits ×${(event.multiplier || 1.8).toFixed(1)} income`;
    case "shop": return "Event: shop stocks more rare, epic & legendary bots";
    case "build": return `Event: builds ×${(event.multiplier || 1.6).toFixed(1)} speed`;
    case "shards": return "Event: +1 shard every 20 taps";
    case "chips": return "Event: +1 chip every 10 taps";
    default: return `Event active: ${event.kind}`;
  }
}

function formatCountdownLong(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

function variantBoostText(boost: VariantBoostEvent) {
  if (boost.target === "prism") {
    return "◆ Prism Surge: 5× Inactive Prism rate on belt & pulls";
  }
  return `★ ${variantBoostName(boost.target)} Surge: boosted ${variantBoostName(boost.target)} rate on belt`;
}

function formatTime(sec: number) {
  const s = Math.max(0, Math.ceil(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="game-card rounded-xl border border-line/60 bg-panel/90 p-3.5">
      <h2 className="mb-3 text-base font-semibold tracking-tight text-brass">{title}</h2>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

/** Skip re-rendering a tab while it stays hidden. When it becomes visible again it renders the latest game. */
function skipHiddenTab<P extends { active: boolean }>(prev: P, next: P) {
  if (prev.active || next.active) return false;
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)] as (keyof P)[]);
  for (const key of keys) {
    if (key === "game") continue;
    if (prev[key] !== next[key]) return false;
  }
  return true;
}

export function GameApp() {
  const game = useSyncExternalStore(subscribe, getGame);
  const [tab, setTab] = useState<"work" | "bots" | "shop" | "shards" | "index">("work");
  const [openBotReq, setOpenBotReq] = useState<{ id: string; seq: number } | null>(null);
  const [workMode, setWorkMode] = useState<"build" | "fuse">("build");
  const [marketMode, setMarketMode] = useState<"shop" | "pull">("shop");
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [indexPage, setIndexPage] = useState<"index" | "corruption" | "achievements" | "chronicle">("index");
  const [activeChapter, setActiveChapter] = useState<ChapterDef | null>(null);
  const [activeSideScene, setActiveSideScene] = useState<SideSceneDef | null>(null);
  const [handForgeItem, setHandForgeItem] = useState<StoredBot | null>(null);
  const [incidentOpen, setIncidentOpen] = useState(false);
  const [storyBannerNotice, setStoryBannerNotice] = useState<string | null>(null);
  const [replayTutorialStep, setReplayTutorialStep] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [askReset, setAskReset] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [audio, setAudio] = useState(getAudioSettings());
  const [toast, setToast] = useState<string | null>(null);
  const [statsOpen, setStatsOpen] = useState(false);
  const [patchNotesOpen, setPatchNotesOpen] = useState(false);
  const [cosmeticsOpen, setCosmeticsOpen] = useState(false);
  const [eventTrackOpen, setEventTrackOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [backupsOpen, setBackupsOpen] = useState(false);
  const [companionOpen, setCompanionOpen] = useState(false);
  const [tapBursts, setTapBursts] = useState<{ id: number; x: number; y: number }[]>([]);
  const tapBurstSeq = useRef(0);
  const [wheel, setWheel] = useState<{ id: string; name: string; success: boolean; at: number } | null>(null);

  useEffect(() => {
    enableNotifications();
    const onHide = () => {
      if (document.hidden) scheduleAlerts(getGame());
      else clearAlerts();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", () => scheduleAlerts(getGame()));
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  // v1.8.0: Open Chapter 0 automatically for brand-new players, or play a pending chapter scene.
  useEffect(() => {
    if (!game || activeChapter || activeSideScene) return;
    if (game.tutorialDone === false && !(game.story?.seenScenes ?? []).includes("ch0")) {
      const ch0 = CHAPTER_BY_ID["ch0"];
      if (ch0) setActiveChapter(ch0);
      return;
    }
    if (game.story?.pendingScene) {
      const pending = CHAPTER_BY_ID[game.story.pendingScene];
      if (pending && !(game.story.seenScenes ?? []).includes(pending.id)) {
        setActiveChapter(pending);
      }
    }
  }, [game, activeChapter, activeSideScene]);

  // Rebirth banner. See src/game/rebirthBanner.ts: each ping is handled once, a
  // rewrite never restarts or extends the hide timer, and the banner hides
  // itself 6s after it appeared (timer plus a render-time expiry check).
  const rebirthBanner = useRef<RebirthBannerState>(createRebirthBanner());
  const rebirthTimer = useRef<number | null>(null);

  const hideRebirthBanner = () => {
    if (rebirthTimer.current !== null) window.clearTimeout(rebirthTimer.current);
    rebirthTimer.current = null;
    rebirthBanner.current = rebirthBannerDismiss(rebirthBanner.current);
    setToast(null);
  };

  useEffect(() => {
    const result = rebirthBannerPing(rebirthBanner.current, game?.rebirthPing ?? null, Date.now());
    rebirthBanner.current = result.state;
    if (result.action === "none") return;
    setToast(`Rebirth bot just hit the shop: ${result.state.label ?? ""}`);
    if (result.action === "update") return; // keep the original hide timer
    if (rebirthTimer.current !== null) window.clearTimeout(rebirthTimer.current);
    rebirthTimer.current = window.setTimeout(() => {
      rebirthTimer.current = null;
      rebirthBanner.current = rebirthBannerDismiss(rebirthBanner.current);
      setToast(null);
    }, REBIRTH_BANNER_MS);
  }, [game?.rebirthPing]);

  useEffect(() => () => {
    if (rebirthTimer.current !== null) window.clearTimeout(rebirthTimer.current);
  }, []);

  // Mission results: remember when each notice was first shown so it auto-hides.
  const noticeSeenAt = useRef<Record<string, number>>({});
  const [, bumpNotices] = useState(0);
  const noticeKey = (game?.missionNotices ?? []).map((n) => n.id).join("|");
  useEffect(() => {
    const list = game?.missionNotices ?? [];
    if (!list.length) return;
    const now = Date.now();
    for (const n of list) if (!noticeSeenAt.current[n.id]) noticeSeenAt.current[n.id] = now;
    const t = window.setTimeout(() => bumpNotices((v) => v + 1), 8000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noticeKey]);

  const equippedCosmetics = normalizeEquippedCosmetics(game?.equippedCosmetics, game?.unlockedCosmetics);
  useEffect(() => {
    document.documentElement.dataset.theme = equippedCosmetics.theme;
  }, [equippedCosmetics.theme]);

  // Surge popup: track each distinct surge so its floating notice can be dismissed for that surge only.
  // A new surge session begins when a surge starts after none was active, or when the active surge target changes.
  const activeSurgeTarget =
    game?.variantBoost && game.variantBoost.left > 0 ? String(game.variantBoost.target) : null;
  const [surgeTrack, setSurgeTrack] = useState<{ target: string | null; session: number }>({ target: null, session: 0 });
  const [dismissedSurgeSession, setDismissedSurgeSession] = useState<number | null>(null);
  if (activeSurgeTarget !== surgeTrack.target) {
    setSurgeTrack({
      target: activeSurgeTarget,
      session: activeSurgeTarget === null ? surgeTrack.session : surgeTrack.session + 1,
    });
  }
  const surgeNoticeDismissed = dismissedSurgeSession !== null && dismissedSurgeSession === surgeTrack.session;

  if (!game) return <div className="flex h-dvh items-center justify-center bg-ink text-paper">Loading...</div>;

  return (
    <div
      className="app-root fixed inset-0 flex flex-col overflow-hidden bg-ink text-paper"
      data-theme={equippedCosmetics.theme}
      data-belt-skin={equippedCosmetics.belt}
      data-card-frame={equippedCosmetics.frame}
      data-tap-fx={equippedCosmetics.tap}
      style={{ touchAction: tab === "shop" && marketMode === "shop" ? "none" : "auto", overscrollBehavior: "none" }}
    >
      <header className="relative z-50 border-b border-line/60 bg-ink/90 px-2 py-2 backdrop-blur" style={{ paddingTop: "calc(0.4rem + env(safe-area-inset-top))" }}>
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 font-display text-base">
            <button type="button" aria-label="Settings" className="flex h-8 w-8 shrink-0 flex-col items-center justify-center gap-1 rounded-sm bg-raised" onClick={() => { unlockAudio(); setMenu((v) => !v); }}>
              <span className="block h-0.5 w-4 bg-paper" />
              <span className="block h-0.5 w-4 bg-paper" />
              <span className="block h-0.5 w-4 bg-paper" />
            </button>
            <img src="/icon-only.png" alt="" className="h-6 w-6 shrink-0 rounded-sm object-cover" />
            <span className="truncate">Tavren Forge</span>
          </span>
          <button
            type="button"
            className="shrink-0 rounded-full border border-line/60 bg-raised px-2 py-0.5 text-[11px] font-medium text-mute hover:text-brass"
            onClick={() => setPatchNotesOpen(true)}
            title="View Patch Notes"
          >
            v{CURRENT_VERSION}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
          <span className="hud-pill flex min-w-0 items-center gap-1 rounded-full bg-brass px-2 py-1 text-xs font-bold tabular-nums text-ink">
            <svg viewBox="0 0 32 32" className="h-4 w-4 shrink-0" aria-label="credits"><circle cx="16" cy="16" r="14" fill="#e2a14a" /><circle cx="16" cy="16" r="10" fill="none" stroke="#0c1020" strokeWidth="2" /><text x="16" y="21" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0c1020">C</text></svg>
            {compact(game.credits)}
          </span>
          <span className="hud-pill flex items-center gap-1 rounded-full bg-steel px-2 py-1 text-xs font-bold tabular-nums text-ink">
            <svg viewBox="0 0 32 32" className="h-4 w-4 shrink-0" aria-label="shards"><path d="M16 3 L26 13 L16 29 L6 13 Z" fill="#7ee0ff" /><path d="M16 3 L16 29 L6 13 Z" fill="#3a9bb5" /></svg>
            {game.shards}
          </span>
          <span className="hud-pill flex items-center gap-1 rounded-full bg-violet px-2 py-1 text-xs font-bold tabular-nums text-ink">
            <svg viewBox="0 0 32 32" className="h-4 w-4 shrink-0" aria-label="chips"><rect x="6" y="6" width="20" height="20" rx="3" fill="#b388ff" /><rect x="12" y="12" width="8" height="8" fill="#0c1020" /><path d="M16 6 V2 M16 30 V26 M6 16 H2 M30 16 H26" stroke="#b388ff" strokeWidth="2" /></svg>
            {game.chips ?? 0}
          </span>
          <span title="Prisms" className="hud-pill flex items-center gap-1 rounded-full border border-cyan-300/60 bg-gradient-to-r from-cyan-300 via-sky-200 to-violet-300 px-2 py-1 text-xs font-bold tabular-nums text-ink">
            <span aria-hidden="true">◆</span>
            {compact(game.prisms ?? 0)}
          </span>
          <span className="hud-pill shrink-0 rounded-full border border-line/60 bg-raised px-2 py-1 text-[11px] font-medium tabular-nums text-brass">+{compact(lineRates(game))}/s</span>
        </div>
      </header>
      {askReset && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center shadow-lg">
            <p className="text-lg font-semibold text-brass">Reset game?</p>
            <p className="mt-2 text-sm text-mute">This clears all progress and starts the tutorial again.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setAskReset(false)}>Cancel</button>
              <button
                type="button"
                className="flex-1 rounded-full bg-rust py-3 text-sm font-semibold text-paper"
                onClick={() => {
                  setAskReset(false);
                  setMenu(false);
                  setReplayTutorialStep(null);
                  setTab("work");
                  hardReset();
                }}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
      {menu && (() => {
        const saveInfo = getSaveInfo();
        const statusLabel = saveInfo.status === "saved" ? "Saved" : saveInfo.status === "save failed" ? "Save failed" : saveInfo.status === "load failed" ? "Load failed" : "Starting";
        const statusColor = saveInfo.status === "saved" ? "text-steel" : saveInfo.status === "save failed" || saveInfo.status === "load failed" ? "text-rust" : "text-mute";
        return (
          <div className="fixed inset-0 z-[70] bg-black/40" onClick={() => setMenu(false)}>
            <div className="absolute left-3 max-h-[75dvh] w-68 overflow-y-auto rounded-sm border border-line bg-panel p-3 shadow-lg" style={{ top: "calc(4.2rem + env(safe-area-inset-top))" }} onClick={(e) => e.stopPropagation()}>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium text-brass">Settings</p>
                <button type="button" className="rounded-full bg-raised px-2 py-1 text-xs" onClick={() => setMenu(false)}>Close</button>
              </div>
              <div className="mb-2.5 rounded-sm border border-line/70 bg-raised/70 px-2.5 py-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-mute">Save status</span>
                  <span className={"font-semibold " + statusColor}>{statusLabel}</span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-mute">
                  <span>Last saved</span>
                  <span className="tabular-nums text-paper/85">{saveInfo.lastSavedAt ? formatSaveClock(saveInfo.lastSavedAt) : "—"}</span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-mute">
                  <span>Last backup</span>
                  <span className="tabular-nums text-paper/85">{saveInfo.lastBackupAt ? formatSaveClock(saveInfo.lastBackupAt) : "Pending"}</span>
                </div>
              </div>
              <label className="mb-2 block text-xs text-mute">
                Effects {Math.round(audio.sfx * 100)}%
                <input className="mt-1 w-full" type="range" min="0" max="100" value={Math.round(audio.sfx * 100)} onChange={(e) => { const v = Number(e.target.value) / 100; setSfxVolume(v); setAudio(getAudioSettings()); playSfx("ui"); }} />
              </label>
              <label className="mb-2.5 block text-xs text-mute">
                Music {Math.round(audio.music * 100)}%
                <input className="mt-1 w-full" type="range" min="0" max="100" value={Math.round(audio.music * 100)} onChange={(e) => { const v = Number(e.target.value) / 100; setMusicVolume(v); setAudio(getAudioSettings()); }} />
              </label>
              <button
                type="button"
                className="mb-2 w-full rounded-sm border border-steel/40 bg-raised px-3 py-2 text-sm font-semibold text-steel"
                onClick={() => { setCosmeticsOpen(true); setMenu(false); }}
              >
                ✦ Themes &amp; Cosmetics
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold text-brass"
                onClick={() => { setPatchNotesOpen(true); setMenu(false); }}
              >
                Patch Notes (v{CURRENT_VERSION})
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold"
                onClick={() => { setStatsOpen(true); setMenu(false); }}
              >
                Stats
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold"
                onClick={() => { setExportOpen(true); setMenu(false); }}
              >
                Export save
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold"
                onClick={() => { setImportOpen(true); setMenu(false); }}
              >
                Import save
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold text-steel"
                onClick={() => { setBackupsOpen(true); setMenu(false); }}
              >
                Restore backup
              </button>
              {/* v1.8.0 Apprentice Identity Editor */}
              <div className="mb-2 rounded-md border border-line/60 bg-ink/50 p-2.5">
                <p className="text-xs font-semibold text-brass">Apprentice Identity</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <PortraitAvatar speaker="apprentice" portraitId={game.profile?.portrait} size={36} />
                  <input
                    type="text"
                    aria-label="Apprentice name"
                    maxLength={20}
                    value={game.profile?.name ?? "Apprentice"}
                    onChange={(e) => commit(setPlayerProfile(getGame(), { name: e.target.value, configured: true }))}
                    className="min-w-0 flex-1 rounded-sm border border-line bg-panel px-2 py-1 text-xs text-paper"
                  />
                </div>
                <div className="mt-2 grid grid-cols-6 gap-1">
                  {PLAYER_PORTRAITS.map((p) => {
                    const active = (game.profile?.portrait ?? PLAYER_PORTRAITS[0]!.id) === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-label={`Portrait ${p.label}`}
                        aria-pressed={active}
                        onClick={() => commit(setPlayerProfile(getGame(), { portrait: p.id, configured: true }))}
                        className={"flex items-center justify-center rounded border p-0.5 " + (active ? "border-brass bg-brass/20" : "border-line/50 bg-raised/40")}
                      >
                        <PortraitAvatar speaker="apprentice" portraitId={p.id} size={26} />
                      </button>
                    );
                  })}
                </div>
              </div>
              {/* v1.8.0 Floor Incidents & Hand-Forging Accessibility */}
              <div className="mb-2 rounded-md border border-line/60 bg-ink/50 p-2.5 text-xs">
                <p className="font-semibold text-steel">Incidents & Hand-Forging</p>
                {([
                  ["enabled", "Floor Incidents"],
                  ["fewer", "Fewer incidents (25–35m)"],
                  ["longerTimers", "Longer incident timers (+50%)"],
                  ["relaxedTiming", "Relaxed Hand-Forge timing"],
                ] as const).map(([key, label]) => {
                  const val = key === "enabled" ? (game.incidents?.settings?.enabled ?? true) : (game.incidents?.settings?.[key] ?? false);
                  return (
                    <label key={key} className="mt-1.5 flex cursor-pointer items-center justify-between gap-2 text-paper">
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={val}
                        onChange={(e) => commit(updateIncidentSettings(getGame(), { [key]: e.target.checked }))}
                      />
                    </label>
                  );
                })}
              </div>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-steel px-3 py-2 text-sm font-semibold text-ink"
                onClick={() => { setHelpOpen(true); setMenu(false); }}
              >
                Help & Field Guide
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-brass px-3 py-2 text-sm font-semibold text-ink"
                onClick={() => { setReplayTutorialStep(0); setTab("shop"); setMenu(false); }}
              >
                Replay story tutorial
              </button>
              <button
                type="button"
                className="w-full rounded-sm bg-rust px-3 py-2 text-sm font-semibold text-paper"
                onClick={() => setAskReset(true)}
              >
                Reset game
              </button>
            </div>
          </div>
        );
      })()}
      {exportOpen && (
        <ExportSaveModal onClose={() => setExportOpen(false)} />
      )}
      {importOpen && (
        <ImportSaveModal
          onClose={() => setImportOpen(false)}
          onImported={() => {
            setImportOpen(false);
            setToast("Save imported");
          }}
        />
      )}
      {backupsOpen && (
        <RestoreBackupModal
          onClose={() => setBackupsOpen(false)}
          onRestored={() => {
            setBackupsOpen(false);
            setToast("Backup restored");
          }}
        />
      )}
      {cosmeticsOpen && (
        <CosmeticsModal game={game} onClose={() => setCosmeticsOpen(false)} />
      )}
      {eventTrackOpen && (
        <div className="fixed inset-0 z-[87] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="Weekly Event Track" onClick={() => setEventTrackOpen(false)}>
          <div className="flex max-h-[84dvh] w-full max-w-md flex-col rounded-xl border border-line bg-panel p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-base font-semibold text-brass">Weekly Event</p>
              <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={() => setEventTrackOpen(false)}>
                Close
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
              <WeeklyEventCard game={game} compactHeader />
            </div>
          </div>
        </div>
      )}
      {game.weeklyEvent?.pendingClaim && game.weeklyEvent.pendingClaim.tierIds.length > 0 && game.offlineEarned <= 0 && !game.offlineSummary && (
        <div className="fixed inset-0 z-[82] flex items-center justify-center bg-black/75 p-5" role="dialog" aria-modal="true" aria-label="Unclaimed Weekly Event Rewards">
          <div className="w-full max-w-sm rounded-xl border border-brass/60 bg-panel p-5 shadow-lg">
            <p className="text-xs font-semibold uppercase tracking-wider text-steel">Last-Chance Claim</p>
            <p className="mt-0.5 text-lg font-semibold text-brass">{game.weeklyEvent.pendingClaim.eventName} Ended</p>
            <p className="mt-1.5 text-xs text-mute">
              You earned {game.weeklyEvent.pendingClaim.tierIds.length} unclaimed tier reward{game.weeklyEvent.pendingClaim.tierIds.length === 1 ? "" : "s"} before the event window ended:
            </p>
            <ul className="mt-2.5 space-y-1 rounded-md bg-raised p-2.5 text-xs text-paper">
              {game.weeklyEvent.pendingClaim.tierIds.map((tid) => {
                const t = WEEKLY_EVENT_TIERS.find((x) => x.id === tid);
                if (!t) return null;
                const cDef = t.cosmeticReward && game.weeklyEvent!.pendingClaim!.cosmeticId ? findCosmetic(game.weeklyEvent!.pendingClaim!.cosmeticId) : null;
                const label = t.cosmeticReward
                  ? `Exclusive: ${cDef?.name ?? "Event Cosmetic"}`
                  : [t.shards ? `${t.shards} shards` : "", t.prisms ? `${t.prisms} Prisms` : ""].filter(Boolean).join(" + ");
                return (
                  <li key={tid} className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-brass">{t.label}</span>
                    <span>{label}</span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-full bg-raised py-2.5 text-xs font-semibold text-mute"
                onClick={() => commit(dismissPendingWeeklyEventRewards(getGame()))}
              >
                Dismiss
              </button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-2.5 text-xs font-bold text-ink"
                onClick={() => commit(claimPendingWeeklyEventRewards(getGame()))}
              >
                Claim All
              </button>
            </div>
          </div>
        </div>
      )}
      {patchNotesOpen && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-4" onClick={() => setPatchNotesOpen(false)}>
          <div className="flex max-h-[82dvh] w-full max-w-md flex-col rounded-xl border border-line bg-panel p-5 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-lg font-semibold text-brass">Patch Notes</p>
                <p className="text-xs text-mute">Current version: v{CURRENT_VERSION}</p>
              </div>
              <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={() => setPatchNotesOpen(false)}>
                Close
              </button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
              {PATCH_NOTES.map((note, idx) => (
                <div
                  key={note.version}
                  className={"rounded-sm p-3 text-sm " + (idx === 0 ? "border border-brass/60 bg-brass/10" : "bg-raised")}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className={"font-semibold " + (idx === 0 ? "text-brass" : "text-paper")}>
                      v{note.version}
                      {idx === 0 && <span className="ml-1.5 rounded-full bg-brass px-1.5 py-0.5 text-[10px] font-bold text-ink">Latest</span>}
                    </span>
                    <span className="text-xs text-mute">{note.date}</span>
                  </div>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-paper/90">
                    {note.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {game.seenIntro && game.lastSeenVersion !== CURRENT_VERSION && !patchNotesOpen && !askReset && game.offlineEarned <= 0 && (
        <div className="fixed inset-0 z-[78] flex items-center justify-center bg-black/75 p-5">
          <div className="w-full max-w-sm rounded-xl border border-brass/60 bg-panel p-5 shadow-lg">
            <p className="text-xs font-semibold uppercase tracking-wider text-steel">Update</p>
            <p className="mt-0.5 text-lg font-semibold text-brass">What&apos;s New in v{CURRENT_VERSION}</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs text-paper/90">
              {(PATCH_NOTES[0]?.highlights ?? []).map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-full bg-raised py-2.5 text-xs font-semibold text-paper"
                onClick={() => {
                  commit(markPatchNotesSeen(getGame(), CURRENT_VERSION));
                  setPatchNotesOpen(true);
                }}
              >
                All Patch Notes
              </button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-2.5 text-xs font-bold text-ink"
                onClick={() => commit(markPatchNotesSeen(getGame(), CURRENT_VERSION))}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
      {(game.offlineEarned > 0 || !!game.offlineSummary) && (() => {
        const sum = game.offlineSummary;
        const credits = sum?.credits ?? game.offlineEarned;
        const built = sum?.built ?? game.offlineBuilt ?? 0;
        const awaySec = sum?.awaySec ?? 0;
        const cappedSec = sum?.cappedSec ?? awaySec;
        const wasCapped = awaySec > cappedSec + 30;
        const mWon = sum?.missionsWon ?? 0;
        const mFail = sum?.missionsFailed ?? 0;
        const mTotal = mWon + mFail;
        const surgesMissed = sum?.surgesMissed ?? 0;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="Welcome back summary">
            <div className="flex max-h-[84dvh] w-full max-w-sm flex-col rounded-xl border border-brass/50 bg-panel p-5 shadow-lg">
              <p className="text-center text-lg font-semibold text-brass">Welcome back!</p>
              {awaySec > 0 && (
                <p className="mt-0.5 text-center text-xs text-mute">
                  Away for {formatCountdownLong(awaySec)}
                  {wasCapped ? ` (capped at ${formatCountdownLong(cappedSec)})` : ""}
                </p>
              )}
              <div className="mt-3 rounded-lg bg-raised p-3 text-center">
                <p className="text-[11px] uppercase tracking-wider text-mute">Offline Earnings ({Math.round(offlineEarningsRate(game) * 100)}% rate)</p>
                <p className="mt-0.5 text-2xl font-bold text-paper">+{compact(credits)} credits</p>
                {sum?.eventName && (sum.eventActiveSec ?? 0) > 0 && (
                  <p className="mt-1 text-[11px] text-steel">★ {sum.eventName} active for {formatCountdownLong(sum.eventActiveSec!)}</p>
                )}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md bg-raised/80 p-2">
                  <p className="text-base font-bold text-paper tabular-nums">{built}</p>
                  <p className="text-[10px] text-mute">Bots built</p>
                </div>
                <div className="rounded-md bg-raised/80 p-2">
                  <p className="text-base font-bold text-paper tabular-nums">{mTotal}</p>
                  <p className="text-[10px] text-mute">{mTotal > 0 ? `${mWon}W / ${mFail}F` : "Missions"}</p>
                </div>
                <div className="rounded-md bg-raised/80 p-2">
                  <p className="text-base font-bold text-paper tabular-nums">{surgesMissed}</p>
                  <p className="text-[10px] text-mute">Surges missed</p>
                </div>
              </div>
              {sum && sum.missionResults.length > 0 && (
                <div className="mt-3 max-h-28 space-y-1 overflow-y-auto rounded-md border border-line/60 bg-ink/50 p-2 text-left">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">Mission results</p>
                  {sum.missionResults.slice(0, 3).map((mr, i) => (
                    <p key={i} className={"text-[11px] leading-snug " + (mr.success ? "text-paper" : "text-rust")}>
                      {mr.success ? "✓ " : "✕ "}{mr.text}
                    </p>
                  ))}
                </div>
              )}
              <button
                type="button"
                className="mt-4 w-full rounded-full bg-gradient-to-r from-brass to-steel py-3.5 text-base font-bold text-ink"
                onClick={() => commit(clearOfflineNotice(getGame()))}
              >
                Continue playing
              </button>
            </div>
          </div>
        );
      })()}
      {game.feedback.map((f, i) => (
        <div
          key={i}
          className="pointer-events-none absolute left-1/2 z-40 -translate-x-1/2 text-lg font-bold text-brass"
          style={{ top: 180 + i * 28, animation: "floatUp 1.6s ease-out forwards" }}
        >
          {f.text}
        </div>
      ))}
      <style>{`
        @keyframes floatUp { 0% { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); } 100% { opacity: 0; transform: translateX(-50%) translateY(-48px) scale(1.15); } }
        @keyframes tapGlow { 0%, 100% { box-shadow: 0 0 0 0 #ffc85755; } 50% { box-shadow: 0 0 22px 4px #7ee0ff66; } }
        @keyframes miniBounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        @keyframes miniPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.65; } }
        @keyframes conveyor { 0% { transform: translateY(0); } 100% { transform: translateY(-50%); } }
        @keyframes stars { 0% { background-position: 0 0; } 100% { background-position: -200px 60px; } }
        @keyframes shipFly { 0% { transform: translateX(0); } 50% { transform: translateX(48px) translateY(-8px); } 100% { transform: translateX(0); } }
        @keyframes laser { 0% { transform: scaleX(0.15); opacity: 0.3; } 50% { transform: scaleX(1); opacity: 1; } 100% { transform: scaleX(0.15); opacity: 0.3; } }
        @keyframes botShake { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(6px); } }
        @keyframes workBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
        @keyframes buildGrow { 0% { height: 10px; } 100% { height: 40px; } }
        @keyframes spinWheel { from { transform: rotate(0deg); } to { transform: rotate(1080deg); } }
      `}</style>
      {(() => {
        // v1.8.0: Non-overlapping notice stack directly below <header>, capped at 3 visible notices, newest first.
        const now = Date.now();
        const items: { id: string; node: React.ReactNode }[] = [];

        if (game.incidents?.active) {
          const act = game.incidents.active;
          const def = INCIDENT_DEFS[act.kind];
          const sec = Math.max(0, Math.ceil((act.expiresAt - now) / 1000));
          items.push({
            id: "incident-" + act.id,
            node: (
              <button
                key={"incident-" + act.id}
                type="button"
                onClick={() => { setTab("work"); setWorkMode("build"); setIncidentOpen(true); }}
                className="flex w-full items-center justify-between gap-2 rounded-md border border-amber-400/70 bg-amber-950/90 px-3 py-1.5 text-left text-xs font-semibold text-amber-200 shadow"
              >
                <span>{def.icon} {def.name} · {sec}s</span>
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-ink">Fix on Work</span>
              </button>
            ),
          });
        }

        if (storyBannerNotice) {
          items.push({
            id: "story-banner",
            node: (
              <div key="story-banner" className="flex items-center justify-between gap-2 rounded-md border border-brass/50 bg-panel px-3 py-1.5 text-xs text-paper shadow">
                <span className="min-w-0 flex-1 truncate">{storyBannerNotice}</span>
                <button type="button" aria-label="Dismiss notice" className="shrink-0 px-1.5 font-bold text-mute" onClick={() => setStoryBannerNotice(null)}>×</button>
              </div>
            ),
          });
        }

        const nextUnlockedCh = getNextUnseenUnlockedChapter(game);
        if (nextUnlockedCh && !activeChapter) {
          items.push({
            id: "ch-ready-" + nextUnlockedCh.id,
            node: (
              <div key={"ch-ready-" + nextUnlockedCh.id} className="flex items-center justify-between gap-2 rounded-md border border-brass/60 bg-panel px-3 py-1.5 text-xs text-paper shadow">
                <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold text-brass" onClick={() => setActiveChapter(nextUnlockedCh)}>
                  📖 New Chapter {nextUnlockedCh.number}: {nextUnlockedCh.title} · Tap to read
                </button>
              </div>
            ),
          });
        }

        if (toast && !(rebirthBanner.current.visible && now - rebirthBanner.current.shownAt >= REBIRTH_BANNER_MS + 500)) {
          items.push({
            id: "rebirth-toast",
            node: (
              <div key="rebirth-toast" className="flex items-stretch gap-1 overflow-hidden rounded-md border border-brass/50 bg-brass text-ink shadow">
                <button type="button" className="min-w-0 flex-1 px-3 py-1.5 text-center text-xs font-semibold" onClick={() => { setTab("shop"); hideRebirthBanner(); }}>
                  {toast} · tap to open shop
                </button>
                <button type="button" aria-label="Dismiss rebirth alert" className="shrink-0 px-3 text-base font-bold" onClick={hideRebirthBanner}>×</button>
              </div>
            ),
          });
        }

        if (game.variantBoost && game.variantBoost.left > 0 && !surgeNoticeDismissed) {
          items.push({
            id: "surge-notice",
            node: (
              <div
                key="surge-notice"
                className="flex items-stretch gap-1 overflow-hidden rounded-md border text-xs font-semibold shadow"
                style={{
                  borderColor: game.variantBoost.target === "prism" ? "#67e8f9" : (VARIANT_COLORS[game.variantBoost.target] ?? "#fbbf24"),
                  background: game.variantBoost.target === "prism" ? "rgba(15, 23, 42, 0.94)" : "rgba(24, 24, 27, 0.94)",
                  color: game.variantBoost.target === "prism" ? "#a5f3fc" : (VARIANT_COLORS[game.variantBoost.target] === "#18181b" ? "#f5f5f5" : (VARIANT_COLORS[game.variantBoost.target] ?? "#fde68a")),
                }}
              >
                <div className="min-w-0 flex-1 px-3 py-1.5 text-center">
                  {variantBoostText(game.variantBoost)} · {formatTime(game.variantBoost.left)} left
                </div>
                <button
                  type="button"
                  aria-label="Dismiss surge notice"
                  className="shrink-0 px-3 text-base font-bold leading-none"
                  onClick={() => setDismissedSurgeSession(surgeTrack.session)}
                >
                  ×
                </button>
              </div>
            ),
          });
        }

        if (game.event) {
          items.push({
            id: "event-notice",
            node: (
              <div key="event-notice" className="rounded-md border border-steel/40 bg-steel px-3 py-1.5 text-center text-xs font-semibold text-ink shadow">
                {eventBonusText(game.event)} · {formatTime(game.event.left)} left
              </div>
            ),
          });
        }

        const visibleMissions = (game.missionNotices ?? []).filter((n) => now - (noticeSeenAt.current[n.id] ?? now) < 8000).slice(-3).reverse();
        for (const n of visibleMissions) {
          items.push({
            id: "mission-" + n.id,
            node: (
              <div
                key={n.id}
                role="button"
                tabIndex={0}
                aria-label={(n.success ? "Mission succeeded" : "Mission failed") + ". Open bot"}
                className={"flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs shadow " + (n.success ? "border-steel/50 bg-panel/95 text-paper" : "border-rust/60 bg-panel/95 text-paper")}
                onClick={() => {
                  setTab("bots");
                  if (n.botId && game.bots.some((d) => d.id === n.botId)) {
                    setOpenBotReq((prev) => ({ id: n.botId!, seq: (prev?.seq ?? 0) + 1 }));
                  }
                  commit(dismissMissionNotice(getGame(), n.id));
                }}
              >
                <span className={"shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold " + (n.success ? "bg-steel text-ink" : "bg-rust text-ink")}>{n.success ? "SUCCESS" : "FAILED"}</span>
                <span className="min-w-0 flex-1 truncate">{n.text}</span>
                <button type="button" aria-label="Dismiss mission result" className="shrink-0 px-1 text-sm font-bold text-mute" onClick={(e) => { e.stopPropagation(); commit(dismissMissionNotice(getGame(), n.id)); }}>×</button>
              </div>
            ),
          });
        }

        const capped = items.slice(0, 3);
        if (!capped.length) return null;
        return (
          <div className="notice-stack shrink-0 px-2 pt-1.5">
            <div className="tf-notice-inner flex flex-col gap-1">
              {capped.map((it) => it.node)}
            </div>
          </div>
        );
      })()}
      {(game.combo ?? 0) > 1 && (
        <div className="pointer-events-none fixed right-4 z-50 rounded-full bg-ink/80 px-3 py-1 text-sm font-bold text-brass" style={{ bottom: "calc(10.2rem + env(safe-area-inset-bottom))" }}>
          Combo x{Math.min(3, 1 + Math.max(0, game.combo - 1) * 0.18).toFixed(1)}
        </div>
      )}
      {(() => {
        const companion = game.bots.find((d) => d.id === game.companion);
        if (!companion) return null;
        const boost = companionLabel(companion);
        const photo = botPhoto(companion.name, companion.type, companion.rarity);
        return (
          <>
            {companionOpen && (
              <button
                type="button"
                aria-label="Collapse companion details"
                className="fixed inset-0 z-[55] cursor-default bg-transparent"
                onClick={() => setCompanionOpen(false)}
              />
            )}
            <div
              className="companion-dock fixed right-2 z-[56] flex items-center justify-end"
              style={{ top: "calc(5.45rem + env(safe-area-inset-top))" }}
            >
              {companionOpen ? (
                <div
                  role="dialog"
                  aria-label={`${companion.name} companion`}
                  className="companion-pill flex max-w-[min(19rem,calc(100vw-1rem))] items-center gap-2 rounded-full border border-brass/50 bg-panel/95 py-1 pl-3 pr-1 text-left text-xs shadow-lg backdrop-blur"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-paper">{companion.name}</p>
                    <p className="truncate text-[11px] text-brass">{boost}</p>
                  </div>
                  <button
                    type="button"
                    className="shrink-0 rounded-full bg-brass px-2.5 py-1 text-[11px] font-bold text-ink"
                    onClick={() => {
                      setCompanionOpen(false);
                      setTab("bots");
                      setOpenBotReq((prev) => ({ id: companion.id, seq: (prev?.seq ?? 0) + 1 }));
                    }}
                  >
                    Info
                  </button>
                  <button
                    type="button"
                    aria-label={`Collapse ${companion.name} companion`}
                    aria-expanded={true}
                    onClick={() => setCompanionOpen(false)}
                    className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-2 ring-brass/70"
                  >
                    <img src={photo} alt="" className="h-full w-full object-cover" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label={`${companion.name} companion, ${boost}. Show details`}
                  aria-expanded={false}
                  onClick={() => setCompanionOpen(true)}
                  className="companion-avatar relative h-10 w-10 overflow-hidden rounded-full border border-brass/60 bg-panel shadow-lg ring-2 ring-brass/30"
                >
                  <img src={photo} alt="" className="h-full w-full object-cover" />
                  <span aria-hidden="true" className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full border border-ink bg-steel" />
                </button>
              )}
            </div>
          </>
        );
      })()}
      {(() => {
        if (!game.companionSlot2 || !game.companion2) return null;
        const c2 = game.bots.find((d) => d.id === game.companion2);
        if (!c2) return null;
        const boost = companionLabel(c2);
        return (
          <button
            type="button"
            data-testid="companion2-avatar"
            aria-label={`${c2.name} companion 2, ${boost}. Open bot`}
            onClick={() => { setTab("bots"); setOpenBotReq((prev) => ({ id: c2.id, seq: (prev?.seq ?? 0) + 1 })); }}
            className="companion-avatar fixed right-2 z-[56] h-10 w-10 overflow-hidden rounded-full border border-steel/70 bg-panel shadow-lg ring-2 ring-steel/40"
            style={{ top: "calc(8.35rem + env(safe-area-inset-top))" }}
          >
            <img src={botPhoto(c2.name, c2.type, c2.rarity)} alt="" className="h-full w-full object-cover" />
            <span aria-hidden="true" className="absolute bottom-0 right-0 rounded-full bg-steel px-1 text-[8px] font-bold leading-3 text-ink">2</span>
          </button>
        );
      })()}
      {statsOpen && <StatsPanel game={game} onClose={() => setStatsOpen(false)} />}
      {wheel && <UpgradeWheel id={wheel.id} name={wheel.name} success={wheel.success} at={wheel.at} onDone={() => setWheel(null)} />}
      {helpOpen && (
        <Help
          onClose={() => setHelpOpen(false)}
          onWalk={() => { setHelpOpen(false); setReplayTutorialStep(0); setTab("shop"); }}
          onOpenChronicle={() => { setHelpOpen(false); setTab("index"); setIndexPage("chronicle"); }}
        />
      )}
      <main
        className={`tf-main-inner flex min-h-0 flex-1 flex-col p-3 ${tab === "shop" || tab === "work" ? "overflow-hidden overscroll-none" : "overflow-y-auto"} ${tab === "index" ? "" : "no-scrollbar"}`}
        style={{ paddingBottom: "calc(10.5rem + env(safe-area-inset-bottom))", WebkitOverflowScrolling: "touch" }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStart.current = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchCancel={() => { touchStart.current = null; }}
        onTouchEnd={(e) => {
          const st = touchStart.current;
          touchStart.current = null;
          const t = e.changedTouches[0];
          if (!st || !t) return;
          // Pages with separate sub-tabs: Work (Build/Fuse), Shop (Shop/Pull), Index (Index/Corruption/Goals/Chronicle).
          const groups = {
            work: ["build", "fuse"],
            shop: ["shop", "pull"],
            index: ["index", "corruption", "achievements", "chronicle"],
          } as const;
          const group = tab === "work" || tab === "shop" || tab === "index" ? groups[tab] : null;
          const modalOpen = menu || !!document.querySelector('[aria-modal="true"], [role="dialog"]');
          const dir = swipeSubTabDirection({
            startX: st.x,
            startY: st.y,
            endX: t.clientX,
            endY: t.clientY,
            width: window.innerWidth || 390,
            subTabCount: group ? group.length : 0,
            modalOpen,
          });
          if (!dir || !group) return;
          if (tab === "work") setWorkMode(groups.work[nextSubTabIndex(groups.work.indexOf(workMode), 2, dir)]!);
          else if (tab === "shop") setMarketMode(groups.shop[nextSubTabIndex(groups.shop.indexOf(marketMode), 2, dir)]!);
          else if (tab === "index") setIndexPage(groups.index[nextSubTabIndex(groups.index.indexOf(indexPage), 4, dir)]!);
        }}
      >
        {(() => {
          if (!isEventWindowOpen()) {
            const next = getNextWeeklyEvent();
            const ciClaimedOff = game.eventData?.corruption?.claimedIndexTiers ?? [];
            const ciReady = CORRUPTION_INDEX_TIERS.filter((t) => corruptionIndexProgress(game) >= t.goal && !ciClaimedOff.includes(t.id)).length;
            return (
              <button
                type="button"
                onClick={() => setEventTrackOpen(true)}
                className="mb-2 flex shrink-0 items-center justify-between gap-2 rounded-lg border border-line/70 px-2.5 py-1.5 text-left text-xs shadow-sm"
                style={{ background: "rgba(15, 23, 42, 0.78)" }}
                data-testid="next-event-banner"
              >
                <span className="min-w-0 truncate">
                  <span className="font-semibold text-paper">Next event:</span>
                  <span className="ml-1 font-semibold" style={{ color: next.accentColor }}>{next.name}</span>
                  <span className="ml-1 text-paper/85">starts Sunday</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[11px] tabular-nums text-mute">{formatCountdownLong(getNextEventWindowSec())}</span>
                  {ciReady > 0 && <span className="rounded-full bg-brass px-2 py-0.5 text-[10px] font-bold text-ink">Claim ({ciReady})</span>}
                </span>
              </button>
            );
          }
          const ev = getCurrentWeeklyEvent();
          const rem = getEventWindowRemainingSec();
          const evPts = game.weeklyEvent?.points ?? 0;
          const evClaimed = game.weeklyEvent?.claimedTiers ?? [];
          const ciClaimed = game.eventData?.corruption?.claimedIndexTiers ?? [];
          const ciCount = corruptionIndexProgress(game);
          const claimable = ev.id === "corruption"
            ? CORRUPTION_INDEX_TIERS.filter((t) => ciCount >= t.goal && !ciClaimed.includes(t.id)).length
            : WEEKLY_EVENT_TIERS.filter((t) => evPts >= t.goal && !evClaimed.includes(t.id)).length;
          return (
            <button
              type="button"
              onClick={() => setEventTrackOpen(true)}
              className="mb-2 flex shrink-0 items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs shadow-sm"
              style={{ borderColor: ev.accentColor + "70", background: "rgba(15, 23, 42, 0.78)" }}
            >
              <span className="min-w-0 truncate">
                <span className="font-semibold" style={{ color: ev.accentColor }}>★ {ev.name}</span>
                <span className="ml-1.5 text-paper/85">{ev.shortTag}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="text-[11px] tabular-nums text-mute">{formatCountdownLong(rem)}</span>
                <span className={"rounded-full px-2 py-0.5 text-[10px] font-bold " + (claimable > 0 ? "bg-brass text-ink" : "bg-raised text-paper")}>
                  {claimable > 0 ? `Claim (${claimable})` : "Track"}
                </span>
              </span>
            </button>
          );
        })()}
        {(() => {
          const seen = new Set(game.onboarding?.seenTips ?? []);
          let tipId: string | null = null;
          if (tab === "work" && game.incidents?.active && !seen.has("incidents")) tipId = "incidents";
          else if (tab === "work" && isHandForgeUnlocked(game) && !seen.has("hand_forging")) tipId = "hand_forging";
          else if (tab === "shop" && game.variantBoost && game.variantBoost.left > 0 && !seen.has("surges")) tipId = "surges";
          else if (tab === "shop" && game.shop.offers.some((o) => o.prismInactive) && !seen.has("inactive_prism")) tipId = "inactive_prism";
          else if (tab === "bots" && game.bots.some((b) => b.mutated) && !seen.has("mutated")) tipId = "mutated";
          else if (tab === "bots" && game.bots.some((b) => b.iconic) && !seen.has("iconics")) tipId = "iconics";
          else if (tab === "index" && indexPage === "chronicle" && (game.story?.fragments?.length ?? 0) > 0 && !seen.has("chronicle")) tipId = "chronicle";
          else if (tab === "index" && indexPage === "corruption" && !seen.has("corruption")) tipId = "corruption";
          else if (game.rebirth >= CORE_REFORGING_MIN_REBIRTH && !seen.has("core_reforging")) tipId = "core_reforging";
          const tip = tipId ? TIP_BY_ID[tipId] : null;
          if (!tip) return null;
          return <FirstTimeTipCard tip={tip} onDismiss={() => commit(markTipSeen(getGame(), tip.id))} />;
        })()}
        <div className="min-h-0 flex-1 overflow-hidden" style={{ display: tab === "work" ? "flex" : "none" }}>
          <WorkHub
            game={game}
            mode={workMode}
            onMode={setWorkMode}
            active={tab === "work"}
            onStartHandForge={(item) => setHandForgeItem(item)}
            incidentOpen={incidentOpen}
            onOpenIncident={() => setIncidentOpen(true)}
            onCloseIncident={() => setIncidentOpen(false)}
            onResolveIncident={() => {
              const res = resolveActiveIncident(getGame());
              commit(res.state);
              setIncidentOpen(false);
              if (res.summary) setStoryBannerNotice(res.summary);
            }}
          />
        </div>
        <div style={{ display: tab === "bots" ? "block" : "none" }}><Bots game={game} active={tab === "bots"} openBotReq={openBotReq} /></div>
        <div className="min-h-0 flex-1 overflow-hidden overscroll-none" style={{ display: tab === "shop" ? "flex" : "none", touchAction: marketMode === "shop" ? "none" : "auto" }}><MarketHub game={game} mode={marketMode} onMode={setMarketMode} active={tab === "shop"} onOpenCosmetics={() => setCosmeticsOpen(true)} /></div>
        <div style={{ display: tab === "shards" ? "block" : "none" }}><ShardShop game={game} active={tab === "shards"} onOpenCosmetics={() => setCosmeticsOpen(true)} /></div>
        <div style={{ display: tab === "index" ? "block" : "none" }}>
          <Index
            game={game}
            active={tab === "index"}
            page={indexPage}
            onPage={setIndexPage}
            onPlayChapter={(ch) => setActiveChapter(ch)}
            onPlaySideScene={(sc) => setActiveSideScene(sc)}
            onOpenSettings={() => setMenu(true)}
          />
        </div>
      </main>
      {(() => {
        const odOn = overdriveActive(game);
        const odLeft = Math.max(0, game.overdriveLeft ?? 0);
        const odTaps = Math.max(0, Math.min(OVERDRIVE_TAPS, game.overdriveTaps ?? 0));
        const odPct = odOn ? Math.min(100, (odLeft / OVERDRIVE_SECONDS) * 100) : Math.min(100, (odTaps / OVERDRIVE_TAPS) * 100);
        const tapLabel = odOn
          ? `OVERDRIVE 2× · ${Math.ceil(odLeft)}s`
          : (game.autoTapUntil ?? 0) > Date.now()
            ? `AUTO ${Math.ceil(((game.autoTapUntil ?? 0) - Date.now()) / 1000)}s`
            : game.multiTap ? "TAP · multi" : "TAP";
        return (
          <button
            type="button"
            onPointerDown={(e) => {
              if (!game.multiTap && !e.isPrimary) return;
              e.preventDefault();
              const rect = e.currentTarget.getBoundingClientRect();
              const bx = e.clientX - rect.left;
              const by = e.clientY - rect.top;
              const bid = ++tapBurstSeq.current;
              setTapBursts((prev) => [...prev.slice(-7), { id: bid, x: bx, y: by }]);
              window.setTimeout(() => setTapBursts((prev) => prev.filter((b) => b.id !== bid)), 480);
              if (navigator.vibrate) navigator.vibrate(18);
              unlockAudio();
              playSfx("tap");
              commit(tapAction(getGame()));
            }}
            data-overdrive={odOn ? "1" : "0"}
            className={`tap-btn tf-tap-btn fixed left-4 right-4 z-50 overflow-hidden rounded-full py-3.5 text-lg font-bold text-ink shadow-lg active:scale-95 ${odOn ? "bg-gradient-to-r from-amber-300 via-yellow-200 to-cyan-300 ring-2 ring-amber-300/90" : "bg-gradient-to-r from-brass to-steel"}`}
            style={{ bottom: (game.tutorialDone === false || replayTutorialStep !== null) && !activeChapter ? "calc(7.6rem + env(safe-area-inset-bottom))" : "calc(5.5rem + env(safe-area-inset-bottom))", touchAction: "none" }}
          >
            {tapBursts.map((b) => (
              <span key={b.id} aria-hidden="true" className="tap-burst pointer-events-none" style={{ left: b.x, top: b.y }} />
            ))}
            <div className="flex flex-col items-center gap-1 px-4">
              <span className="leading-tight">{tapLabel}</span>
              <div className="flex w-full max-w-[220px] items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/25">
                  <div
                    className={`h-full rounded-full transition-[width] duration-100 ${odOn ? "bg-ink" : "bg-ink/75"}`}
                    style={{ width: `${odPct}%` }}
                  />
                </div>
                <span className="text-[10px] font-semibold leading-none text-ink/80">
                  {odOn ? "2× BUILD & TAP" : `OD ${odTaps}/${OVERDRIVE_TAPS}`}
                </span>
              </div>
            </div>
          </button>
        );
      })()}
      <nav className="tf-nav-inner fixed bottom-0 left-0 right-0 flex gap-1 border-t border-line/60 bg-panel/95 px-2 pt-2 backdrop-blur" style={{ paddingBottom: "calc(0.4rem + env(safe-area-inset-bottom))" }}>
        {(() => {
          const slots = Math.min(3, game.upgrades.slots ?? 1);
          const workReady = game.builds.length < slots && game.storage.length > 0;
          const unclaimed = (game.achievements ?? []).some((id) => !(game.claimedAchievements ?? []).includes(id));
          const dailyReady = (game.daily?.nextAt ?? 0) <= Date.now();
          const rebirthReady = reforgeRequirements(game).met;
          const superReady = game.rebirth >= CORE_REFORGING_MIN_REBIRTH && game.credits >= CORE_REFORGING_CREDITS;
          const indexReady = unclaimed || dailyReady || rebirthReady || superReady;
          const dots: Record<string, boolean> = { work: workReady, index: indexReady };
          return (["work", "bots", "shop", "shards", "index"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-label={dots[t] ? `${t}, action ready` : t}
              className={`relative flex-1 rounded-full py-3 text-[11px] font-semibold capitalize transition-colors ${tab === t ? "bg-steel text-ink shadow-[inset_0_-2px_0_rgba(12,16,32,0.25)]" : "text-mute"}`}
            >
              {t}
              {dots[t] && <span aria-hidden className="absolute right-[18%] top-1.5 h-1.5 w-1.5 rounded-full bg-brass shadow-[0_0_0_1.5px_#0c1020]" />}
            </button>
          ));
        })()}
      </nav>
      {/* v1.8.0 Story Tutorial Bar (docked above bottom nav, never covers main content) */}
      {(game.tutorialDone === false || replayTutorialStep !== null) && !activeChapter && (
        <div className="fixed left-0 right-0 z-[48]" style={{ bottom: "calc(3.4rem + env(safe-area-inset-bottom))" }}>
          <StoryTutorialBar
            game={game}
            step={replayTutorialStep !== null ? replayTutorialStep : computeTutorialStep(game)}
            onAdvance={(nextStep) => {
              if (replayTutorialStep !== null) {
                if (nextStep >= STORY_TUTORIAL_STEPS.length) setReplayTutorialStep(null);
                else setReplayTutorialStep(nextStep);
              } else {
                commit(advanceStoryTutorialStep(getGame(), nextStep));
              }
            }}
            onSkip={() => {
              if (replayTutorialStep !== null) {
                setReplayTutorialStep(null);
              } else {
                commit(skipStoryTutorial(getGame()));
              }
            }}
            onNavigate={(targetTab, targetWork) => {
              setTab(targetTab);
              if (targetWork) setWorkMode(targetWork);
            }}
          />
        </div>
      )}
      {/* v1.8.0 Chapter / Side Scene Dialogue Sheet */}
      {(activeChapter || activeSideScene) && (
        <ChapterDialogueSheet
          chapter={activeChapter}
          sideScene={activeSideScene}
          playerName={sanitizePlayerName(game.profile?.name)}
          playerPortrait={game.profile?.portrait ?? PLAYER_PORTRAITS[0]!.id}
          needsIdentitySetup={activeChapter?.id === "ch0" && !game.profile?.configured}
          onSaveIdentity={(name, portrait) => commit(setPlayerProfile(getGame(), { name, portrait, configured: true }))}
          onComplete={(choiceIdx) => {
            if (activeChapter) {
              commit(completeChapter(getGame(), activeChapter.id, choiceIdx));
              setActiveChapter(null);
            } else if (activeSideScene) {
              commit(completeSideScene(getGame(), activeSideScene.id));
              setActiveSideScene(null);
            }
          }}
          onClose={() => {
            setActiveChapter(null);
            setActiveSideScene(null);
          }}
        />
      )}
      {/* v1.8.0 Hand-Forge Bench Sheet (triggered at Build START) */}
      {handForgeItem && (
        <HandForgeSheet
          item={handForgeItem}
          relaxedTiming={game.incidents?.settings?.relaxedTiming ?? false}
          corruptionFlicker={isEventWindowOpen() && getCurrentWeeklyEvent().id === "corruption"}
          onCancel={() => setHandForgeItem(null)}
          onComplete={(quality) => {
            const target = handForgeItem;
            setHandForgeItem(null);
            playSfx("build");
            commit(startBuild(getGame(), target.id, 0, { quality }));
          }}
        />
      )}
    </div>
  );
}

const MarketHub = React.memo(function MarketHub({ game, mode, onMode, active, onOpenCosmetics }: { game: GameState; mode: "shop" | "pull"; onMode: (m: "shop" | "pull") => void; active: boolean; onOpenCosmetics: () => void }) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
      <div className="mb-2 flex shrink-0 gap-2">
        <button type="button" className={`flex-1 rounded-full py-2 text-sm font-semibold ${mode === "shop" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => onMode("shop")}>Shop</button>
        <button type="button" className={`flex-1 rounded-full py-2 text-sm font-semibold ${mode === "pull" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => onMode("pull")}>Pull</button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden" style={{ display: mode === "shop" ? "flex" : "none" }}><Shop game={game} active={active && mode === "shop"} /></div>
      <div className="min-h-0 flex-1 overflow-y-auto" style={{ display: mode === "pull" ? "block" : "none" }}><Gacha game={game} onOpenCosmetics={onOpenCosmetics} /></div>
    </div>
  );
}, skipHiddenTab);

const COSMETIC_RARITY_STYLE: Record<CosmeticRarity, string> = {
  starter: "bg-raised text-mute border-line/70",
  rare: "bg-sky-400/20 text-sky-300 border-sky-400/50",
  epic: "bg-violet/20 text-violet border-violet/50",
  legendary: "bg-brass/20 text-brass border-brass/60",
};

const COSMETIC_SLOT_LABEL: Record<CosmeticSlot, string> = {
  theme: "Theme",
  belt: "Belt Skin",
  frame: "Card Frame",
  tap: "Tap Effect",
};

function CosmeticsModal({ game, onClose }: { game: GameState; onClose: () => void }) {
  const [slot, setSlot] = useState<CosmeticSlot>("theme");
  const unlocked = new Set(normalizeUnlockedCosmetics(game.unlockedCosmetics));
  const equipped = normalizeEquippedCosmetics(game.equippedCosmetics, game.unlockedCosmetics);
  const pullableOwned = PULLABLE_COSMETICS.filter((c) => unlocked.has(c.id)).length;
  const items = cosmeticsBySlot(slot);

  return (
    <div className="fixed inset-0 z-[88] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="Themes and Cosmetics" onClick={onClose}>
      <div className="flex max-h-[84dvh] w-full max-w-md flex-col rounded-xl border border-line bg-panel p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-lg font-semibold text-brass">Themes &amp; Cosmetics</p>
            <p className="text-xs text-mute">
              Rare unlocks: {pullableOwned} / {PULLABLE_COSMETICS.length} · Kept across Rebirth &amp; Core Reforging
            </p>
          </div>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="mb-3 grid grid-cols-4 gap-1">
          {COSMETIC_SLOTS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`rounded-full py-1.5 text-[11px] font-semibold ${slot === s.id ? "bg-steel text-ink" : "bg-raised text-mute"}`}
              onClick={() => setSlot(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
          {items.map((item) => {
            const isUnlocked = unlocked.has(item.id);
            const isEquipped = equipped[item.slot] === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-lg border p-3 ${isEquipped ? "border-brass/80 bg-raised" : "border-line/60 bg-raised/60"} ${!isUnlocked ? "opacity-75" : ""}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex shrink-0 items-center gap-1 rounded-md border border-line/70 bg-ink/70 p-1">
                      {item.swatches.map((hex, i) => (
                        <span key={i} className="h-4 w-4 rounded-sm border border-white/15" style={{ background: hex }} />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-paper">{item.name}</span>
                        <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold capitalize ${COSMETIC_RARITY_STYLE[item.rarity]}`}>
                          {item.rarity}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-mute">{item.description}</p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {isUnlocked ? (
                      <button
                        type="button"
                        disabled={isEquipped}
                        onClick={() => {
                          playSfx("ui");
                          commit(equipCosmetic(getGame(), item.id));
                        }}
                        className={`rounded-full px-3 py-1.5 text-xs font-bold ${isEquipped ? "bg-brass text-ink" : "bg-steel text-ink"}`}
                      >
                        {isEquipped ? "Equipped" : "Equip"}
                      </button>
                    ) : (
                      <span className="inline-block rounded-full border border-line/70 bg-ink/70 px-2.5 py-1 text-[10px] font-semibold text-faint">
                        {item.exclusive === "weekly_event" ? "Event Exclusive" : "Locked · Pull"}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Gacha({ game, onOpenCosmetics }: { game: GameState; onOpenCosmetics: () => void }) {
  const [confirmIconic, setConfirmIconic] = useState(false);
  const [confirmCosmetic, setConfirmCosmetic] = useState(false);
  const [confirmCorruption, setConfirmCorruption] = useState<1 | 5 | null>(null);
  const [results, setResults] = useState<StoredBot[]>([]);
  const [reel, setReel] = useState<StoredBot[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [shown, setShown] = useState(0);
  const [offset, setOffset] = useState(0);
  const pullsRef = useRef<StoredBot[]>([]);
  const finish = (pulls: StoredBot[], state: GameState) => {
    if (!pulls.length) return;
    playSfx(pulls.some((p) => p.rarity === "legendary" || p.iconic) ? "rebirth" : "buy");
    if (navigator.vibrate) navigator.vibrate(pulls.some((p) => p.rarity === "legendary" || p.rarity === "epic" || p.iconic) ? 40 : 18);
    commit(state);
    pullsRef.current = pulls;
    setResults(pulls);
    setShown(0);
    setOffset(0);
    setSpinning(false);
    window.setTimeout(() => startReel(pulls[0], 0), 40);
  };
  const startReel = (hit: StoredBot, index = 0) => {
    const pool = hit.iconic ? ICONIC_BOTS : hit.id.startsWith("cp") ? [...CORRUPTION_BOTS, ...ALL_BOTS] : hit.id.startsWith("b") ? ALL_BOTS : GACHA_BOTS;
    const cards: StoredBot[] = [];
    for (let i = 0; i < 28; i++) {
      const def = pool[Math.floor(Math.random() * pool.length)] ?? hit;
      cards.push({
        id: `reel${index}-${i}`,
        type: def.type,
        variant: hit.variant,
        rarity: def.rarity,
        price: 0,
        name: def.name,
        iconic: !!def.iconic,
        boost: def.boost,
        boughtAt: 0,
      });
    }
    cards[22] = { ...hit, id: `reel-hit-${index}-${hit.id}` };
    setShown(index);
    setReel(cards);
    setOffset(0);
    setSpinning(true);
    window.setTimeout(() => setOffset(22 * 92), 50);
    window.setTimeout(() => {
      setSpinning(false);
      if (navigator.vibrate) navigator.vibrate(20);
      if (index < pullsRef.current.length - 1) {
        window.setTimeout(() => startReel(pullsRef.current[index + 1], index + 1), 700);
      }
    }, 2500);
  };
  const nextReel = () => {
    const next = shown + 1;
    if (next >= pullsRef.current.length) return;
    setOffset(0);
    setSpinning(false);
    window.setTimeout(() => startReel(pullsRef.current[next], next), 40);
  };
  const pull = (count: 1 | 5) => {
    const { state, pulls } = gachaPull(getGame(), count);
    finish(pulls, state);
  };
  const pullIconic = () => {
    const { state, pulls } = iconicPull(getGame());
    finish(pulls, state);
  };
  const pullCorruption = (count: 1 | 5) => {
    const { state, pulls } = corruptionPull(getGame(), count);
    finish(pulls, state);
  };
  const corruptionActive = isWeeklyEventActive("corruption");
  const ownedIconics = ownedIconicCount(game);
  const current = results[shown];
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-brass">Pull</h2>
      <p className="text-xs text-mute">All pulls go to storage and still have to be built. Storage holds 100.</p>
      <Card title="Capsule">
        <p className="text-xs text-mute">Gacha-only bots. Common 55% · Uncommon 26% · Rare 13% · Epic 5.5% · Legendary 0.5% · 4% Inactive Prism (20% during Prism Surge).</p>
        <button type="button" disabled={game.credits < GACHA_COST || game.storage.length >= 100} className="rounded-full bg-brass py-3 text-sm font-bold text-ink disabled:opacity-40" onClick={() => pull(1)}>
          Pull 1 · {compact(GACHA_COST)}
        </button>
        <button type="button" disabled={game.credits < GACHA_FIVE || game.storage.length > 95} className="rounded-full bg-steel py-3 text-sm font-bold text-ink disabled:opacity-40" onClick={() => pull(5)}>
          Pull 5 · {compact(GACHA_FIVE)}
        </button>
      </Card>
      <Card title="Corruption Pull">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold" style={{ color: "#f43f5e" }}>◈ Event-Only Pull</span>
          <span className={"rounded-full px-2 py-0.5 text-[10px] font-bold " + (corruptionActive ? "bg-rose-500/25 text-rose-300 border border-rose-500/60" : "bg-raised text-mute")}>
            {corruptionActive ? "Active Now" : "Corruption Event Only"}
          </span>
        </div>
        <p className="text-xs text-mute">
          Guaranteed <span className="font-semibold text-rose-300">Corrupted</span> bots (9th variant). {Math.round(CORRUPTION_EXCLUSIVE_CHANCE * 100)}% chance for one of {CORRUPTION_BOTS.length} pull-only Corrupted bots (Rare 60% · Epic 30% · Legendary 10%), 65% for a Corrupted catalog bot.
        </p>
        <p className="text-[11px] text-faint">
          Exclusives: {CORRUPTION_BOTS.map((d) => d.name).join(" · ")}
        </p>
        {corruptionActive ? (
          <div className="flex gap-2">
            <button
              type="button"
              disabled={game.shards < CORRUPTION_PULL_COST || game.storage.length >= 100}
              className="flex-1 rounded-full bg-rose-500 py-3 text-sm font-bold text-ink disabled:opacity-40"
              onClick={() => setConfirmCorruption(1)}
            >
              Pull 1 · {CORRUPTION_PULL_COST} Shards
            </button>
            <button
              type="button"
              disabled={game.shards < CORRUPTION_PULL_FIVE || game.storage.length > 95}
              className="flex-1 rounded-full bg-gradient-to-r from-rose-500 to-purple-500 py-3 text-sm font-bold text-ink disabled:opacity-40"
              onClick={() => setConfirmCorruption(5)}
            >
              Pull 5 · {CORRUPTION_PULL_FIVE} Shards
            </button>
          </div>
        ) : (
          <p className="rounded-md bg-raised/80 px-3 py-2 text-xs text-mute">
            Corruption Pull unlocks during the Corruption event (Sunday–Tuesday). Previously obtained Corrupted bots and your Corruption Index stay permanently.
          </p>
        )}
      </Card>
      <Card title="Iconic pull">
        <p className="text-xs text-mute">Spend shards for a random iconic you do not own. One of each. {ownedIconics}/{ICONIC_BOTS.length} owned.</p>
        <button type="button" disabled={game.shards < ICONIC_PULL_COST || ownedIconics >= ICONIC_BOTS.length || game.storage.length >= 100} className="rounded-full bg-violet py-3 text-sm font-bold text-ink disabled:opacity-40" onClick={() => setConfirmIconic(true)}>
          {ownedIconics >= ICONIC_BOTS.length ? "All iconics owned" : `Pull iconic · ${ICONIC_PULL_COST} shards`}
        </button>
      </Card>
      {(() => {
        const unlockedSet = new Set(normalizeUnlockedCosmetics(game.unlockedCosmetics));
        const equipped = normalizeEquippedCosmetics(game.equippedCosmetics, game.unlockedCosmetics);
        const pullableUnlocked = PULLABLE_COSMETICS.filter((c) => unlockedSet.has(c.id)).length;
        const allCosmeticsOwned = pullableUnlocked >= PULLABLE_COSMETICS.length;
        const lastPulled: CosmeticDef | undefined = game.lastCosmeticPull ? findCosmetic(game.lastCosmeticPull.id) : undefined;
        const lastIsEquipped = lastPulled ? equipped[lastPulled.slot] === lastPulled.id : false;
        return (
          <Card title="Cosmetic Pull">
            <p className="text-xs text-mute">
              Rare themes, belt skins, bot card frames &amp; tap styles. Rare {Math.round(COSMETIC_PULL_ODDS.rare * 100)}% · Epic {Math.round(COSMETIC_PULL_ODDS.epic * 100)}% · Legendary {Math.round(COSMETIC_PULL_ODDS.legendary * 100)}%.
            </p>
            <p className="text-[11px] text-steel">
              No duplicates — always unlocks a new item · {pullableUnlocked} / {PULLABLE_COSMETICS.length} unlocked
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={allCosmeticsOwned || game.shards < COSMETIC_PULL_COST}
                className="flex-1 rounded-full bg-gradient-to-r from-steel to-violet py-3 text-sm font-bold text-ink disabled:opacity-40"
                onClick={() => setConfirmCosmetic(true)}
              >
                {allCosmeticsOwned ? "All Cosmetics Unlocked" : `Cosmetic Pull · ${COSMETIC_PULL_COST} Shards`}
              </button>
              <button
                type="button"
                className="rounded-full border border-line bg-raised px-3.5 py-3 text-xs font-semibold text-paper"
                onClick={onOpenCosmetics}
              >
                Wardrobe
              </button>
            </div>
            {lastPulled && (
              <div className="mt-1 rounded-lg border border-brass/50 bg-raised/90 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex shrink-0 items-center gap-1 rounded-md border border-line/70 bg-ink/70 p-1">
                      {lastPulled.swatches.map((hex, i) => (
                        <span key={i} className="h-3.5 w-3.5 rounded-sm border border-white/15" style={{ background: hex }} />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-paper">{lastPulled.name}</span>
                        <span className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold capitalize ${COSMETIC_RARITY_STYLE[lastPulled.rarity]}`}>
                          {lastPulled.rarity}
                        </span>
                        <span className="text-[10px] text-faint">{COSMETIC_SLOT_LABEL[lastPulled.slot]}</span>
                      </div>
                      <p className="truncate text-[11px] text-mute">{lastPulled.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={lastIsEquipped}
                    onClick={() => {
                      playSfx("ui");
                      commit(equipCosmetic(getGame(), lastPulled.id));
                    }}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${lastIsEquipped ? "bg-brass text-ink" : "bg-steel text-ink"}`}
                  >
                    {lastIsEquipped ? "Equipped" : "Equip Now"}
                  </button>
                </div>
              </div>
            )}
          </Card>
        );
      })()}
      {game.storage.length >= 100 && <p className="text-xs text-rust">Storage full. Build or scrap bots first.</p>}
      {results.length > 0 && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl bg-panel p-4">
            <p className="mb-3 text-center text-lg font-semibold text-brass">{spinning ? "Pulling..." : `Pull ${shown + 1} of ${results.length}`}</p>
            <div className="relative h-28 overflow-hidden rounded-lg border border-line bg-ink">
              <div className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-24 -translate-x-1/2 border-x-2 border-brass bg-brass/10" />
              <div className="flex h-full items-center" style={{ transform: `translateX(calc(50% - 46px - ${offset}px))`, transition: spinning ? "transform 2.3s cubic-bezier(.12,.72,.12,1)" : "none" }}>
                {reel.map((d) => (
                  <div key={d.id} className="mx-1 flex h-24 w-[84px] shrink-0 flex-col items-center justify-center rounded-sm p-1 text-[10px]" style={{ background: `${RARITY_COLORS[d.rarity] ?? "#6b7280"}55` }}>
                    <img src={botPhoto(d.name, d.type, d.rarity)} alt="" className="h-10 w-10 rounded-sm object-cover bg-ink" />
                    <span className="mt-1 w-full truncate text-center">{d.name}</span>
                  </div>
                ))}
              </div>
            </div>
            {!spinning && current && (
              <div className="mt-3 text-center">
                <p className="text-base font-semibold">{current.name}</p>
                <p className="capitalize text-sm text-mute">{current.rarity} · {current.iconic ? current.boost : current.prismInactive ? "◇ Inactive Prism" : VARIANT_LABELS[current.variant]}</p>
              </div>
            )}
            <div className="mt-4 flex gap-2">
              {!spinning && shown < results.length - 1 && (
                <button type="button" className="flex-1 rounded-full bg-steel py-3 font-bold text-ink" onClick={nextReel}>Next</button>
              )}
              {!spinning && (
                <button type="button" className="flex-1 rounded-full bg-brass py-3 font-bold text-ink" onClick={() => setResults([])}>Close</button>
              )}
            </div>
          </div>
        </div>
      )}
    {confirmCorruption !== null && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-6" role="dialog" aria-modal="true" aria-label="Confirm corruption pull">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
            <p className="text-lg font-semibold" style={{ color: "#f43f5e" }}>
              Spend {confirmCorruption === 5 ? CORRUPTION_PULL_FIVE : CORRUPTION_PULL_COST} shards on {confirmCorruption}× Corruption Pull?
            </p>
            <p className="mt-2 text-sm text-mute">
              Drops {confirmCorruption} guaranteed Corrupted bot{confirmCorruption === 5 ? "s" : ""} (35% pull-only exclusives, 65% Corrupted catalog). You have {game.shards} shards.
            </p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setConfirmCorruption(null)}>Cancel</button>
              <button
                type="button"
                className="flex-1 rounded-full bg-rose-500 py-3 text-sm font-bold text-ink"
                onClick={() => {
                  const count = confirmCorruption;
                  setConfirmCorruption(null);
                  pullCorruption(count);
                }}
              >
                Pull
              </button>
            </div>
          </div>
        </div>
      )}
    {confirmCosmetic && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-6" role="dialog" aria-modal="true" aria-label="Confirm cosmetic pull">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
            <p className="text-lg font-semibold text-brass">Spend {COSMETIC_PULL_COST} shards on Cosmetic Pull?</p>
            <p className="mt-2 text-sm text-mute">
              Unlocks a guaranteed new Rare (60%), Epic (28%), or Legendary (12%) theme or cosmetic. You have {game.shards} shards.
            </p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setConfirmCosmetic(false)}>Cancel</button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-3 text-sm font-bold text-ink"
                onClick={() => {
                  setConfirmCosmetic(false);
                  const res = cosmeticPull(getGame());
                  if (res.item) {
                    playSfx("buy");
                    commit(res.state);
                  }
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    {confirmIconic && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-6" role="dialog" aria-modal="true" aria-label="Confirm iconic pull">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
            <p className="text-lg font-semibold text-brass">Spend {ICONIC_PULL_COST} shards on Iconic Pull?</p>
            <p className="mt-2 text-sm text-mute">You get a random iconic you do not own. You have {game.shards} shards.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setConfirmIconic(false)}>Cancel</button>
              <button type="button" className="flex-1 rounded-full bg-brass py-3 text-sm font-bold text-ink" onClick={() => { setConfirmIconic(false); pullIconic(); }}>Confirm</button>
            </div>
          </div>
        </div>
      )}
      </div>
  );
}

function formatSaveClock(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return "Unknown";
  try {
    return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
  } catch {
    return "Unknown";
  }
}

function formatSaveDateTime(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return "Unknown time";
  try {
    return new Date(ts).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return "Unknown time";
  }
}

function downloadSaveFile() {
  const data = JSON.stringify(getGame(), null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tavren-forge-save.json";
  a.click();
  URL.revokeObjectURL(url);
}

function SaveSummaryCard({ summary }: { summary: SaveSummary }) {
  return (
    <div className="rounded-sm border border-line bg-raised p-3 text-xs">
      <div className="grid grid-cols-2 gap-y-1.5">
        <span className="text-mute">Credits</span>
        <span className="text-right font-semibold tabular-nums text-brass">{compact(summary.credits)}</span>
        <span className="text-mute">Bots</span>
        <span className="text-right font-semibold tabular-nums">{summary.bots}</span>
        <span className="text-mute">Rebirths</span>
        <span className="text-right font-semibold tabular-nums">{summary.rebirth}</span>
        <span className="text-mute">Core Reforgings</span>
        <span className="text-right font-semibold tabular-nums">{summary.archive}</span>
        <span className="text-mute">Saved</span>
        <span className="text-right tabular-nums text-paper/85">{formatSaveDateTime(summary.lastWall)}</span>
      </div>
    </div>
  );
}

function ExportSaveModal({ onClose }: { onClose: () => void }) {
  const [code] = useState(() => encodeSaveCode(getGame()));
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        setCopyFailed(false);
        return;
      }
      setCopyFailed(true);
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[88] flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div className="flex max-h-[84dvh] w-full max-w-md flex-col rounded-xl border border-line bg-panel p-4 shadow-lg" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-base font-semibold text-brass">Export save</p>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={onClose}>Close</button>
        </div>
        <p className="mb-3 text-xs text-mute">
          Copy this save code to back up or move your game (works on phones too), or download a JSON file.
        </p>
        <button
          type="button"
          className="mb-2 w-full rounded-sm bg-brass px-3 py-2.5 text-sm font-semibold text-ink"
          onClick={() => void handleCopy()}
        >
          {copied ? "Copied save code!" : "Copy save code"}
        </button>
        {copyFailed && (
          <p className="mb-2 text-xs text-rust">Clipboard blocked — select and copy the code below manually.</p>
        )}
        <textarea
          readOnly
          value={code}
          rows={4}
          onFocus={(e) => e.currentTarget.select()}
          className="mb-3 w-full resize-none rounded-sm border border-line bg-ink p-2 font-mono text-[11px] text-paper/90"
          aria-label="Save code"
        />
        <button
          type="button"
          className="w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold"
          onClick={() => downloadSaveFile()}
        >
          Download .json file
        </button>
      </div>
    </div>
  );
}

function ImportSaveModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<GameState | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = (file?: File) => {
    if (!file) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const hydrated = decodeSaveInput(String(reader.result ?? ""));
      if (!hydrated) {
        setError("This file isn't a Tavren Forge save.");
        return;
      }
      setPending(hydrated);
    };
    reader.onerror = () => setError("Could not read that file.");
    reader.readAsText(file);
  };

  const handleCodeCheck = () => {
    setError(null);
    const hydrated = decodeSaveInput(text);
    if (!hydrated) {
      setError("This file isn't a Tavren Forge save.");
      return;
    }
    setPending(hydrated);
  };

  const handleConfirm = async () => {
    if (!pending || busy) return;
    setBusy(true);
    await importHydratedSave(pending);
    setBusy(false);
    onImported();
  };

  return (
    <div className="fixed inset-0 z-[88] flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div className="flex max-h-[84dvh] w-full max-w-md flex-col overflow-y-auto rounded-xl border border-line bg-panel p-4 shadow-lg" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-base font-semibold text-brass">{pending ? "Replace current game?" : "Import save"}</p>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={onClose}>Close</button>
        </div>

        {pending ? (
          <div>
            <p className="mb-2 text-xs text-mute">
              Your current game will be backed up first before replacing it with this save:
            </p>
            <SaveSummaryCard summary={summarizeSave(pending)} />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-full bg-raised py-2.5 text-sm font-semibold"
                onClick={() => setPending(null)}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-2.5 text-sm font-semibold text-ink disabled:opacity-50"
                onClick={() => void handleConfirm()}
                disabled={busy}
              >
                {busy ? "Replacing..." : "Replace"}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p className="mb-3 text-xs text-mute">
              Import from a .json save file or paste a TF1: save code, an older save code, or raw JSON below.
            </p>
            <label className="mb-3 block w-full cursor-pointer rounded-sm bg-raised px-3 py-2.5 text-center text-sm font-semibold">
              Choose .json file
              <input
                type="file"
                accept="application/json,.json,text/plain"
                className="hidden"
                onChange={(e) => {
                  handleFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <p className="mb-1 text-xs font-medium text-mute">Import save code</p>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError(null);
              }}
              rows={4}
              placeholder="Paste TF1:... save code or JSON here"
              className="mb-2 w-full resize-none rounded-sm border border-line bg-ink p-2 font-mono text-[11px] text-paper"
            />
            {error && <p className="mb-2 text-xs font-medium text-rust">{error}</p>}
            <button
              type="button"
              disabled={!text.trim()}
              className="w-full rounded-sm bg-brass px-3 py-2.5 text-sm font-semibold text-ink disabled:opacity-40"
              onClick={handleCodeCheck}
            >
              Load save code
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function RestoreBackupModal({ onClose, onRestored }: { onClose: () => void; onRestored: () => void }) {
  const [backups, setBackups] = useState<BackupEntry[] | null>(null);
  const [selected, setSelected] = useState<BackupEntry | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    listBackups().then((list) => {
      if (live) setBackups(list);
    }).catch(() => {
      if (live) setBackups([]);
    });
    return () => { live = false; };
  }, []);

  const handleRestore = async () => {
    if (!selected || busy) return;
    setBusy(true);
    const restored = await restoreBackup(selected.id);
    setBusy(false);
    if (restored) onRestored();
  };

  return (
    <div className="fixed inset-0 z-[88] flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div className="flex max-h-[84dvh] w-full max-w-md flex-col rounded-xl border border-line bg-panel p-4 shadow-lg" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-base font-semibold text-brass">{selected ? "Restore this backup?" : "Restore backup"}</p>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={onClose}>Close</button>
        </div>

        {selected ? (
          <div>
            <p className="mb-2 text-xs text-mute">
              Your current game will be backed up first before restoring {selected.label}:
            </p>
            <SaveSummaryCard summary={selected.summary} />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-full bg-raised py-2.5 text-sm font-semibold"
                onClick={() => setSelected(null)}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-2.5 text-sm font-semibold text-ink disabled:opacity-50"
                onClick={() => void handleRestore()}
                disabled={busy}
              >
                {busy ? "Restoring..." : "Restore"}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
            {backups === null && <p className="py-4 text-center text-xs text-mute">Loading backups...</p>}
            {backups && backups.length === 0 && (
              <p className="py-4 text-center text-xs text-mute">
                No backups saved yet. Automatic backups are created every 5 minutes and once a day.
              </p>
            )}
            {backups && backups.map((b) => (
              <button
                key={b.id}
                type="button"
                className="w-full rounded-sm border border-line bg-raised p-2.5 text-left hover:border-brass/60"
                onClick={() => setSelected(b)}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-brass">{b.label}</span>
                  <span className="text-[11px] tabular-nums text-mute">{formatSaveDateTime(b.savedAt)}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-paper/85">
                  <span>{compact(b.summary.credits)} cr</span>
                  <span>{b.summary.bots} bots</span>
                  <span>R{b.summary.rebirth}{b.summary.archive > 0 ? ` · SR${b.summary.archive}` : ""}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Help({ onClose, onWalk, onOpenChronicle }: { onClose: () => void; onWalk: () => void; onOpenChronicle: () => void }) {
  const tips = [
    { title: "Shop belt", body: "Bots scroll up the conveyor. Buy before they leave the top. The role (Vanguard, Navigator, Builder) is after the name, and the border color shows rarity." },
    { title: "Build & Queue", body: "Bought bots wait in Storage. Start builds on stations or queue them. Tapping the TAP button speeds up builds and fills Tap Overdrive." },
    { title: "Hand-Forging", body: "Unlocked in Chapter 3 (Rebirth 2 or 10 bots built). When starting a build from Storage, pick Auto or Hand-Forge (1 charge, regens 1 per 30 min up to 3, or 5 with Charge Cells). Score Fine (+5% income, 0.10% Shiny) or Masterwork (+10% income, 0.20% Shiny)—locked in at build start. Queued and offline builds are always Auto." },
    { title: "Floor Incidents", body: "Unlocked in Chapter 2 (Rebirth 1). Every 15–20 minutes of active play, a live problem can pop up on Work (Belt Jam, Bot Malfunction, Power Surge, Rogue Unit, Station Fire, Coolant Leak, and Void Echo from Chapter 6). Resolve them for credits, buffs, shards, or Chronicle fragments. Ignored incidents cause only a short mild slowdown, and nothing happens offline." },
    { title: "The Tavren Chronicle", body: "12 story chapters (Chapters 0–11) unlock by progress, plus side scenes unlocked by Chronicle fragments from incidents. Read or replay any unlocked chapter in Index → Chronicle." },
    { title: "Prisms & Inactive Prism", body: "Inactive Prisms appear on the belt and in pulls. Build one, then open its card in Bots to awaken it with 5 Prisms into Solar, Nova, or Radiant form (and reroll for 7, 9, 11… Prisms)." },
    { title: "Variant Surges", body: "Every 30–60 minutes a 2-minute Variant Surge boosts odds on the shop belt. You can also buy surges in the Shard Shop." },
    { title: "Cosmetics & Wardrobe", body: "Collect Themes, Belt Skins, Card Frames, and Tap Effects from Cosmetic Pulls (no duplicates) or Weekly Events and Chapter 11." },
    { title: "Mutated (Shiny) & Iconics", body: "Shiny bots earn 2× base income forever. Iconic bots are unique legends that earn 15% of your combined non-Iconic floor income plus passive bonuses." },
    { title: "Companions & 2nd Slot", body: "Assign a companion for a permanent bonus (Builder speeds builds, Navigator boosts credits, Vanguard boosts mission pay). Unlock a permanent 2nd Companion Slot in the Shard Shop." },
    { title: "Missions & Upgrade Chips", body: "Send floor bots on Easy (free), Medium, or Hard missions. Spend Upgrade Chips for a 15% chance (with pity at 10) to raise a bot's variant." },
    { title: "Weekly events (Sun–Tue)", body: "Corruption, Expedition, and Arena rotate weekly from Sunday 00:00 to Tuesday 23:59 local time. Wednesday–Saturday the Forge runs normally. Corruption Index tiers stay claimable any day." },
    { title: "Rebirth & Core Reforging", body: "Rebirth alerts are free. Tap the banner to open Shop. Core Reforging opens at Rebirth 9 and pays 30 shards (+3 per extra rebirth, up to 60) plus 15 Prisms." },
  ];
  return (
    <div className="fixed inset-0 z-[75] overflow-y-auto bg-ink/95 p-4" style={{ paddingTop: "calc(1.5rem + env(safe-area-inset-top))", paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}>
      <div className="mx-auto max-w-md">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-brass">Help & Field Guide</h2>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-sm" onClick={onClose}>Close</button>
        </div>
        <div className="mb-3 flex gap-2">
          <button type="button" className="flex-1 rounded-full bg-brass py-2.5 text-sm font-bold text-ink" onClick={onWalk}>Replay story tutorial</button>
          <button type="button" className="flex-1 rounded-full bg-steel py-2.5 text-sm font-bold text-ink" onClick={onOpenChronicle}>Open Chronicle</button>
        </div>
        {tips.map((t) => (
          <div key={t.title} className="mb-2 rounded-sm bg-panel p-3">
            <p className="font-medium text-brass">{t.title}</p>
            <p className="mt-1 text-sm text-mute">{t.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatsPanel({ game, onClose }: { game: GameState; onClose: () => void }) {
  const stats = game.stats ?? { lifetimeCredits: 0, periodIncome: 0, superIncome: [], rebirths: game.rebirth, fusions: 0, missions: 0 };
  const achievements = game.achievements ?? [];
  const n = (v: number | undefined) => (Number.isFinite(v) ? (v as number) : 0);
  const pct = (won: number, total: number) => (total > 0 ? `${Math.round((won / total) * 100)}%` : "—");
  const play = n(stats.playTimeSec);
  const playLabel = play >= 3600 ? `${Math.floor(play / 3600)}h ${Math.floor((play % 3600) / 60)}m` : `${Math.floor(play / 60)}m ${Math.floor(play % 60)}s`;
  const regular = [...ALL_BOTS, ...GACHA_BOTS, ...FUSION_ONLY];
  const dexTotal = regular.length * 8;
  const dexSeen = regular.reduce((sum, d) => sum + botIndexProgress(game.seen?.[`${d.type}:${d.name}`]).count, 0);
  const companion = game.bots.find((d) => d.id === game.companion);
  const missionsWon = n(stats.missionsWon);
  const missionsFailed = n(stats.missionsFailed);
  const missionTotal = missionsWon + missionsFailed;
  const upgradesWon = n(stats.upgradesWon);
  const upgradesFailed = n(stats.upgradesFailed);
  const upgradeTotal = n(stats.upgradesAttempted) || upgradesWon + upgradesFailed;
  const ownedHighest = Math.max(0, ...game.bots.map((d) => d.variant), ...game.storage.map((d) => d.variant));
  const highest = Math.max(n(stats.highestVariant), ownedHighest);
  const taps = n(stats.totalTaps);

  const sections: { title: string; rows: [string, string][] }[] = [
    {
      title: "Economy",
      rows: [
        ["Credits now", compact(game.credits)],
        ["Income / sec", `+${compact(lineRates(game))}`],
        ["Peak income / sec", `+${compact(n(stats.peakIncomePerSec))}`],
        ["Lifetime credits", compact(stats.lifetimeCredits)],
        ["This run", compact(stats.periodIncome)],
        ["Credits spent", compact(n(stats.creditsSpent))],
        ["Shards now", String(game.shards)],
        ["Shards earned", compact(n(stats.totalShardsEarned))],
        ["Chips now", String(game.chips ?? 0)],
        ["Chips earned", compact(n(stats.totalChipsEarned))],
        ["Prisms now", compact(game.prisms ?? 0)],
        ["Total prisms earned", compact(n(stats.totalPrismsEarned))],
      ],
    },
    {
      title: "Tapping & time",
      rows: [
        ["Total taps", compact(taps)],
        ["Critical taps", compact(n(stats.critTaps))],
        ["Crit rate", pct(n(stats.critTaps), taps)],
        ["Play time", playLabel],
        ["Tap level", String(game.tapLevel)],
      ],
    },
    {
      title: "Bots & factory",
      rows: [
        ["Owned now", String(game.bots.length)],
        ["In storage", String(game.storage.length)],
        ["Bought", compact(n(stats.botsBought))],
        ["Built", compact(n(stats.botsBuilt))],
        ["Sold", compact(n(stats.botsSold))],
        ["Scrapped", compact(n(stats.botsScrapped))],
        ["Pulls", compact(n(stats.pulls))],
        ["Fusions", compact(stats.fusions)],
        ["Highest variant", highest > 0 ? (VARIANT_LABELS[highest] ?? String(highest)) : "—"],
      ],
    },
    {
      title: "Missions & upgrades",
      rows: [
        ["Missions finished", compact(stats.missions)],
        ["Missions won", compact(missionsWon)],
        ["Missions failed", compact(missionsFailed)],
        ["Mission win rate", pct(missionsWon, missionTotal)],
        ["Upgrade spins", compact(upgradeTotal)],
        ["Upgrades won", compact(upgradesWon)],
        ["Upgrades failed", compact(upgradesFailed)],
        ["Upgrade win rate", pct(upgradesWon, upgradeTotal)],
        ["Bots with upgrade pity", String(game.bots.filter((d) => !d.iconic && !d.prismInactive && d.variant < 7 && botUpgradePity(game, d.id) > 0).length)],
      ],
    },
    {
      title: "Rebirth & progress",
      rows: [
        ["Current rebirth", String(game.rebirth)],
        ["Lifetime rebirths", compact(stats.rebirths)],
        ["Core Reforgings", String(game.archive ?? 0)],
        ["Index completion", `${dexSeen}/${dexTotal} · ${pct(dexSeen, dexTotal)}`],
        ["Achievements unlocked", `${achievements.length}/${Object.keys(ACHIEVEMENT_REWARDS).length}`],
        ["Companion", companion ? `${companion.name} · ${companionLabel(companion)}` : "None"],
      ],
    },
  ];

  return (
    <div className="fixed inset-0 z-[75] overflow-y-auto bg-ink/95 p-4" style={{ paddingTop: "calc(1.5rem + env(safe-area-inset-top))", paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}>
      <div className="mx-auto max-w-md">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-brass">Stats</h2>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-sm" onClick={onClose}>Close</button>
        </div>
        {sections.map((section) => (
          <div key={section.title} className="mb-3 rounded-xl border border-line/60 bg-panel/90 p-3 shadow-[0_1px_0_rgba(255,255,255,0.03)]">
            <p className="mb-2 text-sm font-semibold text-brass">{section.title}</p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {section.rows.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <p className="truncate text-[11px] text-mute">{label}</p>
                  <p className="truncate text-sm font-medium tabular-nums text-paper">{value}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="mb-3 rounded-xl border border-line/60 bg-panel/90 p-3">
          <p className="mb-2 text-sm font-semibold text-brass">Income by Core Reforging</p>
          {(stats.superIncome ?? []).length === 0 && <p className="text-sm text-mute">None yet</p>}
          {(stats.superIncome ?? []).map((v, i) => <p key={i} className="text-sm tabular-nums">Run {i + 1}: {compact(v)}</p>)}
        </div>
      </div>
    </div>
  );
}

function UpgradeWheel({ id, name, success, at, onDone }: { id: string; name: string; success: boolean; at: number; onDone: () => void }) {
  const game = useSyncExternalStore(subscribe, getGame);
  const [result, setResult] = useState({ name, success, at });
  const [auto, setAuto] = useState(false);
  const [stopNote, setStopNote] = useState<string | null>(null);
  const [spins, setSpins] = useState(1);
  const land = result.success ? 1080 + 333 : 1080 + 180;
  const bot = game.bots.find((d) => d.id === id);
  const pity = bot ? botUpgradePity(game, bot.id) : 0;
  const pityLimit = upgradePityLimit(game);
  const guaranteed = pity >= pityLimit;
  const maxed = !bot || !!bot.iconic || !!bot.prismInactive || bot.variant >= 7;
  const cost = bot ? chipCost(bot.variant, bot.rarity) : 0;
  const canAfford = !!bot && (game.chips ?? 0) >= cost;

  const spinAgain = () => {
    const g = getGame();
    const d = g.bots.find((x) => x.id === id);
    if (!d || d.iconic || d.prismInactive || d.variant >= 7) {
      setAuto(false);
      setStopNote("This bot is at max chip-upgrade variant.");
      return false;
    }
    if ((g.chips ?? 0) < chipCost(d.variant, d.rarity)) {
      setAuto(false);
      setStopNote("Not enough chips for another spin.");
      return false;
    }
    const before = g.upgradeRoll;
    commit(upgradeBot(g, id));
    const roll = getGame().upgradeRoll;
    if (!roll || roll === before) {
      setAuto(false);
      return false;
    }
    setResult({ name: roll.name, success: roll.success, at: roll.at });
    setSpins((n) => n + 1);
    if (roll.success) {
      setAuto(false);
      setStopNote(null);
    }
    return true;
  };

  // Continue spins: one spin per wheel animation, until success, stop, no chips, or max variant.
  useEffect(() => {
    if (!auto || result.success) return;
    const t = window.setTimeout(() => {
      spinAgain();
    }, 1500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, result.success, result.at]);

  const close = () => {
    setAuto(false);
    onDone();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6">
      <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
        <p className="text-lg font-semibold text-brass">Upgrade {result.name}</p>
        <div className="relative mx-auto my-4 h-28 w-28 overflow-hidden rounded-full border-4 border-brass">
          <div key={result.at} className="upgrade-wheel absolute inset-0" style={{ background: "conic-gradient(#34d399 0 54deg, #6b7280 54deg 360deg)", ["--land" as string]: land + "deg" }} />
          <div className="absolute left-1/2 top-0 z-10 h-4 w-1 -translate-x-1/2 bg-paper" />
        </div>
        <p className="text-sm">{result.success ? "Success. Variant raised." : "Failed. Chips spent."}</p>
        <p className={"mt-2 text-xs font-semibold " + (guaranteed ? "text-brass" : "text-mute")}>
          {guaranteed ? `Pity: ${pityLimit}/${pityLimit} · Guaranteed next spin!` : `Pity: ${pity}/${pityLimit}`}
        </p>
        {spins > 1 && <p className="mt-1 text-xs text-mute">Spins this round: {spins}</p>}
        {auto && !result.success && <p className="mt-1 text-xs text-steel">Continuing spins…</p>}
        {stopNote && <p className="mt-1 text-xs text-rust">{stopNote}</p>}
        {!result.success && !maxed && (
          <div className="mt-4 flex gap-2">
            <button type="button" className="flex-1 rounded-full bg-violet py-3 text-sm font-bold text-ink disabled:opacity-40" disabled={!canAfford} onClick={() => { setStopNote(null); spinAgain(); }}>
              Spin again · {cost} chips
            </button>
            {auto ? (
              <button type="button" className="flex-1 rounded-full bg-rust py-3 text-sm font-bold text-paper" onClick={() => { setAuto(false); setStopNote("Stopped."); }}>
                Stop
              </button>
            ) : (
              <button type="button" className="flex-1 rounded-full bg-steel py-3 text-sm font-bold text-ink disabled:opacity-40" disabled={!canAfford} onClick={() => { setStopNote(null); setAuto(true); }}>
                Continue spins
              </button>
            )}
          </div>
        )}
        {!result.success && !maxed && !canAfford && <p className="mt-2 text-xs text-rust">Need {cost} chips to spin again.</p>}
        <button type="button" className="mt-3 w-full rounded-full bg-brass py-3 font-bold text-ink" onClick={close}>Close</button>
      </div>
    </div>
  );
}
function WorkScene({ role, pct, name }: { role: string; pct: number; name?: string }) {
  const fill = Math.max(0, Math.min(100, pct));
  const accent = role === "navigator" ? "#7ee0ff" : role === "vanguard" ? "#ff7a8a" : "#ffc857";
  const kind = role === "navigator" ? "mission-astro" : role === "vanguard" ? "mission-battle" : "mission-worker";
  const uid = "ms-" + kind;
  return (
    <div className={"mission-scene " + kind + " relative h-[72px] w-full overflow-hidden rounded-sm bg-ink"}>
      <svg viewBox="0 0 320 72" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={uid + "bay"} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#171d33" />
            <stop offset="1" stopColor="#0c1020" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="320" height="72" fill={"url(#" + uid + "bay)"} />

        {role === "vanguard" && (
          <g>
            <g stroke="#33406a" strokeWidth="0.6" opacity="0.6">
              <path d="M0 58 H320 M0 66 H320" />
              <path d="M30 54 L14 72 M90 54 L80 72 M160 54 V72 M230 54 L240 72 M290 54 L306 72" />
              <path d="M0 20 H320 M0 38 H320" opacity="0.35" />
            </g>
            {/* Vanguard bot: armored chassis, visor, blaster arm */}
            <g className="ms-battle-bot">
              <rect x="22" y="30" width="30" height="24" rx="4" fill="#2b355c" stroke="#ff7a8a" strokeWidth="1.3" />
              <path d="M24 34 H50 M24 50 H50" stroke="#ff7a8a" strokeWidth="0.8" opacity="0.6" />
              <rect x="27" y="16" width="20" height="14" rx="3" fill="#222a48" stroke="#ff7a8a" strokeWidth="1.3" />
              <rect x="30" y="21" width="14" height="3.5" rx="1.5" fill="#ff7a8a" className="ms-visor" />
              <path d="M37 16 V10" stroke="#ff7a8a" strokeWidth="1.2" />
              <circle cx="37" cy="9" r="1.6" fill="#ffc857" />
              <rect x="28" y="54" width="6" height="8" rx="1.5" fill="#222a48" stroke="#8f9cc9" />
              <rect x="40" y="54" width="6" height="8" rx="1.5" fill="#222a48" stroke="#8f9cc9" />
              <rect x="14" y="34" width="8" height="12" rx="2" fill="#222a48" stroke="#8f9cc9" />
              <g className="ms-pulse">
                <rect x="52" y="36" width="20" height="6" rx="2" fill="#33406a" stroke="#ff7a8a" strokeWidth="1" />
                <rect x="70" y="37" width="6" height="4" fill="#ffc857" />
              </g>
            </g>
            <g className="ms-bolt ms-bolt-a"><rect x="78" y="37.5" width="14" height="3" rx="1.5" fill="#ff7a8a" /><rect x="80" y="38.3" width="8" height="1.4" rx="0.7" fill="#fff6d6" /></g>
            <g className="ms-bolt ms-bolt-b"><rect x="78" y="37.5" width="14" height="3" rx="1.5" fill="#ffc857" /><rect x="80" y="38.3" width="8" height="1.4" rx="0.7" fill="#fff6d6" /></g>
            {/* target drone */}
            <g className="ms-target">
              <circle cx="262" cy="36" r="13" fill="#222a48" stroke="#b388ff" strokeWidth="1.4" />
              <circle cx="262" cy="36" r="6" fill="#0c1020" stroke="#ff7a8a" strokeWidth="1.2" className="ms-target-core" />
              <path d="M246 30 L238 24 M278 30 L286 24 M246 42 L238 48 M278 42 L286 48" stroke="#8f9cc9" strokeWidth="2" strokeLinecap="round" />
              <circle cx="262" cy="36" r="18" fill="none" stroke="#ff7a8a" strokeWidth="0.8" strokeDasharray="3 4" opacity="0.7" />
            </g>
            <g className="ms-impact">
              <circle cx="246" cy="36" r="5" fill="#fff6d6" />
              <path d="M246 36 L238 28 M246 36 L236 36 M246 36 L239 44 M246 36 L250 26 M246 36 L251 46" stroke="#ffc857" strokeWidth="1.4" strokeLinecap="round" />
            </g>
          </g>
        )}

        {role === "navigator" && (
          <g>
            <g className="ms-stars" fill="#f7f4ef">
              <circle cx="20" cy="12" r="1" /><circle cx="70" cy="50" r="0.8" /><circle cx="120" cy="18" r="1.1" /><circle cx="170" cy="58" r="0.8" />
              <circle cx="210" cy="10" r="1" /><circle cx="250" cy="46" r="0.9" /><circle cx="300" cy="22" r="1" /><circle cx="40" cy="34" r="0.7" />
              <circle cx="150" cy="40" r="0.7" /><circle cx="280" cy="62" r="0.8" /><circle cx="340" cy="12" r="1" /><circle cx="390" cy="50" r="0.8" />
              <circle cx="440" cy="18" r="1.1" /><circle cx="490" cy="58" r="0.8" /><circle cx="530" cy="10" r="1" /><circle cx="570" cy="46" r="0.9" /><circle cx="620" cy="22" r="1" />
            </g>
            <g stroke="#33406a" strokeWidth="0.6" opacity="0.7">
              <circle cx="262" cy="36" r="24" fill="none" />
              <circle cx="262" cy="36" r="15" fill="none" />
              <circle cx="262" cy="36" r="6" fill="none" />
              <path d="M238 36 H286 M262 12 V60" />
            </g>
            <g className="ms-radar">
              <path d="M262 36 L262 12 A24 24 0 0 1 283 24 Z" fill="#7ee0ff" opacity="0.28" />
              <path d="M262 36 L262 12" stroke="#7ee0ff" strokeWidth="1.2" />
            </g>
            <circle cx="276" cy="26" r="2" fill="#ffc857" className="ms-beacon" />
            <circle cx="250" cy="48" r="1.6" fill="#b388ff" className="ms-beacon ms-beacon-b" />
            {/* navigator: domed head, optic lens, utility panel */}
            <g className="ms-navigator-bot">
              <path d="M30 30 A20 20 0 0 1 70 30 Z" fill="#2b355c" stroke="#7ee0ff" strokeWidth="1.3" />
              <circle cx="50" cy="22" r="4" fill="#0c1020" stroke="#7ee0ff" strokeWidth="1" />
              <circle cx="50" cy="22" r="2" fill="#7ee0ff" className="ms-lens" />
              <rect x="28" y="30" width="44" height="26" rx="3" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.3" />
              <rect x="34" y="35" width="14" height="8" rx="1.5" fill="#0c1020" stroke="#b388ff" strokeWidth="0.9" />
              <rect x="52" y="35" width="14" height="4" rx="1" fill="#ffc857" opacity="0.85" />
              <circle cx="56" cy="47" r="2" fill="#ff7a8a" className="ms-panel-light" />
              <circle cx="63" cy="47" r="2" fill="#7ee0ff" className="ms-panel-light ms-beacon-b" />
              <rect x="20" y="32" width="8" height="24" rx="3" fill="#222a48" stroke="#8f9cc9" />
              <rect x="72" y="32" width="8" height="24" rx="3" fill="#222a48" stroke="#8f9cc9" />
              <rect x="18" y="55" width="12" height="4" rx="1.5" fill="#33406a" />
              <rect x="70" y="55" width="12" height="4" rx="1.5" fill="#33406a" />
              <rect x="44" y="56" width="12" height="5" rx="2" fill="#33406a" />
            </g>
            <path d="M86 60 H230" stroke="#7ee0ff" strokeWidth="0.8" strokeDasharray="4 5" className="ms-telemetry" opacity="0.8" />
          </g>
        )}

        {role !== "vanguard" && role !== "navigator" && (
          <g>
            <g stroke="#33406a" strokeWidth="0.6" opacity="0.6">
              <path d="M0 60 H320" />
              <path d="M20 60 L8 72 M80 60 L72 72 M160 60 V72 M240 60 L248 72 M300 60 L312 72" />
            </g>
            {/* power conduit / reactor core */}
            <rect x="196" y="30" width="110" height="8" rx="3" fill="#222a48" stroke="#33406a" />
            <rect x="198" y="32.5" width="106" height="3" rx="1.5" fill="#7ee0ff" className="ms-flow" />
            <circle cx="262" cy="34" r="17" fill="#222a48" stroke="#ffc857" strokeWidth="1.4" />
            <circle cx="262" cy="34" r="9" fill="#0c1020" stroke="#7ee0ff" strokeWidth="1.2" className="ms-core" />
            <circle cx="262" cy="34" r="4" fill="#7ee0ff" className="ms-core" />
            <g className="ms-hazard">
              <rect x="206" y="50" width="52" height="6" fill="#ffc857" opacity="0.8" />
              <path d="M208 56 L214 50 M218 56 L224 50 M228 56 L234 50 M238 56 L244 50 M248 56 L254 50" stroke="#0c1020" strokeWidth="3" />
            </g>
            {/* worker bot: boxy chassis, hazard stripe, dual clamp arms */}
            <g className="ms-worker-bot">
              <rect x="30" y="26" width="40" height="30" rx="3" fill="#2b355c" stroke="#ffc857" strokeWidth="1.3" />
              <path d="M32 48 H68" stroke="#ffc857" strokeWidth="3" strokeDasharray="4 3" opacity="0.8" />
              <rect x="38" y="14" width="24" height="12" rx="2" fill="#222a48" stroke="#ffc857" strokeWidth="1.2" />
              <rect x="42" y="18" width="16" height="3.5" rx="1.5" fill="#7ee0ff" className="ms-visor" />
              <rect x="36" y="56" width="10" height="6" rx="1.5" fill="#33406a" />
              <rect x="54" y="56" width="10" height="6" rx="1.5" fill="#33406a" />
            </g>
            <g className="ms-clamp-top">
              <path d="M70 32 L120 26 L170 34" stroke="#8f9cc9" strokeWidth="4.5" strokeLinecap="round" fill="none" />
              <circle cx="120" cy="26" r="3.5" fill="#222a48" stroke="#ffc857" strokeWidth="1.2" />
              <path d="M170 34 L182 30 M170 34 L182 39" stroke="#ffc857" strokeWidth="2" strokeLinecap="round" />
            </g>
            <g className="ms-clamp-bottom">
              <path d="M70 42 L118 50 L168 40" stroke="#8f9cc9" strokeWidth="4.5" strokeLinecap="round" fill="none" />
              <circle cx="118" cy="50" r="3.5" fill="#222a48" stroke="#ffc857" strokeWidth="1.2" />
              <path d="M168 40 L181 36 M168 40 L181 45" stroke="#ffc857" strokeWidth="2" strokeLinecap="round" />
            </g>
            <g className="ms-weld">
              <circle cx="184" cy="36" r="3.2" fill="#fff6d6" />
              <path d="M184 36 L192 28 M184 36 L194 37 M184 36 L191 45 M184 36 L178 27 M184 36 L177 44" stroke="#ffc857" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>
        )}
      </svg>
      <div className="absolute inset-x-2 bottom-1 h-1 overflow-hidden rounded-full bg-raised">
        <div className="h-full" style={{ width: fill + "%", background: accent }} />
      </div>
      <div className="absolute right-2 top-1 text-[10px] text-paper">{Math.round(fill)}%{name ? " · " + name : ""}</div>
    </div>
  );
}

const WorkHub = React.memo(function WorkHub({
  game,
  mode,
  onMode,
  onStartHandForge,
  incidentOpen,
  onOpenIncident,
  onCloseIncident,
  onResolveIncident,
}: {
  game: GameState;
  mode: "build" | "fuse";
  onMode: (m: "build" | "fuse") => void;
  active: boolean;
  onStartHandForge: (item: StoredBot) => void;
  incidentOpen: boolean;
  onOpenIncident: () => void;
  onCloseIncident: () => void;
  onResolveIncident: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
      <div className="mb-2 flex shrink-0 gap-2">
        <button type="button" className={`flex-1 rounded-full py-2 text-sm font-semibold ${mode === "build" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => onMode("build")}>Build</button>
        <button type="button" className={`flex-1 rounded-full py-2 text-sm font-semibold ${mode === "fuse" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => onMode("fuse")}>Fuse</button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden" style={{ display: mode === "build" ? "flex" : "none" }}>
        <Build
          game={game}
          onStartHandForge={onStartHandForge}
          incidentOpen={incidentOpen}
          onOpenIncident={onOpenIncident}
          onCloseIncident={onCloseIncident}
          onResolveIncident={onResolveIncident}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden" style={{ display: mode === "fuse" ? "flex" : "none" }}><Fuse game={game} /></div>
    </div>
  );
}, skipHiddenTab);

function BuildArms({ active, pct, name: _name, station, tap }: { active: boolean; pct: number; name?: string; station: number; tap?: { at: number; crit: boolean } | null }) {
  const fill = Math.max(0, Math.min(100, pct));
  const uid = "arms" + station;
  return (
    <div className={"build-arms relative w-full overflow-hidden " + (active ? "is-active" : "is-idle") + (active && tap ? " tap-pulse" : "")} style={{ height: 58 }}>
      {active && tap && <span key={tap.at} className={"build-tap-flash" + (tap.crit ? " is-crit" : "")} aria-hidden="true" />}
      <svg viewBox="0 12 320 76" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={uid + "bay"} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#171d33" />
            <stop offset="1" stopColor="#0c1020" />
          </linearGradient>
          <radialGradient id={uid + "glow"} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#7ee0ff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#7ee0ff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="320" height="92" fill={"url(#" + uid + "bay)"} />
        <g stroke="#33406a" strokeWidth="0.6" opacity="0.55">
          <path d="M0 78 H320 M0 84 H320" />
          <path d="M40 74 L20 92 M100 74 L90 92 M160 74 V92 M220 74 L230 92 M280 74 L300 92" />
        </g>
        <rect x="118" y="72" width="84" height="6" rx="2" fill="#222a48" stroke="#33406a" />
        <ellipse cx="160" cy="72" rx="46" ry="5" fill={"url(#" + uid + "glow)"} className="arms-glow" />

        <g className="arms-bot" opacity={active ? 0.35 + fill / 160 : 0.25}>
          <rect x="146" y="40" width="28" height="24" rx="6" fill="#2b355c" stroke="#7ee0ff" strokeWidth="1.2" />
          <rect x="150" y="26" width="20" height="15" rx="5" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.2" />
          <circle cx="156" cy="33" r="2" fill="#ffc857" className="arms-eye" />
          <circle cx="164" cy="33" r="2" fill="#ffc857" className="arms-eye" />
          <rect x="138" y="44" width="7" height="14" rx="3" fill="#222a48" stroke="#7ee0ff" strokeWidth="1" />
          <rect x="175" y="44" width="7" height="14" rx="3" fill="#222a48" stroke="#7ee0ff" strokeWidth="1" />
          <rect x="150" y="64" width="7" height="8" rx="2" fill="#222a48" stroke="#7ee0ff" strokeWidth="1" />
          <rect x="163" y="64" width="7" height="8" rx="2" fill="#222a48" stroke="#7ee0ff" strokeWidth="1" />
          <path d="M160 26 V20" stroke="#7ee0ff" strokeWidth="1.2" />
          <circle cx="160" cy="19" r="1.6" fill="#ff7a8a" />
        </g>

        {active && <rect className="arms-scan" x="136" y="18" width="48" height="1.5" fill="#7ee0ff" opacity="0.8" />}

        <g className="arms-left">
          <rect x="8" y="70" width="22" height="10" rx="2" fill="#33406a" />
          <g className="arms-left-shoulder">
            <circle cx="19" cy="72" r="5" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.4" />
            <path d="M19 72 L52 40" stroke="#8f9cc9" strokeWidth="5" strokeLinecap="round" />
            <path d="M19 72 L52 40" stroke="#7ee0ff" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
            <g className="arms-left-elbow">
              <circle cx="52" cy="40" r="4.5" fill="#222a48" stroke="#ffc857" strokeWidth="1.4" />
              <path d="M52 40 L112 50" stroke="#8f9cc9" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M52 40 L112 50" stroke="#7ee0ff" strokeWidth="1.1" strokeLinecap="round" opacity="0.7" />
              <g className="arms-left-wrist">
                <circle cx="112" cy="50" r="3.2" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.2" />
                <path d="M112 50 L132 52" stroke="#8f9cc9" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M132 49 L144 52 L132 55 Z" fill="#ffc857" />
                <g className="arms-spark">
                  <circle cx="146" cy="52" r="3" fill="#fff6d6" />
                  <path d="M146 52 L154 46 M146 52 L155 53 M146 52 L153 59 M146 52 L140 60 M146 52 L149 44" stroke="#ffc857" strokeWidth="1.2" strokeLinecap="round" />
                </g>
              </g>
            </g>
          </g>
        </g>

        <g className="arms-right">
          <rect x="290" y="70" width="22" height="10" rx="2" fill="#33406a" />
          <g className="arms-right-shoulder">
            <circle cx="301" cy="72" r="5" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.4" />
            <path d="M301 72 L268 40" stroke="#8f9cc9" strokeWidth="5" strokeLinecap="round" />
            <path d="M301 72 L268 40" stroke="#7ee0ff" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
            <g className="arms-right-elbow">
              <circle cx="268" cy="40" r="4.5" fill="#222a48" stroke="#ffc857" strokeWidth="1.4" />
              <path d="M268 40 L208 50" stroke="#8f9cc9" strokeWidth="4.5" strokeLinecap="round" />
              <path d="M268 40 L208 50" stroke="#7ee0ff" strokeWidth="1.1" strokeLinecap="round" opacity="0.7" />
              <g className="arms-right-wrist">
                <circle cx="208" cy="50" r="3.2" fill="#222a48" stroke="#7ee0ff" strokeWidth="1.2" />
                <path d="M208 50 L188 52" stroke="#8f9cc9" strokeWidth="3.5" strokeLinecap="round" />
                <path d="M188 48 L177 46 M188 56 L177 58" stroke="#ffc857" strokeWidth="2" strokeLinecap="round" />
                <circle cx="176" cy="52" r="2.2" fill="#b388ff" className="arms-grip" />
              </g>
            </g>
          </g>
        </g>
      </svg>
      <div className="pointer-events-none absolute left-1.5 top-0.5 text-[9px] font-medium text-paper/90">
        S{station}
      </div>
      {active && <div className="pointer-events-none absolute right-1.5 top-0.5 text-[9px] text-steel">{Math.round(fill)}%</div>}
      {!active && <div className="pointer-events-none absolute right-1.5 top-0.5 text-[9px] uppercase tracking-wider text-faint">idle</div>}
    </div>
  );
}


function PrismRerollCard({ game, bot }: { game: GameState; bot: Bot }) {
  const [confirmCost, setConfirmCost] = useState<number | null>(null);
  const cost = prismRerollCost(bot);
  const count = prismRerollCount(bot);
  const have = game.prisms ?? 0;
  const away = isBotOnExpedition(game, bot.id);
  const short = have < cost;
  const disabled = short || away;
  const confirming = confirmCost !== null && confirmCost === cost;

  return (
    <div className="mb-2 rounded-sm border border-sky-200/50 bg-raised/95 p-2.5 text-xs" data-testid="prism-reroll">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-paper">◆ Prism Reroll</p>
        <span className="rounded-full bg-slate-200/90 px-2 py-0.5 text-[10px] font-bold text-ink">◆ {compact(have)} Prisms</span>
      </div>
      <p className="mt-1 text-mute tabular-nums">
        Rerolls so far: <span className="font-semibold text-paper">{count}</span> · Each reroll costs +{PRISM_REROLL_STEP} Prisms
      </p>
      <p className="mt-1 text-[11px] font-medium text-paper leading-relaxed">
        {PRISM_ROLL_ODDS.map((o, idx) => (
          <span key={o.variant}>{idx > 0 ? " · " : ""}<VariantTag v={o.variant} /> ({Math.round(o.weight * 100)}%)</span>
        ))}
      </p>
      {confirming ? (
        <div className="mt-2" role="group" aria-label="Confirm Prism reroll">
          <p className="mb-1.5 text-paper">
            Spend <span className="font-semibold">{cost} Prisms</span> to reroll {bot.name}? It may land on the same tier.
          </p>
          <div className="flex gap-2">
            <button type="button" className="flex-1 rounded-full bg-raised py-1.5 text-xs font-semibold ring-1 ring-line" onClick={() => setConfirmCost(null)}>Cancel</button>
            <button
              type="button"
              disabled={disabled}
              className="flex-1 rounded-full bg-brass py-1.5 text-xs font-bold text-ink disabled:opacity-40"
              onClick={() => {
                const current = getGame();
                const live = current.bots.find((d) => d.id === bot.id);
                setConfirmCost(null);
                if (!live || prismRerollCost(live) !== confirmCost) return;
                const res = rerollPrismVariant(current, bot.id);
                if (res.rolled) {
                  playSfx("rebirth");
                  commit(res.state);
                }
              }}
            >
              Confirm · {cost} Prisms
            </button>
          </div>
        </div>
      ) : (
        <>
          <button
            type="button"
            disabled={disabled}
            className="mt-2 w-full rounded-full bg-gradient-to-r from-cyan-300 via-sky-200 to-violet-300 py-2 text-xs font-bold text-ink disabled:opacity-40"
            onClick={() => setConfirmCost(cost)}
          >
            Reroll Prism · {cost} Prisms
          </button>
          {away && <p className="mt-1 text-center text-[11px] text-mute">Unavailable while on an expedition.</p>}
          {!away && short && <p className="mt-1 text-center text-[11px] text-mute">Need {cost} Prisms to reroll (have {compact(have)})</p>}
        </>
      )}
    </div>
  );
}

function Build({
  game,
  onStartHandForge,
  incidentOpen,
  onOpenIncident,
  onCloseIncident,
  onResolveIncident,
}: {
  game: GameState;
  onStartHandForge: (item: StoredBot) => void;
  incidentOpen: boolean;
  onOpenIncident: () => void;
  onCloseIncident: () => void;
  onResolveIncident: () => void;
}) {
  // Latest tap feedback drives a short pulse on active stations.
  const lastTap = (game.feedback ?? []).filter((f) => f.text.includes("build -") || /^(CRIT )?\+/.test(f.text)).slice(-1)[0];
  const tapPulse = lastTap && Date.now() - lastTap.at < 450 ? { at: lastTap.at, crit: !!lastTap.crit } : null;
  const unlocked = Math.min(3, game.upgrades.slots ?? 1);
  const needFor = (i: number) => (i === 1 ? 1 : 3);
  const [storeFilter, setStoreFilter] = useState<"all" | TypeId>("all");
  const [storeRebirthOnly, setStoreRebirthOnly] = useState(false);
  const [storeSort, setStoreSort] = useState<"newest" | "rarity" | "variant" | "name">("newest");
  const [askScrap, setAskScrap] = useState<StoredBot | null>(null);
  const RARITY_RANK: Record<string, number> = { iconic: 6, legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
  const isStoreFiltered = storeFilter !== "all" || storeRebirthOnly;
  const stored = game.storage
    .filter((item) => {
      if (storeFilter !== "all" && item.type !== storeFilter) return false;
      if (storeRebirthOnly && !isRebirthNeeded(game, item.name, item.variant)) return false;
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (storeSort === "newest") return (b.boughtAt ?? 0) - (a.boughtAt ?? 0);
      if (storeSort === "rarity") return (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0) || b.variant - a.variant;
      if (storeSort === "variant") return b.variant - a.variant || (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0);
      return (a.name ?? a.type).localeCompare(b.name ?? b.type);
    });
  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2 overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-brass">Build</h2>
        <div className="flex items-center gap-2 text-xs text-mute">
          {isHandForgeUnlocked(game) && (
            <span className="rounded-full bg-brass/15 px-2 py-0.5 font-semibold text-brass" title="Hand-Forge charges (1 per 30 min)">
              ⚒ {game.handForge?.charges ?? 0}/{game.handForge?.maxCharges ?? 3}
            </span>
          )}
          <span>{unlocked}/3 stations</span>
        </div>
      </div>
      {game.incidents?.active && (
        <div className="shrink-0">
          {!incidentOpen ? (
            <IncidentFloorMarker incident={game.incidents.active} nowMs={Date.now()} onOpen={onOpenIncident} />
          ) : (
            <IncidentActionStrip
              incident={game.incidents.active}
              nowMs={Date.now()}
              relaxedTiming={game.incidents.settings?.relaxedTiming ?? false}
              onResolve={onResolveIncident}
              onClose={onCloseIncident}
            />
          )}
        </div>
      )}
      {game.combo > 1 && <p className="text-sm text-brass">Combo x{game.combo}</p>}
      <div className="tf-two-col flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
      <div className="flex shrink-0 flex-col gap-2">
      <div className="grid grid-cols-3 gap-1.5">
        {Array.from({ length: 3 }).map((_, i) => {
          const locked = i >= unlocked;
          const b = locked ? undefined : game.builds[i];
          const pct = b ? Math.max(0, 100 - (b.left / b.total) * 100) : 0;
          return (
            <div key={i} className={`${b ? "bot-card " : ""}relative flex min-w-0 flex-col overflow-hidden rounded-md border border-steel/30 bg-ink/80 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] ${b?.prismInactive ? "prism-inactive" : ""}`}>
              {locked ? (
                <div className="flex h-full min-h-[90px] flex-col items-center justify-center gap-0.5 px-1.5 text-center text-[10px] leading-tight text-faint">
                  <span className="text-sm">🔒</span>
                  <span className="font-medium">Station {i + 1}</span>
                  <span>Rebirth {needFor(i)}</span>
                </div>
              ) : b ? (
                <div className="flex flex-1 flex-col">
                  <BuildArms active pct={pct} name={b.name} station={i + 1} tap={tapPulse} />
                  <div className="px-1.5 py-1">
                    <div className="mb-1 flex items-center justify-between gap-1 text-[10px]">
                      <span className="truncate font-medium">{b.prismInactive ? "◇ " : isCorruptedVariant(b.variant) ? "◈ " : ""}{b.name}{b.quality ? ` ${qualityStars(b.quality)}` : ""}</span>
                      <span className="shrink-0 text-brass">{formatTime(b.left)}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-raised">
                      <div className="h-full bg-steel" style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-1 flex-col">
                  <BuildArms active={false} pct={0} station={i + 1} />
                  <div className="flex flex-1 items-center justify-center px-1.5 py-1 text-[10px] text-faint">
                    Standby
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="text-xs text-mute">
            Storage · {isStoreFiltered ? stored.length + "/" + game.storage.length : game.storage.length}/100
          </p>
          {isStoreFiltered && (
            <button
              type="button"
              className="text-[11px] text-steel underline"
              onClick={() => { setStoreFilter("all"); setStoreRebirthOnly(false); }}
            >
              Clear filters
            </button>
          )}
        </div>
        <QueueChips
          label="Queued"
          ids={game.buildQueue ?? []}
          nameOf={(id) => game.storage.find((s) => s.id === id)?.name ?? "bot"}
          onFront={(id) => commit(moveBuildQueueFront(getGame(), id))}
          onRemove={(id) => commit(removeBuildQueue(getGame(), id))}
          onClear={() => commit(clearBuildQueue(getGame()))}
        />
        <div className="mb-1 flex flex-wrap items-center gap-1">
          <button
            type="button"
            className={"rounded-full px-2 py-1 text-xs font-medium " + (storeRebirthOnly ? "bg-brass text-ink" : "bg-raised text-mute")}
            onClick={() => setStoreRebirthOnly((v) => !v)}
          >
            Rebirth
          </button>
          {(["all", "vanguard", "navigator", "building"] as const).map((t) => (
            <button key={t} type="button" className={"rounded-full px-2 py-1 text-xs capitalize " + (storeFilter === t ? "bg-steel text-ink" : "bg-raised text-mute")} onClick={() => setStoreFilter(t)}>
              {t === "building" ? "builder" : t}
            </button>
          ))}
        </div>
        <div className="mb-1.5 flex flex-wrap items-center gap-1">
          <span className="text-[10px] uppercase tracking-wider text-faint">Sort:</span>
          {(["newest", "rarity", "variant", "name"] as const).map((by) => (
            <button
              key={by}
              type="button"
              className={"rounded-full px-2 py-0.5 text-[11px] capitalize " + (storeSort === by ? "bg-brass/90 font-semibold text-ink" : "bg-raised text-mute")}
              onClick={() => setStoreSort(by)}
            >
              {by}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-1 pt-1 pb-1">
          {stored.length === 0 && <p className="text-xs text-faint">No bots waiting</p>}
          {stored.map((item) => {
            const baseOut = findByName(item.name ?? "")?.output ?? 5;
            const raw = rarityBuildTime(item.rarity, item.variant, baseOut);
            const speed = (1 + (game.rebirth ?? 0) * 0.25) * buildTickSpeed(game);
            const eta = Math.floor(raw / speed);
            return (
            <div key={item.id} className={`storage-row bot-card relative mb-1 flex items-center gap-2 rounded-sm bg-raised px-2 py-2 text-sm ${item.prismInactive ? "prism-inactive border border-slate-300/70 " : isCorruptedVariant(item.variant) ? "corrupted-card border border-rose-500/80 " : ""}${isRebirthNeeded(game, item.name, item.variant) ? "ring-2 ring-brass" : ""}`}>
              <img src={botPhoto(item.name, item.type, item.rarity)} alt="" className="h-10 w-10 shrink-0 rounded-sm object-cover bg-ink" />
              <span className="min-w-0 flex-1 truncate">{item.name ?? item.type}{item.prismInactive && <span className="ml-1 rounded-full bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-ink">◇ Inactive Prism</span>}{!item.prismInactive && isCorruptedVariant(item.variant) && <span className="ml-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold text-ink">◈ Corrupted</span>}{isRebirthNeeded(game, item.name, item.variant) && <span className="ml-1 rounded-full bg-brass px-1.5 py-0.5 text-[9px] font-bold text-ink">Rebirth</span>}<br /><span className="text-xs text-mute">{item.prismInactive ? <span className="text-slate-200">Inactive Prism</span> : <VariantTag v={item.variant} />} · {formatTime(eta)}</span></span>
              <button className="shrink-0 rounded-sm bg-steel px-2.5 py-2 text-xs font-semibold text-ink disabled:opacity-40" disabled={game.bots.filter((d) => d.type === item.type).length >= 20 || game.builds.length >= unlocked} onClick={() => { playSfx("build"); commit(startBuild(getGame(), item.id, 0)); }}>Build</button>
              {isHandForgeUnlocked(game) && (
                <button
                  type="button"
                  title="Hand-Forge at build start (uses 1 charge)"
                  className="shrink-0 rounded-sm bg-brass px-2 py-2 text-xs font-bold text-ink disabled:opacity-40"
                  disabled={(game.handForge?.charges ?? 0) <= 0 || game.bots.filter((d) => d.type === item.type).length >= 20 || game.builds.length >= unlocked}
                  onClick={() => onStartHandForge(item)}
                >
                  ⚒
                </button>
              )}
              <button className="shrink-0 rounded-sm bg-raised px-3 py-2 text-sm font-medium" onClick={() => commit(queueBuild(getGame(), item.id))}>Queue</button>
              {!item.iconic && <button className="shrink-0 rounded-sm bg-rust px-3 py-2 text-sm font-medium text-paper" onClick={() => setAskScrap(item)}>Scrap</button>}
            </div>
            );
          })}
        </div>
        {askScrap && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6">
            <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
              <p className="text-lg font-semibold text-brass">Scrap {askScrap.name}?</p>
              <p className="mt-2 text-sm text-mute">This sells it for a partial refund. It cannot be undone.</p>
              <div className="mt-5 flex gap-2">
                <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setAskScrap(null)}>Cancel</button>
                <button type="button" className="flex-1 rounded-full bg-rust py-3 text-sm font-semibold text-paper" onClick={() => { commit(scrapStorage(getGame(), askScrap.id)); setAskScrap(null); }}>Scrap</button>
              </div>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}

const MissionScene = React.memo(function MissionScene({ role, pct }: { role: string; pct: number }) {
  return <WorkScene role={role} pct={Math.round(pct)} />;
});

const Bots = React.memo(function Bots({ game, openBotReq }: { game: GameState; active: boolean; openBotReq: { id: string; seq: number } | null }) {
  const total = lineRates(game);
  const syn = floorSynergies(game);
  const [idleOnly, setIdleOnly] = useState(false);
  const [rebirthOnly, setRebirthOnly] = useState(false);
  const [roleFilter, setRoleFilter] = useState<"all" | TypeId>("all");
  const [botSort, setBotSort] = useState<"output" | "rarity" | "variant" | "name">("output");
  const [askSell, setAskSell] = useState<Bot | null>(null);
  const [wheel, setWheel] = useState<{ id: string; name: string; success: boolean; at: number } | null>(null);
  const [picked, setPicked] = useState<Bot | null>(null);
  useEffect(() => {
    if (!openBotReq) return;
    const target = game.bots.find((d) => d.id === openBotReq.id);
    if (target) setPicked(target);
  }, [openBotReq, game.bots]);
  const selected = picked ? game.bots.find((d) => d.id === picked.id) ?? null : null;
  const companion = game.bots.find((d) => d.id === game.companion);
  const missionPreview = (d: Bot) => {
    const def = findByName(d.name);
    const pull = !!def?.gachaOnly;
    const r2Mult = missionRewardMult(game);
    const base = Math.floor(
      missionRewardBasis(game, d) *
        12 *
        MISSION_PAYOUT_MULT *
        (companion?.type === "vanguard" && !companion.iconic ? companionBonus(companion) : 1) *
        r2Mult
    );
    const chips = chipRange(d.rarity)
      .split("–")
      .map((n) => String(Math.round(Number(n) * MISSION_CHIP_MULT * r2Mult)))
      .join("–");
    const shardChance = Math.round(missionShardChance(game, d.type, pull) * 100);
    const shardMult = missionShardDropMult(game);
    const shardAmount = pull ? `${2 * shardMult}–${4 * shardMult}` : d.type === "navigator" ? String(2 * shardMult) : String(1 * shardMult);
    const noFail = hasIconicOverdrive(game, "MERCURY-31");
    return [
      { tier: "easy" as const, cost: 0, pay: base, fail: noFail ? 0 : 2, chips, shardChance, shardAmount },
      { tier: "medium" as const, cost: 8000, pay: Math.floor(base * 1.6), fail: noFail ? 0 : 8, chips, shardChance, shardAmount },
      { tier: "hard" as const, cost: 50000, pay: Math.floor(base * 2.4), fail: noFail ? 0 : 16, chips, shardChance, shardAmount },
    ];
  };
  return (
    <Card title="Bots">
      <p className="text-sm font-medium text-brass">Total +{compact(total)} credits/s</p>
      <div className="rounded-sm border border-line/60 bg-raised/80 p-2.5 text-xs">
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-steel">Floor Synergies</p>
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className={syn.balancedBonus > 0 ? "font-medium text-brass" : "text-mute"}>
              Balanced Squad ({syn.vanguardCount}V · {syn.navigatorCount}N · {syn.builderCount}B)
            </span>
            <span className={syn.balancedBonus > 0 ? "shrink-0 rounded-full bg-brass/20 px-2 py-0.5 text-[11px] font-semibold text-brass" : "shrink-0 text-[11px] text-faint"}>
              {syn.balancedBonus > 0 ? Math.min(5, syn.minRoleCount) + "/5 · +" + Number((syn.balancedBonus * 100).toFixed(1)) + "% inc" : "1+ each → +15%–25%"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className={syn.missionSpeedBonus > 0 ? "font-medium text-steel" : "text-mute"}>
              Rarity Diversity ({syn.distinctRarities}/5 rarities)
            </span>
            <span className={syn.missionSpeedBonus > 0 ? "shrink-0 rounded-full bg-steel/20 px-2 py-0.5 text-[11px] font-semibold text-steel" : "shrink-0 text-[11px] text-faint"}>
              {syn.missionSpeedBonus > 0 ? "+" + Math.round(syn.missionSpeedBonus * 100) + "% mission spd" : "3/4/5 → +5/10/20%"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className={syn.variantSetActive ? "font-medium text-violet" : "text-mute"}>
              Variant Set ({syn.topVariant ? syn.topVariantCount + "/3 " + (VARIANT_LABELS[syn.topVariant] ?? "") : "0/3"})
            </span>
            <span className={syn.variantSetActive ? "shrink-0 rounded-full bg-violet/20 px-2 py-0.5 text-[11px] font-semibold text-violet" : "shrink-0 text-[11px] text-faint"}>
              {syn.variantSetActive ? "✓ +10% build spd" : "3 same → +10% build"}
            </span>
          </div>
        </div>
      </div>
      <QueueChips
        label="Build queue"
        ids={game.buildQueue ?? []}
        nameOf={(id) => game.storage.find((s) => s.id === id)?.name ?? "bot"}
        onFront={(id) => commit(moveBuildQueueFront(getGame(), id))}
        onRemove={(id) => commit(removeBuildQueue(getGame(), id))}
        onClear={() => commit(clearBuildQueue(getGame()))}
      />
      <QueueChips
        label="Mission queue"
        ids={game.missionQueue ?? []}
        nameOf={(id) => game.bots.find((d) => d.id === id)?.name ?? "bot"}
        onFront={(id) => commit(moveMissionQueueFront(getGame(), id))}
        onRemove={(id) => commit(removeMissionQueue(getGame(), id))}
        onClear={() => commit(clearMissionQueue(getGame()))}
      />
      {(game.minigames ?? []).map((m) => {
        const bot = game.bots.find((d) => m.assigned.includes(d.id));
        const pct = Math.max(0, 100 - (m.left / m.total) * 100);
        return (
          <div key={m.id} className="mb-2 overflow-hidden rounded-sm bg-raised p-3 text-sm">
            <MissionScene role={m.role} pct={pct} />
            <p className="mt-2">{m.title} · {bot?.name ?? m.role}</p>
            <p className="text-xs text-mute">{formatTime(m.left)} · pays {compact(m.reward)} · chips {chipRange(bot?.rarity ?? "common")} · fail {Math.round((m.fail ?? 0) * 100)}%</p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink">
              <div className="h-full bg-steel" style={{ width: `${Math.min(100, pct)}%` }} />
            </div>
            <button className="mt-2 rounded-sm bg-rust px-2 py-1 text-xs font-medium text-paper" onClick={() => commit(cancelMiniGame(getGame(), m.id))}>Cancel mission</button>
          </div>
        );
      })}
      {(() => {
        const RARITY_RANK: Record<string, number> = { iconic: 6, legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
        const isFiltered = idleOnly || rebirthOnly || roleFilter !== "all";
        const filteredBots = game.bots
          .filter((d) => {
            if (idleOnly && d.duty !== "floor") return false;
            if (rebirthOnly && !isRebirthNeeded(game, d.name, d.variant)) return false;
            if (roleFilter !== "all" && d.type !== roleFilter) return false;
            return true;
          })
          .slice()
          .sort((a, b) => {
            if (botSort === "output") return botEffectiveBaseIncome(game, b) - botEffectiveBaseIncome(game, a);
            if (botSort === "rarity") return (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0) || b.variant - a.variant;
            if (botSort === "variant") return b.variant - a.variant || (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0);
            return a.name.localeCompare(b.name);
          });
        const sections = BOT_ROLE_SECTIONS.filter((sec) => roleFilter === "all" || sec.type === roleFilter);
        return (
          <>
            <div className="flex flex-col gap-1.5 rounded-sm bg-raised/60 p-2">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  className={"rounded-full px-2 py-1 text-xs font-medium " + (idleOnly ? "bg-steel text-ink" : "bg-raised text-mute")}
                  onClick={() => setIdleOnly((v) => !v)}
                >
                  Idle
                </button>
                <button
                  type="button"
                  className={"rounded-full px-2 py-1 text-xs font-medium " + (rebirthOnly ? "bg-brass text-ink" : "bg-raised text-mute")}
                  onClick={() => setRebirthOnly((v) => !v)}
                >
                  Rebirth
                </button>
                {(["all", "vanguard", "navigator", "building"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={"rounded-full px-2 py-1 text-xs capitalize " + (roleFilter === r ? "bg-steel text-ink" : "bg-raised text-mute")}
                    onClick={() => setRoleFilter(r)}
                  >
                    {r === "building" ? "builder" : r}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-faint">Sort:</span>
                  {([
                    { id: "output", label: "Income" },
                    { id: "rarity", label: "Rarity" },
                    { id: "variant", label: "Variant" },
                    { id: "name", label: "Name" },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={"rounded-full px-2 py-0.5 text-[11px] " + (botSort === opt.id ? "bg-brass/90 font-semibold text-ink" : "bg-raised text-mute")}
                      onClick={() => {
                        setBotSort(opt.id);
                        commit(sortBots(getGame(), opt.id));
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] tabular-nums text-mute">
                  {isFiltered ? filteredBots.length + " / " + game.bots.length + " bots" : game.bots.length + " bots"}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-4">
              {sections.map((section) => {
                const totalInRole = game.bots.filter((d) => d.type === section.type).length;
                const list = filteredBots.filter((d) => d.type === section.type);
          return (
            <div key={section.title} className="rounded-sm bg-raised p-3">
              <p className="mb-2 text-xs uppercase tracking-wider text-mute">{section.title} · {isFiltered ? list.length + " shown (" + totalInRole + "/20)" : totalInRole + "/20"}</p>
              <div className="grid grid-cols-2 gap-2">
              {list.map((d) => {
                const perSec = botEffectiveBaseIncome(game, d);
                const isCompanion = game.companion === d.id;
                const isOnExpedition = isBotOnExpedition(game, d.id);
                const isMutated = !!d.mutated;
                const isRelic = d.expeditionMutation === "relic";
                const isInactivePrism = !!d.prismInactive;
                return (
                <button
                  key={d.id}
                  type="button"
                  className={`bot-card relative flex flex-col gap-0.5 rounded-sm p-1 text-left text-[11px] ${isMutated ? "mutated-card " : isInactivePrism ? "prism-inactive " : prismCardClass(d.variant)}${isRelic ? "relic-mutated " : ""}${isRebirthNeeded(game, d.name, d.variant) ? "ring-2 ring-brass" : ""}`}
                  style={{
                    background: `${RARITY_COLORS[d.rarity] ?? "#6b7280"}33`,
                    border: `3px solid ${isInactivePrism ? "#cbd5e1" : (VARIANT_COLORS[d.variant] ?? "#6b7280")}`,
                    boxShadow: `${isRebirthNeeded(game, d.name, d.variant) ? "0 0 0 2px #ffc857, " : ""}0 0 0 1px #000, ${VARIANT_GLOW[d.variant] ?? "none"}`,
                    opacity: isCompanion || isOnExpedition ? 0.5 : 1,
                  }}
                  onClick={() => setPicked(d)}
                >
                  {isMutated && <span className="absolute left-1 top-1 rounded-full bg-steel px-1.5 py-0.5 text-[9px] font-bold text-ink">✦ Mutated</span>}
                  {!isMutated && isInactivePrism && <span className="absolute left-1 top-1 rounded-full bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-ink">◇ Prism</span>}
                  {!isMutated && !isInactivePrism && isCorruptedVariant(d.variant) && <span className="absolute left-1 top-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold text-ink">◈ Void</span>}
                  {!isMutated && !isInactivePrism && !isCorruptedVariant(d.variant) && isRelic && <span className="absolute left-1 top-1 rounded-full bg-sky-400 px-1.5 py-0.5 text-[9px] font-bold text-ink">✦ Relic</span>}
                  {isOnExpedition && <span className="absolute right-1 top-1 rounded-full bg-sky-500 px-1.5 py-0.5 text-[9px] font-bold text-ink">Away</span>}
                  {!isOnExpedition && isRebirthNeeded(game, d.name, d.variant) && <span className="absolute right-1 top-1 rounded-full bg-brass px-1.5 py-0.5 text-[9px] font-bold text-ink">Rebirth</span>}
                  <img src={botPhoto(d.name, d.type, d.rarity)} alt="" className="mx-auto h-10 w-10 rounded-sm object-cover bg-ink" />
                  <span className="truncate font-medium leading-tight">{d.name}</span>
                  <span className="truncate text-[10px] capitalize text-mute">{d.rarity} · {isInactivePrism ? <span className="font-semibold text-slate-200">◇ Inactive Prism</span> : <VariantTag v={d.variant} />}</span>
                  <span className="truncate text-[10px] text-brass">+{compact(perSec)}/s{isOnExpedition ? " · expedition" : isCompanion ? " · companion" : isRelic ? " · ✦ Relic" : ""}</span>
                </button>
                );
              })}
              </div>
              {list.length === 0 && <p className="text-xs text-faint">No matching bots</p>}
            </div>
          );
        })}
      </div>
          </>
        );
      })()}
      {selected && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-3" style={{ paddingBottom: "calc(11rem + env(safe-area-inset-bottom))" }} onClick={() => setPicked(null)}>
          <div className="max-h-[60dvh] w-full max-w-sm overflow-y-auto rounded-xl bg-panel p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center gap-2">
              <img src={botPhoto(selected.name, selected.type, selected.rarity)} alt="" className="h-12 w-12 rounded-sm object-cover" />
              <div>
                <p className="font-medium">
                  {selected.name}{" "}
                  {selected.mutated && <span className="ml-1 rounded-full bg-steel px-1.5 py-0.5 text-[10px] font-bold text-ink">✦ Mutated · 2×</span>}
                  {selected.expeditionMutation === "relic" && <span className="ml-1 rounded-full bg-sky-400 px-1.5 py-0.5 text-[10px] font-bold text-ink">✦ Relic · +35%</span>}
                  {isBotOnExpedition(game, selected.id) && <span className="ml-1 rounded-full bg-sky-500 px-1.5 py-0.5 text-[10px] font-bold text-ink">On Expedition</span>}
                </p>
                <p className="text-xs capitalize text-mute">{selected.rarity} · {selected.prismInactive ? <span className="font-semibold text-slate-200">◇ Inactive Prism</span> : <VariantTag v={selected.variant} />} · +{compact(botEffectiveBaseIncome(game, selected))}/s</p>
              </div>
            </div>
            {game.prismRoll?.id === selected.id && Date.now() - game.prismRoll.at < 20_000 && (
              <div className={`mb-2 rounded-sm border p-2.5 text-center text-xs ${prismCardClass(game.prismRoll.variant)}`} style={{ borderColor: VARIANT_COLORS[game.prismRoll.variant] }}>
                <p className="font-bold text-paper">{game.prismRoll.reroll ? (game.prismRoll.previousVariant === game.prismRoll.variant ? "◆ Prism Rerolled · Same Tier" : "◆ Prism Rerolled!") : "◆ Prism Awakened!"}</p>
                <p className="mt-0.5 text-mute">
                  {game.prismRoll.reroll && game.prismRoll.previousVariant ? <><VariantTag v={game.prismRoll.previousVariant} /> → </> : "Rolled "}
                  <span className="font-semibold"><VariantTag v={game.prismRoll.variant} /></span> · now earning +{compact(botEffectiveBaseIncome(game, selected))}/s base!
                </p>
              </div>
            )}
            {selected.prismInactive && !selected.iconic && (
              <div className="mb-2 rounded-sm border border-slate-300/60 bg-raised/95 p-3 text-xs prism-inactive">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-slate-100">◇ Prism Awakening</p>
                  <span className="rounded-full bg-slate-200/90 px-2 py-0.5 text-[10px] font-bold text-ink">◆ {compact(game.prisms ?? 0)} Prisms</span>
                </div>
                <p className="mt-1 text-mute">Currently an <span className="font-semibold text-paper">Inactive Prism</span> bot ({compact(INACTIVE_PRISM_INCOME)}/s base). Spend Prisms to roll a random Prism variant:</p>
                <p className="mt-1.5 text-[11px] font-medium text-paper">
                  {PRISM_ROLL_ODDS.map((o, idx) => (
                    <span key={o.variant}>{idx > 0 ? " · " : ""}<VariantTag v={o.variant} /> ({Math.round(o.weight * 100)}%)</span>
                  ))}
                </p>
                <button
                  type="button"
                  disabled={(game.prisms ?? 0) < PRISM_ROLL_COST}
                  className="mt-2.5 w-full rounded-full bg-gradient-to-r from-cyan-300 via-sky-200 to-violet-300 py-2 text-xs font-bold text-ink disabled:opacity-40"
                  onClick={() => {
                    const res = rollPrismVariant(getGame(), selected.id);
                    if (res.rolled) {
                      playSfx("rebirth");
                      commit(res.state);
                    }
                  }}
                >
                  {(game.prisms ?? 0) < PRISM_ROLL_COST
                    ? `Need ${PRISM_ROLL_COST} Prisms to Roll (have ${compact(game.prisms ?? 0)})`
                    : `Roll Prism Variant · ${PRISM_ROLL_COST} Prisms`}
                </button>
              </div>
            )}
            {canRerollPrism(selected) && <PrismRerollCard key={selected.id} game={game} bot={selected} />}
            {(selected.iconic || selected.rarity === "iconic") && (() => {
              const def = ICONIC_BOTS.find((x) => x.name === selected.name);
              const isOd = game.companion === selected.id;
              if (!def) return null;
              return (
                <div className="mb-2 rounded-sm border border-brass/40 bg-raised/90 p-2.5 text-xs">
                  <p className={isOd ? "text-mute" : "font-semibold text-brass"}>
                    Always-On Passive{!isOd ? " (Active)" : ""}: <span className="font-normal text-paper">{def.passive}</span>
                  </p>
                  <p className={"mt-1 " + (isOd ? "font-semibold text-steel" : "text-mute")}>
                    Companion Overdrive{isOd ? " (Active)" : ""}: <span className="font-normal text-paper">{def.overdrive}</span>
                  </p>
                </div>
              );
            })()}
            {selected.duty === "floor" && (
              <div className="mb-2 flex flex-col gap-2">
                {missionPreview(selected).map((m) => (
                  <button key={m.tier} className="rounded-sm bg-raised px-3 py-2 text-left text-sm" onClick={() => { playSfx("mission"); commit(startMiniGame(getGame(), selected.type, selected.id, m.tier)); setPicked(null); }}>
                    <span className="capitalize">{m.tier} mission</span>
                    <span className="block text-xs text-mute">Cost {compact(m.cost)} · pays {compact(m.pay)} · fail {m.fail}%</span>
                    <span className="block text-xs text-mute">Chips {m.chips} · shards {m.shardAmount} at {m.shardChance}%</span>
                  </button>
                ))}
                <button className="rounded-sm bg-raised px-3 py-2 text-sm" onClick={() => { commit(queueMission(getGame(), selected.id)); setPicked(null); }}>Queue mission</button>
                <button className="rounded-sm bg-raised px-3 py-2 text-sm" onClick={() => { commit(setCompanion(getGame(), game.companion === selected.id ? null : selected.id)); setPicked(null); }}>{game.companion === selected.id ? "Remove companion" : "Set as companion"}</button>
                {game.companionSlot2 && (
                  <button className="rounded-sm bg-raised px-3 py-2 text-sm" onClick={() => { commit(setCompanion(getGame(), game.companion2 === selected.id ? null : selected.id, 2)); setPicked(null); }}>{game.companion2 === selected.id ? "Remove companion 2" : "Set as companion 2"}</button>
                )}
              </div>
            )}
            {selected.duty !== "floor" && <p className="mb-2 text-sm text-mute">On a mission</p>}
            {!selected.iconic && !selected.prismInactive && selected.variant < 7 && (() => {
              const lim = upgradePityLimit(game);
              const cur = botUpgradePity(game, selected.id);
              const chancePct = Math.round(upgradeSuccessChance(game) * 100);
              return (
                <>
                  <p className={"mb-1 text-center text-xs font-semibold " + (cur >= lim ? "text-brass" : "text-mute")}>
                    {cur >= lim ? `Pity: ${lim}/${lim} · Guaranteed next spin!` : `Pity: ${cur}/${lim}`}
                  </p>
                  <button className="mb-2 w-full rounded-sm bg-violet px-3 py-2 text-sm font-semibold text-ink disabled:opacity-40" disabled={(game.chips ?? 0) < chipCost(selected.variant, selected.rarity)} onClick={() => {
                    const before = getGame().upgradeRoll;
                    commit(upgradeBot(getGame(), selected.id));
                    const roll = getGame().upgradeRoll;
                    if (roll && roll !== before) setWheel({ id: selected.id, name: roll.name, success: roll.success, at: roll.at });
                    setPicked(null);
                  }}>Upgrade → {VARIANT_LABELS[selected.variant + 1]} · {chipCost(selected.variant, selected.rarity)} chips · {chancePct}% chance</button>
                </>
              );
            })()}
            {!selected.iconic && !selected.prismInactive && selected.variant >= 8 && (
              <p className="mb-2 text-center text-xs font-semibold text-steel">✦ Awakened Prism Variant ({VARIANT_LABELS[selected.variant]})</p>
            )}
            <button className="mb-2 w-full rounded-sm bg-rust px-3 py-2 text-sm font-semibold text-paper" onClick={() => { setAskSell(selected); setPicked(null); }}>Sell</button>
            <button className="w-full rounded-full bg-raised py-2 text-sm" onClick={() => setPicked(null)}>Close</button>
          </div>
        </div>
      )}
      {askSell && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
            <p className="text-lg font-semibold text-brass">Sell {askSell.name}?</p>
            <p className="mt-2 text-sm text-mute">This removes it from your yard for a partial refund.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setAskSell(null)}>Cancel</button>
              <button type="button" className="flex-1 rounded-full bg-rust py-3 text-sm font-semibold text-paper" onClick={() => { playSfx("ui"); commit(sellBot(getGame(), askSell.id)); setAskSell(null); }}>Sell</button>
            </div>
          </div>
        </div>
      )}
      {wheel && <UpgradeWheel id={wheel.id} name={wheel.name} success={wheel.success} at={wheel.at} onDone={() => setWheel(null)} />}
    </Card>
  );
}, skipHiddenTab);
let shopScroll = 144;
let shopLast = 0;
let beltHeight = 480;

function Shop({ game, active }: { game: GameState; active: boolean }) {
  const ITEM_H = 72;
  const beltRef = useRef<HTMLDivElement>(null);
  const [beltH, setBeltH] = useState(480);
  const [y, setY] = useState(shopScroll);
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => {
    if (active) setY(shopScroll);
  }, [active]);
  useEffect(() => {
    const el = beltRef.current;
    if (!el) return;
    const measure = () => {
      const h = el.clientHeight || el.getBoundingClientRect().height || window.innerHeight * 0.55;
      beltHeight = h > 80 ? h : Math.max(320, window.innerHeight * 0.55);
      setBeltH(beltHeight);
    };
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    const again = window.setTimeout(measure, 300);
    return () => {
      obs.disconnect();
      window.clearTimeout(again);
    };
  }, [active]);
  useEffect(() => {
    shopLast = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - shopLast) / 1000);
      shopLast = now;
      if (!isBeltPausedByIncident(getGame())) shopScroll += dt * beltScrollSpeedPxPerSec(getGame());
      if (shopScroll >= 72) {
        shopScroll -= 72;
        const keep = Math.max(8, Math.ceil((beltHeight || 480) / 72) + 3);
        commit(rotateShop(getGame(), keep));
      }
      // The belt keeps rotating while the shop is hidden, but skip the
      // per-frame React update until the shop is on screen again.
      if (activeRef.current) setY(shopScroll);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const offers = game.shop.offers;

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
      <h2 className="mb-2 shrink-0 text-base font-semibold text-brass">Shop</h2>
      <p className="text-xs text-mute">Conveyor keeps moving · buy before it scrolls off · storage {game.storage.length}/100</p>
      {game.variantBoost && game.variantBoost.left > 0 ? (
        <div
          className="my-1.5 shrink-0 rounded-md border px-2.5 py-1.5 text-xs font-semibold"
          style={{
            borderColor: game.variantBoost.target === "prism" ? "#67e8f9" : (VARIANT_COLORS[game.variantBoost.target] ?? "#fbbf24"),
            background: "rgba(15, 23, 42, 0.7)",
            color: game.variantBoost.target === "prism" ? "#a5f3fc" : (VARIANT_COLORS[game.variantBoost.target] === "#18181b" ? "#f5f5f5" : (VARIANT_COLORS[game.variantBoost.target] ?? "#fde68a")),
          }}
        >
          {variantBoostText(game.variantBoost)} · {formatTime(game.variantBoost.left)}
        </div>
      ) : typeof game.variantBoostCooldown === "number" && game.variantBoostCooldown > 0 ? (
        <p className="mb-1 shrink-0 text-[11px] text-mute">Next variant boost event in {formatTime(game.variantBoostCooldown)} · or buy one in Shard Shop</p>
      ) : null}
      {game.storage.length >= 100 && <p className="text-xs text-rust">Storage full. Build or scrap bots first.</p>}
      <div ref={beltRef} className="belt-track relative min-h-[320px] flex-1 overflow-hidden rounded-xl border border-line/70 bg-panel/80">
        {offers.map((offer, i) => {
          const top = i * ITEM_H - y;
          if (top < -ITEM_H || top > (beltH || 480)) return null;
          const isRebirth = isRebirthNeeded(game, offer.name, offer.variant);
          const isInactivePrism = !!offer.prismInactive;
          const baseOut = findByName(offer.name ?? "")?.output ?? 2;
          const perSec = isInactivePrism ? INACTIVE_PRISM_INCOME : baseOut * variantIncome(offer.variant) * rarityIncome(offer.rarity) * 0.44;
          return (
            <button
              key={offer.id}
              type="button"
              disabled={game.credits < offer.price}
              onClick={() => { playSfx("buy"); commit(buyOffer(getGame(), offer.id, { ...offer, boughtAt: Date.now() })); }}
              className={`bot-card absolute left-0 right-0 mx-1 flex items-center gap-3 rounded-sm p-2 text-left text-xs disabled:opacity-50 ${isInactivePrism ? "prism-inactive " : prismCardClass(offer.variant)}${isRebirth ? "ring-2 ring-brass" : ""}`}
              style={{
                top: 0,
                transform: `translateY(${top}px)`,
                height: ITEM_H - 6,
                background: `${RARITY_COLORS[offer.rarity] ?? "#6b7280"}33`,
                border: `3px solid ${isInactivePrism ? "#cbd5e1" : (VARIANT_COLORS[offer.variant] ?? "#6b7280")}`,
                boxShadow: `0 0 0 1px #000, ${VARIANT_GLOW[offer.variant]}`,
              }}
            >
              <img src={botPhoto(offer.name, offer.type, offer.rarity)} alt="" className="h-10 w-10 shrink-0 rounded-sm object-cover" />
              <div className="flex-1 min-w-0">
                <div className="truncate">{offer.name} · {offer.type === "navigator" ? "Navigator" : offer.type === "vanguard" ? "Vanguard" : "Builder"}</div>
                <div>{isInactivePrism ? <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-ink">◇ Inactive Prism</span> : <VariantTag v={offer.variant} />} · {offer.rarity}</div>
                <div className="text-brass">+{compact(perSec)}/s</div>
              </div>
              <span className="rounded-sm bg-steel px-3 py-2 text-sm font-medium text-ink">{compact(offer.price)}</span>
            </button>
          );
        })}
        {/* v1.0.76: slim side rails for belt skins, painted over the card edges (no layout impact). */}
        <span aria-hidden="true" className="belt-side-rail belt-side-rail-left" />
        <span aria-hidden="true" className="belt-side-rail belt-side-rail-right" />
      </div>
    </div>
  );
}

const ShardShop = React.memo(function ShardShop({ game, onOpenCosmetics }: { game: GameState; active: boolean; onOpenCosmetics: () => void }) {
  const fusionSlots = game.upgrades.fusionSlots ?? 1;
  const fusionCost = fusionSlots === 1 ? 300 : 500;
  const critCost = Math.floor(25 * Math.pow(1.45, game.critLevel ?? 0));
  const critMultCost = Math.floor(45 * Math.pow(1.65, game.critMultLevel ?? 0));
  const moneyCost = Math.floor(50 * Math.pow(1.25, game.upgrades.money));
  const shopCost = Math.floor(75 * Math.pow(1.55, game.upgrades.shop));
  const tapCost = tapLevelCost(game.tapLevel);
  const [need, setNeed] = useState("");
  const [confirm, setConfirm] = useState<{ label: string; cost: number; run: () => void } | null>(null);
  const [tapBuy, setTapBuy] = useState<1 | 5 | 10 | "max">(1);
  const [mutationTarget, setMutationTarget] = useState("");
  // Every shard purchase asks first, so a mis-tap cannot burn shards.
  const tryBuy = (cost: number, run: () => void, currency: "shards" | "credits" = "shards", label = "this upgrade") => {
    const have = currency === "credits" ? getGame().credits : getGame().shards;
    if (have < cost) {
      setNeed(`Need ${compact(cost)} ${currency}. You have ${compact(have)}.`);
      return;
    }
    setNeed("");
    if (currency === "shards") {
      setConfirm({ label, cost, run });
      return;
    }
    run();
  };
  const tapMax = tapLevelMaxCount(game.credits, game.tapLevel);
  const tapCount = tapBuy === "max" ? tapMax : tapBuy;
  const tapBulkCost = tapLevelBulkCost(game.tapLevel, tapCount);
  return (
    <Card title="Shard Shop">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-mute">{game.shards} shards</p>
        <button
          type="button"
          className="rounded-full border border-steel/50 bg-raised px-3 py-1 text-xs font-semibold text-steel"
          onClick={onOpenCosmetics}
        >
          ✦ Themes &amp; Cosmetics
        </button>
      </div>
      {need && <p className="text-sm text-rust">{need}</p>}
      <div className="flex flex-col gap-2">
        <Button onClick={() => tryBuy(15, () => commit(buyShardPack(getGame(), "credits_s")), "shards", "Credit pack")}>
          Credit pack · {compact(creditPackAmount("credits_s", game.rebirth))} · 15 shards
        </Button>
        <Button onClick={() => tryBuy(50, () => commit(buyShardPack(getGame(), "credits_m")), "shards", "Credit pack")}>
          Credit pack · {compact(creditPackAmount("credits_m", game.rebirth))} · 50 shards
        </Button>
        <Button onClick={() => tryBuy(300, () => commit(buyShardPack(getGame(), "credits_l")), "shards", "Credit pack")}>
          Credit pack · {compact(creditPackAmount("credits_l", game.rebirth))} · 300 shards
        </Button>
        <Button disabled={(game.builds.length + game.fusionBuilds.length) === 0} onClick={() => tryBuy(INSTANT_FINISH_SHARDS, () => commit(buyShardPack(getGame(), "instant")), "shards", "Finish All Builds")}>
          Finish all builds · {INSTANT_FINISH_SHARDS} shards
        </Button>
        {fusionSlots < 3 && (
          <Button onClick={() => tryBuy(fusionCost, () => commit(buyFusionSlots(getGame())), "shards", "+ Fusion chamber")}>
            + Fusion chamber · {fusionCost} shards
          </Button>
        )}
        <div className="rounded-xl border border-brass/50 bg-raised p-3">
          <p className="text-base font-semibold text-brass">Tap level {game.tapLevel}</p>
          <p className="text-xs text-mute">+{compact(4 + game.tapLevel * 2)} base credits per tap · next level {compact(tapCost)} credits</p>
          <div className="mt-2 grid grid-cols-4 gap-1.5" role="group" aria-label="Tap levels to buy">
            {([1, 5, 10, "max"] as const).map((opt) => (
              <button
                key={String(opt)}
                type="button"
                aria-pressed={tapBuy === opt}
                className={"rounded-full py-2 text-sm font-bold " + (tapBuy === opt ? "bg-steel text-ink" : "bg-panel text-mute")}
                onClick={() => setTapBuy(opt)}
              >
                {opt === "max" ? "Max" : `×${opt}`}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={tapCount <= 0 || game.credits < tapBulkCost}
            className="mt-2 w-full rounded-xl bg-brass py-4 text-lg font-bold text-ink disabled:opacity-40"
            onClick={() => {
              const n = tapBuy === "max" ? tapLevelMaxCount(getGame().credits, getGame().tapLevel) : tapBuy;
              if (n <= 0) {
                setNeed(`Need ${compact(tapLevelCost(getGame().tapLevel))} credits. You have ${compact(getGame().credits)}.`);
                return;
              }
              tryBuy(tapLevelBulkCost(getGame().tapLevel, n), () => commit(buyTapLevel(getGame(), n)), "credits");
            }}
          >
            {tapCount > 0 ? `Buy ${tapCount} tap level${tapCount === 1 ? "" : "s"} · ${compact(tapBulkCost)} credits` : `Buy tap level · ${compact(tapCost)} credits`}
          </button>
          {tapCount > 0 && <p className="mt-1 text-center text-xs text-mute">Tap level {game.tapLevel} → {game.tapLevel + tapCount}</p>}
        </div>
        <Button disabled={(game.critLevel ?? 0) >= 20} onClick={() => tryBuy(critCost, () => commit(buyCritLevel(getGame())), "shards", "Crit chance")}>
          Crit chance lv{game.critLevel ?? 0}/20 · {Math.min(100, (game.critLevel ?? 0) * 5)}% · {critCost} shards
        </Button>
        <Button disabled={(game.critMultLevel ?? 0) >= 10} onClick={() => tryBuy(critMultCost, () => commit(buyCritMultLevel(getGame())), "shards", "Crit multiplier")}>
          Crit multiplier ×{(1 + (game.critMultLevel ?? 0) * 0.4).toFixed(1)} · {critMultCost} shards
        </Button>
        <Button onClick={() => tryBuy(moneyCost, () => commit(buyUpgrade(getGame(), "money")), "shards", "Money boost")}>
          Money boost lv{game.upgrades.money} (+{Math.round(game.upgrades.money * MONEY_UPGRADE_STEP * 100)}% · +{Math.round(MONEY_UPGRADE_STEP * 100)}%/lv) · {moneyCost} shards
        </Button>
        <Button disabled={game.upgrades.shop >= 5} onClick={() => tryBuy(shopCost, () => commit(buyUpgrade(getGame(), "shop")), "shards", "Shop boost")}>
          Shop boost lv{game.upgrades.shop}/5 · better rarities · {shopCost} shards
        </Button>
        <Button disabled={game.multiTap} onClick={() => tryBuy(100, () => commit(buyMultiTap(getGame())), "shards", "Multi-finger tap")}>
          {game.multiTap ? "Multi-finger tap owned" : "Multi-finger tap · 100 shards"}
        </Button>
        {(() => {
          const now = Date.now();
          const active = (game.autoTapUntil ?? 0) > now;
          const wait = Math.max(0, Math.ceil(((game.autoTapReady ?? 0) - now) / 1000));
          const label = active
            ? `Auto tap running · ${Math.ceil(((game.autoTapUntil ?? 0) - now) / 1000)}s`
            : wait > 0
              ? `Auto tap ready in ${formatTime(wait)}`
              : "Auto tap · 5 min · 60 shards";
          return (
            <Button disabled={active || wait > 0} onClick={() => tryBuy(60, () => commit(buyAutoTap(getGame())), "shards", "Auto tap")}>
              {label}
            </Button>
          );
        })()}
      </div>
      <div className="mt-4 rounded-xl border border-steel/40 bg-raised p-3">
        <div className="mb-1 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-steel">⏱ Offline Upgrades</p>
          <span className="text-[11px] text-mute tabular-nums">
            {Math.round((game.offlineCap ?? 21600) / 3600)}h cap · {Math.round(offlineEarningsRate(game) * 100)}% rate
          </span>
        </div>
        <p className="mb-2.5 text-xs text-mute">
          Extend how long your factory earns while away (up to 24h) and boost base offline efficiency (25% → 35% → 50%). Kept across Rebirth &amp; Core Reforging.
        </p>
        <div className="flex flex-col gap-2">
          {(() => {
            const curCap = game.offlineCap ?? 21600;
            const capHours = Math.round(curCap / 3600);
            const capMaxed = curCap >= OFFLINE_CAP_MAX;
            const effLv = offlineEfficiencyLevelOf(game);
            const effMaxed = effLv >= 2;
            const curPct = Math.round(OFFLINE_EFFICIENCY_STEPS[effLv] * 100);
            const nextPct = effMaxed ? curPct : Math.round(OFFLINE_EFFICIENCY_STEPS[effLv + 1]! * 100);
            const effCost = effMaxed ? 0 : OFFLINE_EFFICIENCY_COSTS[effLv === 0 ? 0 : 1];
            return (
              <>
                <Button
                  disabled={capMaxed}
                  onClick={() => tryBuy(OFFLINE_CAP_STEP_SHARDS, () => commit(buyShardPack(getGame(), "offline")), "shards", "+1h Offline Cap")}
                >
                  {capMaxed ? "Offline cap maxed (24h)" : `+1h Offline cap (${capHours}h → ${capHours + 1}h) · ${OFFLINE_CAP_STEP_SHARDS} shards`}
                </Button>
                <Button
                  disabled={effMaxed}
                  onClick={() => tryBuy(effCost, () => commit(buyOfflineEfficiency(getGame())), "shards", `Offline efficiency ${nextPct}%`)}
                >
                  {effMaxed
                    ? `Offline efficiency maxed (${curPct}%)`
                    : `Offline efficiency (${curPct}% → ${nextPct}%) · ${effCost} shards`}
                </Button>
              </>
            );
          })()}
        </div>
      </div>
      <div className="mt-4 rounded-xl border border-cyan-300/40 bg-raised p-3">
        <div className="mb-1 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-200">◆ Prisms</p>
          <span className="text-[11px] font-semibold text-cyan-200">◆ {compact(game.prisms ?? 0)} owned</span>
        </div>
        <p className="mb-2.5 text-xs text-mute">Buy Inactive Prism bots on the Shop belt or Capsule pulls, then spend Prisms in their info card to roll Solar, Nova, or Radiant Prism. Also earned from missions, Rebirth (+3), and Core Reforging (+15).</p>
        <Button onClick={() => tryBuy(PRISM_PACK_SHARDS, () => commit(buyShardPack(getGame(), "prisms")), "shards", `${PRISM_PACK_AMOUNT} Prisms`)}>
          <span>◆ {PRISM_PACK_AMOUNT} Prisms</span>
          <span className="text-brass">{PRISM_PACK_SHARDS} shards</span>
        </Button>
      </div>
      <div className="mt-4 rounded-xl border border-brass/40 bg-raised p-3">
        <div className="mb-1 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-brass">★ Variant Boost Events</p>
          <span className="text-[11px] text-mute">{Math.round(VARIANT_BOOST_DURATION / 60)} min each</span>
        </div>
        <p className="mb-2.5 text-xs text-mute">Start a {Math.round(VARIANT_BOOST_DURATION / 60)}-minute surge for any individual non-default variant on the Shop belt (Prism Surge also boosts Capsule pulls). Buying the active surge extends its timer.</p>
        <div className="grid grid-cols-2 gap-2">
          {VARIANT_BOOST_TARGETS.map((target) => {
            const cost = VARIANT_BOOST_COSTS[target];
            const name = variantBoostName(target);
            const isActive = game.variantBoost?.target === target && (game.variantBoost?.left ?? 0) > 0;
            const dotColor = target === "prism" ? "#67e8f9" : (VARIANT_COLORS[target] ?? "#fbbf24");
            return (
              <button
                key={String(target)}
                type="button"
                className={"flex flex-col items-start rounded-lg border px-2.5 py-2 text-left text-xs " + (isActive ? "border-brass bg-panel" : "border-line/60 bg-panel/70")}
                onClick={() => tryBuy(cost, () => commit(buyVariantBoost(getGame(), target)), "shards", `${name} Surge (${Math.round(VARIANT_BOOST_DURATION / 60)}m)`)}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5 font-semibold text-paper">
                    <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-white/40" style={{ background: dotColor }} />
                    {target === "prism" ? "◆ Prism" : name}
                  </span>
                  <span className="font-bold text-brass">{cost}</span>
                </div>
                <span className="mt-0.5 text-[10px] text-mute">
                  {isActive ? `Active · ${formatTime(game.variantBoost!.left)} (+${Math.round(VARIANT_BOOST_DURATION / 60)}m)` : target === "prism" ? "5× Inactive Prism" : "+30% belt rate"}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-4 rounded-sm bg-raised p-3">
        <p className="mb-1 text-xs uppercase tracking-wider text-mute">Iconic bots</p>
        <p className="text-sm text-mute">Iconics are pulled in the Pull tab for {ICONIC_PULL_COST} shards. You get a random one you do not own.</p>
      </div>
      <div className="mt-4 rounded-sm bg-raised p-3">
        <p className="mb-1 text-xs uppercase tracking-wider text-mute">Fusion recipes</p>
        <p className="mb-2 text-xs text-mute">Buy in order. The recipe stays hidden until you own it. Check Index to read it.</p>
        {(() => {
          const offer = nextRecipeOffer(game);
          if (!offer) return <p className="text-sm text-brass">All recipes unlocked</p>;
          return (
            <Button onClick={() => tryBuy(offer.cost, () => commit(buyRecipe(getGame())), "shards", `Unlock next ${offer.rarity} recipe`)}>
              Unlock next {offer.rarity} recipe · {offer.cost} shards
            </Button>
          );
        })()}
        <p className="mt-2 text-xs text-mute">{(game.unlockedRecipes ?? []).length} owned</p>
      </div>
      <div className="mt-4 rounded-sm bg-raised p-3" data-testid="shard-shop-v160">
        <p className="mb-2 text-xs uppercase tracking-wider text-mute">Companions, fusion &amp; rebirth</p>
        <div className="flex flex-col gap-2">
          <div>
            <Button
              disabled={!!game.companionSlot2}
              onClick={() => tryBuy(COMPANION_SLOT_2_COST, () => commit(buyCompanionSlot2(getGame())), "shards", "2nd Companion Slot")}
            >
              {game.companionSlot2 ? "2nd Companion Slot · owned" : `2nd Companion Slot · ${COMPANION_SLOT_2_COST} shards`}
            </Button>
            <p className="mt-1 text-[11px] text-mute">One-time purchase. Lets 2 companions be active at once; both bonuses apply and stack. Pick the second one from a bot's card. Kept across Rebirth and Core Reforging.</p>
          </div>
          <div>
            <Button onClick={() => tryBuy(FUSION_INSURANCE_COST, () => commit(buyFusionInsurance(getGame())), "shards", "Fusion Insurance")}>
              Fusion Insurance · {FUSION_INSURANCE_COST} shards · {fusionInsuranceCount(game)} owned
            </Button>
            <p className="mt-1 text-[11px] text-mute">One charge per insured fusion. Turn on Fusion Insurance in Fuse: the 3 input bots are returned and you still get the fused bot. Normal fusion requirements and credit cost still apply.</p>
          </div>
          <div>
            <Button
              disabled={!!game.rebirthSkip}
              onClick={() => tryBuy(REBIRTH_SKIP_COST, () => commit(buyRebirthSkip(getGame())), "shards", "Rebirth Bot Skip")}
            >
              {game.rebirthSkip ? "Rebirth Bot Skip · active" : `Rebirth Bot Skip · ${REBIRTH_SKIP_COST} shards`}
            </Button>
            <p className="mt-1 text-[11px] text-mute">Waives exactly 1 required bot for your next rebirth. It auto-covers the first missing bot; choose a different one in Index → Goals. Limit 1 per rebirth, used up on rebirth. Never covers credits.</p>
            {game.rebirthSkip && (() => {
              const rq = reforgeRequirements(game);
              return (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {rq.need.map((n, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${rq.skipIndex === i ? "bg-brass text-ink" : "bg-panel text-mute"}`}
                      onClick={() => commit(setRebirthSkipIndex(getGame(), rq.skipIndex === i ? null : i))}
                    >
                      {n.name} {VARIANT_LABELS[n.variant] ?? "Default"}+
                    </button>
                  ))}
                  <button type="button" className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${typeof game.rebirthSkipIndex === "number" ? "bg-panel text-mute" : "bg-steel text-ink"}`} onClick={() => commit(setRebirthSkipIndex(getGame(), null))}>Auto</button>
                </div>
              );
            })()}
          </div>
          <div>
            <Button
              disabled={game.shards < MUTATION_UPGRADE_COST || !mutationTarget}
              onClick={() => mutationTarget && tryBuy(MUTATION_UPGRADE_COST, () => commit(buyMutationUpgrade(getGame(), mutationTarget)), "shards", "Mutation upgrade")}
            >
              Mutation upgrade · {MUTATION_UPGRADE_COST} shards
            </Button>
            <select
              aria-label="Bot to mutate"
              className="mt-1 w-full rounded-sm bg-panel px-2 py-1.5 text-xs text-paper"
              value={mutationTarget}
              onChange={(e) => setMutationTarget(e.target.value)}
            >
              <option value="">Choose a bot…</option>
              {game.bots.filter((d) => !mutationUpgradeBlocker(game, d.id)).map((d) => (
                <option key={d.id} value={d.id}>{d.name} · {d.prismInactive ? "Inactive Prism" : VARIANT_LABELS[d.variant] ?? ""}{d.expeditionMutation === "relic" ? " · Relic" : ""}</option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-mute">Makes the chosen bot Shiny (×2 base income), the same mutation that rarely appears on builds. Works on Prism, Corrupted and Relic bots. Not for Iconics, Inactive Prisms, or bots that are already Shiny.</p>
          </div>
          <div>
            <Button
              disabled={game.shards < CHARGE_CELL_COST || (game.handForge?.maxCharges ?? 3) >= HAND_FORGE_ABS_MAX}
              onClick={() => tryBuy(CHARGE_CELL_COST, () => commit(buyChargeCell(getGame())), "shards", "Charge Cell")}
            >
              {(game.handForge?.maxCharges ?? 3) >= HAND_FORGE_ABS_MAX
                ? `Charge Cell · Maxed (${HAND_FORGE_ABS_MAX}/${HAND_FORGE_ABS_MAX})`
                : `Charge Cell (+1 max ⚒) · ${CHARGE_CELL_COST} shards`}
            </Button>
            <p className="mt-1 text-[11px] text-mute">Raises max Hand-Forge charges by +1 (up to {HAND_FORGE_ABS_MAX}) and grants +1 charge immediately.</p>
          </div>
        </div>
      </div>
      {confirm && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-6" role="dialog" aria-modal="true" aria-label="Confirm shard purchase">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
            <p className="text-lg font-semibold text-brass">Spend {confirm.cost} shards on {confirm.label}?</p>
            <p className="mt-2 text-sm text-mute">You have {game.shards} shards.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setConfirm(null)}>Cancel</button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-3 text-sm font-bold text-ink"
                onClick={() => {
                  const c = confirm;
                  setConfirm(null);
                  if (getGame().shards < c.cost) {
                    setNeed(`Need ${c.cost} shards. You have ${getGame().shards}.`);
                    return;
                  }
                  c.run();
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}, skipHiddenTab);

function Fuse({ game }: { game: GameState }) {
  const [slots, setSlots] = useState<(string | null)[]>([null, null, null]);
  const [insureOn, setInsureOn] = useState(false);
  const insuranceOwned = fusionInsuranceCount(game);
  const useInsurance = insureOn && insuranceOwned > 0;
  const [fuseWarn, setFuseWarn] = useState<string[] | null>(null);
  const [sortBy, setSortBy] = useState<"name" | "rarity" | "variant">("name");
  const [typeFilter, setTypeFilter] = useState<"all" | TypeId>("all");
  const selected = slots.map((id) => game.bots.find((d) => d.id === id)).filter(Boolean);
  const names = selected.map((d) => d!.name);
  const recipe = names.length === 3 ? findRecipe(names) : null;
  const rarityOf = (d: { rarity?: string; name: string }) => d.rarity || findByName(d.name)?.rarity || "common";
  const sameNameVariant = selected.length === 3
    && new Set(names).size === 1
    && new Set(selected.map((d) => d!.variant)).size === 1
    && !selected[0]!.prismInactive
    && selected[0]!.variant < 7;
  const sameRarity = selected.length === 3 && new Set(selected.map((d) => rarityOf(d!))).size === 1;
  const nextR = sameRarity && !recipe && !sameNameVariant ? nextRarity(rarityOf(selected[0]!) as Rarity) : null;
  const canFuse = (recipe || sameNameVariant || nextR) && game.fusionBuilds.length < (game.upgrades.fusionSlots ?? 1);
  const cost = selected.reduce((sum, d) => sum + fusionPriceOf(d!), 0);
  const rank: Record<string, number> = { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 };
  const seen = new Set<string>();
  const list = game.bots.filter((d) => {
    if (d.iconic || seen.has(d.id)) return false;
    seen.add(d.id);
    return typeFilter === "all" || d.type === typeFilter;
  });
  const sorted = [...list].sort((a, b) => {
    let cmp = 0;
    if (sortBy === "variant") cmp = b.variant - a.variant;
    else if (sortBy === "rarity") cmp = (rank[b.rarity] ?? 0) - (rank[a.rarity] ?? 0);
    else cmp = a.name.localeCompare(b.name);
    return cmp || a.id.localeCompare(b.id);
  });

  const runFuse = (ids: string[]) => {
    const before = getGame().fusionBuilds.length;
    commit(fuseBots(getGame(), ids as [string, string, string], useInsurance));
    playSfx("fuse");
    if (getGame().fusionBuilds.length > before) setSlots([null, null, null]);
  };
  const select = (id: string) => {
    const idx = slots.indexOf(null);
    if (idx === -1 || slots.includes(id)) return;
    const next = [...slots];
    next[idx] = id;
    setSlots(next);
  };
  const clear = (i: number) => {
    const next = [...slots];
    next[i] = null;
    setSlots(next);
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2 overflow-hidden">
      <h2 className="shrink-0 text-base font-semibold text-brass">Fuse</h2>
      <p className="shrink-0 text-xs text-mute">Shop and gacha fuse together if they share a rarity. Cost uses each bot's own price.</p>
      <div className="flex shrink-0 gap-2">
        {slots.map((id, i) => {
          const d = game.bots.find((x) => x.id === id);
          return (
            <div key={i} className="flex min-w-0 flex-1 items-center gap-1 truncate rounded-sm border border-dashed border-line bg-raised p-1 text-center text-[11px]" onClick={() => clear(i)}>
              {d ? <><img src={botPhoto(d.name, d.type, d.rarity)} alt="" className="h-10 w-10 shrink-0 rounded-sm object-cover bg-ink" /><span className="truncate">{d.name}<br />{VARIANT_LABELS[d.variant] ?? "Default"}</span></> : `Slot ${i + 1}`}
            </div>
          );
        })}
      </div>
      {recipe && <p className="shrink-0 text-sm text-brass">Recipe → {recipe}</p>}
      {sameNameVariant && !recipe && <p className="shrink-0 text-sm text-steel">Variant upgrade → {selected[0]?.name}</p>}
      {nextR && <p className="shrink-0 text-sm text-steel">Rarity upgrade → random {nextR}</p>}
      {!canFuse && selected.length === 3 && <p className="shrink-0 text-xs text-rust">These 3 cannot fuse. Need a recipe, same name+variant, or same rarity.</p>}
      {canFuse && game.credits < cost && <p className="shrink-0 text-xs text-rust">Need {compact(cost)} credits.</p>}
      {insuranceOwned > 0 && (
        <button
          type="button"
          role="switch"
          aria-checked={useInsurance}
          data-testid="fusion-insurance-toggle"
          onClick={() => setInsureOn((v) => !v)}
          className={"flex shrink-0 items-center justify-between rounded-full border px-3 py-1.5 text-xs font-semibold " + (useInsurance ? "border-brass bg-brass/20 text-brass" : "border-line bg-raised text-mute")}
        >
          <span>Fusion Insurance · {insuranceOwned} owned</span>
          <span>{useInsurance ? "On · inputs returned" : "Off"}</span>
        </button>
      )}
      <Button variant="primary" disabled={!canFuse || game.credits < cost} onClick={() => {
        const ids = slots.filter(Boolean) as string[];
        if (ids.length !== 3) return;
        const needed = ids
          .map((id) => game.bots.find((d) => d.id === id))
          .filter((d): d is Bot => !!d && isRebirthNeeded(game, d.name, d.variant))
          .map((d) => `${d.name} ${VARIANT_LABELS[d.variant] ?? ""}`.trim());
        if (needed.length && !useInsurance) {
          setFuseWarn(needed);
          return;
        }
        runFuse(ids);
      }}>
        Fuse · {compact(cost)} credits
      </Button>
      {fuseWarn && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6">
          <div className="w-full max-w-sm rounded-xl border border-brass/40 bg-panel p-6 text-center shadow-lg">
            <p className="text-lg font-semibold text-brass">Rebirth bot in this fusion</p>
            <p className="mt-2 text-sm text-mute">
              {fuseWarn.length === 1 ? "Uses a bot needed for your next rebirth: " : "Uses bots needed for your next rebirth: "}
              {fuseWarn.join(", ")}. Fuse anyway?
            </p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setFuseWarn(null)}>Cancel</button>
              <button type="button" className="flex-1 rounded-full bg-rust py-3 text-sm font-semibold text-paper" onClick={() => {
                const ids = slots.filter(Boolean) as string[];
                setFuseWarn(null);
                if (ids.length === 3) runFuse(ids);
              }}>Fuse anyway</button>
            </div>
          </div>
        </div>
      )}
      <div className="shrink-0">
        <p className="mb-1 text-xs text-mute">Chambers {game.fusionBuilds.length}/{effectiveFusionSlots(game)}</p>
        {game.fusionBuilds.map((b, i) => {
          const pct = Math.max(0, 100 - (b.left / b.total) * 100);
          return (
            <div key={i} className="mb-1 overflow-hidden rounded-sm bg-raised text-xs">
              <WorkScene role="building" pct={pct} name={b.name} />
              <p className="px-2 py-1 text-mute"><VariantTag v={b.variant} /> · {formatTime(b.left)}</p>
            </div>
          );
        })}
      </div>
      <div className="flex shrink-0 flex-wrap gap-1">
        {(["all", "vanguard", "navigator", "building"] as const).map((t) => (
          <button key={t} className={`rounded-full px-2 py-1 text-xs capitalize ${typeFilter === t ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => setTypeFilter(t)}>
            {t === "building" ? "builder" : t}
          </button>
        ))}
        {(["name", "rarity", "variant"] as const).map((by) => (
          <button key={by} className={`rounded-full px-2 py-1 text-xs capitalize ${sortBy === by ? "bg-brass text-ink" : "bg-raised text-mute"}`} onClick={() => setSortBy(by)}>
            sort {by}
          </button>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2 overflow-y-auto px-2 pt-2 pb-4">
        {sorted.map((d) => {
          const picked = slots.includes(d.id);
          const rebirth = isRebirthNeeded(game, d.name, d.variant);
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => select(d.id)}
              className={`relative flex min-h-[112px] flex-col gap-0.5 rounded-sm border border-white/10 p-2 text-left text-[12px] ${rebirth ? "ring-2 ring-brass" : ""}`}
              style={{
                background: `${RARITY_COLORS[d.rarity] ?? "#6b7280"}33`,
                boxShadow: picked ? "inset 0 0 0 2px #e2a14a" : `inset 0 0 0 1px ${RARITY_COLORS[d.rarity] ?? "#6b7280"}55`,
              }}
            >
              {rebirth && <span className="absolute right-1 top-1 rounded-full bg-brass px-1.5 py-0.5 text-[9px] font-bold text-ink">Rebirth</span>}
              <img src={botPhoto(d.name, d.type, d.rarity)} alt="" className="mx-auto h-12 w-12 shrink-0 rounded-sm object-cover bg-ink" />
              <span className="truncate font-medium leading-tight">{d.name}</span>
              <span className="truncate text-[11px] capitalize text-mute">{d.rarity}</span>
              <span className="truncate text-[11px] text-brass">{VARIANT_LABELS[d.variant] ?? "Default"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const Index = React.memo(function Index({
  game,
  page,
  onPage,
  onPlayChapter,
  onPlaySideScene,
  onOpenSettings,
}: {
  game: GameState;
  active: boolean;
  page: "index" | "corruption" | "achievements" | "chronicle";
  onPage: (p: "index" | "corruption" | "achievements" | "chronicle") => void;
  onPlayChapter: (ch: ChapterDef) => void;
  onPlaySideScene: (sc: SideSceneDef) => void;
  onOpenSettings: () => void;
}) {
  const setPage = onPage;
  const regular = [...ALL_BOTS, ...FUSION_ONLY];
  const rarityOrder = ["common", "uncommon", "rare", "epic", "legendary"];
  const grouped = rarityOrder.map((rarity) => ({
    rarity,
    list: regular.filter((d) => d.rarity === rarity),
  })).filter((g) => g.list.length > 0);
  const req = reforgeRequirements(game);
  const labels: Record<string, string> = {
    credits_1k: "Earn 1K credits", credits_10k: "Earn 10K", credits_100k: "Earn 100K", credits_1m: "Earn 1M", credits_100m: "Earn 100M", credits_1b: "Earn 1B", credits_1t: "Earn 1T",
    fuse_1: "1 fusion", fuse_5: "5 fusions", fuse_10: "10 fusions", fuse_25: "25 fusions", fuse_50: "50 fusions", fuse_100: "100 fusions",
    mission_1: "1 mission", mission_10: "10 missions", mission_25: "25 missions", mission_50: "50 missions", mission_100: "100 missions",
    rebirth_1: "1 rebirth", rebirth_5: "5 rebirths", rebirth_10: "10 rebirths", rebirth_25: "25 rebirths",
    super_1: "1 Core Reforging", super_5: "5 Core Reforgings",
    dex_10: "10 dex entries", dex_25: "25 dex", dex_50: "50 dex", dex_100: "100 dex", dex_150: "150 dex", dex_300: "300 dex",
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1.5">
        <button className={`flex-1 rounded-full py-2 text-xs font-semibold ${page === "index" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => setPage("index")}>Index</button>
        <button className={`flex-1 rounded-full py-2 text-xs font-semibold ${page === "corruption" ? "bg-rose-500 text-ink" : "bg-raised text-mute"}`} onClick={() => setPage("corruption")}>◈ Corruption</button>
        <button className={`flex-1 rounded-full py-2 text-xs font-semibold ${page === "achievements" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => setPage("achievements")}>Goals</button>
        <button className={`flex-1 rounded-full py-2 text-xs font-semibold ${page === "chronicle" ? "bg-brass text-ink" : "bg-raised text-mute"}`} onClick={() => setPage("chronicle")}>Chronicle</button>
      </div>
      {page === "chronicle" && (
        <ChroniclePanel
          game={game}
          onPlayChapter={onPlayChapter}
          onPlaySideScene={onPlaySideScene}
          onOpenSettings={onOpenSettings}
        />
      )}
      {page === "corruption" && <CorruptionIndexPanel game={game} />}
      {page === "achievements" && (
        <>
        <NextGoalsCard game={game} />
        <DailyRewardCard game={game} />
        <WeeklyEventCard game={game} />
        <WeeklyGoalsCard game={game} />
        <Card title="Achievements">
          <p className="text-xs text-mute">Permanent. Each one is claimed once and stays claimed through rebirth and Core Reforging.</p>
          {(() => {
            const tracks: { title: string; ids: string[]; value: number; unit: string }[] = [
              { title: "Credits earned", ids: ["credits_1k", "credits_10k", "credits_100k", "credits_1m", "credits_100m", "credits_1b", "credits_1t"], value: game.stats?.lifetimeCredits ?? 0, unit: "credits" },
              { title: "Fusions", ids: ["fuse_1", "fuse_5", "fuse_10", "fuse_25", "fuse_50", "fuse_100"], value: game.stats?.fusions ?? 0, unit: "fusions" },
              { title: "Missions", ids: ["mission_1", "mission_10", "mission_25", "mission_50", "mission_100"], value: game.stats?.missions ?? 0, unit: "missions" },
              { title: "Rebirths", ids: ["rebirth_1", "rebirth_5", "rebirth_10", "rebirth_25"], value: game.stats?.rebirths ?? 0, unit: "rebirths" },
              { title: "Core Reforgings", ids: ["super_1", "super_5"], value: game.archive ?? 0, unit: "Core Reforgings" },
              { title: "Index", ids: ["dex_10", "dex_25", "dex_50", "dex_100", "dex_150", "dex_300"], value: Object.values(game.seen ?? {}).reduce((n, v) => n + v.length, 0), unit: "entries" },
            ];
            const goalOf = (id: string) => {
              const tail = id.split("_")[1] ?? "0";
              const mult = tail.endsWith("k") ? 1e3 : tail.endsWith("m") ? 1e6 : tail.endsWith("b") ? 1e9 : tail.endsWith("t") ? 1e12 : 1;
              return parseFloat(tail) * mult;
            };
            const earned = game.achievements ?? [];
            const claimed = game.claimedAchievements ?? [];
            const rows = tracks.map((t) => {
              const next = t.ids.find((id) => !claimed.includes(id));
              return { ...t, next, ready: !!next && earned.includes(next), doneCount: t.ids.filter((id) => claimed.includes(id)).length };
            });
            // Ready-to-claim goals first, then the rest, completed tracks last.
            const ordered = [...rows.filter((r) => r.ready), ...rows.filter((r) => !r.ready && r.next), ...rows.filter((r) => !r.next)];
            const claimedTotal = Object.keys(labels).filter((id) => claimed.includes(id)).length;
            return (
              <>
                <p className="text-xs text-mute">{claimedTotal}/{Object.keys(labels).length} claimed · the next goal on each track is shown below.</p>
                {ordered.map((r) => {
                  if (!r.next) {
                    return (
                      <div key={r.title} className="flex items-center justify-between gap-2 rounded-sm bg-raised/60 px-3 py-2 text-sm">
                        <span className="text-brass">✓ {r.title}</span>
                        <span className="text-xs text-mute">All {r.ids.length} claimed</span>
                      </div>
                    );
                  }
                  const reward = ACHIEVEMENT_REWARDS[r.next] ?? 1;
                  const goal = goalOf(r.next);
                  const progress = Math.max(0, Math.min(goal, r.value));
                  const pct = goal > 0 ? Math.round((progress / goal) * 100) : 0;
                  return (
                    <div key={r.title} className={"rounded-sm px-3 py-2 text-sm " + (r.ready ? "bg-steel/15 ring-1 ring-steel/60" : "bg-raised/60")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0">
                          <span className="block text-[11px] uppercase tracking-wider text-mute">{r.title} · {r.doneCount}/{r.ids.length}</span>
                          <span className={r.ready ? "font-semibold text-brass" : "text-paper"}>{r.ready ? "✓ " : ""}{labels[r.next] ?? r.next}</span>
                        </span>
                        {r.ready ? (
                          <button className="shrink-0 rounded-sm bg-steel px-3 py-2 text-xs font-semibold text-ink" onClick={() => commit(claimAchievement(getGame(), r.next!))}>Claim {reward}</button>
                        ) : (
                          <span className="shrink-0 text-xs text-mute">{reward} shards</span>
                        )}
                      </div>
                      {!r.ready && (
                        <>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink">
                            <div className="h-full bg-brass" style={{ width: `${pct}%` }} />
                          </div>
                          <p className="mt-0.5 text-[11px] tabular-nums text-mute">{compact(progress)} / {compact(goal)} {r.unit}</p>
                        </>
                      )}
                    </div>
                  );
                })}
              </>
            );
          })()}
        </Card>
        </>
      )}
      {page === "index" && <>
      <Card title="Rebirth">
        <p className="text-sm text-mute">
          Rebirth {game.rebirth} (×{Math.pow(REBIRTH_MULT_BASE, game.rebirth).toFixed(2)} income) · Core Reforging {game.archive} (×{Math.pow(CORE_REFORGING_MULT_BASE, game.archive).toFixed(2)} income)
        </p>
        <div className="flex flex-col gap-1">
          {req.need.map((n, i) => {
            const owned = game.bots.some((d) => d.name === n.name && d.variant >= n.variant);
            const skipped = req.skipIndex === i;
            return (
              <div key={i} className="flex items-center justify-between gap-2">
                <p className={`text-sm ${skipped ? "font-medium text-brass" : owned ? "font-medium text-emerald-400" : "text-paper"}`}>
                  {skipped ? "↷" : owned ? "✓" : "○"} {n.name} {VARIANT_LABELS[n.variant] ?? "Default"}+{skipped ? " · skipped" : ""}
                </p>
                {game.rebirthSkip && (
                  <button
                    type="button"
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${skipped ? "bg-brass text-ink" : "bg-raised text-mute"}`}
                    onClick={() => commit(setRebirthSkipIndex(getGame(), skipped ? null : i))}
                  >
                    {skipped ? "Skip applied" : "Use skip here"}
                  </button>
                )}
              </div>
            );
          })}
          {game.rebirthSkip && (
            <p className="text-[11px] text-mute">
              Rebirth Bot Skip active: {req.skipIndex >= 0 ? "covers the marked bot" : "no missing bot to cover"}. {typeof game.rebirthSkipIndex === "number" ? "" : "Auto-covers the first missing bot unless you pick one. "}Used up when you rebirth.
            </p>
          )}
        </div>
        <p className="text-sm text-mute">Have {req.have.length}/{req.need.length} · {compact(game.credits)}/{compact(req.creditNeed)} credits</p>
        <Button variant="danger" disabled={!req.met} onClick={() => { playSfx("rebirth"); commit(reforge(getGame())); }}>Rebirth</Button>
        <div className="mt-3 rounded-sm bg-raised p-3 text-sm">
          <p>Core Reforging</p>
          <p className="text-xs text-mute">
            Opens at rebirth {CORE_REFORGING_MIN_REBIRTH} and {CORE_REFORGING_CREDITS.toLocaleString("en-US")} credits. Each Core Reforging grants ×1.5 permanent income and pays {compact(coreReforgingPreview(game))} shards. Starts at 30 shards at rebirth 9 and grows by 3 per extra rebirth, up to 60.
          </p>
          <Button variant="danger" disabled={game.rebirth < CORE_REFORGING_MIN_REBIRTH || game.credits < CORE_REFORGING_CREDITS} onClick={() => commit(coreReforging(getGame()))}>
            Core Reforging · {compact(coreReforgingPreview(game))} shards
          </Button>
        </div>
      </Card>
      <Card title="Fusion Recipes">
        {(game.unlockedRecipes ?? []).length === 0 && <p className="text-sm text-mute">No recipes yet. Buy them in the Shard Shop.</p>}
        {(game.unlockedRecipes ?? []).map((name) => {
          const rec = FUSION_RECIPES.find((r) => r.result === name);
          const def = FUSION_ONLY.find((d) => d.name === name);
          if (!rec) return null;
          return (
            <div key={name} className="rounded-sm bg-raised p-3 text-sm">
              <p className="font-medium">{rec.inputs.join(" + ")}</p>
              <p className="text-brass">→ {name}</p>
              <p className="text-xs capitalize text-mute">{def?.rarity ?? ""}</p>
            </div>
          );
        })}
      </Card>
      <Card title="Gacha Pool">
        <p className="text-xs text-mute">These bots only come from Pull. They have all 8 variants (7 standard + Prism, with Solar/Nova/Radiant sub-variants counting) and can arrive as Inactive Prism.</p>
        {GACHA_BOTS.map((d) => {
          const key = `${d.type}:${d.name}`;
          const seen = game.seen[key] ?? [];
          const prog = botIndexProgress(seen);
          const highestPrism = prog.prismSubVariants[prog.prismSubVariants.length - 1];
          const prismTitle = prog.hasPrism
            ? `Prism (${prog.prismSubVariants.map((v) => VARIANT_LABELS[v]).join(", ")})`
            : "Prism (Solar, Nova, or Radiant)";
          return (
            <div key={d.name} className="py-1 text-sm">
              <div className="flex justify-between items-center">
                <span>{d.name} <span className="text-xs capitalize text-mute">{TYPES[d.type].name}</span></span>
                {prog.complete ? (
                  <span className="rounded-full bg-brass px-1.5 py-0.5 text-[10px] font-bold text-ink">8/8 ★</span>
                ) : (
                  <span className="text-xs text-mute">{prog.count}/8</span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((v) => {
                  const owned = seen.includes(v);
                  return (
                    <span key={v} title={VARIANT_LABELS[v]} className="rounded-sm px-1 text-[10px]" style={{ background: owned ? VARIANT_COLORS[v] : "rgba(255,255,255,0.06)", color: owned ? "#111" : "#666" }}>
                      {VARIANT_LABELS[v]?.slice(0, 3) ?? v}
                    </span>
                  );
                })}
                <span
                  title={prismTitle}
                  className="rounded-sm px-1 text-[10px] font-semibold"
                  style={{
                    background: prog.hasPrism ? VARIANT_COLORS[highestPrism ?? 8] : "rgba(255,255,255,0.06)",
                    color: prog.hasPrism ? "#111" : "#666",
                    border: prog.hasPrism ? `1px solid ${VARIANT_COLORS[highestPrism ?? 8]}` : "1px solid rgba(103,232,249,0.28)",
                  }}
                >
                  ◆ {prog.hasPrism ? prog.prismSubVariants.map((v) => VARIANT_LABELS[v]?.slice(0, 3)).join("/") : "Pri"}
                </span>
              </div>
            </div>
          );
        })}
      </Card>
      <Card title="Iconics">
        <p className="text-xs text-mute">Each Iconic earns 15% of your combined non-Iconic floor income, gives an Always-On Passive when owned, and upgrades to Companion Overdrive when equipped.</p>
        {ICONIC_BOTS.map((d) => {
          const owned = ownsIconic(game, d.name);
          const onFloor = hasIconicPassive(game, d.name);
          const isOd = hasIconicOverdrive(game, d.name);
          const unlocked = (game.ownedIconics ?? []).includes(d.name) || (game.seen[`${d.type}:${d.name}`] ?? []).length > 0;
          const cost = Math.floor((d.price || 200000) * 4);
          return (
            <div key={d.name} className="border-b border-line/40 py-2 text-sm last:border-b-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">
                  {d.name} ★{" "}
                  {isOd ? (
                    <span className="ml-1 rounded-full bg-steel px-1.5 py-0.5 text-[10px] font-bold text-ink">Overdrive</span>
                  ) : onFloor ? (
                    <span className="ml-1 rounded-full bg-brass/25 px-1.5 py-0.5 text-[10px] font-semibold text-brass">Passive</span>
                  ) : null}
                </span>
                {owned ? (
                  <span className="text-xs text-brass">Owned</span>
                ) : unlocked ? (
                  <button className="rounded-sm bg-steel px-2 py-1 text-xs font-semibold text-ink" onClick={() => commit(buyBackIconic(getGame(), d.name))}>Buy back · {compact(cost)}</button>
                ) : (
                  <span className="text-xs text-mute">Locked</span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-mute"><span className="text-brass">Passive:</span> {d.passive}</p>
              <p className="text-[11px] text-mute"><span className="text-steel">Overdrive:</span> {d.overdrive}</p>
            </div>
          );
        })}
      </Card>
      <Card title="Bot Index">
        {(() => {
          const cb = indexCollectionBonus(game);
          return (
            <div className="mb-2 rounded-sm border border-brass/40 bg-raised/90 p-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-brass">Collection Book · {cb.completed}/{cb.total} sets (8/8)</span>
                <span className="text-[11px] text-mute">+1% credits & +0.5% build/set</span>
              </div>
              <div className="mt-1 flex flex-wrap gap-2">
                <span className="rounded-full bg-brass/20 px-2 py-0.5 font-semibold text-brass">+{Math.round(cb.creditBonus * 100)}% credits</span>
                <span className="rounded-full bg-steel/20 px-2 py-0.5 font-semibold text-steel">+{Number((cb.buildBonus * 100).toFixed(1))}% build speed</span>
              </div>
            </div>
          );
        })()}
        {grouped.map(({ rarity, list }) => (
          <div key={rarity}>
            <p className="mb-1 text-xs uppercase text-mute">{rarity}</p>
            {list.map((d) => {
              const key = `${d.type}:${d.name}`;
              const seen = game.seen[key] ?? [];
              const prog = botIndexProgress(seen);
              const highestPrism = prog.prismSubVariants[prog.prismSubVariants.length - 1];
              const prismTitle = prog.hasPrism
                ? `Prism (${prog.prismSubVariants.map((v) => VARIANT_LABELS[v]).join(", ")})`
                : "Prism (Solar, Nova, or Radiant)";
              return (
                <div key={d.name} className="py-1 text-sm">
                  <div className="flex justify-between items-center">
                    <span>{d.name} <span className="text-xs capitalize text-mute">{TYPES[d.type].name}</span></span>
                    {prog.complete ? (
                      <span className="rounded-full bg-brass px-1.5 py-0.5 text-[10px] font-bold text-ink">8/8 ★</span>
                    ) : (
                      <span className="text-xs text-mute">{prog.count}/8</span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {[1, 2, 3, 4, 5, 6, 7].map((v) => {
                      const owned = seen.includes(v);
                      return (
                        <span
                          key={v}
                          title={VARIANT_LABELS[v]}
                          className="rounded-sm px-1 text-[10px]"
                          style={{
                            background: owned ? VARIANT_COLORS[v] : "rgba(255,255,255,0.06)",
                            color: owned ? "#111" : "#666",
                          }}
                        >
                          {VARIANT_LABELS[v]?.slice(0, 3) ?? v}
                        </span>
                      );
                    })}
                    <span
                      title={prismTitle}
                      className="rounded-sm px-1 text-[10px] font-semibold"
                      style={{
                        background: prog.hasPrism ? VARIANT_COLORS[highestPrism ?? 8] : "rgba(255,255,255,0.06)",
                        color: prog.hasPrism ? "#111" : "#666",
                        border: prog.hasPrism ? `1px solid ${VARIANT_COLORS[highestPrism ?? 8]}` : "1px solid rgba(103,232,249,0.28)",
                      }}
                    >
                      ◆ {prog.hasPrism ? prog.prismSubVariants.map((v) => VARIANT_LABELS[v]?.slice(0, 3)).join("/") : "Pri"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </Card>
      </>}
    </div>
  );
}, skipHiddenTab);

function QueueChips({ label, ids, nameOf, onFront, onRemove, onClear }: {
  label: string;
  ids: string[];
  nameOf: (id: string) => string;
  onFront: (id: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  if (!ids.length) return null;
  return (
    <div className="mb-1 flex flex-wrap items-center gap-1">
      <span className="text-xs text-mute">{label}</span>
      {ids.map((id, i) => (
        <span key={`${id}-${i}`} className="inline-flex items-center overflow-hidden rounded-full border border-brass/40 bg-raised text-[11px] text-brass">
          <button
            type="button"
            className="max-w-[7.5rem] truncate px-2 py-0.5"
            title={i === 0 ? "Next in queue" : "Move to front"}
            onClick={() => onFront(id)}
          >
            {i + 1}. {nameOf(id)}
          </button>
          <button
            type="button"
            aria-label={`Remove ${nameOf(id)} from queue`}
            className="border-l border-brass/30 px-1.5 py-0.5 font-bold text-mute"
            onClick={() => onRemove(id)}
          >
            ×
          </button>
        </span>
      ))}
      {ids.length >= 2 && (
        <button type="button" className="rounded-full px-2 py-0.5 text-[11px] text-mute" onClick={onClear}>Clear</button>
      )}
    </div>
  );
}

function NextGoalsCard({ game }: { game: GameState }) {
  const rbReq = reforgeRequirements(game);
  const canSuper = (game.rebirth ?? 0) >= CORE_REFORGING_MIN_REBIRTH;
  const rbPct = rbReq.creditNeed > 0 ? Math.min(100, Math.round((game.credits / rbReq.creditNeed) * 100)) : 100;
  const srPct = Math.min(100, Math.round((game.credits / CORE_REFORGING_CREDITS) * 100));

  // Closest Index 8/8 set (non-iconic)
  const seen = game.seen ?? {};
  const catalogEntries = [...ALL_BOTS, ...GACHA_BOTS, ...FUSION_ONLY];
  let bestSet: { name: string; count: number } | null = null;
  for (const def of catalogEntries) {
    const key = `${def.type}:${def.name}`;
    const prog = botIndexProgress(seen[key]);
    if (prog.complete) continue;
    if (!bestSet || prog.count > bestSet.count) {
      bestSet = { name: def.name, count: prog.count };
    }
  }

  // Next unclaimed achievement
  const earned = game.achievements ?? [];
  const claimed = game.claimedAchievements ?? [];
  const readyAch = Object.keys(ACHIEVEMENT_REWARDS).find((id) => earned.includes(id) && !claimed.includes(id));
  const nextAch = readyAch ?? Object.keys(ACHIEVEMENT_REWARDS).find((id) => !claimed.includes(id));

  // Daily quests count
  const qs = game.quests;
  const qList = qs ? [qs.easy, qs.medium, qs.hard] : [];
  const qDone = qList.filter((q) => q?.done).length;

  // Next Weekly Event tier
  const ev = getCurrentWeeklyEvent();
  const evPts = game.weeklyEvent?.points ?? 0;
  const evClaimed = game.weeklyEvent?.claimedTiers ?? [];
  const nextTier = WEEKLY_EVENT_TIERS.find((t) => !evClaimed.includes(t.id));
  const ngCiClaimed = game.eventData?.corruption?.claimedIndexTiers ?? [];
  const ngCiCount = corruptionIndexProgress(game);
  const nextCiTier = CORRUPTION_INDEX_TIERS.find((t) => !ngCiClaimed.includes(t.id));

  return (
    <Card title="Next Goals">
      <div className="flex flex-col gap-2 text-xs">
        <div className="rounded-md bg-raised/70 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-brass">
              {canSuper ? "Core Reforging" : `Rebirth ${game.rebirth + 1}`}
            </span>
            <span className="tabular-nums text-mute">
              {canSuper
                ? `${compact(game.credits)} / ${compact(CORE_REFORGING_CREDITS)}`
                : `${compact(game.credits)} / ${compact(rbReq.creditNeed)} · ${rbReq.have.length}/${rbReq.need.length} bots`}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink">
            <div className="h-full bg-brass" style={{ width: `${canSuper ? srPct : rbPct}%` }} />
          </div>
        </div>
        {bestSet && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
            <span className="min-w-0 truncate text-paper">
              Closest Index 8/8: <span className="font-semibold text-steel">{bestSet.name}</span>
            </span>
            <span className="shrink-0 tabular-nums text-mute">{bestSet.count}/8</span>
          </div>
        )}
        {nextAch && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
            <span className="min-w-0 truncate text-paper">
              {readyAch ? "✓ Achievement ready: " : "Next Achievement: "}
              <span className="font-semibold text-brass">{nextAch.replace(/_/g, " ")}</span>
            </span>
            <span className="shrink-0 tabular-nums text-mute">+{ACHIEVEMENT_REWARDS[nextAch] ?? 1} shards</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
          <span className="text-paper">Daily Quests ({qDone}/3)</span>
          <span className="tabular-nums text-mute">
            {qs?.bonusPaid ? "✓ All-3 bonus paid" : `+${DAILY_QUEST_ALL3_BONUS.shards} shards & +${DAILY_QUEST_ALL3_BONUS.prisms} ◆ bonus`}
          </span>
        </div>
        {!isEventWindowOpen() && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
            <span className="min-w-0 truncate text-paper">
              Next event: <span className="font-semibold" style={{ color: getNextWeeklyEvent().accentColor }}>{getNextWeeklyEvent().name}</span> starts Sunday
            </span>
            <span className="shrink-0 tabular-nums text-mute">{formatCountdownLong(getNextEventWindowSec())}</span>
          </div>
        )}
        {isEventWindowOpen() && ev.id !== "corruption" && nextTier && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
            <span className="min-w-0 truncate text-paper">
              Event ({ev.name}): <span className="font-semibold" style={{ color: ev.accentColor }}>{nextTier.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-mute">{Math.min(evPts, nextTier.goal)}/{nextTier.goal} pts</span>
          </div>
        )}
        {nextCiTier && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
            <span className="min-w-0 truncate text-paper">
              Corruption Index: <span className="font-semibold text-rose-300">{nextCiTier.label} · {nextCiTier.pct}%</span>
            </span>
            <span className="shrink-0 tabular-nums text-mute">
              {ngCiCount >= nextCiTier.goal ? "Ready to claim" : `${ngCiCount}/${nextCiTier.goal} Corrupted`}
            </span>
          </div>
        )}
      </div>
    </Card>
  );
}

function DailyRewardCard({ game }: { game: GameState }) {
  const now = Date.now();
  const cal = nextDailyCalendarState(game.daily, now);
  const nextAt = game.daily?.nextAt ?? 0;
  const streak = game.daily?.streak ?? 0;
  const wait = Math.max(0, Math.ceil((nextAt - now) / 1000));
  const quests = game.quests;
  return (
    <Card title="7-Day Login Calendar &amp; Daily Quests">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium">
            {cal.ready ? `Day ${cal.nextDay} ready to claim` : `Day ${cal.currentDay || 1} claimed`}
          </p>
          <p className="text-xs text-mute tabular-nums">
            Streak {streak}d
            {cal.ready ? ` · +${cal.reward.label}` : ` · next in ${formatTime(wait)}`}
          </p>
        </div>
        <Button size="sm" disabled={!cal.ready} onClick={() => commit(claimDaily(getGame()))}>
          {cal.ready ? `Claim Day ${cal.nextDay}` : "Claimed"}
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1 pt-1">
        {LOGIN_CALENDAR_REWARDS.map((r) => {
          const claimed = !cal.resets && cal.currentDay >= r.day;
          const isNext = cal.ready && cal.nextDay === r.day;
          return (
            <div
              key={r.day}
              className={
                "flex flex-col items-center justify-center rounded-md border px-0.5 py-1.5 text-center " +
                (isNext
                  ? "border-brass bg-brass/20 text-paper"
                  : claimed
                  ? "border-steel/50 bg-steel/15 text-steel"
                  : "border-line/60 bg-raised/60 text-mute")
              }
            >
              <span className="text-[10px] font-bold">D{r.day}</span>
              <span className="mt-0.5 text-[10px] font-semibold leading-tight tabular-nums">
                {claimed ? "✓" : `${r.shards}s`}
              </span>
              {!claimed && r.prisms > 0 && (
                <span className="text-[9px] font-semibold text-cyan-300 tabular-nums">+{r.prisms}◆</span>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-mute">Advances once per day. Missing a day resets the 7-day calendar.</p>
      {quests && (
        <div className="rounded-md border border-line/60 bg-raised/60 p-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-brass">Daily Quests</p>
            <span className="text-[11px] text-mute">
              {quests.bonusPaid
                ? "✓ All-3 bonus earned"
                : `All 3: +${DAILY_QUEST_ALL3_BONUS.shards}s +${DAILY_QUEST_ALL3_BONUS.prisms}◆`}
            </span>
          </div>
          <div className="space-y-1.5">
            {[quests.easy, quests.medium, quests.hard].map((q) => {
              const pct = q.goal > 0 ? Math.min(100, Math.round((q.progress / q.goal) * 100)) : 0;
              return (
                <div key={q.id} className="text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className={q.done ? "font-semibold text-brass" : "text-paper"}>
                      {q.done ? "✓ " : ""}{q.text}
                    </span>
                    <span className="shrink-0 tabular-nums text-mute">
                      {q.done ? q.reward : `${q.progress}/${q.goal} · ${q.reward}`}
                    </span>
                  </div>
                  {!q.done && (
                    <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-ink">
                      <div className="h-full bg-steel" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}


/** Shared per-event UI panel slot so Corruption (v1.3.0), Expedition (v1.4.0), and Arena (v1.5.0) plug into WeeklyEventCard cleanly. */

function ExpeditionPanel({ game, activeWeek }: { game: GameState; activeWeek: boolean }) {
  const [routeId, setRouteId] = useState<ExpeditionRouteId>("drift_belt");
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [cursorPos, setCursorPos] = useState(50);
  const [lastBoostMsg, setLastBoostMsg] = useState<string | null>(null);

  const exp = game.eventData?.expedition;
  const active = exp?.active ?? null;
  const activeRoute = active ? findExpeditionRoute(active.routeId) : null;
  const canBoost = !!active && active.left > 0 && active.boostsUsed < EXPEDITION_MAX_BOOSTS && active.boostCooldownLeft <= 0;

  useEffect(() => {
    if (!canBoost) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const phase = ((now - t0) / 1100) % 2;
      const pos = phase <= 1 ? phase * 100 : (2 - phase) * 100;
      setCursorPos(pos);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [canBoost]);

  const selectedRoute = findExpeditionRoute(routeId) ?? EXPEDITION_ROUTES[0]!;
  const availableBots = game.bots.filter((d) => d.duty === "floor" && !isCompanionBot(game, d.id));
  const validPicked = pickedIds.filter((id) => availableBots.some((d) => d.id === id)).slice(0, selectedRoute.slots);
  const discovered = new Set(exp?.discoveredBots ?? []);

  const togglePick = (id: string) => {
    setPickedIds((prev) => {
      const clean = prev.filter((x) => availableBots.some((d) => d.id === x));
      if (clean.includes(id)) return clean.filter((x) => x !== id);
      if (clean.length >= selectedRoute.slots) return [...clean.slice(1), id];
      return [...clean, id];
    });
  };

  const handleBoost = () => {
    const sweet = cursorPos >= 36 && cursorPos <= 64;
    const { state, shavedSec } = playExpeditionMinigame(getGame(), sweet);
    if (shavedSec > 0) {
      playSfx(sweet ? "rebirth" : "ui");
      commit(state);
      setLastBoostMsg(sweet ? `Perfect! Shaved ${formatTime(shavedSec)}` : `Boosted! Shaved ${formatTime(shavedSec)}`);
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-md border border-sky-400/50 bg-sky-950/30 p-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-sky-300">✦ Expedition Command</span>
        <span className="tabular-nums text-mute">{discovered.size}/{EXPEDITION_BOTS.length} Exclusives · {exp?.completed ?? 0} runs</span>
      </div>

      {active && activeRoute ? (
        <div className="flex flex-col gap-2 rounded-md bg-ink/60 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-paper">{activeRoute.name}</span>
            <span className={"font-semibold tabular-nums " + (active.left <= 0 ? "text-emerald-400" : "text-sky-300")}>
              {active.left <= 0 ? "Ready to Claim!" : formatTime(active.left)}
            </span>
          </div>
          <p className="text-[11px] text-mute">
            Squad: {active.botIds.map((id) => game.bots.find((d) => d.id === id)?.name ?? id).join(", ")}
          </p>
          <div className="h-1.5 overflow-hidden rounded-full bg-raised">
            <div
              className="h-full bg-sky-400"
              style={{ width: `${Math.min(100, Math.round(((active.total - active.left) / Math.max(1, active.total)) * 100))}%` }}
            />
          </div>

          {active.left <= 0 ? (
            <button
              type="button"
              className="w-full rounded-full bg-brass py-2 text-xs font-bold text-ink"
              onClick={() => { playSfx("rebirth"); setLastBoostMsg(null); commit(claimExpedition(getGame())); }}
            >
              Claim Expedition Rewards
            </button>
          ) : (
            <div className="flex flex-col gap-1.5 rounded-md border border-sky-400/35 bg-raised/70 p-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-sky-300">⚡ Signal Boost Minigame</span>
                <span className="tabular-nums text-mute">{active.boostsUsed}/{EXPEDITION_MAX_BOOSTS} used</span>
              </div>
              {active.boostsUsed >= EXPEDITION_MAX_BOOSTS ? (
                <p className="text-[11px] text-mute">All {EXPEDITION_MAX_BOOSTS} Signal Boosts used for this run (max 30% speedup).</p>
              ) : active.boostCooldownLeft > 0 ? (
                <p className="text-[11px] tabular-nums text-mute">
                  Recalibrating signal... ready in {Math.ceil(active.boostCooldownLeft)}s (cooldown {EXPEDITION_BOOST_COOLDOWN_SEC}s).
                </p>
              ) : (
                <>
                  <div className="relative h-4 overflow-hidden rounded-full bg-ink">
                    <div className="absolute inset-y-0 left-[36%] w-[28%] bg-sky-400/35 border-x border-sky-300/70" />
                    <div
                      className="absolute inset-y-0 w-2 -translate-x-1/2 rounded-full bg-brass shadow-[0_0_8px_#f59e0b]"
                      style={{ left: `${cursorPos}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    className="w-full rounded-full bg-sky-400 py-1.5 text-xs font-bold text-ink"
                    onClick={handleBoost}
                  >
                    Tap in Sweet Spot · -10% Time
                  </button>
                </>
              )}
              {lastBoostMsg && <p className="text-[10px] font-semibold text-brass">{lastBoostMsg}</p>}
            </div>
          )}
        </div>
      ) : activeWeek ? (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-1">
            {EXPEDITION_ROUTES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => { setRouteId(r.id); setPickedIds([]); }}
                className={"rounded-md border px-1.5 py-1.5 text-left text-[10px] " + (routeId === r.id ? "border-sky-400 bg-sky-400/20 text-paper" : "border-line/60 bg-raised/60 text-mute")}
              >
                <div className="truncate font-semibold">{r.name.split(" ")[0]}</div>
                <div className="tabular-nums">{Math.round(r.durationSec / 60)}m · {r.slots}d</div>
              </button>
            ))}
          </div>
          <div className="rounded-md bg-ink/50 px-2.5 py-2 text-[11px]">
            <p className="font-semibold text-paper">{selectedRoute.name} · {Math.round(selectedRoute.durationSec / 60)} min ({selectedRoute.slots} bot{selectedRoute.slots > 1 ? "s" : ""})</p>
            <p className="mt-0.5 text-mute">
              Guaranteed: +{selectedRoute.shards} shards{selectedRoute.prisms ? ` + ${selectedRoute.prisms} Prism${selectedRoute.prisms > 1 ? "s" : ""}` : ""} · +{selectedRoute.eventPoints} pts
            </p>
            <p className="text-sky-300">
              {Math.round(selectedRoute.mutationChance * 100)}% Relic Mutation (+35% inc) · {Math.round(selectedRoute.botChance * 100)}% Event Bot
            </p>
          </div>
          <div>
            <p className="mb-1 text-[11px] text-mute">
              Select {validPicked.length}/{selectedRoute.slots} idle floor bot{selectedRoute.slots > 1 ? "s" : ""} (locked while away):
            </p>
            {availableBots.length === 0 ? (
              <p className="text-[11px] text-faint">No idle floor bots available (companions &amp; mission bots cannot depart).</p>
            ) : (
              <div className="grid max-h-28 grid-cols-2 gap-1 overflow-y-auto pr-0.5">
                {availableBots.slice(0, 12).map((d) => {
                  const chosen = validPicked.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => togglePick(d.id)}
                      className={"truncate rounded-md border px-2 py-1 text-left text-[11px] " + (chosen ? "border-sky-400 bg-sky-400/25 font-semibold text-paper" : "border-line/50 bg-raised/60 text-mute")}
                    >
                      {chosen ? "✓ " : ""}{d.name}{d.expeditionMutation === "relic" ? " ✦" : ""}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={validPicked.length !== selectedRoute.slots}
            className="w-full rounded-full bg-sky-400 py-2 text-xs font-bold text-ink disabled:opacity-40"
            onClick={() => {
              playSfx("ui");
              commit(startExpedition(getGame(), selectedRoute.id, validPicked));
              setPickedIds([]);
            }}
          >
            Launch Expedition ({validPicked.length}/{selectedRoute.slots})
          </button>
        </div>
      ) : null}

      {exp?.lastResult && (
        <p className="rounded-md bg-ink/50 px-2 py-1.5 text-[10px] text-paper/90">
          Last run: +{exp.lastResult.shards} shards{exp.lastResult.prisms ? ` + ${exp.lastResult.prisms} Prisms` : ""}{exp.lastResult.mutatedBotName ? ` · ✦ Relic on ${exp.lastResult.mutatedBotName}` : ""}{exp.lastResult.droppedBotName ? ` · Found ${exp.lastResult.droppedBotName}` : ""}
        </p>
      )}

      <div className="flex flex-wrap gap-1 pt-0.5">
        {EXPEDITION_BOTS.map((d) => {
          const found = discovered.has(d.name);
          return (
            <span
              key={d.name}
              className={"rounded-full border px-2 py-0.5 text-[10px] " + (found ? "border-sky-400/70 bg-sky-400/20 font-semibold text-paper" : "border-line/50 bg-raised/50 text-faint")}
            >
              {found ? `✦ ${d.name}` : "???"}
            </span>
          );
        })}
      </div>
    </div>
  );
}


function ArenaPanel({ game }: { game: GameState }) {
  const startArenaBattle = (bossId: string, squadIds: string[]) => {
    const next = simStartArenaBattle(getGame(), bossId, squadIds);
    if (next !== getGame()) { playSfx("ui"); commit(next); }
  };
  const actInArenaBattle = (action: "attack" | "guard" | "special") => {
    const next = simActInArenaBattle(getGame(), action);
    if (next !== getGame()) {
      const won = next.eventData?.arena?.activeBattle?.status === "win";
      playSfx(won ? "rebirth" : "ui");
      commit(next);
    }
  };
  const leaveArenaBattle = () => {
    const next = simLeaveArenaBattle(getGame());
    if (next !== getGame()) { playSfx("ui"); commit(next); }
  };

  const arena = game.eventData?.arena;
  const attempts = arena?.attempts ?? ARENA_MAX_ATTEMPTS;
  const regenLeft = Math.ceil(arena?.regenLeft ?? 0);
  const clearedIds = arena?.clearedBossIds ?? [];
  const claimedIds = arena?.claimedBossIds ?? [];
  const battle = arena?.activeBattle ?? null;

  const qualifying = getQualifyingArenaBots(game);

  // Default to the highest unlocked un-cleared boss
  const defaultBossId = (ARENA_BOSSES.find((b) => isArenaBossUnlocked(game, b.id) && !clearedIds.includes(b.id)) ?? ARENA_BOSSES[0]!).id;

  const [selectedBossId, setSelectedBossId] = useState<string>(defaultBossId);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!isArenaBossUnlocked(game, selectedBossId)) {
      setSelectedBossId(defaultBossId);
    }
  }, [game, selectedBossId, defaultBossId]);

  const validSelected = selectedIds.filter((id) => qualifying.some((d) => d.id === id)).slice(0, ARENA_MAX_SQUAD);
  const selectedBoss = findArenaBoss(selectedBossId) ?? ARENA_BOSSES[0]!;

  const toggleBot = (id: string) => {
    setSelectedIds((prev) => {
      const cleaned = prev.filter((x) => qualifying.some((d) => d.id === x));
      if (cleaned.includes(id)) return cleaned.filter((x) => x !== id);
      if (cleaned.length >= ARENA_MAX_SQUAD) return [...cleaned.slice(1), id];
      return [...cleaned, id];
    });
  };

  return (
    <div className="rounded-md border border-amber-400/50 bg-amber-950/25 px-3 py-2.5 text-xs flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-amber-300">⚔ Arena Colosseum</span>
        <span className="tabular-nums text-[11px] text-mute">
          {clearedIds.length}/{ARENA_BOSSES.length} Bosses · {attempts}/{ARENA_MAX_ATTEMPTS} Attempts
          {attempts < ARENA_MAX_ATTEMPTS && regenLeft > 0 ? ` (${formatTime(regenLeft)})` : ""}
        </span>
      </div>

      {battle ? (
        <div className="flex flex-col gap-2">
          {/* Boss Header */}
          <div className="rounded-md border border-amber-400/40 bg-ink/70 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-paper">{battle.bossName}</div>
                <div className="text-[10px] text-mute">
                  Round {battle.round} · ATK {battle.bossAtk} · DEF {battle.bossDef} · SPD {battle.bossSpd}
                  {battle.bossStaggered ? " · Staggered (-20% ATK)" : ""}
                </div>
              </div>
              <span className="tabular-nums text-xs font-bold text-rose-400">
                {battle.bossHp}/{battle.bossMaxHp} HP
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-raised">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                style={{ width: `${Math.max(0, Math.min(100, (battle.bossHp / Math.max(1, battle.bossMaxHp)) * 100))}%` }}
              />
            </div>
          </div>

          {/* Squad Status */}
          <div className="grid grid-cols-1 gap-1.5">
            {battle.squad.map((u, idx) => {
              const isActive = battle.status === "ongoing" && idx === battle.activeSquadIndex && u.hp > 0;
              const hpPct = Math.max(0, Math.min(100, (u.hp / Math.max(1, u.maxHp)) * 100));
              return (
                <div
                  key={u.id}
                  className={`rounded-md border px-2 py-1.5 ${
                    u.hp <= 0
                      ? "border-line/40 bg-ink/30 opacity-50"
                      : isActive
                        ? "border-amber-400 bg-amber-500/15"
                        : "border-line/60 bg-ink/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-semibold text-paper truncate">
                      {isActive ? "▶ " : ""}{u.name}
                      {u.relic ? " ✦" : ""}{u.corrupted ? " ◈" : ""}
                    </span>
                    <span className="tabular-nums text-mute shrink-0">
                      {u.hp <= 0 ? "KO" : `${u.hp}/${u.maxHp} HP`}
                      {u.guarding ? " · 🛡" : ""}
                      {u.specialCd > 0 && u.hp > 0 ? ` · CD ${u.specialCd}` : ""}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-raised">
                    <div className="h-full bg-emerald-400 transition-all" style={{ width: `${hpPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Controls */}
          {battle.status === "ongoing" ? (
            (() => {
              const activeUnit = battle.squad[battle.activeSquadIndex];
              const cd = activeUnit?.specialCd ?? 0;
              return (
                <div className="flex flex-col gap-1.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => actInArenaBattle("attack")}
                      className="rounded-md bg-amber-400 px-2 py-2 text-xs font-bold text-ink"
                    >
                      ⚔ Attack
                    </button>
                    <button
                      type="button"
                      onClick={() => actInArenaBattle("guard")}
                      className="rounded-md border border-sky-400/60 bg-sky-500/20 px-2 py-2 text-xs font-semibold text-sky-200"
                    >
                      🛡 Guard
                    </button>
                    <button
                      type="button"
                      disabled={cd > 0}
                      onClick={() => actInArenaBattle("special")}
                      className="rounded-md border border-rose-400/60 bg-rose-500/25 px-2 py-2 text-xs font-semibold text-rose-100 disabled:opacity-40"
                    >
                      {cd > 0 ? `⚡ CD ${cd}` : "⚡ Special"}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => leaveArenaBattle()}
                    className="self-end text-[10px] text-mute underline"
                  >
                    Retreat
                  </button>
                </div>
              );
            })()
          ) : (
            <div className="rounded-md border border-amber-400/50 bg-ink/80 p-2 text-center">
              <div className={`text-sm font-bold ${battle.status === "win" ? "text-amber-300" : "text-rose-400"}`}>
                {battle.status === "win" ? "Victory! Boss Defeated" : "Squad Defeated"}
              </div>
              <button
                type="button"
                onClick={() => leaveArenaBattle()}
                className="mt-1.5 w-full rounded-md bg-amber-400 px-3 py-1.5 text-xs font-bold text-ink"
              >
                Return to Boss Ladder
              </button>
            </div>
          )}

          {/* Compact Battle Log */}
          <div className="rounded border border-line/50 bg-ink/50 px-2 py-1.5 text-[10px] text-mute flex flex-col gap-0.5">
            {battle.log.slice(-4).map((line, i) => (
              <div key={i} className="truncate">{line}</div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {/* 5-Boss Ladder */}
          <div className="flex flex-col gap-1">
            {ARENA_BOSSES.map((b) => {
              const unlocked = isArenaBossUnlocked(game, b.id);
              const cleared = clearedIds.includes(b.id);
              const claimed = claimedIds.includes(b.id);
              const active = selectedBoss.id === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => setSelectedBossId(b.id)}
                  className={`w-full rounded-md border px-2 py-1.5 text-left transition-colors ${
                    active
                      ? "border-amber-400 bg-amber-500/20 text-paper"
                      : unlocked
                        ? "border-line/60 bg-ink/40 text-paper/85"
                        : "border-line/30 bg-ink/20 text-mute/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold truncate">
                      T{b.tier} · {b.name}
                    </span>
                    <span className="shrink-0 text-[10px] tabular-nums">
                      {cleared ? (claimed ? "✓ Claimed" : "✓ Cleared") : unlocked ? `${b.maxHp} HP · ${b.atk} ATK` : "Locked"}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-mute flex items-center justify-between gap-2">
                    <span>{b.title}</span>
                    <span className="text-amber-300/90 tabular-nums">
                      +{b.rewardShards}s{b.rewardPrisms > 0 ? ` · +${b.rewardPrisms}P` : ""} · +{b.rewardPoints} pts
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Squad Picker */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] text-mute">
              <span>Battle Squad ({validSelected.length}/{ARENA_MAX_SQUAD}) · No floor lock</span>
              <span className="text-[10px]">Vanguard bots only</span>
            </div>
            {qualifying.length === 0 ? (
              <div className="rounded border border-line/50 bg-ink/40 px-2 py-1.5 text-[11px] text-mute">
                No qualifying Vanguard bots on floor. Build or pull a Vanguard bot to enter!
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1 max-h-32 overflow-y-auto pr-0.5">
                {qualifying.map((d) => {
                  const chosen = validSelected.includes(d.id);
                  const st = computeArenaUnitStats(d, game.upgrades);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleBot(d.id)}
                      className={`rounded border px-2 py-1 text-left text-[10px] ${
                        chosen
                          ? "border-amber-400 bg-amber-500/20 text-paper font-semibold"
                          : "border-line/60 bg-ink/40 text-mute"
                      }`}
                    >
                      <div className="truncate text-[11px] text-paper">
                        {d.name}{d.expeditionMutation === "relic" ? " ✦" : ""}{d.variant === 11 ? " ◈" : ""}
                      </div>
                      <div className="tabular-nums text-[9px] text-mute">
                        {st.maxHp} HP · {st.atk} ATK · {st.spd} SPD
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={attempts < 1 || validSelected.length < 1 || !isArenaBossUnlocked(game, selectedBoss.id)}
            onClick={() => startArenaBattle(selectedBoss.id, validSelected)}
            className="w-full rounded-md bg-amber-400 px-3 py-2 text-xs font-bold text-ink disabled:opacity-40"
          >
            {attempts < 1
              ? `Out of Attempts (Next in ${formatTime(regenLeft || ARENA_ATTEMPT_REGEN_SEC)})`
              : `Fight ${selectedBoss.name} (${validSelected.length}/${ARENA_MAX_SQUAD})`}
          </button>
        </div>
      )}
    </div>
  );
}

function WeeklyEventPanelSlot({ game, ev }: { game: GameState; ev: ActiveWeeklyEvent }) {
  const hasInFlightExpedition = !!game.eventData?.expedition?.active;
  if (ev.panelKind === "expedition" && ev.implemented) {
    return <ExpeditionPanel game={game} activeWeek={true} />;
  }
  if (ev.panelKind === "arena" && ev.implemented) {
    return (
      <div className="flex flex-col gap-2">
        {hasInFlightExpedition && <ExpeditionPanel game={game} activeWeek={false} />}
        <ArenaPanel game={game} />
      </div>
    );
  }
  if (!ev.implemented) {
    return (
      <div className="flex flex-col gap-2">
        {hasInFlightExpedition && <ExpeditionPanel game={game} activeWeek={false} />}
        <div className="rounded-md border border-line/70 bg-raised/70 px-3 py-2 text-xs text-mute">
          <span className="font-semibold text-paper">{ev.name}</span> mechanics arrive in <span className="font-semibold text-steel">{ev.comingInVersion ?? "a future update"}</span>. Track points &amp; shard/Prism tier rewards are live now.
        </div>
      </div>
    );
  }
  if (ev.panelKind === "corruption") {
    const c = game.eventData?.corruption;
    const seenCount = c?.seen.length ?? 0;
    const unclaimedEntries = (c?.seen ?? []).filter((n) => !(c?.claimedEntries ?? []).includes(n)).length;
    const unclaimedMilestones = CORRUPTION_INDEX_MILESTONES.filter(
      (m) => seenCount >= m.goal && !(c?.claimedMilestones ?? []).includes(m.id)
    ).length;
    return (
      <div className="flex flex-col gap-2">
      {hasInFlightExpedition && <ExpeditionPanel game={game} activeWeek={false} />}
      <div className="rounded-md border border-rose-500/50 bg-rose-950/30 px-3 py-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-rose-300">◈ Corruption Status</span>
          <span className="tabular-nums text-mute">{seenCount}/{CORRUPTION_INDEX_BOTS.length} Corrupted</span>
        </div>
        <p className="mt-1 text-[11px] text-paper/85">
          8% Belt · 8% Capsule · 5% Build Corrupted odds · Event-only <span className="font-semibold text-rose-300">Corruption Pull</span> open in the Pull tab.
        </p>
        {(unclaimedEntries > 0 || unclaimedMilestones > 0) && (
          <p className="mt-1 text-[11px] font-semibold text-brass">
            Unclaimed in Corruption Index: {unclaimedEntries > 0 ? `${unclaimedEntries} entr${unclaimedEntries === 1 ? "y" : "ies"}` : ""}{unclaimedEntries > 0 && unclaimedMilestones > 0 ? " · " : ""}{unclaimedMilestones > 0 ? `${unclaimedMilestones} milestone${unclaimedMilestones === 1 ? "" : "s"}` : ""}
          </p>
        )}
      </div>
      </div>
    );
  }
  return null;
}


function CorruptionIndexTiersCard({ game, compact = false }: { game: GameState; compact?: boolean }) {
  const claimed = new Set(game.eventData?.corruption?.claimedIndexTiers ?? []);
  const count = corruptionIndexProgress(game);
  const total = CORRUPTION_INDEX_BOTS.length;
  const voidTheme = findCosmetic("theme-corrupted-void");
  return (
    <Card title="Corruption Index Completion">
      <p className="text-xs text-mute">
        Completion tiers follow your Corruption Index (<span className="font-semibold text-paper tabular-nums">{count}/{total}</span>). Claimable any week, once each · never resets.
      </p>
      {(game.eventData?.corruption?.legacyTrackPending?.length ?? 0) > 0 && (
        <button
          type="button"
          className="w-full rounded-full bg-brass py-2 text-xs font-bold text-ink"
          onClick={() => { playSfx("ui"); commit(claimLegacyCorruptionTrack(getGame())); }}
        >
          Claim Previous Corruption Track · {game.eventData!.corruption!.legacyTrackPending!.map((id) => id.toUpperCase()).join(", ")}
        </button>
      )}
      <div className="flex flex-col gap-1.5">
        {CORRUPTION_INDEX_TIERS.map((t) => {
          const done = claimed.has(t.id);
          const ready = !done && count >= t.goal;
          const pct = Math.min(100, Math.round((count / t.goal) * 100));
          const rewardText = t.cosmeticReward
            ? `Exclusive: ${voidTheme?.name ?? "Corruption Void"} theme`
            : [t.shards ? `${t.shards} shards` : "", t.prisms ? `${t.prisms} Prisms` : ""].filter(Boolean).join(" + ");
          return (
            <div key={t.id} className={"rounded-md px-2.5 py-2 text-xs " + (ready ? "bg-rose-500/15 ring-1 ring-rose-500/70" : "bg-raised/70")}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-paper">{t.label}</span>
                  <span className="ml-1.5 text-mute">({t.pct}% · {t.goal}/{total}) · {rewardText}</span>
                </div>
                {done ? (
                  <span className="shrink-0 font-semibold text-brass">✓ Claimed</span>
                ) : ready ? (
                  <button
                    type="button"
                    className="shrink-0 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-bold text-ink"
                    onClick={() => { playSfx("ui"); commit(claimCorruptionIndexTier(getGame(), t.id)); }}
                  >
                    Claim
                  </button>
                ) : (
                  <span className="shrink-0 tabular-nums text-mute">{Math.min(count, t.goal)}/{t.goal}</span>
                )}
              </div>
              {!done && !ready && !compact && (
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink">
                  <div className="h-full bg-rose-500" style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function CorruptionIndexPanel({ game }: { game: GameState }) {
  const c = game.eventData?.corruption;
  const seenSet = new Set(c?.seen ?? []);
  const claimedSet = new Set(c?.claimedEntries ?? []);
  const claimedMilestones = new Set(c?.claimedMilestones ?? []);
  const totalCount = CORRUPTION_INDEX_BOTS.length;
  const seenCount = seenSet.size;
  const unclaimedNames = Array.from(seenSet).filter((n) => !claimedSet.has(n));
  const unclaimedShards = unclaimedNames.reduce((sum, n) => sum + corruptionEntryRewardFor(n), 0);
  const active = isWeeklyEventActive("corruption");
  const rarityOrder: Exclude<Rarity, "iconic">[] = ["common", "uncommon", "rare", "epic", "legendary"];
  const catalogBots = [...ALL_BOTS, ...FUSION_ONLY];

  return (
    <div className="flex flex-col gap-3">
      <Card title="Corruption Index">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-mute">
            Discovered <span className="font-semibold text-paper tabular-nums">{seenCount}/{totalCount}</span> Corrupted bots · Persists permanently
          </p>
          <span className={"shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold " + (active ? "bg-rose-500/25 text-rose-300 border border-rose-500/60" : "bg-raised text-mute")}>
            {active ? "Event Active" : "Inactive"}
          </span>
        </div>
        {unclaimedNames.length > 0 && (
          <button
            type="button"
            className="mt-1 w-full rounded-full bg-rose-500 py-2 text-xs font-bold text-ink"
            onClick={() => { playSfx("ui"); commit(claimAllCorruptionIndexEntries(getGame())); }}
          >
            Claim All {unclaimedNames.length} Entries · +{unclaimedShards} Shards
          </button>
        )}
      </Card>

      <CorruptionIndexTiersCard game={game} />

      <Card title="Corruption Milestones">
        <div className="flex flex-col gap-1.5">
          {CORRUPTION_INDEX_MILESTONES.map((m) => {
            const done = claimedMilestones.has(m.id);
            const ready = !done && seenCount >= m.goal;
            const pct = Math.min(100, Math.round((seenCount / m.goal) * 100));
            const rewardText = [m.shards ? `+${m.shards} shards` : "", m.prisms ? `+${m.prisms} Prisms` : ""].filter(Boolean).join(" & ");
            return (
              <div key={m.id} className={"rounded-md px-2.5 py-2 text-xs " + (ready ? "bg-rose-500/15 ring-1 ring-rose-500/70" : "bg-raised/70")}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-paper">{m.label}</span>
                    <span className="ml-1.5 text-mute">{rewardText}</span>
                  </div>
                  {done ? (
                    <span className="shrink-0 font-semibold text-brass">✓ Claimed</span>
                  ) : ready ? (
                    <button
                      type="button"
                      className="shrink-0 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-bold text-ink"
                      onClick={() => { playSfx("ui"); commit(claimCorruptionMilestone(getGame(), m.id)); }}
                    >
                      Claim
                    </button>
                  ) : (
                    <span className="shrink-0 tabular-nums text-mute">{Math.min(seenCount, m.goal)}/{m.goal}</span>
                  )}
                </div>
                {!done && !ready && (
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink">
                    <div className="h-full bg-rose-500" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Pull-Only Corrupted Bots">
        <p className="text-xs text-mute">Exclusive to the Corruption Pull during the Corruption event (Sunday–Tuesday).</p>
        <div className="grid grid-cols-2 gap-2">
          {CORRUPTION_BOTS.map((d) => {
            const unlocked = seenSet.has(d.name);
            const claimed = claimedSet.has(d.name);
            const reward = corruptionEntryRewardFor(d.name);
            return (
              <div
                key={d.name}
                className={"flex flex-col gap-1 rounded-md border p-2 text-xs " + (unlocked ? "corrupted-card border-rose-500/80" : "border-line/60 bg-raised/50 opacity-70")}
              >
                <div className="flex items-center gap-2">
                  <img
                    src={botPhoto(d.name, d.type, d.rarity)}
                    alt=""
                    className={"h-8 w-8 shrink-0 rounded-sm object-cover " + (unlocked ? "" : "brightness-0 opacity-40")}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-paper">{unlocked ? d.name : "???"}</p>
                    <p className="text-[10px] capitalize text-mute">{d.rarity} · {TYPES[d.type].name}</p>
                  </div>
                </div>
                {unlocked && !claimed ? (
                  <button
                    type="button"
                    className="mt-0.5 rounded-full bg-rose-500 py-1 text-[10px] font-bold text-ink"
                    onClick={() => { playSfx("ui"); commit(claimCorruptionIndexEntry(getGame(), d.name)); }}
                  >
                    Claim +{reward} Shards
                  </button>
                ) : (
                  <span className="text-[10px] text-mute">{claimed ? "✓ Claimed" : `Reward: +${reward} shards`}</span>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {rarityOrder.map((rar) => {
        const list = catalogBots.filter((d) => d.rarity === rar);
        const foundInRar = list.filter((d) => seenSet.has(d.name)).length;
        return (
          <Card key={rar} title={`${rar.charAt(0).toUpperCase() + rar.slice(1)} Corrupted (${foundInRar}/${list.length})`}>
            <div className="grid grid-cols-2 gap-1.5">
              {list.map((d) => {
                const unlocked = seenSet.has(d.name);
                const claimed = claimedSet.has(d.name);
                const reward = corruptionEntryRewardFor(d.name);
                return (
                  <div
                    key={d.name}
                    className={"flex items-center justify-between gap-1.5 rounded-md border px-2 py-1.5 text-[11px] " + (unlocked ? "border-rose-500/60 bg-rose-950/35" : "border-line/50 bg-raised/40 opacity-65")}
                  >
                    <span className="min-w-0 truncate font-medium text-paper">
                      {unlocked ? "◈ " : "○ "}{unlocked ? d.name : "???"}
                    </span>
                    {unlocked && !claimed ? (
                      <button
                        type="button"
                        className="shrink-0 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-ink"
                        onClick={() => { playSfx("ui"); commit(claimCorruptionIndexEntry(getGame(), d.name)); }}
                      >
                        +{reward}
                      </button>
                    ) : (
                      <span className="shrink-0 text-[10px] text-mute">{claimed ? "✓" : `+${reward}`}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function WeeklyEventCard({ game, compactHeader = false }: { game: GameState; compactHeader?: boolean }) {
  const ev = getCurrentWeeklyEvent();
  const rem = getEventWindowRemainingSec();
  if (!isEventWindowOpen()) {
    const next = getNextWeeklyEvent();
    const scheduled = getScheduledWeeklyEvent();
    const offInner = (
      <div className="flex flex-col gap-2.5">
        <div className="rounded-lg border border-line/70 p-2.5" style={{ background: "rgba(15, 23, 42, 0.72)" }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-paper">No event right now</span>
            <span className="text-[11px] tabular-nums text-mute">Starts in {formatCountdownLong(getNextEventWindowSec())}</span>
          </div>
          <p className="mt-1 text-xs text-paper/90">
            Weekly events run <span className="font-semibold">Sunday–Tuesday</span> (local time). Wednesday–Saturday the game plays normally.
          </p>
          <p className="mt-1 text-[11px] text-mute">
            Next event: <span className="font-semibold" style={{ color: next.accentColor }}>{next.name}</span> starts Sunday.
            {scheduled.id === "expedition" ? " An expedition already running can still finish and be claimed." : ""}
          </p>
        </div>
        {game.eventData?.expedition?.active && <ExpeditionPanel game={game} activeWeek={false} />}
        <CorruptionIndexTiersCard game={game} />
      </div>
    );
    if (compactHeader) return offInner;
    return <Card title="Weekly Event &amp; Track">{offInner}</Card>;
  }
  const evState = game.weeklyEvent;
  const points = evState?.points ?? 0;
  const claimed = evState?.claimedTiers ?? [];
  const cosmeticDef = findCosmetic(ev.exclusiveCosmeticId);

  const inner = (
    <div className="flex flex-col gap-2.5">
      <div className="rounded-lg border p-2.5" style={{ borderColor: ev.accentColor + "70", background: "rgba(15, 23, 42, 0.72)" }}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold" style={{ color: ev.accentColor }}>★ {ev.name}</span>
          <span className="text-[11px] tabular-nums text-mute">Ends in {formatCountdownLong(rem)}</span>
        </div>
        <p className="mt-1 text-xs text-paper/90">{ev.description}</p>
        {ev.id === "corruption" ? (
          <p className="mt-1 text-[11px] text-mute">
            Corruption rewards come from <span className="font-semibold text-paper">Corruption Index completion</span> (25% / 50% / 75% / 100%). Activities this week do not earn event points.
          </p>
        ) : (
          <p className="mt-1 text-[11px] text-mute">
            Points: <span className="font-semibold text-paper tabular-nums">{points}</span> · Earn by building, missions, fusions, pulls, upgrades &amp; taps · Ends Tuesday 23:59 local time
          </p>
        )}
      </div>
      <WeeklyEventPanelSlot game={game} ev={ev} />
      {ev.id === "corruption" ? (
        <CorruptionIndexTiersCard game={game} />
      ) : (
      <div className="flex flex-col gap-1.5">
        {WEEKLY_EVENT_TIERS.map((t) => {
          const isClaimed = claimed.includes(t.id);
          const ready = points >= t.goal && !isClaimed;
          const pct = Math.min(100, Math.round((points / t.goal) * 100));
          const rewardLabel = t.cosmeticReward
            ? (cosmeticDef
                ? `Exclusive: ${cosmeticDef.name}`
                : `${t.fallbackShards ?? 15} shards + ${t.fallbackPrisms ?? 3} Prisms`)
            : [t.shards ? `${t.shards} shards` : "", t.prisms ? `${t.prisms} Prisms` : ""].filter(Boolean).join(" + ");
          return (
            <div key={t.id} className={"rounded-md px-2.5 py-2 text-xs " + (ready ? "bg-brass/15 ring-1 ring-brass/70" : "bg-raised/70")}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-paper">{t.label}</span>
                  <span className="ml-1.5 text-mute">({t.goal} pts) · {rewardLabel}</span>
                </div>
                {isClaimed ? (
                  <span className="shrink-0 font-semibold text-brass">✓ Claimed</span>
                ) : ready ? (
                  <button
                    type="button"
                    className="shrink-0 rounded-full bg-brass px-3 py-1 text-[11px] font-bold text-ink"
                    onClick={() => commit(claimWeeklyEventTier(getGame(), t.id))}
                  >
                    Claim
                  </button>
                ) : (
                  <span className="shrink-0 tabular-nums text-mute">{Math.min(points, t.goal)}/{t.goal}</span>
                )}
              </div>
              {!isClaimed && !ready && (
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink">
                  <div className="h-full" style={{ width: `${pct}%`, background: ev.accentColor }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}
    </div>
  );

  if (compactHeader) return inner;
  return <Card title="Weekly Event &amp; Track">{inner}</Card>;
}

function WeeklyGoalsCard({ game }: { game: GameState }) {
  const wg = game.weeklyGoals;
  const rem = getWeekRemainingSec();
  if (!wg || !wg.goals.length) return null;
  return (
    <Card title="Weekly Goals">
      <p className="text-xs text-mute">Resets {WEEKLY_RESET_LABEL} ({formatCountdownLong(rem)} left). Kept across Rebirth.</p>
      <div className="flex flex-col gap-2">
        {wg.goals.map((g) => {
          const ready = !g.claimed && g.progress >= g.goal;
          const pct = g.goal > 0 ? Math.min(100, Math.round((g.progress / g.goal) * 100)) : 0;
          return (
            <div key={g.id} className={"rounded-md px-3 py-2 text-xs " + (ready ? "bg-steel/15 ring-1 ring-steel/60" : "bg-raised/70")}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className={g.claimed ? "font-semibold text-brass" : "font-medium text-paper"}>
                    {g.claimed ? "✓ " : ""}{g.text}
                  </p>
                  <p className="text-[11px] text-mute">Reward: +{g.rewardText}</p>
                </div>
                {g.claimed ? (
                  <span className="shrink-0 font-semibold text-brass">Claimed</span>
                ) : ready ? (
                  <button
                    type="button"
                    className="shrink-0 rounded-full bg-steel px-3 py-1 text-[11px] font-bold text-ink"
                    onClick={() => commit(claimWeeklyGoal(getGame(), g.id))}
                  >
                    Claim
                  </button>
                ) : (
                  <span className="shrink-0 tabular-nums text-mute">{g.progress}/{g.goal}</span>
                )}
              </div>
              {!g.claimed && !ready && (
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink">
                  <div className="h-full bg-steel" style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
