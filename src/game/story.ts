import type { GameState, OnboardingState, PlayerProfile, StoryState } from "./types";
import {
  CHAPTERS,
  CHAPTER_BY_ID,
  CHRONICLE_FRAGMENTS,
  DEFAULT_PLAYER_NAME,
  DEFAULT_PLAYER_PORTRAIT,
  PLAYER_PORTRAITS,
  SIDE_SCENES,
  STORY_TUTORIAL_STEPS,
  TIP_BY_ID,
  sanitizePlayerName,
  type ChapterDef,
  type ChronicleFragmentDef,
} from "./storyData";

export * from "./storyData";

export function computeTutorialStep(s: GameState): number {
  if (s.tutorialDone !== false) return 5;
  const savedStep = s.onboarding?.tutorialStep ?? 0;
  const totalAcquired = (s.bots?.length ?? 0) + (s.storage?.length ?? 0) + (s.builds?.length ?? 0);
  const builtCount = (s.bots?.length ?? 0) + (s.stats?.botsBuilt ?? 0);
  const didMission = (s.stats?.missions ?? 0) > 0 || (s.minigames?.length ?? 0) > 0 || (s.jobs?.length ?? 0) > 0;
  const didFusion = (s.stats?.fusions ?? 0) > 0 || (s.fusionBuilds?.length ?? 0) > 0;
  const didRebirth = (s.rebirth ?? 0) > 0 || (s.stats?.rebirths ?? 0) > 0;

  let derived = 0;
  if (totalAcquired >= 3) derived = 1;
  if (builtCount >= 3) derived = 2;
  if (didMission && derived >= 2) derived = 3;
  if (didFusion && derived >= 3) derived = 4;
  if (didRebirth) derived = 5;
  return Math.max(derived, Math.min(4, Math.max(0, Math.floor(savedStep))));
}

export function defaultProfile(): PlayerProfile {
  return {
    name: DEFAULT_PLAYER_NAME,
    portrait: DEFAULT_PLAYER_PORTRAIT,
    configured: false,
  };
}

export function defaultStoryState(): StoryState {
  return {
    chapter: -1,
    completed: [],
    seenScenes: [],
    fragments: [],
    sideScenes: [],
    claimedRewards: [],
    choices: {},
    pendingScene: null,
  };
}

export function defaultOnboardingState(): OnboardingState {
  return {
    seenTips: [],
    tutorialStep: 0,
    tutorialSkipped: false,
    tipsMigrated: false,
  };
}

/**
 * Pre-mark tips for systems that a veteran save already uses, so existing
 * players are not flooded with tips upon upgrading to v1.8.0.
 */
export function migrateVeteranTips(s: GameState): string[] {
  const seen = new Set<string>(s.onboarding?.seenTips ?? []);
  const hasPrismBot =
    (s.bots ?? []).some((b) => b.variant === 8 || b.variant === 9 || b.variant === 10) ||
    (s.storage ?? []).some((b) => b.variant === 8 || b.variant === 9 || b.variant === 10);
  const hasInactivePrism =
    (s.bots ?? []).some((b) => b.prismInactive) || (s.storage ?? []).some((b) => b.prismInactive);
  if (hasInactivePrism || hasPrismBot || (s.prismTier ?? 0) >= 1) seen.add("inactive_prism");
  if ((s.prismTier ?? 0) >= 1 || (s.prisms ?? 0) > 0 || (s.stats?.totalPrismsEarned ?? 0) > 0 || hasPrismBot) {
    seen.add("prisms");
  }
  if ((s.unlockedCosmetics?.length ?? 0) > 6 || s.lastCosmeticPull) seen.add("cosmetics");
  if ((s.bots ?? []).some((b) => b.mutated)) seen.add("mutated");
  if ((s.ownedIconics?.length ?? 0) > 0 || (s.bots ?? []).some((b) => b.iconic)) seen.add("iconics");
  if ((s.archive ?? 0) >= 1 || (s.rebirth ?? 0) >= 9) seen.add("core_reforging");
  if ((s.eventData?.corruption?.seen?.length ?? 0) > 0 || (s.eventData?.corruption?.pulls ?? 0) > 0) {
    seen.add("corruption");
    seen.add("weekly_events");
  }
  if ((s.eventData?.expedition?.completed ?? 0) > 0 || s.eventData?.expedition?.active) {
    seen.add("expedition");
    seen.add("weekly_events");
  }
  if ((s.eventData?.arena?.totalWins ?? 0) > 0 || (s.eventData?.arena?.highestBossCleared ?? 0) > 0) {
    seen.add("arena");
    seen.add("weekly_events");
  }
  if ((s.rebirth ?? 0) >= 1 || (s.stats?.rebirths ?? 0) >= 1) {
    seen.add("surges");
  }
  return Array.from(seen);
}

