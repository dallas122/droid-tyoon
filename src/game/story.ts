import type { GameState, OnboardingState, PlayerProfile, StoryState } from "./types";
const CORRUPTION_INDEX_TOTAL = 102;

export type SpeakerId =
  | "hesta"
  | "pip"
  | "apprentice"
  | "cassia"
  | "hollow"
  | "aurelia"
  | "orrin"
  | "kivo";

export type PlayerPortraitDef = {
  id: string;
  label: string;
  bg: string;
  accent: string;
  secondary: string;
  visor: "goggles" | "visor" | "spark" | "crown" | "star" | "prism";
};

export const PLAYER_PORTRAITS: PlayerPortraitDef[] = [
  { id: "apprentice-spark", label: "Spark", bg: "#1c2541", accent: "#ffc857", secondary: "#7ee0ff", visor: "spark" },
  { id: "apprentice-goggles", label: "Tinker", bg: "#271d18", accent: "#f59e0b", secondary: "#fdba74", visor: "goggles" },
  { id: "apprentice-visor", label: "Navigator", bg: "#0e2433", accent: "#38bdf8", secondary: "#a5f3fc", visor: "visor" },
  { id: "apprentice-forge", label: "Smith", bg: "#28141c", accent: "#fb7185", secondary: "#fde68a", visor: "crown" },
  { id: "apprentice-star", label: "Surveyor", bg: "#11241d", accent: "#34d399", secondary: "#a7f3d0", visor: "star" },
  { id: "apprentice-prism", label: "Prism", bg: "#1e1233", accent: "#c084fc", secondary: "#67e8f9", visor: "prism" },
];

export const DEFAULT_PLAYER_NAME = "Apprentice";
export const DEFAULT_PLAYER_PORTRAIT = PLAYER_PORTRAITS[0].id;

export const SPEAKER_META: Record<SpeakerId, { name: string; title: string; color: string; bg: string }> = {
  hesta: { name: "Foreman Hesta Vann", title: "Forge Foreman", color: "#ffc857", bg: "#261d14" },
  pip: { name: "Pip-3", title: "Helper Builder Bot", color: "#7ee0ff", bg: "#122636" },
  apprentice: { name: "Apprentice", title: "Forge Apprentice", color: "#fde68a", bg: "#1c2541" },
  cassia: { name: "Director Cassia Veyl", title: "Veyl Industries", color: "#fb7185", bg: "#2a121b" },
  hollow: { name: "The Hollow", title: "Voice in the Crack", color: "#c084fc", bg: "#180b26" },
  aurelia: { name: "AURELIA-9", title: "Navigator Iconic", color: "#67e8f9", bg: "#102430" },
  orrin: { name: "ORRIN-STAR", title: "Expedition Lead", color: "#34d399", bg: "#0d241c" },
  kivo: { name: "KIVO-ORBIT", title: "Arena Coach", color: "#f59e0b", bg: "#281a0d" },
};

export type StoryChoice = {
  label: string;
  reply: { speaker: SpeakerId; text: string };
};

export type StoryLine = {
  speaker: SpeakerId;
  text: string;
  choices?: [StoryChoice, StoryChoice];
};

export type ChapterDef = {
  id: string;
  number: number;
  title: string;
  arc: "Act I · Awakening" | "Act II · Fractures" | "Act III · The Heartcore";
  unlockSummary: string;
  tieIn: string;
  reward: {
    shards: number;
    prisms?: number;
    themeId?: string;
    handForgeCharges?: number;
  };
  isUnlocked: (s: GameState) => boolean;
  lines: StoryLine[];
};

export type ChronicleFragmentDef = {
  id: string;
  title: string;
  speaker: SpeakerId;
  text: string;
  sideSceneId: string;
};

export type SideSceneDef = {
  id: string;
  title: string;
  requiredFragments: string[];
  rewardShards: number;
  lines: StoryLine[];
};

export type FirstTimeTipDef = {
  id: string;
  title: string;
  speaker: SpeakerId;
  body: string;
};

