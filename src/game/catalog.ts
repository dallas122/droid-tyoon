import type { TypeId, Variant, Rarity } from "./types";

export type BotDef = {
  name: string;
  type: TypeId;
  variant: Variant;
  rarity: Rarity;
  price: number;
  output: number;
  iconic?: boolean;
  boost?: string;
  fusionOnly?: boolean;
  gachaOnly?: boolean;
  corruptionOnly?: boolean;
  expeditionOnly?: boolean;
  shardPrice?: number;
  passive?: string;
  overdrive?: string;
};

export const BOT_ROLE_SECTIONS: { title: string; type: TypeId }[] = [
  { title: "Vanguard", type: "vanguard" },
  { title: "Navigator", type: "navigator" },
  { title: "Builder", type: "building" },
];

export const TYPES: Record<TypeId, { name: string }> = {
  vanguard: { name: "Vanguard" },
  navigator: { name: "Navigator" },
  building: { name: "Builder" },
};

export const VARIANT_LABELS = ["", "Default", "Quartz", "Gold", "Sapphire", "Diamond", "Rainbow", "Obsidian", "Solar Prism", "Nova Prism", "Radiant Prism", "Corrupted"];

export const VARIANT_MULTIPLIER: Record<number, number> = {
  1: 1.0,
  2: 1.6,
  3: 2.5,
  4: 4.0,
  5: 6.5,
  6: 10.0,
  7: 16.0,
  8: 26.0,
  9: 39.0,
  10: 58.0,
  11: 110.0,
};

export const VARIANT_INCOME: Record<number, number> = {
  1: 1,
  2: 3,
  3: 8,
  4: 20,
  5: 50,
  6: 120,
  7: 300,
  8: 750,
  9: 1125,
  10: 1690,
  11: 6500,
};

export function variantMult(v: number): number {
  return VARIANT_MULTIPLIER[v] ?? 1;
}

export function variantIncome(v: number): number {
  return VARIANT_INCOME[v] ?? 1;
}

export function rarityIncome(r: string): number {
  const scale: Record<string, number> = { common: 1, uncommon: 4, rare: 14, epic: 50, legendary: 180, iconic: 8 };
  return scale[r] ?? 1;
}

