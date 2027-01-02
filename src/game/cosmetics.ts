import type { CosmeticRarity, CosmeticSlot, EquippedCosmetics } from "./types";

export type CosmeticDef = {
  id: string;
  name: string;
  slot: CosmeticSlot;
  rarity: CosmeticRarity;
  description: string;
  swatches: [string, string, string];
  exclusive?: "weekly_event" | "story";
  /** Retired from active rotation (still owned & equippable for players who unlocked it). */
  retired?: boolean;
};

export const COSMETIC_SLOTS: { id: CosmeticSlot; label: string }[] = [
  { id: "theme", label: "Themes" },
  { id: "belt", label: "Belt Skins" },
  { id: "frame", label: "Card Frames" },
  { id: "tap", label: "Tap Effects" },
];

export const COSMETICS: CosmeticDef[] = [
  // Themes — Starter (unlocked by default)
  {
    id: "workshop",
    name: "Workshop",
    slot: "theme",
    rarity: "starter",
    description: "Classic deep slate workshop with brass & steel accents.",
    swatches: ["#0c1020", "#ffc857", "#7ee0ff"],
  },
  {
    id: "midnight",
    name: "Midnight Forge",
    slot: "theme",
    rarity: "starter",
    description: "Deep navy-indigo foundry with crisp ice-cyan highlights.",
    swatches: ["#070d1f", "#38bdf8", "#a5f3fc"],
  },
  {
    id: "amber-bay",
    name: "Amber Foundry",
    slot: "theme",
    rarity: "starter",
    description: "Warm charcoal bays with industrial copper & amber glow.",
    swatches: ["#18120e", "#f59e0b", "#fdba74"],
  },
  // Themes — Pullable
  {
    id: "neon-grid",
    name: "Cyber Neon",
    slot: "theme",
    rarity: "rare",
    description: "Deep midnight purple laced with electric magenta & cyan.",
    swatches: ["#120926", "#f472b6", "#22d3ee"],
  },
  {
    id: "crimson-ops",
    name: "Crimson Ops",
    slot: "theme",
    rarity: "rare",
    description: "Obsidian charcoal command deck with tactical crimson & gold.",
    swatches: ["#160b0f", "#f43f5e", "#fbbf24"],
  },
  {
    id: "emerald-core",
    name: "Bio-Core",
    slot: "theme",
    rarity: "rare",
    description: "Dark pine reactor slate with luminous emerald tech lines.",
    swatches: ["#081612", "#34d399", "#6ee7b7"],
  },
  {
    id: "solar-gilded",
    name: "Solar Gilded",
    slot: "theme",
    rarity: "epic",
    description: "Royal dark slate-navy framed in radiant gold surfaces.",
    swatches: ["#111322", "#ffd166", "#fef08a"],
  },
  {
    id: "prismatic-void",
    name: "Prismatic Void",
    slot: "theme",
    rarity: "legendary",
    description: "Deep cosmic violet infused with iridescent cyan, magenta & gold.",
    swatches: ["#140a29", "#c084fc", "#67e8f9"],
  },

  // Belt Skins
  {
    id: "belt-classic",
    name: "Classic Track",
    slot: "belt",
    rarity: "starter",
    description: "Standard factory conveyor belt enclosure.",
    swatches: ["#171d33", "#33406a", "#7ee0ff"],
  },
  {
    id: "belt-hazard",
    name: "Hazard Rails",
    slot: "belt",
    rarity: "rare",
    description: "Industrial amber and dark-stripe safety rails along the track.",
    swatches: ["#1f1a10", "#f59e0b", "#fbbf24"],
  },
  {
    id: "belt-holo-track",
    name: "Holo-Track",
    slot: "belt",
    rarity: "epic",
    description: "Glowing cyan holographic guide rails and subtle scanline sheen.",
    swatches: ["#0b2230", "#38bdf8", "#7ee0ff"],
  },
  {
    id: "belt-prism-rail",
    name: "Prism Rail",
    slot: "belt",
    rarity: "legendary",
    description: "Iridescent prismatic rail trim shimmering along the conveyor.",
    swatches: ["#231238", "#f472b6", "#67e8f9"],
  },

  // Bot Card Frames
  {
    id: "frame-standard",
    name: "Standard Chassis",
    slot: "frame",
    rarity: "starter",
    description: "Clean factory bot card border.",
    swatches: ["#222a48", "#33406a", "#c5c2d6"],
  },
  {
    id: "frame-riveted",
    name: "Riveted Alloy",
    slot: "frame",
    rarity: "rare",
    description: "Crisp metallic double-edge inner alloy trim on bot cards.",
    swatches: ["#334155", "#cbd5e1", "#94a3b8"],
  },
  {
    id: "frame-neon-edge",
    name: "Neon Edge",
    slot: "frame",
    rarity: "epic",
    description: "Clean luminous accent rim framing every bot card.",
    swatches: ["#0f2942", "#38bdf8", "#a5f3fc"],
  },
  {
    id: "frame-gilded-crest",
    name: "Gilded Crest",
    slot: "frame",
    rarity: "legendary",
    description: "Rich gold and prismatic filigree trim on bot cards.",
    swatches: ["#2b2110", "#ffd166", "#f472b6"],
  },

  // Tap Button Styles
  {
    id: "tap-classic",
    name: "Standard Tap",
    slot: "tap",
    rarity: "starter",
    description: "Classic brass-to-steel tap bar.",
    swatches: ["#ffc857", "#7ee0ff", "#0c1020"],
  },
  {
    id: "tap-plasma-ring",
    name: "Plasma Ring",
    slot: "tap",
    rarity: "rare",
    description: "Electric cyan outer glow ring around the TAP button.",
    swatches: ["#0ea5e9", "#7ee0ff", "#e0f2fe"],
  },
  {
    id: "tap-overclock-gold",
    name: "Overclock Gold",
    slot: "tap",
    rarity: "epic",
    description: "Radiant golden rim and warm surge halo on the TAP button.",
    swatches: ["#f59e0b", "#ffd166", "#fef08a"],
  },
  {
    id: "tap-nova-burst",
    name: "Nova Burst",
    slot: "tap",
    rarity: "legendary",
    description: "Cosmic violet and cyan prismatic halo on the TAP button.",
    swatches: ["#c084fc", "#f472b6", "#67e8f9"],
  },

  // Event-Exclusive Cosmetics (awarded on the Weekly Event Track; not pullable)
  {
    id: "frame-chrono-circuit",
    name: "Chrono Circuit",
    slot: "frame",
    rarity: "legendary",
    exclusive: "weekly_event",
    description: "Weekly Event Exclusive: Luminous teal-and-gold chronometer circuit border on every bot card.",
    swatches: ["#0d2b2e", "#2dd4bf", "#fbbf24"],
  },
  {
    id: "theme-aurora-foundry",
    name: "Aurora Foundry",
    slot: "theme",
    rarity: "legendary",
    exclusive: "weekly_event",
    retired: true,
    description: "Legacy Event Exclusive: Deep arctic indigo foundry lit by emerald and violet aurora accents.",
    swatches: ["#091326", "#34d399", "#a78bfa"],
  },
  {
    id: "theme-corrupted-void",
    name: "Corruption Void",
    slot: "theme",
    rarity: "legendary",
    exclusive: "weekly_event",
    description: "Corruption Event Exclusive: Abyssal void-black chassis veined with glitch crimson and neon violet.",
    swatches: ["#0c0614", "#f43f5e", "#a855f7"],
  },
  {
    id: "theme-frontier-chart",
    name: "Frontier Chart",
    slot: "theme",
    rarity: "legendary",
    exclusive: "weekly_event",
    description: "Expedition Event Exclusive: Deep star-chart navy accented with survey cyan and compass gold.",
    swatches: ["#071521", "#38bdf8", "#f59e0b"],
  },
  {
    id: "theme-colosseum-gold",
    name: "Colosseum Gold",
    slot: "theme",
    rarity: "legendary",
    description: "Forged bronze, molten gold, and arena crimson. Exclusive to the Arena Weekly Event.",
    swatches: ["#1a1008", "#f59e0b", "#ef4444"],
    exclusive: "weekly_event",
  },
  // Story-Exclusive Cosmetic (unlocked by Chapter 11: The Heartcore Rekindled)
  {
    id: "theme-chronicle",
    name: "Chronicle",
    slot: "theme",
    rarity: "legendary",
    exclusive: "story",
    description: "Story Finale Exclusive: Rekindled Heartcore slate illuminated with warm forge gold and starlit prism violet.",
    swatches: ["#0d1124", "#f5c451", "#c084fc"],
  },
];