export function sanitizePlayerName(raw: string | null | undefined): string {
  const cleaned = String(raw ?? "")
    .replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, 20);
  return cleaned || DEFAULT_PLAYER_NAME;
}

export function formatStoryText(text: string, playerName?: string): string {
  const name = sanitizePlayerName(playerName);
  return text.replace(/\{name\}/g, name);
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: "ch0",
    number: 0,
    title: "The Keys to the Forge",
    arc: "Act I · Awakening",
    unlockSummary: "New game",
    tieIn: "Starts the Story Tutorial & sets your Apprentice identity",
    reward: { shards: 3 },
    isUnlocked: () => true,
    lines: [
      { speaker: "hesta", text: "Careful on that step, {name}. Third board's been loose since Tavren left." },
      { speaker: "pip", text: "New apprentice! New apprentice! {name}, is it true you can build?" },
      { speaker: "hesta", text: "Easy, Pip-3. This is Tavren Forge. Quiet now, but once its Heartcore lit the whole valley." },
      {
        speaker: "hesta",
        text: "Here. The keys—and Tavren's bench. They built the first spark-born bot right here by hand.",
        choices: [
          {
            label: "Why did Tavren leave?",
            reply: { speaker: "hesta", text: "Long story, {name}. Something cracked in the Heartcore. First, let's get the lights back on." },
          },
          {
            label: "I'm ready to build.",
            reply: { speaker: "pip", text: "Yes! Fire up the conveyor! I'll sweep the sparks!" },
          },
        ],
      },
      { speaker: "hesta", text: "Let's start with your first shift. Check the shop belt and bring three bots onto the floor." },
    ],
  },
  {
    id: "ch1",
    number: 1,
    title: "First Shift",
    arc: "Act I · Awakening",
    unlockSummary: "Complete Chapter 0",
    tieIn: "Completes the 5-step story tutorial",
    reward: { shards: 4 },
    isUnlocked: (s) => (s.story?.completed?.includes("ch0") ?? false) || s.tutorialDone !== false,
    lines: [
      { speaker: "pip", text: "The floor is humming again! Hear that, {name}? The Forge remembers!" },
      { speaker: "hesta", text: "Not bad at all, {name}. Bought, built, sent on a job, fused, and relit the first ring." },
      { speaker: "hesta", text: "Every Rebirth relights another ring around the Heartcore. The metal warms up a little more each time." },
      { speaker: "pip", text: "Does that mean the weird rattling under the floor is going to stop?" },
      { speaker: "hesta", text: "Hah. Probably the opposite. Keep your wrench close, {name}—the Forge is waking up." },
    ],
  },
  {
    id: "ch2",
    number: 2,
    title: "The Floor Talks Back",
    arc: "Act I · Awakening",
    unlockSummary: "Reach Rebirth 1",
    tieIn: "Unlocks Floor Incidents",
    reward: { shards: 4 },
    isUnlocked: (s) => (s.rebirth ?? 0) >= 1 || (s.stats?.rebirths ?? 0) >= 1,
    lines: [
      { speaker: "pip", text: "Uh—{name}! A crate wedged sideways on the belt and it's spitting sparks!" },
      { speaker: "hesta", text: "There it is. A lively factory never sits still. Belts jam, pipes drip, and stray bots wander in." },
      { speaker: "hesta", text: "When an incident pops up on the floor, tap it and pitch in. Quick hands earn bonus credits and rare drops." },
      { speaker: "pip", text: "What if {name} is busy or away?" },
      { speaker: "hesta", text: "Nothing breaks while you're offline. Even if you miss one here, it's just a brief hiccup. You've got this." },
    ],
  },
  {
    id: "ch3",
    number: 3,
    title: "The Old Way",
    arc: "Act I · Awakening",
    unlockSummary: "Reach Rebirth 2 or build 10 bots",
    tieIn: "Unlocks Hand-Forging (+3 charges)",
    reward: { shards: 5, handForgeCharges: 3 },
    isUnlocked: (s) =>
      (s.rebirth ?? 0) >= 2 ||
      (s.stats?.rebirths ?? 0) >= 2 ||
      (s.stats?.botsBuilt ?? 0) >= 10 ||
      (s.bots?.length ?? 0) >= 10,
    lines: [
      { speaker: "hesta", text: "Step over to the iron bench, {name}. Auto-arms are fine for routine frames, but Tavren taught a finer craft." },
      { speaker: "hesta", text: "When you start a build from Storage, spend a Hand-Forge charge to seat the parts yourself." },
      { speaker: "pip", text: "Hit the bright ring on the beat! Fine bots earn +5% forever, and Masterworks earn +10%!" },
      { speaker: "hesta", text: "They even catch more Heartcore light—better Shiny odds. Charges refill one every thirty minutes, up to three." },
      { speaker: "hesta", text: "Here are three fresh charges on the house. Save them for the frames that matter, {name}." },
    ],
  },
  {
    id: "ch4",
    number: 4,
    title: "Scattered Light",
    arc: "Act I · Awakening",
    unlockSummary: "Unlock Prism Tier 1 or obtain an Inactive Prism / Prism",
    tieIn: "Prisms & Heartcore lore",
    reward: { shards: 5, prisms: 1 },
    isUnlocked: (s) =>
      (s.prismTier ?? 0) >= 1 ||
      (s.prisms ?? 0) > 0 ||
      (s.stats?.totalPrismsEarned ?? 0) > 0 ||
      (s.bots ?? []).some((b) => b.prismInactive || b.variant === 8 || b.variant === 9 || b.variant === 10) ||
      (s.storage ?? []).some((b) => b.prismInactive || b.variant === 8 || b.variant === 9 || b.variant === 10),
    lines: [
      { speaker: "aurelia", text: "Diagnostics clear… Greetings, {name}. I am AURELIA-9. I have not heard the Forge sing since Tavren's departure." },
      { speaker: "pip", text: "Whoa! An Iconic woke up on her own! Tell us about the glowing shards!" },
      { speaker: "aurelia", text: "Prisms are splinters of the Heartcore's original light. Inactive Prisms are shards that went cold in the dust." },
      { speaker: "aurelia", text: "Awaken them into Solar, Nova, or Radiant light. Each one restores a fraction of what Tavren lost." },
      { speaker: "hesta", text: "And if the light broke free… that means something else moved into the crack it left behind." },
    ],
  },
  {
    id: "ch5",
    number: 5,
    title: "The Rival's Offer",
    arc: "Act II · Fractures",
    unlockSummary: "Reach Rebirth 4",
    tieIn: "Rival arc with Director Cassia Veyl begins",
    reward: { shards: 5, prisms: 1 },
    isUnlocked: (s) => (s.rebirth ?? 0) >= 4 || (s.stats?.rebirths ?? 0) >= 4,
    lines: [
      { speaker: "cassia", text: "So you are {name}. Director Cassia Veyl, Veyl Industries. Impressive output for a museum piece." },
      { speaker: "hesta", text: "You're trespassing, Cassia. Tavren told your board no twenty years ago." },
      {
        speaker: "cassia",
        text: "Tavren vanished and left a ticking fracture in your basement. Sell me the Heartcore. My assembly lines will stabilize it—and scale it.",
        choices: [
          {
            label: "The Forge isn't for sale.",
            reply: { speaker: "cassia", text: "Stubborn, just like Hesta. Very well. Let's see how your little bots hold up when the fracture widens." },
          },
          {
            label: "What do you know about the crack?",
            reply: { speaker: "cassia", text: "More than your foreman admits. My Arena scouts have already measured what's waking beneath your floor." },
          },
        ],
      },
      { speaker: "pip", text: "I don't like her boots. They didn't even get dusty." },
      { speaker: "hesta", text: "She's not wrong about one thing, {name}. The fracture is getting louder. Stay sharp." },
    ],
  },
  {
    id: "ch6",
    number: 6,
    title: "Whispers in the Alloy",
    arc: "Act II · Fractures",
    unlockSummary: "See your first Corrupted bot or 5 Corruption Index entries",
    tieIn: "Unlocks the Void Echo story incident & Corruption lore",
    reward: { shards: 6, prisms: 1 },
    isUnlocked: (s) =>
      (s.eventData?.corruption?.seen?.length ?? 0) >= 1 ||
      (s.bots ?? []).some((b) => b.variant === 11) ||
      (s.storage ?? []).some((b) => b.variant === 11),
    lines: [
      { speaker: "pip", text: "{name}… did you hear that? The conveyor just whispered my serial number." },
      { speaker: "hollow", text: "…forged… in… silence… the crack… remembers…" },
      { speaker: "aurelia", text: "Seal the vents. That signal is the Hollow—the shadow that pooled inside the Heartcore's fracture." },
      { speaker: "hesta", text: "During Corruption weeks the crack widens and twists frames into Corrupted steel. Don't panic, {name}—log every one in the Corruption Index." },
      { speaker: "hollow", text: "…{name}… your hands… strike like Tavren's… listen when the violet ripples pass…" },
    ],
  },
  {
    id: "ch7",
    number: 7,
    title: "Charts of the Lost",
    arc: "Act II · Fractures",
    unlockSummary: "Complete your first Expedition",
    tieIn: "Expedition & Relic-Touched lore",
    reward: { shards: 6, prisms: 1 },
    isUnlocked: (s) => (s.eventData?.expedition?.completed ?? 0) >= 1,
    lines: [
      { speaker: "orrin", text: "Beacon locked. ORRIN-STAR reporting back, {name}. The Drift Belt is littered with Tavren's old survey relays." },
      { speaker: "hesta", text: "Tavren went out there before they disappeared—searching the Sunken Relay Vault and the Deep Void Trench." },
      { speaker: "orrin", text: "Our squads brought back Relic-Touched alloys and lost frames like ATLAS-7. Every relay log repeats the same warning." },
      { speaker: "pip", text: "What warning? Tell me it's not 'don't touch the glowing crystal'." },
      { speaker: "orrin", text: "Worse. Tavren didn't crack the Heartcore by accident. They split it to keep something inside from starving—or waking." },
    ],
  },
  {
    id: "ch8",
    number: 8,
    title: "The Colosseum Below",
    arc: "Act II · Fractures",
    unlockSummary: "Clear your first Arena boss",
    tieIn: "Arena & Vanguard lore",
    reward: { shards: 6, prisms: 1 },
    isUnlocked: (s) =>
      (s.eventData?.arena?.highestBossCleared ?? 0) >= 1 ||
      (s.eventData?.arena?.clearedBossIds?.length ?? 0) >= 1,
    lines: [
      { speaker: "kivo", text: "Clean strike, {name}! KIVO-ORBIT here. You've found the sub-floor Colosseum." },
      { speaker: "kivo", text: "Tavren built this pit to temper Vanguards against Hollow-touched warframes before they could reach the surface." },
      { speaker: "cassia", text: "And my telemetry confirms the deepest champion—APEX-TITAN OMEGA—is no longer dormant." },
      { speaker: "hesta", text: "Keep your squads sharp, {name}. Whatever's down there is testing our walls, and Cassia is watching every bout." },
    ],
  },
  {
    id: "ch9",
    number: 9,
    title: "Reforging the Core",
    arc: "Act III · The Heartcore",
    unlockSummary: "Complete your first Core Reforging",
    tieIn: "Core Reforging & Tavren's last log",
    reward: { shards: 7, prisms: 2 },
    isUnlocked: (s) => (s.archive ?? 0) >= 1,
    lines: [
      { speaker: "aurelia", text: "Core temperature stabilizing… {name}, reforging the Heartcore uncovered an encrypted log etched directly into the crystal." },
      { speaker: "hesta", text: "That's Tavren's handwriting. 'To whoever holds my keys: the Hollow is not a monster. It is the grief of every discarded machine, trapped in the dark.'" },
      { speaker: "hollow", text: "…left… unbuilt… unremembered… we only wanted… the warmth of the bench…" },
      { speaker: "pip", text: "Wait… it's lonely? Even when it's terrifying?" },
      { speaker: "hesta", text: "Careful, Pip. Grief with teeth still bites. And Cassia won't care what it feels—only how much power it outputs." },
    ],
  },
  {
    id: "ch10",
    number: 10,
    title: "Veyl's Gambit",
    arc: "Act III · The Heartcore",
    unlockSummary: "Reach 50% Corruption Index and clear Arena Boss 4",
    tieIn: "Midpoint climax",
    reward: { shards: 8, prisms: 2 },
    isUnlocked: (s) =>
      (s.eventData?.corruption?.seen?.length ?? 0) >= Math.ceil(CORRUPTION_INDEX_TOTAL * 0.5) &&
      (s.eventData?.arena?.highestBossCleared ?? 0) >= 4,
    lines: [
      { speaker: "cassia", text: "Override engaged! Step back from the console, {name}. I am extracting the Heartcore before the fracture swallows the valley!" },
      { speaker: "hollow", text: "…cold hands… no spark… YOUR MACHINES ARE OURS NOW…" },
      { speaker: "cassia", text: "Wait—my relays are locked! My own frames are turning—Hesta, shut the conduit!" },
      { speaker: "hesta", text: "Too late for force, Cassia! {name}, the Hollow is surging through her siphon. Only a full Heartcore resonance can calm it!" },
      { speaker: "aurelia", text: "Complete the Corruption Index, clear all five Arena champions, and chart every Expedition route. Then we rekindle the Core together." },
    ],
  },
  {
    id: "ch11",
    number: 11,
    title: "The Heartcore Rekindled",
    arc: "Act III · The Heartcore",
    unlockSummary: "100% Corruption Index, all 5 Arena bosses cleared, and all 3 Expedition routes completed",
    tieIn: "Season 1 finale · Unlocks the Chronicle theme",
    reward: { shards: 10, prisms: 3, themeId: "theme-chronicle" },
    isUnlocked: (s) => {
      const ci = (s.eventData?.corruption?.seen?.length ?? 0) >= CORRUPTION_INDEX_TOTAL;
      const arena = (s.eventData?.arena?.highestBossCleared ?? 0) >= 5;
      const routes = s.eventData?.expedition?.completedRoutes ?? [];
      const allRoutes =
        (routes.includes("drift_belt") && routes.includes("nebula_vault") && routes.includes("deep_trench")) ||
        (s.eventData?.expedition?.completed ?? 0) >= 3 && routes.length === 0;
      return ci && arena && allRoutes;
    },
    lines: [
      { speaker: "aurelia", text: "All three survey beacons aligned. Every Corrupted frame cataloged. The Colosseum stands quiet." },
      { speaker: "hollow", text: "…the fracture… is warm again… you remembered every name, {name}…" },
      { speaker: "hesta", text: "Look at that glow. You didn't shatter the Hollow—you gave it a seat at the bench. Even Tavren couldn't pull that off." },
      { speaker: "cassia", text: "…Fine. I was wrong. Brute extraction would have leveled the valley. Keep your Forge, {name}—and if you ever need Veyl supply lines, call." },
      { speaker: "pip", text: "We did it! The lights are brighter than ever! Can we build ten thousand more bots now?" },
      { speaker: "hesta", text: "One bolt at a time, {name}. The Forge is truly yours now. Take the Chronicle colors—you earned them." },
    ],
  },
];