export const ALL_BOTS: BotDef[] = [
  { name: "LANTERN-04", type: "vanguard", variant: 1, rarity: "common", price: 84, output: 4.2 },
  { name: "KORV-10", type: "vanguard", variant: 1, rarity: "common", price: 96, output: 4.8 },
  { name: "NIR-LENS", type: "vanguard", variant: 1, rarity: "common", price: 108, output: 5.4 },
  { name: "VECTOR-6", type: "vanguard", variant: 1, rarity: "common", price: 120, output: 6.0 },
  { name: "KORV-20 Warden", type: "vanguard", variant: 1, rarity: "uncommon", price: 630, output: 31.5 },
  { name: "SKIFF-3", type: "vanguard", variant: 1, rarity: "uncommon", price: 720, output: 36.0 },
  { name: "PINCER-8", type: "vanguard", variant: 1, rarity: "uncommon", price: 810, output: 40.5 },
  { name: "MERIDIAN-5", type: "vanguard", variant: 1, rarity: "uncommon", price: 900, output: 45.0 },
  { name: "KORV-30 Breacher", type: "vanguard", variant: 1, rarity: "rare", price: 3150, output: 105.0 },
  { name: "THORN-40", type: "vanguard", variant: 1, rarity: "rare", price: 3600, output: 120.0 },
  { name: "THORN-60", type: "vanguard", variant: 1, rarity: "rare", price: 4050, output: 135.0 },
  { name: "HALO-SPIKE", type: "vanguard", variant: 1, rarity: "rare", price: 4500, output: 150.0 },
  { name: "TUG-11", type: "vanguard", variant: 1, rarity: "rare", price: 4950, output: 165.0 },
  { name: "FARLINE-9", type: "vanguard", variant: 1, rarity: "rare", price: 5400, output: 180.0 },
  { name: "THORN-80", type: "vanguard", variant: 1, rarity: "epic", price: 12600, output: 315.0 },
  { name: "GYRE-7", type: "vanguard", variant: 1, rarity: "epic", price: 14400, output: 360.0 },
  { name: "PRISM-LANCE", type: "vanguard", variant: 1, rarity: "epic", price: 16200, output: 405.0 },
  { name: "RAVEN-K9", type: "vanguard", variant: 1, rarity: "legendary", price: 52920, output: 980.0 },
  { name: "BASTION-12", type: "vanguard", variant: 1, rarity: "legendary", price: 60480, output: 1120.0 },
  { name: "MICA-1", type: "navigator", variant: 1, rarity: "common", price: 132, output: 6.6 },
  { name: "LUMEN-03", type: "navigator", variant: 1, rarity: "common", price: 144, output: 7.2 },
  { name: "LUMEN-05", type: "navigator", variant: 1, rarity: "common", price: 156, output: 7.8 },
  { name: "LUMEN-08", type: "navigator", variant: 1, rarity: "common", price: 84, output: 4.2 },
  { name: "LUMEN-04", type: "navigator", variant: 1, rarity: "uncommon", price: 990, output: 49.5 },
  { name: "TWIN-SPARK", type: "navigator", variant: 1, rarity: "uncommon", price: 1080, output: 54.0 },
  { name: "ZEPHYR-2", type: "navigator", variant: 1, rarity: "uncommon", price: 1170, output: 58.5 },
  { name: "LUMEN-09", type: "navigator", variant: 1, rarity: "uncommon", price: 630, output: 31.5 },
  { name: "SPHERE-4", type: "navigator", variant: 1, rarity: "rare", price: 5850, output: 195.0 },
  { name: "LUMEN-02", type: "navigator", variant: 1, rarity: "rare", price: 3150, output: 105.0 },
  { name: "LUMEN-06", type: "navigator", variant: 1, rarity: "rare", price: 3600, output: 120.0 },
  { name: "TREAD-6", type: "navigator", variant: 1, rarity: "rare", price: 4050, output: 135.0 },
  { name: "STRIDE-ORB", type: "navigator", variant: 1, rarity: "rare", price: 4500, output: 150.0 },
  { name: "MULTI-8", type: "navigator", variant: 1, rarity: "rare", price: 4950, output: 165.0 },
  { name: "DASH-14", type: "navigator", variant: 1, rarity: "rare", price: 5400, output: 180.0 },
  { name: "UMBRA-SPHERE", type: "navigator", variant: 1, rarity: "epic", price: 18000, output: 450.0 },
  { name: "LUMEN-07", type: "navigator", variant: 1, rarity: "epic", price: 19800, output: 495.0 },
  { name: "GLIDER-5", type: "navigator", variant: 1, rarity: "legendary", price: 68040, output: 1260.0 },
  { name: "IRIS-10", type: "navigator", variant: 1, rarity: "legendary", price: 75600, output: 1400.0 },
  { name: "ROAM-12", type: "navigator", variant: 1, rarity: "legendary", price: 83160, output: 1540.0 },
  { name: "TRINE-3", type: "navigator", variant: 1, rarity: "legendary", price: 90720, output: 1680.0 },
  { name: "PULSE-CORE", type: "navigator", variant: 1, rarity: "legendary", price: 98280, output: 1820.0 },
  { name: "VOLT-CRATE", type: "building", variant: 1, rarity: "common", price: 96, output: 4.8 },
  { name: "SPARK-SPRIG", type: "building", variant: 1, rarity: "common", price: 108, output: 5.4 },
  { name: "SKITTER-1", type: "building", variant: 1, rarity: "common", price: 120, output: 6.0 },
  { name: "TRAIL-STRIDER", type: "building", variant: 1, rarity: "uncommon", price: 720, output: 36.0 },
  { name: "CLAMP-4", type: "building", variant: 1, rarity: "uncommon", price: 810, output: 40.5 },
  { name: "AERO-LENS", type: "building", variant: 1, rarity: "uncommon", price: 900, output: 45.0 },
  { name: "HOPPER-6", type: "building", variant: 1, rarity: "uncommon", price: 990, output: 49.5 },
  { name: "EQUIL-3", type: "building", variant: 1, rarity: "uncommon", price: 1080, output: 54.0 },
  { name: "TUMBLE-7", type: "building", variant: 1, rarity: "uncommon", price: 1170, output: 58.5 },
  { name: "ANVIL-58", type: "building", variant: 1, rarity: "uncommon", price: 630, output: 31.5 },
  { name: "TERRAN-8", type: "building", variant: 1, rarity: "rare", price: 5850, output: 195.0 },
  { name: "PIP-LOOM", type: "building", variant: 1, rarity: "rare", price: 3150, output: 105.0 },
  { name: "COIL-STILT", type: "building", variant: 1, rarity: "rare", price: 3600, output: 120.0 },
  { name: "WATCH-6", type: "building", variant: 1, rarity: "rare", price: 4050, output: 135.0 },
  { name: "NEXO-POD", type: "building", variant: 1, rarity: "rare", price: 4500, output: 150.0 },
  { name: "CARGO-JACK", type: "building", variant: 1, rarity: "rare", price: 4950, output: 165.0 },
  { name: "TALON-2", type: "building", variant: 1, rarity: "rare", price: 5400, output: 180.0 },
  { name: "KESTREL-4", type: "building", variant: 1, rarity: "rare", price: 5850, output: 195.0 },
  { name: "COG-WHEEL", type: "building", variant: 1, rarity: "epic", price: 21600, output: 540.0 },
  { name: "TITAN-FRAME", type: "building", variant: 1, rarity: "epic", price: 23400, output: 585.0 },
  { name: "PEG-STRIDER", type: "building", variant: 1, rarity: "epic", price: 12600, output: 315.0 },
  { name: "MOSAIC-9", type: "building", variant: 1, rarity: "epic", price: 14400, output: 360.0 },
  { name: "SLAB-5", type: "building", variant: 1, rarity: "epic", price: 16200, output: 405.0 },
  { name: "FROST-SKITTER", type: "building", variant: 1, rarity: "legendary", price: 52920, output: 980.0 },
  { name: "FERRO-3", type: "building", variant: 1, rarity: "legendary", price: 60480, output: 1120.0 },
  { name: "GANTRY-10", type: "building", variant: 1, rarity: "legendary", price: 68040, output: 1260.0 },
  { name: "FERRY-8", type: "building", variant: 1, rarity: "legendary", price: 75600, output: 1400.0 },
  { name: "FERRO-90", type: "building", variant: 1, rarity: "legendary", price: 83160, output: 1540.0 },
];