/**
 * Normalize profile, story, and onboarding fields in hydrateSave & createGame.
 * Safe for brand-new players, mid-game saves, post-tutorial saves, and legacy DT1 saves.
 */
export function normalizeStoryAndOnboarding(s: GameState): void {
  // Profile
  const p = s.profile;
  const validPortrait = PLAYER_PORTRAITS.some((x) => x.id === p?.portrait)
    ? p!.portrait
    : DEFAULT_PLAYER_PORTRAIT;
  s.profile = {
    name: sanitizePlayerName(p?.name),
    portrait: validPortrait,
    configured: p?.configured === true,
  };

  // Story
  const st = s.story ?? defaultStoryState();
  const completed = Array.isArray(st.completed) ? Array.from(new Set(st.completed.filter((id) => !!CHAPTER_BY_ID[id]))) : [];
  const seenScenes = Array.isArray(st.seenScenes) ? Array.from(new Set(st.seenScenes.filter((id) => typeof id === "string"))) : [];
  const fragments = Array.isArray(st.fragments)
    ? Array.from(new Set(st.fragments.filter((id) => CHRONICLE_FRAGMENTS.some((f) => f.id === id))))
    : [];
  const sideScenes = Array.isArray(st.sideScenes)
    ? Array.from(new Set(st.sideScenes.filter((id) => SIDE_SCENES.some((sc) => sc.id === id))))
    : [];
  const claimedRewards = Array.isArray(st.claimedRewards)
    ? Array.from(new Set(st.claimedRewards.filter((id) => typeof id === "string")))
    : [];

  // Onboarding
  const ob = s.onboarding ?? defaultOnboardingState();
  const seenTips = Array.isArray(ob.seenTips) ? Array.from(new Set(ob.seenTips.filter((id) => typeof id === "string"))) : [];
  const isPostTutorial = s.tutorialDone !== false;

  if (isPostTutorial) {
    // Post-tutorial saves: Chapters 0 and 1 are marked complete and readable in Chronicle.
    if (!completed.includes("ch0")) completed.push("ch0");
    if (!completed.includes("ch1")) completed.push("ch1");
    if (!seenScenes.includes("ch0")) seenScenes.push("ch0");
    if (!seenScenes.includes("ch1")) seenScenes.push("ch1");
    if (!s.profile.configured) s.profile.configured = true;
  }

  let highest = -1;
  for (const id of completed) {
    const ch = CHAPTER_BY_ID[id];
    if (ch && ch.number > highest) highest = ch.number;
  }

  s.story = {
    chapter: highest,
    completed,
    seenScenes,
    fragments,
    sideScenes,
    claimedRewards,
    choices: st.choices && typeof st.choices === "object" ? { ...st.choices } : {},
    pendingScene: typeof st.pendingScene === "string" ? st.pendingScene : null,
  };

  s.onboarding = {
    seenTips,
    tutorialStep: typeof ob.tutorialStep === "number" && Number.isFinite(ob.tutorialStep) ? Math.max(0, Math.floor(ob.tutorialStep)) : 0,
    tutorialSkipped: ob.tutorialSkipped === true,
    tipsMigrated: ob.tipsMigrated === true,
  };

  // Pre-mark tips once for veteran / existing saves
  if (!s.onboarding.tipsMigrated) {
    const hasProgress =
      isPostTutorial ||
      (s.rebirth ?? 0) > 0 ||
      (s.bots?.length ?? 0) > 0 ||
      (s.archive ?? 0) > 0;
    if (hasProgress) {
      s.onboarding.seenTips = migrateVeteranTips(s);
    }
    s.onboarding.tipsMigrated = true;
  }

  // Mid-game saves still in tutorial: derive accurate step from progress
  if (!isPostTutorial) {
    const derived = computeTutorialStep(s);
    s.onboarding.tutorialStep = derived;
    if (derived >= 5) {
      s.tutorialDone = true;
      if (!s.story.completed.includes("ch0")) s.story.completed.push("ch0");
      if (!s.story.completed.includes("ch1")) s.story.completed.push("ch1");
      if (!s.story.seenScenes.includes("ch0")) s.story.seenScenes.push("ch0");
      if (!s.story.seenScenes.includes("ch1")) s.story.seenScenes.push("ch1");
      s.story.chapter = Math.max(s.story.chapter, 1);
    }
  }
}