export const CHAPTER_BY_ID: Record<string, ChapterDef> = Object.fromEntries(
  CHAPTERS.map((c) => [c.id, c])
);

export const CHRONICLE_FRAGMENTS: ChronicleFragmentDef[] = [
  {
    id: "frag_pip_1",
    title: "Scrap Bin Blueprint",
    speaker: "hesta",
    text: "Found a bent chassis tag: 'Unit Pip-3, rejected by Veyl QA for humming too loud.'",
    sideSceneId: "side_pip_origin",
  },
  {
    id: "frag_pip_2",
    title: "Warm Capacitor",
    speaker: "pip",
    text: "Hesta soldered my vocal coil with a brass spoon when the storm knocked out the lights.",
    sideSceneId: "side_pip_origin",
  },
  {
    id: "frag_hesta_1",
    title: "First Timecard",
    speaker: "hesta",
    text: "Forty years ago I walked in looking for wrench work and Tavren handed me a Prism instead.",
    sideSceneId: "side_hesta_day1",
  },
  {
    id: "frag_hesta_2",
    title: "Loose Third Board",
    speaker: "hesta",
    text: "I never nailed down that third step. Reminded me to slow down before touching the Core.",
    sideSceneId: "side_hesta_day1",
  },
  {
    id: "frag_tavren_1",
    title: "Cracked Ledger Page",
    speaker: "aurelia",
    text: "Tavren's margin note: 'A machine built in haste forgets its maker. Build by hand when you can.'",
    sideSceneId: "side_tavren_note",
  },
  {
    id: "frag_tavren_2",
    title: "Echo in the Dust",
    speaker: "hollow",
    text: "…before the crack… there was a song in the steel…",
    sideSceneId: "side_tavren_note",
  },
];