export const FUSION_ONLY: BotDef[] = [
  { name: "LIFT-BULWARK", type: "vanguard", variant: 1, rarity: "common", price: 0, output: 18.0, fusionOnly: true },
  { name: "STEEL-HOST", type: "vanguard", variant: 1, rarity: "uncommon", price: 0, output: 96.0, fusionOnly: true },
  { name: "CORE-PLATE", type: "vanguard", variant: 1, rarity: "rare", price: 0, output: 240.0, fusionOnly: true },
  { name: "SIGHT-ARC", type: "vanguard", variant: 1, rarity: "rare", price: 0, output: 450.0, fusionOnly: true },
  { name: "BIG-HALO", type: "vanguard", variant: 1, rarity: "epic", price: 0, output: 606.0, fusionOnly: true },
  { name: "TWIST-CORE", type: "vanguard", variant: 1, rarity: "epic", price: 0, output: 750.0, fusionOnly: true },
  { name: "SERVO-MONARCH", type: "vanguard", variant: 1, rarity: "legendary", price: 0, output: 1700.0, fusionOnly: true },
  { name: "THUNDER-KEG", type: "vanguard", variant: 1, rarity: "legendary", price: 0, output: 2806.0, fusionOnly: true },
  { name: "AXLE-WARDEN", type: "vanguard", variant: 1, rarity: "legendary", price: 0, output: 2950.0, fusionOnly: true },
  { name: "FOUR-SPIRE", type: "navigator", variant: 1, rarity: "common", price: 0, output: 18.0, fusionOnly: true },
  { name: "NULLPOINT-2", type: "navigator", variant: 1, rarity: "uncommon", price: 0, output: 57.0, fusionOnly: true },
  { name: "RECLAIM-6", type: "navigator", variant: 1, rarity: "rare", price: 0, output: 306.0, fusionOnly: true },
  { name: "DUO-BYTE", type: "navigator", variant: 1, rarity: "rare", price: 0, output: 320.0, fusionOnly: true },
  { name: "SWIFT-BYTE", type: "navigator", variant: 1, rarity: "epic", price: 0, output: 750.0, fusionOnly: true },
  { name: "GRANITE-3", type: "navigator", variant: 1, rarity: "epic", price: 0, output: 1350.0, fusionOnly: true },
  { name: "AXIS-NEST", type: "navigator", variant: 1, rarity: "legendary", price: 0, output: 1895.0, fusionOnly: true },
  { name: "DRIVE-LINER", type: "navigator", variant: 1, rarity: "legendary", price: 0, output: 1490.0, fusionOnly: true },
  { name: "WAVE-SKATER", type: "navigator", variant: 1, rarity: "legendary", price: 0, output: 1490.0, fusionOnly: true },
  { name: "ARC-SEEKER", type: "building", variant: 1, rarity: "common", price: 0, output: 18.0, fusionOnly: true },
  { name: "RIMRUN-4", type: "building", variant: 1, rarity: "uncommon", price: 0, output: 57.0, fusionOnly: true },
  { name: "BLANK-ECHO", type: "building", variant: 1, rarity: "rare", price: 0, output: 450.0, fusionOnly: true },
  { name: "LONG-STRIDE", type: "building", variant: 1, rarity: "rare", price: 0, output: 240.0, fusionOnly: true },
  { name: "SPIN-VANE", type: "building", variant: 1, rarity: "epic", price: 0, output: 462.0, fusionOnly: true },
  { name: "MERGE-CORE", type: "building", variant: 1, rarity: "epic", price: 0, output: 540.0, fusionOnly: true },
  { name: "SEAM-KNIGHT", type: "building", variant: 1, rarity: "legendary", price: 0, output: 4200.0, fusionOnly: true },
  { name: "CARRY-MAX", type: "building", variant: 1, rarity: "legendary", price: 0, output: 1412.0, fusionOnly: true },
  { name: "SLOW-GIANT", type: "building", variant: 1, rarity: "legendary", price: 0, output: 1490.0, fusionOnly: true },
];