export function setPlayerProfile(
  prev: GameState,
  patch: { name?: string; portrait?: string; configured?: boolean }
): GameState {
  const s = structuredClone(prev);
  normalizeStoryAndOnboarding(s);
  if (patch.name !== undefined) {
    s.profile!.name = sanitizePlayerName(patch.name);
  }
  if (patch.portrait !== undefined && PLAYER_PORTRAITS.some((p) => p.id === patch.portrait)) {
    s.profile!.portrait = patch.portrait;
  }
  if (patch.configured !== undefined) {
    s.profile!.configured = patch.configured;
  }
  return s;
}

export function getUnlockedChapters(s: GameState): ChapterDef[] {
  return CHAPTERS.filter((ch) => ch.isUnlocked(s));
}

export function getNextUnseenUnlockedChapter(s: GameState): ChapterDef | null {
  const seen = new Set(s.story?.seenScenes ?? []);
  for (const ch of CHAPTERS) {
    if (ch.isUnlocked(s) && !seen.has(ch.id)) {
      // Chapter 1 closes the tutorial; don't auto-play Ch1 before tutorial finishes unless replaying
      if (ch.id === "ch1" && s.tutorialDone === false) continue;
      return ch;
    }
  }
  return null;
}

export function completeChapter(
  prev: GameState,
  chapterId: string,
  choiceIndex?: number
): GameState {
  const ch = CHAPTER_BY_ID[chapterId];
  if (!ch) return prev;
  const s = structuredClone(prev);
  normalizeStoryAndOnboarding(s);
  const st = s.story!;
  if (!st.completed.includes(chapterId)) st.completed.push(chapterId);
  if (!st.seenScenes.includes(chapterId)) st.seenScenes.push(chapterId);
  st.chapter = Math.max(st.chapter, ch.number);
  if (choiceIndex !== undefined) {
    if (!st.choices) st.choices = {};
    st.choices[chapterId] = choiceIndex;
  }
  if (st.pendingScene === chapterId) st.pendingScene = null;

  // Claim chapter reward once
  if (!st.claimedRewards.includes(chapterId)) {
    st.claimedRewards.push(chapterId);
    if (ch.reward.shards > 0) {
      s.shards = (s.shards ?? 0) + ch.reward.shards;
      if (s.stats) s.stats.totalShardsEarned = (s.stats.totalShardsEarned ?? 0) + ch.reward.shards;
    }
    if (ch.reward.prisms && ch.reward.prisms > 0) {
      s.prisms = (s.prisms ?? 0) + ch.reward.prisms;
      if (s.stats) s.stats.totalPrismsEarned = (s.stats.totalPrismsEarned ?? 0) + ch.reward.prisms;
    }
    if (ch.reward.handForgeCharges && ch.reward.handForgeCharges > 0 && s.handForge) {
      s.handForge.charges = Math.min(s.handForge.maxCharges, s.handForge.charges + ch.reward.handForgeCharges);
    }
    if (ch.reward.themeId) {
      if (!Array.isArray(s.unlockedCosmetics)) s.unlockedCosmetics = [];
      if (!s.unlockedCosmetics.includes(ch.reward.themeId)) {
        s.unlockedCosmetics.push(ch.reward.themeId);
      }
    }
  }
  return s;
}