export const SIDE_SCENES: SideSceneDef[] = [
  {
    id: "side_pip_origin",
    title: "Pip-3's First Spark",
    requiredFragments: ["frag_pip_1", "frag_pip_2"],
    rewardShards: 2,
    lines: [
      { speaker: "pip", text: "You found my old scrap tag, {name}! Veyl Industries marked me defective because I kept tapping rhythms on the belt." },
      { speaker: "hesta", text: "Best defect I ever dragged out of a salvage crate. He's kept this place sane for twelve winters." },
      { speaker: "pip", text: "And now I get to help {name} run the whole Forge! Worth every bent rivet!" },
    ],
  },
  {
    id: "side_hesta_day1",
    title: "Hesta's First Day",
    requiredFragments: ["frag_hesta_1", "frag_hesta_2"],
    rewardShards: 2,
    lines: [
      { speaker: "hesta", text: "Forty years back I tripped on that exact third step, {name}. Tavren laughed and said the Forge chooses who stays." },
      { speaker: "aurelia", text: "Tavren remarked that Foreman Vann had steadier hands than any automated arm." },
      { speaker: "hesta", text: "Hmph. Now it's your turn to keep the bench steady, {name}." },
    ],
  },
  {
    id: "side_tavren_note",
    title: "Tavren's Unsent Blueprint",
    requiredFragments: ["frag_tavren_1", "frag_tavren_2"],
    rewardShards: 2,
    lines: [
      { speaker: "aurelia", text: "This blueprint was never finished. Tavren sketched a Core that could hold both light and shadow without cracking." },
      { speaker: "hollow", text: "…a quiet bench… for the forgotten frames… thank you, {name}…" },
      { speaker: "hesta", text: "Maybe Tavren knew someone else would finish what they started." },
    ],
  },
];

