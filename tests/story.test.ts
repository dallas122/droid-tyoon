import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

import { coreReforging, createGame, reforge } from "../src/game/sim.ts";
import { decodeSaveInput, hydrateSave } from "../src/game/store.ts";
import {
  CHAPTERS,
  CHAPTER_BY_ID,
  PLAYER_PORTRAITS,
  advanceStoryTutorialStep,
  completeChapter,
  computeTutorialStep,
  formatStoryText,
  normalizeStoryAndOnboarding,
  setPlayerProfile,
  skipStoryTutorial,
} from "../src/game/story.ts";
import { HAND_FORGE_BASE_MAX } from "../src/game/handForge.ts";

describe("v1.8.0 Story, Identity & Onboarding", () => {
  it("new player starts at Chapter 0 unseen with story tutorial step 0", () => {
    const s = createGame(42);
    normalizeStoryAndOnboarding(s);
    assert.equal(s.tutorialDone, false);
    assert.equal(s.story?.chapter, -1);
    assert.equal(s.story?.seenScenes.includes("ch0"), false);
    assert.equal(computeTutorialStep(s), 0);
    assert.equal(s.profile?.configured, false);
  });

  it("player identity sets name and preset portrait and interpolates dialogue", () => {
    let s = createGame(42);
    const chosenPortrait = PLAYER_PORTRAITS[3]!.id;
    s = setPlayerProfile(s, { name: "  Kaelen  ", portrait: chosenPortrait, configured: true });
    assert.equal(s.profile?.name, "Kaelen");
    assert.equal(s.profile?.portrait, chosenPortrait);
    assert.equal(s.profile?.configured, true);
    const line = formatStoryText(CHAPTER_BY_ID["ch0"]!.lines[0]!.text, s.profile?.name);
    assert.ok(line.includes("Kaelen"));
    assert.ok(!line.includes("{name}"));

    // Editable later in Settings
    s = setPlayerProfile(s, { name: "Vara", portrait: PLAYER_PORTRAITS[5]!.id });
    assert.equal(s.profile?.name, "Vara");
    assert.equal(s.profile?.portrait, PLAYER_PORTRAITS[5]!.id);
  });

  it("mid-game save still in tutorial resumes at the right step from progress", () => {
    const s = createGame(99);
    s.tutorialDone = false;
    s.bots = [
      { id: "d1", name: "KORV-10", type: "vanguard", variant: 1, rarity: "common", condition: 100, duty: "floor", jobId: null },
      { id: "d2", name: "KORV-10", type: "vanguard", variant: 1, rarity: "common", condition: 100, duty: "floor", jobId: null },
      { id: "d3", name: "KORV-10", type: "vanguard", variant: 1, rarity: "common", condition: 100, duty: "floor", jobId: null },
    ];
    s.stats = { lifetimeCredits: 1000, periodIncome: 1000, superIncome: [], rebirths: 0, fusions: 0, missions: 0, botsBuilt: 3 };
    const hydrated = hydrateSave(s);
    assert.ok(hydrated);
    assert.equal(hydrated.tutorialDone, false);
    assert.equal(computeTutorialStep(hydrated), 2); // 3 built -> step 2 (Run a mission)
  });

  it("post-tutorial save skips tutorial, marks ch0-ch1 complete, and pre-marks veteran tips", () => {
    const s = createGame(77);
    s.tutorialDone = true;
    s.rebirth = 5;
    s.prismTier = 1;
    s.bots = [
      { id: "d1", name: "AURELIA-9", type: "navigator", variant: 1, rarity: "iconic", condition: 100, duty: "floor", jobId: null, iconic: true, mutated: true },
    ];
    const hydrated = hydrateSave(s);
    assert.ok(hydrated);
    assert.ok(hydrated.story?.completed.includes("ch0"));
    assert.ok(hydrated.story?.completed.includes("ch1"));
    assert.equal(CHAPTER_BY_ID["ch2"]!.isUnlocked(hydrated), true);
    assert.ok(hydrated.onboarding?.seenTips.includes("prisms"));
    assert.ok(hydrated.onboarding?.seenTips.includes("mutated"));
    assert.ok(hydrated.onboarding?.seenTips.includes("iconics"));
    assert.ok(hydrated.onboarding?.seenTips.includes("surges"));
  });

  it("skip and replay: skipping ends tutorial cleanly, replaying chapters does not duplicate rewards", () => {
    let s = createGame(101);
    s = skipStoryTutorial(s);
    assert.equal(s.tutorialDone, true);
    assert.equal(s.onboarding?.tutorialSkipped, true);
    assert.ok(s.story?.completed.includes("ch0"));
    assert.ok(s.story?.completed.includes("ch1"));

    // Completing ch0 pays reward once; replaying pays 0 extra shards
    const shardsBefore = s.shards;
    s = completeChapter(s, "ch0", 0);
    const shardsAfterFirst = s.shards;
    assert.equal(shardsAfterFirst, shardsBefore + CHAPTER_BY_ID["ch0"]!.reward.shards);
    s = completeChapter(s, "ch0", 1);
    assert.equal(s.shards, shardsAfterFirst);

    // Advancing past final tutorial step queues Chapter 1
    let fresh = createGame(102);
    fresh = advanceStoryTutorialStep(fresh, 5);
    assert.equal(fresh.tutorialDone, true);
    assert.equal(fresh.story?.pendingScene, "ch1");
  });

  it("legacy DT1 save (/workspace/tf-debug/code.txt) and v1.6.0 fixture load unchanged with v1.8.0 hydration", () => {
    const dt1Paths = [
      "/workspace/tf-debug/code.txt",
      resolve("tests/fixtures/legacy-player-save-code.txt"),
    ];
    for (const p of dt1Paths) {
      if (!existsSync(p)) continue;
      const raw = readFileSync(p, "utf8");
      const loaded = decodeSaveInput(raw);
      assert.ok(loaded, `Expected ${p} to decode cleanly`);
      assert.equal(loaded.bots.length, 14);
      assert.equal(loaded.rebirth, 7);
      assert.equal(loaded.shards, 57);
      assert.equal(loaded.prisms, 10);
      assert.equal(loaded.tutorialDone, true);
      assert.ok(loaded.story?.completed.includes("ch0"));
      assert.ok(loaded.story?.completed.includes("ch1"));
      assert.ok(loaded.onboarding?.tipsMigrated);
      assert.equal(loaded.handForge?.maxCharges, HAND_FORGE_BASE_MAX);
    }

    const v160Raw = readFileSync(resolve("tests/fixtures/legacy-v1.6.0-save-code.txt"), "utf8");
    const v160 = decodeSaveInput(v160Raw);
    assert.ok(v160);
    assert.ok(v160.story);
    assert.ok(v160.handForge);
    assert.ok(v160.incidents);
  });
});

