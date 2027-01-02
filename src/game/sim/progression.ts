import { addWeeklyEventPoints } from "./events";
import type {
  DailyQuest,
  GameState,
  QuestKind,
  WeeklyGoal,
  WeeklyGoalKind,
} from "../types";
import { EVENT_POINT_VALUES, getWeekIndex } from "../weeklyEvents";
import { bumpStat, ensureMeta, fmtCredits } from "./helpers";
import { lineRates } from "./economy";

export function trackCredits(s: GameState, amount: number) {
  ensureMeta(s);
  if (amount <= 0) return;
  s.stats!.lifetimeCredits += amount;
  s.stats!.periodIncome += amount;
  checkAchievements(s);
}

export function checkAchievements(s: GameState) {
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

export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function formatQuestReward(kind: "credits" | "shards" | "prisms", amount: number): string {
  if (kind === "credits") return `${fmtCredits(amount)} credits`;
  if (kind === "prisms") return `${amount} prism${amount === 1 ? "" : "s"}`;
  return `${amount} shard${amount === 1 ? "" : "s"}`;
}

export function buildQuestFromDef(def: DailyQuestPoolDef, slot: "easy" | "medium" | "hard", incomePerSec: number, goalOverride?: number): DailyQuest {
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

export function inferLegacyQuestKind(slot: "easy" | "medium" | "hard", q?: DailyQuest): QuestKind {
  if (q?.kind) return q.kind;
  if (slot === "easy") return "tap";
  if (slot === "medium") return "build_buy";
  return "mission";
}

export function cleanQuest(slot: "easy" | "medium" | "hard", q: DailyQuest | undefined, incomePerSec: number): DailyQuest {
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

export function isFreshStarterSave(s: GameState): boolean {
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

export function payQuest(s: GameState, q: DailyQuest) {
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

export function maybePayAll3QuestBonus(s: GameState) {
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
export function settleQuests(s: GameState, now = new Date()) {
  rollQuests(s, now);
  const q = s.quests!;
  for (const entry of [q.easy, q.medium, q.hard]) {
    if (entry && !entry.done && entry.progress >= entry.goal) payQuest(s, entry);
  }
  maybePayAll3QuestBonus(s);
}

export function questMatchesAction(questKind: QuestKind, action: QuestKind): boolean {
  if (questKind === action) return true;
  if (questKind === "build_buy" && (action === "build" || action === "buy")) return true;
  return false;
}

export function bumpQuest(s: GameState, action: QuestKind, n = 1, now = new Date()) {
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
export function noteMissionFinished(s: GameState, won = true) {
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

export function freshWeeklyGoals(weekIndex: number): WeeklyGoal[] {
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

export function bumpWeeklyGoal(s: GameState, kind: WeeklyGoalKind, n = 1, nowMs = Date.now()) {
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