export const FUSION_RECIPES: { inputs: [string, string, string]; result: string }[] = [
  { inputs: ["SKITTER-1", "SKITTER-1", "VECTOR-6"], result: "ARC-SEEKER" },
  { inputs: ["SKITTER-1", "SKITTER-1", "CLAMP-4"], result: "RIMRUN-4" },
  { inputs: ["CARGO-JACK", "SPHERE-4", "KORV-30 Breacher"], result: "BLANK-ECHO" },
  { inputs: ["AERO-LENS", "AERO-LENS", "DASH-14"], result: "LONG-STRIDE" },
  { inputs: ["SPARK-SPRIG", "KORV-10", "UMBRA-SPHERE"], result: "SPIN-VANE" },
  { inputs: ["HOPPER-6", "HOPPER-6", "LUMEN-07"], result: "MERGE-CORE" },
  { inputs: ["FERRO-3", "RAVEN-K9", "BASTION-12"], result: "SEAM-KNIGHT" },
  { inputs: ["VECTOR-6", "LUMEN-05", "GANTRY-10"], result: "CARRY-MAX" },
  { inputs: ["ZEPHYR-2", "ZEPHYR-2", "GANTRY-10"], result: "SLOW-GIANT" },
  { inputs: ["LANTERN-04", "LANTERN-04", "VOLT-CRATE"], result: "LIFT-BULWARK" },
  { inputs: ["KORV-10", "TRAIL-STRIDER", "LUMEN-09"], result: "STEEL-HOST" },
  { inputs: ["CLAMP-4", "CLAMP-4", "THORN-40"], result: "CORE-PLATE" },
  { inputs: ["LUMEN-02", "LUMEN-02", "THORN-60"], result: "SIGHT-ARC" },
  { inputs: ["MICA-1", "CARGO-JACK", "THORN-80"], result: "BIG-HALO" },
  { inputs: ["KESTREL-4", "KESTREL-4", "THORN-80"], result: "TWIST-CORE" },
  { inputs: ["KORV-30 Breacher", "KORV-30 Breacher", "FERRO-90"], result: "SERVO-MONARCH" },
  { inputs: ["VOLT-CRATE", "BASTION-12", "BASTION-12"], result: "THUNDER-KEG" },
  { inputs: ["DASH-14", "RAVEN-K9", "RAVEN-K9"], result: "AXLE-WARDEN" },
  { inputs: ["LUMEN-05", "LUMEN-05", "VECTOR-6"], result: "FOUR-SPIRE" },
  { inputs: ["VECTOR-6", "VECTOR-6", "TWIN-SPARK"], result: "NULLPOINT-2" },
  { inputs: ["VOLT-CRATE", "TERRAN-8", "LUMEN-06"], result: "RECLAIM-6" },
  { inputs: ["LUMEN-09", "LUMEN-09", "TALON-2"], result: "DUO-BYTE" },
  { inputs: ["TERRAN-8", "TERRAN-8", "UMBRA-SPHERE"], result: "SWIFT-BYTE" },
  { inputs: ["MOSAIC-9", "UMBRA-SPHERE", "UMBRA-SPHERE"], result: "GRANITE-3" },
  { inputs: ["TRAIL-STRIDER", "LUMEN-07", "FERRO-3"], result: "AXIS-NEST" },
  { inputs: ["ZEPHYR-2", "ZEPHYR-2", "PULSE-CORE"], result: "DRIVE-LINER" },
  { inputs: ["ZEPHYR-2", "ZEPHYR-2", "FROST-SKITTER"], result: "WAVE-SKATER" },
];