describe("v1.8.0 All 12 Chapter Unlocks & Persistence", () => {
  it("all 12 chapters (0–11) unlock on their exact progress gates and Chapter 11 unlocks Chronicle theme", () => {
    assert.equal(CHAPTERS.length, 12);
    let s = createGame(321);
    normalizeStoryAndOnboarding(s);
    assert.equal(CHAPTER_BY_ID["ch0"]!.isUnlocked(s), true);
    assert.equal(CHAPTER_BY_ID["ch2"]!.isUnlocked(s), false);
    assert.equal(CHAPTER_BY_ID["ch11"]!.isUnlocked(s), false);

    // Rebirth 1 -> Ch 2
    s.rebirth = 1;
    assert.equal(CHAPTER_BY_ID["ch2"]!.isUnlocked(s), true);

    // Rebirth 2 -> Ch 3
    s.rebirth = 2;
    assert.equal(CHAPTER_BY_ID["ch3"]!.isUnlocked(s), true);

    // Prism tier 1 -> Ch 4
    s.prismTier = 1;
    assert.equal(CHAPTER_BY_ID["ch4"]!.isUnlocked(s), true);

    // Rebirth 4 -> Ch 5
    s.rebirth = 4;
    assert.equal(CHAPTER_BY_ID["ch5"]!.isUnlocked(s), true);

    // Corrupted seen -> Ch 6
    s.eventData!.corruption!.seen = ["KORV-10"];
    assert.equal(CHAPTER_BY_ID["ch6"]!.isUnlocked(s), true);

    // Expedition completed -> Ch 7
    s.eventData!.expedition!.completed = 1;
    assert.equal(CHAPTER_BY_ID["ch7"]!.isUnlocked(s), true);

    // Arena boss 1 -> Ch 8
    s.eventData!.arena = {
      weekIndex: 1,
      clearedBossIds: ["boss_1"],
      claimedBossIds: ["boss_1"],
      attempts: 4,
      regenLeft: 0,
      activeBattle: null,
      totalWins: 1,
      highestBossCleared: 1,
    };
    assert.equal(CHAPTER_BY_ID["ch8"]!.isUnlocked(s), true);

    // Core Reforging -> Ch 9
    s.archive = 1;
    assert.equal(CHAPTER_BY_ID["ch9"]!.isUnlocked(s), true);

    // 50% Corruption Index + Arena Boss 4 -> Ch 10
    s.eventData!.corruption!.seen = Array.from({ length: 51 }, (_, i) => `BOT-${i}`);
    s.eventData!.arena!.highestBossCleared = 4;
    assert.equal(CHAPTER_BY_ID["ch10"]!.isUnlocked(s), true);
    assert.equal(CHAPTER_BY_ID["ch11"]!.isUnlocked(s), false);

    // 100% Corruption Index + Arena Boss 5 + all 3 Expedition routes -> Ch 11 + Chronicle theme
    s.eventData!.corruption!.seen = Array.from({ length: 102 }, (_, i) => `BOT-${i}`);
    s.eventData!.arena!.highestBossCleared = 5;
    s.eventData!.expedition!.completedRoutes = ["drift_belt", "nebula_vault", "deep_trench"];
    assert.equal(CHAPTER_BY_ID["ch11"]!.isUnlocked(s), true);

    s = completeChapter(s, "ch11");
    assert.ok(s.unlockedCosmetics?.includes("theme-chronicle"));
  });

  it("story, profile, onboarding, and Hand-Forge persist across Rebirth and Core Reforging", () => {
    let s = createGame(654);
    s = setPlayerProfile(s, { name: "Maren", portrait: PLAYER_PORTRAITS[2]!.id, configured: true });
    s = completeChapter(s, "ch0");
    s = completeChapter(s, "ch1");
    s.tutorialDone = true;
    s.rebirth = 9;
    s.credits = 1e15;
    s.rebirthNeed = [];
    s.handForge!.maxCharges = 4;
    s.handForge!.charges = 2;

    const afterRebirth = reforge(s);
    assert.equal(afterRebirth.profile?.name, "Maren");
    assert.ok(afterRebirth.story?.completed.includes("ch1"));
    assert.equal(afterRebirth.handForge?.maxCharges, 4);
    assert.equal(afterRebirth.handForge?.charges, 2);

    afterRebirth.credits = 1e15;
    const afterCore = coreReforging(afterRebirth);
    assert.equal(afterCore.profile?.name, "Maren");
    assert.ok(afterCore.story?.completed.includes("ch1"));
    assert.equal(afterCore.handForge?.maxCharges, 4);
    assert.equal(afterCore.handForge?.charges, 2);
  });
});