export const FIRST_TIME_TIPS: FirstTimeTipDef[] = [
  {
    id: "inactive_prism",
    title: "Inactive Prism",
    speaker: "aurelia",
    body: "An Inactive Prism has lost its light. Buy and build it, then open its card in Bots to awaken it into Solar, Nova, or Radiant form using Prisms.",
  },
  {
    id: "prisms",
    title: "Prisms & Awakening",
    speaker: "aurelia",
    body: "Prisms are splinters of the Heartcore. Earn them from missions, Rebirths, Core Reforging, and the Shard Shop, then awaken or reroll Prism bots.",
  },
  {
    id: "surges",
    title: "Variant Surges",
    speaker: "hesta",
    body: "A Variant Surge boosts odds on the shop belt for 2 minutes! Watch the banner or trigger your own surge in the Shard Shop.",
  },
  {
    id: "cosmetics",
    title: "Themes & Wardrobe",
    speaker: "pip",
    body: "You can customize the Forge with Themes, Belt Skins, Card Frames, and Tap Effects! Pull rare looks in the Shard Shop with no duplicates.",
  },
  {
    id: "mutated",
    title: "Mutated (Shiny) Bots",
    speaker: "hesta",
    body: "A Mutated Shiny bot caught extra Heartcore light and earns 2× base income forever! You can also apply a Mutation Upgrade in the Shard Shop.",
  },
  {
    id: "iconics",
    title: "Iconic Bots",
    speaker: "hesta",
    body: "Iconic bots are one-of-a-kind legends that earn 15% of your combined non-Iconic floor income and bring unique passive perks.",
  },
  {
    id: "core_reforging",
    title: "Core Reforging Ready",
    speaker: "hesta",
    body: "You've reached Rebirth 9! Core Reforging resets deeper than Rebirth, starting at 30 Shards and +15 Prisms, and unlocks massive permanent scaling.",
  },
  {
    id: "weekly_events",
    title: "Weekly Events (Sun–Tue)",
    speaker: "pip",
    body: "Corruption, Expedition, and Arena rotate each week from Sunday 00:00 to Tuesday 23:59 local time. Wednesday–Saturday the Forge runs normally!",
  },
  {
    id: "corruption",
    title: "Corruption Event",
    speaker: "aurelia",
    body: "Corrupted bots (110× multiplier) appear on the belt, builds, and Corruption Pulls. Collect them in the Corruption Index for permanent tier rewards.",
  },
  {
    id: "expedition",
    title: "Expedition Event",
    speaker: "orrin",
    body: "Send squads of 1–3 bots on timed Frontier routes for Shards, Prisms, Expedition-only bots, and the Relic-Touched (+35% income) trait.",
  },
  {
    id: "arena",
    title: "Arena Event",
    speaker: "kivo",
    body: "Field 1–3 Vanguard bots in turn-based boss battles using Attack, Guard, and Special. Clear all 5 bosses for 92 Shards and 7 Prisms each week!",
  },
  {
    id: "incidents",
    title: "Floor Incidents",
    speaker: "hesta",
    body: "Every 15–20 minutes of active play, a live incident can appear on the Work floor. Fix it for bonus credits or drops—nothing happens while offline.",
  },
  {
    id: "hand_forging",
    title: "Hand-Forging",
    speaker: "hesta",
    body: "When starting a build from Storage, pick Auto or Hand-Forge (1 charge). Scoring Fine (+5%) or Masterwork (+10%) locks in permanent quality & higher Shiny odds!",
  },
  {
    id: "chronicle",
    title: "The Tavren Chronicle",
    speaker: "pip",
    body: "You found a Chronicle fragment! Open Index → Chronicle to read chapters, claim story rewards, and unlock bonus side scenes.",
  },
];