const RARITY_ORDER: Rarity[] = ["common", "uncommon", "rare", "epic", "legendary"];

export function nextRarity(r: Rarity): Rarity | null {
  const i = RARITY_ORDER.indexOf(r);
  return i >= 0 && i < RARITY_ORDER.length - 1 ? RARITY_ORDER[i + 1] : null;
}

export function findRecipe(names: string[]): string | null {
  const sorted = [...names].map((n) => n.trim().toLowerCase()).sort();
  for (const rec of FUSION_RECIPES) {
    if ([...rec.inputs].map((n) => n.trim().toLowerCase()).sort().join("|") === sorted.join("|")) return rec.result;
  }
  return null;
}

export const GACHA_BOTS: BotDef[] = [
  { name: "VEX-9", type: "vanguard", variant: 1, rarity: "common", price: 500, output: 6.4, gachaOnly: true },
  { name: "ARC-LITE", type: "vanguard", variant: 1, rarity: "common", price: 550, output: 7.1, gachaOnly: true },
  { name: "SHLD-1", type: "vanguard", variant: 1, rarity: "uncommon", price: 5500, output: 42, gachaOnly: true },
  { name: "RAV-7", type: "vanguard", variant: 1, rarity: "uncommon", price: 6200, output: 48, gachaOnly: true },
  { name: "HEX-BOLT", type: "vanguard", variant: 1, rarity: "rare", price: 32000, output: 150, gachaOnly: true },
  { name: "NOVA-R", type: "vanguard", variant: 1, rarity: "rare", price: 38000, output: 168, gachaOnly: true },
  { name: "WAR-CORE", type: "vanguard", variant: 1, rarity: "epic", price: 140000, output: 420, gachaOnly: true },
  { name: "APEX-X", type: "vanguard", variant: 1, rarity: "legendary", price: 650000, output: 1400, gachaOnly: true },
  { name: "ORB-1", type: "navigator", variant: 1, rarity: "common", price: 520, output: 6.8, gachaOnly: true },
  { name: "NAV-BIT", type: "navigator", variant: 1, rarity: "common", price: 580, output: 7.4, gachaOnly: true },
  { name: "STAR-4", type: "navigator", variant: 1, rarity: "uncommon", price: 5800, output: 46, gachaOnly: true },
  { name: "LUME", type: "navigator", variant: 1, rarity: "uncommon", price: 6400, output: 52, gachaOnly: true },
  { name: "PULSE-R", type: "navigator", variant: 1, rarity: "rare", price: 34000, output: 160, gachaOnly: true },
  { name: "SKY-9", type: "navigator", variant: 1, rarity: "rare", price: 40000, output: 176, gachaOnly: true },
  { name: "COMET", type: "navigator", variant: 1, rarity: "epic", price: 150000, output: 480, gachaOnly: true },
  { name: "ORION", type: "navigator", variant: 1, rarity: "legendary", price: 720000, output: 1550, gachaOnly: true },
  { name: "WELD-3", type: "building", variant: 1, rarity: "common", price: 480, output: 6.2, gachaOnly: true },
  { name: "BOLT", type: "building", variant: 1, rarity: "common", price: 540, output: 6.9, gachaOnly: true },
  { name: "CRANE-R", type: "building", variant: 1, rarity: "uncommon", price: 5200, output: 40, gachaOnly: true },
  { name: "RIV-1", type: "building", variant: 1, rarity: "uncommon", price: 6000, output: 50, gachaOnly: true },
  { name: "FORGE", type: "building", variant: 1, rarity: "rare", price: 30000, output: 145, gachaOnly: true },
  { name: "STACK-9", type: "building", variant: 1, rarity: "rare", price: 36000, output: 170, gachaOnly: true },
  { name: "TITAN-W", type: "building", variant: 1, rarity: "epic", price: 160000, output: 510, gachaOnly: true },
  { name: "PRIME-L", type: "building", variant: 1, rarity: "legendary", price: 780000, output: 1600, gachaOnly: true },
];


