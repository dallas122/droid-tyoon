export type TypeId = "battle" | "astro" | "building";
export type Variant = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary" | "iconic";
export type VariantBoostTarget = 2 | 3 | 4 | 5 | 6 | 7 | "prism";
export type VariantBoostEvent = {
  target: VariantBoostTarget;
  left: number;
  duration: number;
  source?: "auto" | "shop";
};
export type CosmeticSlot = "theme" | "belt" | "frame" | "tap";
export type CosmeticRarity = "starter" | "rare" | "epic" | "legendary";
export type EquippedCosmetics = {
  theme: string;
  belt: string;
  frame: string;
  tap: string;
};

export type Droid = {
  id: string;
  name: string;
  type: TypeId;
  variant: Variant;
  rarity: Rarity;
  condition: number;
  duty: "floor" | "job" | "down";
  jobId: string | null;
  iconic?: boolean;
  boost?: string;
  mutated?: boolean;
  prismInactive?: boolean;
  /** v1.5.2: number of Prism rerolls on this droid. Each reroll adds PRISM_REROLL_STEP (2) Prisms to the next cost. */
  prismRerolls?: number;
  /** v1.4.0 Expedition-only mutation ("relic" = +35% base income). Distinct from Shiny & Corrupted. */
  expeditionMutation?: "relic";
};

export type ShopOffer = {
  id: string;
  type: TypeId;
  variant: Variant;
  rarity: Rarity;
  price: number;
  name?: string;
  iconic?: boolean;
  boost?: string;
  seq?: number;
  prismInactive?: boolean;
  prismRerolls?: number;
};

export type StoredDroid = ShopOffer & { boughtAt: number };

export type GameState = {
  version: number;
  company: string;
  seed: number;
  rng: number;
  serial: number;
  seenIntro: boolean;
  lastSeenVersion?: string;
  tutorialDone?: boolean;
  credits: number;
  shards: number;
  chips: number;
  prisms?: number;
  archive: number;
  lastRebirthAt?: number;
  rebirth: number;
  tick: number;
  speed: 0 | 1 | 3;
  sound: boolean;
  droids: Droid[];
  storage: StoredDroid[];
  shop: { offers: ShopOffer[]; nextRefresh: number; iconic?: ShopOffer | null; iconicUntil?: number; dropped?: number };
  builds: { type: TypeId; variant: Variant; rarity: Rarity; name: string; left: number; total: number; section: "battle" | "astro" | "building"; iconic?: boolean; boost?: string; prismInactive?: boolean; prismRerolls?: number }[];
  fusionBuilds: { type: TypeId; variant: Variant; rarity: Rarity; name: string; left: number; total: number; iconic?: boolean; boost?: string; prismInactive?: boolean; prismRerolls?: number }[];
  rebirthNeed: { name: string; variant: number }[];
  upgrades: { tap: number; money: number; shop: number; slots: number; fusionSlots: number };
  unlockedRecipes?: string[];
  tapLevel: number;
  critLevel?: number;
  critMultLevel?: number;
  multiTap?: boolean;
  autoTapUntil?: number;
  autoTapReady?: number;
  autoAcc?: number;
  seen: Record<string, number[]>; // type+name -> variants seen
  daily: { day: string; done: boolean; streak: number; cycle: number; nextAt: number; calendarDay?: number; lastClaimDay?: string };
  jobs: { id: string; title: string; left: number; pay: number; assigned: string[]; shardChance?: number; failChance?: number }[];
  goals: { id: string; text: string; met: boolean }[];
  combo: number;
  comboTimer: number;
  stats?: GameStats;
  quests?: { day: string; easy: DailyQuest; medium: DailyQuest; hard: DailyQuest; bonusPaid?: boolean };
  achievements?: string[];
  claimedAchievements?: string[];
  companion?: string | null;
  /** v1.6.0: second companion slot purchased in the Shard Shop (permanent, kept across Rebirth & Super Rebirth). */
  companionSlot2?: boolean;
  /** v1.6.0: droid id in the second companion slot. */
  companion2?: string | null;
  /** v1.6.0: Fusion Insurance charges owned. */
  fusionInsurance?: number;
  /** v1.6.0: Rebirth Droid Skip bought for the current rebirth (consumed on rebirth). */
  rebirthSkip?: boolean;
  /** v1.6.0: index into rebirthNeed that the skip waives, or null to auto-cover the first missing requirement. */
  rebirthSkipIndex?: number | null;
  buildQueue?: string[];
  missionQueue?: string[];
  ownedIconics?: string[];
  upgradeRoll?: { name: string; success: boolean; at: number; id?: string } | null;
  prismRoll?: { id: string; name: string; variant: Variant; at: number; previousVariant?: Variant; reroll?: boolean; cost?: number } | null;
  milestones: string[];
  event: { kind: "credits" | "shop" | "build" | "shards" | "chips"; left: number; multiplier: number } | null;
  challenge: { text: string; progress: number; goal: number; done: boolean };
  comeBack: number;
  offlineEarned: number;
  offlineBuilt?: number;
  offlineSummary?: OfflineSummary | null;
  offlineEfficiencyLevel?: number;
  lastWall: number;
  lesson: number;
  maxDroids: number;
  offlineCap: number;
  notifiedRebirth: boolean;
  rebirthPing?: string;
  /** Recently bought shop offer ids, so a repeated click cannot buy the same offer twice. */
  boughtOffers?: string[];
  notifiedIconic: boolean;
  feedback: { text: string; amount: number; at: number; crit?: boolean }[];
  eventCooldown: number;
  gachaPity?: number;
  /** Consecutive failed droid upgrade spins. At 10 the next spin is guaranteed. */
  upgradePity?: number;
  /** Failed upgrade spins per droid id (v1.0.64). Missing entries inherit the old shared upgradePity. */
  upgradePityById?: Record<string, number>;
  /** Recent mission results shown to the player. */
  missionNotices?: MissionNotice[];
  missionNoticeSeq?: number;
  /** Active missions (minigames). */
  minigames?: MiniGame[];
  /** Taps counted toward shard/chip events. */
  eventTaps?: number;
  /** Whether rebirth-droid shop alerts are enabled. */
  rebirthAlerts?: boolean;
  /** Counter used when minting wire voucher ids. */
  vouchersMinted?: number;
  /** v1.0.65 Tap Overdrive progress (0..99 manual taps) and remaining active seconds (0..15). */
  overdriveTaps?: number;
  overdriveLeft?: number;
  /** v1.0.68 Unlockable Prism variant tier: 0 = inactive, 1 = Solar Prism (v8), 2 = Nova Prism (v9), 3 = Radiant Prism (v10). */
  prismTier?: 0 | 1 | 2 | 3;
  /** v1.0.70 Per-variant belt boost event (non-default variants 2..7 or Inactive Prism) and 30–60 min schedule timer. */
  variantBoost?: VariantBoostEvent | null;
  variantBoostCooldown?: number;
  /** v1.0.72 Selectable themes & unlockable cosmetics (persisted across Rebirth & Super Rebirth). */
  unlockedCosmetics?: string[];
  equippedCosmetics?: EquippedCosmetics;
  lastCosmeticPull?: { id: string; at: number } | null;
  /** v1.2.0 Weekly goals and deterministic Weekly Events + Event Track. */
  weeklyGoals?: WeeklyGoalsState;
  weeklyEvent?: WeeklyEventState;
  /** v1.3.0+ Per-event persistent state slices (Corruption, and future Expedition / Arena). */
  eventData?: EventSlicesState;
};