export function grantNextChronicleFragment(s: GameState): ChronicleFragmentDef | null {
  normalizeStoryAndOnboarding(s);
  const owned = new Set(s.story!.fragments);
  const next = CHRONICLE_FRAGMENTS.find((f) => !owned.has(f.id));
  if (!next) return null;
  s.story!.fragments.push(next.id);
  return next;
}

export function isSideSceneUnlocked(s: GameState, sideSceneId: string): boolean {
  const def = SIDE_SCENES.find((sc) => sc.id === sideSceneId);
  if (!def) return false;
  const owned = new Set(s.story?.fragments ?? []);
  return def.requiredFragments.every((fid) => owned.has(fid));
}

export function completeSideScene(prev: GameState, sideSceneId: string): GameState {
  const def = SIDE_SCENES.find((sc) => sc.id === sideSceneId);
  if (!def) return prev;
  const s = structuredClone(prev);
  normalizeStoryAndOnboarding(s);
  const st = s.story!;
  if (!st.sideScenes.includes(sideSceneId)) st.sideScenes.push(sideSceneId);
  if (!st.seenScenes.includes(sideSceneId)) st.seenScenes.push(sideSceneId);
  if (!st.claimedRewards.includes(sideSceneId)) {
    st.claimedRewards.push(sideSceneId);
    s.shards = (s.shards ?? 0) + def.rewardShards;
    if (s.stats) s.stats.totalShardsEarned = (s.stats.totalShardsEarned ?? 0) + def.rewardShards;
  }
  return s;
}

export function markTipSeen(prev: GameState, tipId: string): GameState {
  if (!TIP_BY_ID[tipId]) return prev;
  const s = structuredClone(prev);
  normalizeStoryAndOnboarding(s);
  if (!s.onboarding!.seenTips.includes(tipId)) {
    s.onboarding!.seenTips.push(tipId);
  }
  return s;
}

export function advanceStoryTutorialStep(prev: GameState, nextStep: number): GameState {
  const s = structuredClone(prev);
  normalizeStoryAndOnboarding(s);
  if (nextStep >= STORY_TUTORIAL_STEPS.length) {
    s.tutorialDone = true;
    s.onboarding!.tutorialStep = STORY_TUTORIAL_STEPS.length;
    if (!s.story!.completed.includes("ch0")) s.story!.completed.push("ch0");
    if (!s.story!.seenScenes.includes("ch0")) s.story!.seenScenes.push("ch0");
    s.story!.pendingScene = "ch1";
    return s;
  }
  s.onboarding!.tutorialStep = Math.max(0, Math.floor(nextStep));
  return s;
}

export function skipStoryTutorial(prev: GameState): GameState {
  const s = structuredClone(prev);
  normalizeStoryAndOnboarding(s);
  s.tutorialDone = true;
  s.onboarding!.tutorialSkipped = true;
  s.onboarding!.tutorialStep = STORY_TUTORIAL_STEPS.length;
  if (!s.story!.completed.includes("ch0")) s.story!.completed.push("ch0");
  if (!s.story!.completed.includes("ch1")) s.story!.completed.push("ch1");
  if (!s.story!.seenScenes.includes("ch0")) s.story!.seenScenes.push("ch0");
  if (!s.story!.seenScenes.includes("ch1")) s.story!.seenScenes.push("ch1");
  s.story!.chapter = Math.max(s.story!.chapter, 1);
  return s;
}