/** v1.3.0 Corruption Event pull-only bots (cannot be obtained anywhere else; original non-IP designs). */
export const CORRUPTION_BOTS: BotDef[] = [
  { name: "VEX-NULL", type: "vanguard", variant: 11, rarity: "rare", price: 0, output: 195, corruptionOnly: true },
  { name: "GLITCH-MK4", type: "building", variant: 11, rarity: "rare", price: 0, output: 205, corruptionOnly: true },
  { name: "HEX-SHARD", type: "navigator", variant: 11, rarity: "epic", price: 0, output: 540, corruptionOnly: true },
  { name: "RIFT-WALKER", type: "vanguard", variant: 11, rarity: "epic", price: 0, output: 560, corruptionOnly: true },
  { name: "VOID-WEAVER", type: "navigator", variant: 11, rarity: "legendary", price: 0, output: 1750, corruptionOnly: true },
  { name: "OBELISK-9", type: "building", variant: 11, rarity: "legendary", price: 0, output: 1820, corruptionOnly: true },
];

export const CORRUPTION_INDEX_BOTS: BotDef[] = [
  ...ALL_BOTS,
  ...FUSION_ONLY,
  ...CORRUPTION_BOTS,
];


/** v1.4.0 Expedition Event exclusive bots (cannot be obtained anywhere else; original non-IP designs). */
export const EXPEDITION_BOTS: BotDef[] = [
  { name: "ATLAS-7", type: "navigator", variant: 1, rarity: "rare", price: 0, output: 190, expeditionOnly: true },
  { name: "ROVER-M7", type: "building", variant: 1, rarity: "rare", price: 0, output: 200, expeditionOnly: true },
  { name: "SCOUT-V9", type: "vanguard", variant: 1, rarity: "epic", price: 0, output: 520, expeditionOnly: true },
  { name: "DRIFT-ARC", type: "navigator", variant: 1, rarity: "epic", price: 0, output: 550, expeditionOnly: true },
  { name: "HORIZON-X", type: "vanguard", variant: 1, rarity: "legendary", price: 0, output: 1720, expeditionOnly: true },
];