export type MissionNotice = {
  id: string;
  success: boolean;
  text: string;
  at: number;
  /** Droid the mission was assigned to, so the banner can open its info card. Missing on older notices. */
  droidId?: string;
};

/** Lifetime gameplay stats. Everything past the original six fields is optional so older saves load cleanly. */
export type GameStats = {
  lifetimeCredits: number;
  periodIncome: number;
  superIncome: number[];
  rebirths: number;
  fusions: number;
  missions: number;
  creditsSpent?: number;
  peakIncomePerSec?: number;
  totalShardsEarned?: number;
  totalChipsEarned?: number;
  totalPrismsEarned?: number;
  totalTaps?: number;
  critTaps?: number;
  playTimeSec?: number;
  droidsBought?: number;
  droidsBuilt?: number;
  droidsSold?: number;
  droidsScrapped?: number;
  pulls?: number;
  highestVariant?: number;
  missionsWon?: number;
  missionsFailed?: number;
  upgradesAttempted?: number;
  upgradesWon?: number;
  upgradesFailed?: number;
};

export type QuestKind =
  | "tap"
  | "buy"
  | "build"
  | "build_buy"
  | "upgrade"
  | "pull"
  | "mission"
  | "mission_win"
  | "fuse"
  | "prism";

export type DailyQuest = {
  id: string;
  text: string;
  progress: number;
  goal: number;
  done: boolean;
  reward: string;
  kind?: QuestKind;
  rewardKind?: "credits" | "shards" | "prisms";
  rewardAmount?: number;
};

export type OfflineSummary = {
  awaySec: number;
  cappedSec: number;
  credits: number;
  built: number;
  missionsWon: number;
  missionsFailed: number;
  missionResults: { text: string; success: boolean }[];
  surgesMissed: number;
  eventName?: string | null;
  eventActiveSec?: number;
};

export type WeeklyGoalKind = "build" | "mission" | "upgrade" | "fuse" | "pull";