export const COSMETIC_BY_ID: Record<string, CosmeticDef> = Object.fromEntries(
  COSMETICS.map((c) => [c.id, c])
);

export const STARTER_COSMETIC_IDS: string[] = COSMETICS
  .filter((c) => c.rarity === "starter")
  .map((c) => c.id);

export const PULLABLE_COSMETICS: CosmeticDef[] = COSMETICS.filter(
  (c) => c.rarity !== "starter" && !c.exclusive
);

export const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmetics = {
  theme: "workshop",
  belt: "belt-classic",
  frame: "frame-standard",
  tap: "tap-classic",
};

export function findCosmetic(id: string | null | undefined): CosmeticDef | undefined {
  return id ? COSMETIC_BY_ID[id] : undefined;
}

export function cosmeticsBySlot(slot: CosmeticSlot): CosmeticDef[] {
  return COSMETICS.filter((c) => c.slot === slot);
}

export function normalizeUnlockedCosmetics(raw?: string[]): string[] {
  const set = new Set<string>(STARTER_COSMETIC_IDS);
  if (Array.isArray(raw)) {
    for (const id of raw) {
      if (typeof id === "string" && COSMETIC_BY_ID[id]) {
        set.add(id);
      }
    }
  }
  return Array.from(set);
}

export function normalizeEquippedCosmetics(
  raw?: Partial<EquippedCosmetics> | null,
  unlocked?: string[]
): EquippedCosmetics {
  const owned = new Set(normalizeUnlockedCosmetics(unlocked));
  const pick = (slot: CosmeticSlot, candidate: string | undefined): string => {
    if (candidate && owned.has(candidate)) {
      const def = COSMETIC_BY_ID[candidate];
      if (def && def.slot === slot) return def.id;
    }
    return DEFAULT_EQUIPPED_COSMETICS[slot];
  };
  return {
    theme: pick("theme", raw?.theme),
    belt: pick("belt", raw?.belt),
    frame: pick("frame", raw?.frame),
    tap: pick("tap", raw?.tap),
  };
}