export const ICONIC_BOTS: BotDef[] = [
  { name: "ORRIN-STAR", type: "navigator", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "double_job_rewards", shardPrice: 200, passive: "+50% mission credits & chips", overdrive: "×2.5 mission rewards & +1 active mission slot" },
  { name: "KIVO-ORBIT", type: "navigator", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "double_building_speed", shardPrice: 200, passive: "+40% build speed on all stations", overdrive: "×2.5 build speed & auto-starts next Storage bot" },
  { name: "AURELIA-9", type: "navigator", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "double_credits", shardPrice: 200, passive: "+35% global floor income", overdrive: "×2.5 global income & +25% offline earnings rate" },
  { name: "VANTA-JUDGE", type: "vanguard", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "shards", shardPrice: 200, passive: "+25% mission shard chance", overdrive: "100% mission shard drop & ×2 shards dropped" },
  { name: "RUST-SPARK", type: "navigator", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "double_tap_power", shardPrice: 200, passive: "+50% tap power & build cut", overdrive: "×2.5 tap power & +50% Auto-Tap duration" },
  { name: "WOBBLE-NIX", type: "building", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "double_fusion_building_speed", shardPrice: 200, passive: "+50% fusion build speed", overdrive: "×2.5 fusion speed & +1 fusion slot" },
  { name: "IRON-RATTLE", type: "vanguard", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "gives_shards_from_jobs", shardPrice: 200, passive: "+5% chip upgrade odds (pity at 8 fails)", overdrive: "+10% upgrade odds & 25% chip refund on fails" },
  { name: "MERCURY-31", type: "vanguard", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "halves_job_speed", shardPrice: 200, passive: "-25% mission duration", overdrive: "½ mission time & missions never fail" },
  { name: "FORTUNE-CORE", type: "navigator", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "doubles_critical_chance", shardPrice: 200, passive: "+10% crit chance & +0.5× crit mult", overdrive: "×2 crit chance & crits shave extra build time" },
  { name: "SONATA-V5", type: "building", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "halves_shop_price", shardPrice: 200, passive: "20% off belt prices & better rare odds", overdrive: "50% off belt prices & slower belt scroll speed" },
];

export function findBotDef(type: TypeId, variant: Variant): BotDef | undefined {
  const exact = ALL_BOTS.find((d) => d.type === type && d.variant === variant)
    || ICONIC_BOTS.find((d) => d.type === type && d.variant === variant)
    || FUSION_ONLY.find((d) => d.type === type && d.variant === variant);
  if (exact) return exact;
  const base = ALL_BOTS.find((d) => d.type === type && d.variant === 1)
    || FUSION_ONLY.find((d) => d.type === type);
  if (!base) return undefined;
  return {
    ...base,
    variant,
    price: Math.floor(base.price * variantMult(variant)),
    output: Math.round(base.output * variantMult(variant) * 10) / 10,
  };
}

export function findByName(name: string): BotDef | undefined {
  const key = name.trim().toLowerCase();
  const match = (d: BotDef) => d.name.trim().toLowerCase() === key;
  return ALL_BOTS.find(match)
    || GACHA_BOTS.find(match)
    || CORRUPTION_BOTS.find(match)
    || EXPEDITION_BOTS.find(match)
    || ICONIC_BOTS.find(match)
    || FUSION_ONLY.find(match);
}

export const SHOP_ODDS: Record<Rarity, number> = {
  common: 0.56,
  uncommon: 0.23,
  rare: 0.12,
  epic: 0.08,
  legendary: 0.01,
  iconic: 0,
};

export const SHOP_OFFERS = 6;
export const SHOP_REFRESH_SECONDS = 45;
export const SHOP_REROLL_PRICE = 40;

export function rarityBuildTime(rarity: Rarity, variant: Variant, output = 5): number {
  // v1.0.64: builds were still too quick in v1.0.63, so they take about 2.2x
  // longer. Default-variant builds now take about common 6.6 min, uncommon
  // 18.7 min, rare 49.5 min, epic 115 min, legendary 231 min (3.9 hr), iconic
  // 148 min (2.5 hr), and scale up with variant. Builds already running keep
  // their saved timers.
  const base: Record<Rarity, number> = {
    common: 337,
    uncommon: 796,
    rare: 1925,
    epic: 4184,
    legendary: 7779,
    iconic: 7586,
  };
  const variantMultFactor = 1 + (Math.max(1, variant) - 1) * 0.22;
  const outputMult = 1 + Math.log10(Math.max(1, output)) * 0.25;
  return Math.max(5, Math.floor((base[rarity] ?? 18) * variantMultFactor * outputMult));
}