export type WeeklyGoal = {
  id: string;
  kind: WeeklyGoalKind;
  text: string;
  progress: number;
  goal: number;
  claimed: boolean;
  rewardKind: "shards" | "prisms";
  rewardAmount: number;
  rewardText: string;
};

export type WeeklyGoalsState = {
  weekIndex: number;
  goals: WeeklyGoal[];
};

export type WeeklyEventId = "corruption" | "expedition" | "arena";

export type CorruptionEventState = {
  /** Canonical droid names obtained in Corrupted (v11) form. Persists across weeks & rebirths. */
  seen: string[];
  /** Canonical droid names whose per-entry Corruption Index shard reward has been claimed. */
  claimedEntries: string[];
  /** Claimed Corruption Index milestone IDs (e.g. "c_5", "c_10", "c_25", "c_50", "c_all"). */
  claimedMilestones: string[];
  /** Lifetime Corruption Pulls performed. */
  pulls: number;
  /** v1.5.1 Corruption Index completion tiers claimed (ci_25/ci_50/ci_75/ci_100). Never resets. */
  claimedIndexTiers?: string[];
  /** v1.5.1 one-time migration of the old points-based Corruption track has run. */
  indexTiersMigrated?: boolean;
  /** v1.5.1 old points-track tiers earned but unclaimed during a Corruption week that was still in progress at migration. */
  legacyTrackPending?: string[];
};

/** Shared per-event persistent state container so Expedition (v1.4.0) and Arena (v1.5.0) slot in cleanly. */
export type ExpeditionRouteId = "outer_rim" | "nebula_vault" | "deep_trench";

export type ActiveExpedition = {
  id: string;
  routeId: ExpeditionRouteId;
  droidIds: string[];
  left: number;
  total: number;
  startedAt: number;
  startedWeekIndex: number;
  boostsUsed: number;
  boostCooldownLeft: number;
  claimed?: boolean;
};

export type ExpeditionResult = {
  routeId: ExpeditionRouteId;
  shards: number;
  prisms: number;
  mutatedDroidName?: string | null;
  droppedDroidName?: string | null;
  salvageShards?: number;
  at: number;
};

export type ExpeditionEventState = {
  active: ActiveExpedition | null;
  completed: number;
  /** Canonical names of expedition-only droids discovered. Persists across weeks & rebirths. */
  discoveredDroids: string[];
  /** Lifetime Relic mutations awarded. */
  mutationsEarned: number;
  lastResult?: ExpeditionResult | null;
};

export type ArenaAction = "attack" | "guard" | "special";

export type ArenaBossDef = {
  id: string;
  tier: number;
  name: string;
  title: string;
  signatureName: string;
  accentColor: string;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  rewardShards: number;
  rewardPrisms: number;
  rewardPoints: number;
};

export type ArenaUnit = {
  id: string;
  name: string;
  rarity: Rarity;
  variant: Variant;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
  guarding: boolean;
  specialCd: number;
  mutated?: boolean;
  relic?: boolean;
  corrupted?: boolean;
};

export type ArenaBattleState = {
  bossId: string;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossAtk: number;
  bossDef: number;
  bossSpd: number;
  bossStaggered: boolean;
  bossTurnCount: number;
  squad: ArenaUnit[];
  activeSquadIndex: number;
  round: number;
  rngState: number;
  status: "ongoing" | "win" | "loss";
  rewardClaimed: boolean;
  log: string[];
};

export type ArenaEventState = {
  /** Week index this ladder progress belongs to; resets on new Arena week. */
  weekIndex: number;
  clearedBossIds: string[];
  claimedBossIds: string[];
  attempts: number;
  regenLeft: number;
  activeBattle: ArenaBattleState | null;
  totalWins: number;
  highestBossCleared: number;
};

export type EventSlicesState = {
  corruption?: CorruptionEventState;
  expedition?: ExpeditionEventState;
  arena?: ArenaEventState;
};

export type PendingEventClaim = {
  weekIndex: number;
  /** String so legacy v1.2.0 pending claims still hydrate & pay out cleanly. */
  eventId: WeeklyEventId | string;
  eventName: string;
  cosmeticId: string | null;
  tierIds: string[];
};

export type WeeklyEventState = {
  weekIndex: number;
  points: number;
  tapProgress?: number;
  claimedTiers: string[];
  pendingClaim?: PendingEventClaim | null;
  /** v1.5.3: true once the Sun–Tue window for weekIndex has ended and its track was settled. */
  windowClosed?: boolean;
  /** v1.5.3: set once the Monday-UTC week index was converted to the local-Sunday event week index. */
  schedule?: "sun-tue-local";
};

export type MiniGame = {
  id: string;
  role: TypeId;
  title: string;
  left: number;
  total: number;
  assigned: string[];
  reward: number;
  fee?: number;
  fail?: number;
};