export const TIP_BY_ID: Record<string, FirstTimeTipDef> = Object.fromEntries(
  FIRST_TIME_TIPS.map((t) => [t.id, t])
);

export const STORY_TUTORIAL_STEPS = [
  {
    step: 0,
    title: "Buy 3 bots",
    tab: "shop" as const,
    text: "Head to the Shop belt and buy 3 common bots. They'll wait in Storage until we build them.",
  },
  {
    step: 1,
    title: "Build your bots",
    tab: "work" as const,
    workMode: "build" as const,
    text: "Put your bots onto build stations in Work → Build, and tap TAP to help the arms along.",
  },
  {
    step: 2,
    title: "Run a mission",
    tab: "bots" as const,
    text: "Open Bots, pick one on the floor, and send it on a Mission for bonus credits and shards.",
  },
  {
    step: 3,
    title: "Fuse 3 bots",
    tab: "work" as const,
    workMode: "fuse" as const,
    text: "In Work → Fuse, combine 3 matching bots into a stronger frame!",
  },
  {
    step: 4,
    title: "First Rebirth",
    tab: "index" as const,
    text: "Gather the required bots and credits, then trigger your first Rebirth to relight the Forge!",
  },
];

/**
 * Derive the current story tutorial step (0..4) from actual save progress so
 * mid-game saves resume at the right step.
 */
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
