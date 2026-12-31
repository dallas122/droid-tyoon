import type { TypeId, Variant, Rarity } from "./types";

export type DroidDef = {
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

export const TYPES: Record<TypeId, { name: string }> = {
  battle: { name: "Battle" },
  astro: { name: "Astromech" },
  building: { name: "Worker" },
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

export const ALL_DROIDS: DroidDef[] = [
  { name: "Imperial Probe", type: "battle", variant: 1, rarity: "common", price: 84, output: 4.2 },
  { name: "B1 Battle", type: "battle", variant: 1, rarity: "common", price: 96, output: 4.8 },
  { name: "DRK-1 Probe", type: "battle", variant: 1, rarity: "common", price: 108, output: 5.4 },
  { name: "ID10", type: "battle", variant: 1, rarity: "common", price: 120, output: 6.0 },
  { name: "B1 Security", type: "battle", variant: 1, rarity: "uncommon", price: 630, output: 31.5 },
  { name: "HOV-R", type: "battle", variant: 1, rarity: "uncommon", price: 720, output: 36.0 },
  { name: "VECT-ARM", type: "battle", variant: 1, rarity: "uncommon", price: 810, output: 40.5 },
  { name: "NAV-EX", type: "battle", variant: 1, rarity: "uncommon", price: 900, output: 45.0 },
  { name: "B1 Heavy", type: "battle", variant: 1, rarity: "rare", price: 3150, output: 105.0 },
  { name: "B2 Heavy", type: "battle", variant: 1, rarity: "rare", price: 3600, output: 120.0 },
  { name: "B2 Super", type: "battle", variant: 1, rarity: "rare", price: 4050, output: 135.0 },
  { name: "Strike-Orb", type: "battle", variant: 1, rarity: "rare", price: 4500, output: 150.0 },
  { name: "HAUL-R", type: "battle", variant: 1, rarity: "rare", price: 4950, output: 165.0 },
  { name: "LNG-SHOT", type: "battle", variant: 1, rarity: "rare", price: 5400, output: 180.0 },
  { name: "B2-RP", type: "battle", variant: 1, rarity: "epic", price: 12600, output: 315.0 },
  { name: "Cyclo-Grav", type: "battle", variant: 1, rarity: "epic", price: 14400, output: 360.0 },
  { name: "OPTI-STRK", type: "battle", variant: 1, rarity: "epic", price: 16200, output: 405.0 },
  { name: "IG", type: "battle", variant: 1, rarity: "legendary", price: 52920, output: 980.0 },
  { name: "KX", type: "battle", variant: 1, rarity: "legendary", price: 60480, output: 1120.0 },
  { name: "CB", type: "astro", variant: 1, rarity: "common", price: 132, output: 6.6 },
  { name: "R3", type: "astro", variant: 1, rarity: "common", price: 144, output: 7.2 },
  { name: "R5", type: "astro", variant: 1, rarity: "common", price: 156, output: 7.8 },
  { name: "R8", type: "astro", variant: 1, rarity: "common", price: 84, output: 4.2 },
  { name: "R4", type: "astro", variant: 1, rarity: "uncommon", price: 990, output: 49.5 },
  { name: "2BB", type: "astro", variant: 1, rarity: "uncommon", price: 1080, output: 54.0 },
  { name: "A-LT", type: "astro", variant: 1, rarity: "uncommon", price: 1170, output: 58.5 },
  { name: "R9", type: "astro", variant: 1, rarity: "uncommon", price: 630, output: 31.5 },
  { name: "BB", type: "astro", variant: 1, rarity: "rare", price: 5850, output: 195.0 },
  { name: "R2", type: "astro", variant: 1, rarity: "rare", price: 3150, output: 105.0 },
  { name: "R6", type: "astro", variant: 1, rarity: "rare", price: 3600, output: 120.0 },
  { name: "TRAK-R", type: "astro", variant: 1, rarity: "rare", price: 4050, output: 135.0 },
  { name: "ORB-WALKER", type: "astro", variant: 1, rarity: "rare", price: 4500, output: 150.0 },
  { name: "UTIL-TEC", type: "astro", variant: 1, rarity: "rare", price: 4950, output: 165.0 },
  { name: "MPH", type: "astro", variant: 1, rarity: "rare", price: 5400, output: 180.0 },
  { name: "BB9", type: "astro", variant: 1, rarity: "epic", price: 18000, output: 450.0 },
  { name: "R7", type: "astro", variant: 1, rarity: "epic", price: 19800, output: 495.0 },
  { name: "DRFT-R", type: "astro", variant: 1, rarity: "legendary", price: 68040, output: 1260.0 },
  { name: "Cyclens", type: "astro", variant: 1, rarity: "legendary", price: 75600, output: 1400.0 },
  { name: "MO-TRAK", type: "astro", variant: 1, rarity: "legendary", price: 83160, output: 1540.0 },
  { name: "TRI-TEK", type: "astro", variant: 1, rarity: "legendary", price: 90720, output: 1680.0 },
  { name: "ECG", type: "astro", variant: 1, rarity: "legendary", price: 98280, output: 1820.0 },
  { name: "Gonk", type: "building", variant: 1, rarity: "common", price: 96, output: 4.8 },
  { name: "Pit", type: "building", variant: 1, rarity: "common", price: 108, output: 5.4 },
  { name: "Mouse", type: "building", variant: 1, rarity: "common", price: 120, output: 6.0 },
  { name: "BDX Explorer", type: "building", variant: 1, rarity: "uncommon", price: 720, output: 36.0 },
  { name: "ARG", type: "building", variant: 1, rarity: "uncommon", price: 810, output: 40.5 },
  { name: "Senate Hovercam", type: "building", variant: 1, rarity: "uncommon", price: 900, output: 45.0 },
  { name: "B-U4D", type: "building", variant: 1, rarity: "uncommon", price: 990, output: 49.5 },
  { name: "BAL-CORE", type: "building", variant: 1, rarity: "uncommon", price: 1080, output: 54.0 },
  { name: "ROLL-R", type: "building", variant: 1, rarity: "uncommon", price: 1170, output: 58.5 },
  { name: "EG-58", type: "building", variant: 1, rarity: "uncommon", price: 630, output: 31.5 },
  { name: "Groundmech", type: "building", variant: 1, rarity: "rare", price: 5850, output: 195.0 },
  { name: "LO", type: "building", variant: 1, rarity: "rare", price: 3150, output: 105.0 },
  { name: "Amp Walker", type: "building", variant: 1, rarity: "rare", price: 3600, output: 120.0 },
  { name: "SEN-TRI", type: "building", variant: 1, rarity: "rare", price: 4050, output: 135.0 },
  { name: "OPTI-POD", type: "building", variant: 1, rarity: "rare", price: 4500, output: 150.0 },
  { name: "Gunrunner", type: "building", variant: 1, rarity: "rare", price: 4950, output: 165.0 },
  { name: "EGL", type: "building", variant: 1, rarity: "rare", price: 5400, output: 180.0 },
  { name: "KT", type: "building", variant: 1, rarity: "rare", price: 5850, output: 195.0 },
  { name: "Proto-Roller", type: "building", variant: 1, rarity: "epic", price: 21600, output: 540.0 },
  { name: "Mecha-Droid", type: "building", variant: 1, rarity: "epic", price: 23400, output: 585.0 },
  { name: "MONO-WLKR", type: "building", variant: 1, rarity: "epic", price: 12600, output: 315.0 },
  { name: "JO9-4MN", type: "building", variant: 1, rarity: "epic", price: 14400, output: 360.0 },
  { name: "PLNK", type: "building", variant: 1, rarity: "epic", price: 16200, output: 405.0 },
  { name: "Snow Mouse", type: "building", variant: 1, rarity: "legendary", price: 52920, output: 980.0 },
  { name: "RIC", type: "building", variant: 1, rarity: "legendary", price: 60480, output: 1120.0 },
  { name: "Loadlifter", type: "building", variant: 1, rarity: "legendary", price: 68040, output: 1260.0 },
  { name: "LEP", type: "building", variant: 1, rarity: "legendary", price: 75600, output: 1400.0 },
  { name: "RIC-2000", type: "building", variant: 1, rarity: "legendary", price: 83160, output: 1540.0 },
];

export const FUSION_ONLY: DroidDef[] = [
  { name: "LFT-3R", type: "battle", variant: 1, rarity: "common", price: 0, output: 18.0, fusionOnly: true },
  { name: "BTL-R", type: "battle", variant: 1, rarity: "uncommon", price: 0, output: 96.0, fusionOnly: true },
  { name: "ARM-CORE", type: "battle", variant: 1, rarity: "rare", price: 0, output: 240.0, fusionOnly: true },
  { name: "OPT-AR", type: "battle", variant: 1, rarity: "rare", price: 0, output: 450.0, fusionOnly: true },
  { name: "ORB-XL", type: "battle", variant: 1, rarity: "epic", price: 0, output: 606.0, fusionOnly: true },
  { name: "TOR-Q", type: "battle", variant: 1, rarity: "epic", price: 0, output: 750.0, fusionOnly: true },
  { name: "SRV-O", type: "battle", variant: 1, rarity: "legendary", price: 0, output: 1700.0, fusionOnly: true },
  { name: "X-ONK", type: "battle", variant: 1, rarity: "legendary", price: 0, output: 2806.0, fusionOnly: true },
  { name: "AX-L", type: "battle", variant: 1, rarity: "legendary", price: 0, output: 2950.0, fusionOnly: true },
  { name: "Quad Sentry", type: "astro", variant: 1, rarity: "common", price: 0, output: 18.0, fusionOnly: true },
  { name: "ZRO-TEC", type: "astro", variant: 1, rarity: "uncommon", price: 0, output: 57.0, fusionOnly: true },
  { name: "SCRP-R", type: "astro", variant: 1, rarity: "rare", price: 0, output: 306.0, fusionOnly: true },
  { name: "BI-BIT", type: "astro", variant: 1, rarity: "rare", price: 0, output: 320.0, fusionOnly: true },
  { name: "QIK-BIT", type: "astro", variant: 1, rarity: "epic", price: 0, output: 750.0, fusionOnly: true },
  { name: "HV-EE", type: "astro", variant: 1, rarity: "epic", price: 0, output: 1350.0, fusionOnly: true },
  { name: "AXI-POD", type: "astro", variant: 1, rarity: "legendary", price: 0, output: 1895.0, fusionOnly: true },
  { name: "MO-TRO", type: "astro", variant: 1, rarity: "legendary", price: 0, output: 1490.0, fusionOnly: true },
  { name: "SKM-MR", type: "astro", variant: 1, rarity: "legendary", price: 0, output: 1490.0, fusionOnly: true },
  { name: "Ion Probe", type: "building", variant: 1, rarity: "common", price: 0, output: 18.0, fusionOnly: true },
  { name: "WHL-EX", type: "building", variant: 1, rarity: "uncommon", price: 0, output: 57.0, fusionOnly: true },
  { name: "N-UL", type: "building", variant: 1, rarity: "rare", price: 0, output: 450.0, fusionOnly: true },
  { name: "STRD-3", type: "building", variant: 1, rarity: "rare", price: 0, output: 240.0, fusionOnly: true },
  { name: "RO-TOR", type: "building", variant: 1, rarity: "epic", price: 0, output: 462.0, fusionOnly: true },
  { name: "FUS-3", type: "building", variant: 1, rarity: "epic", price: 0, output: 540.0, fusionOnly: true },
  { name: "RIV-3T", type: "building", variant: 1, rarity: "legendary", price: 0, output: 4200.0, fusionOnly: true },
  { name: "LUG-G", type: "building", variant: 1, rarity: "legendary", price: 0, output: 1412.0, fusionOnly: true },
  { name: "LOW-MO", type: "building", variant: 1, rarity: "legendary", price: 0, output: 1490.0, fusionOnly: true },
];

export const FUSION_RECIPES: { inputs: [string, string, string]; result: string }[] = [
  { inputs: ["Mouse", "Mouse", "ID10"], result: "Ion Probe" },
  { inputs: ["Mouse", "Mouse", "ARG"], result: "WHL-EX" },
  { inputs: ["Gunrunner", "BB", "B1 Heavy"], result: "N-UL" },
  { inputs: ["Senate Hovercam", "Senate Hovercam", "MPH"], result: "STRD-3" },
  { inputs: ["Pit", "B1 Battle", "BB9"], result: "RO-TOR" },
  { inputs: ["B-U4D", "B-U4D", "R7"], result: "FUS-3" },
  { inputs: ["RIC", "IG", "KX"], result: "RIV-3T" },
  { inputs: ["ID10", "R5", "Loadlifter"], result: "LUG-G" },
  { inputs: ["A-LT", "A-LT", "Loadlifter"], result: "LOW-MO" },
  { inputs: ["Imperial Probe", "Imperial Probe", "Gonk"], result: "LFT-3R" },
  { inputs: ["B1 Battle", "BDX Explorer", "R9"], result: "BTL-R" },
  { inputs: ["ARG", "ARG", "B2 Heavy"], result: "ARM-CORE" },
  { inputs: ["R2", "R2", "B2 Super"], result: "OPT-AR" },
  { inputs: ["CB", "Gunrunner", "B2-RP"], result: "ORB-XL" },
  { inputs: ["KT", "KT", "B2-RP"], result: "TOR-Q" },
  { inputs: ["B1 Heavy", "B1 Heavy", "RIC-2000"], result: "SRV-O" },
  { inputs: ["Gonk", "KX", "KX"], result: "X-ONK" },
  { inputs: ["MPH", "IG", "IG"], result: "AX-L" },
  { inputs: ["R5", "R5", "ID10"], result: "Quad Sentry" },
  { inputs: ["ID10", "ID10", "2BB"], result: "ZRO-TEC" },
  { inputs: ["Gonk", "Groundmech", "R6"], result: "SCRP-R" },
  { inputs: ["R9", "R9", "EGL"], result: "BI-BIT" },
  { inputs: ["Groundmech", "Groundmech", "BB9"], result: "QIK-BIT" },
  { inputs: ["JO9-4MN", "BB9", "BB9"], result: "HV-EE" },
  { inputs: ["BDX Explorer", "R7", "RIC"], result: "AXI-POD" },
  { inputs: ["A-LT", "A-LT", "ECG"], result: "MO-TRO" },
  { inputs: ["A-LT", "A-LT", "Snow Mouse"], result: "SKM-MR" },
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

export const GACHA_DROIDS: DroidDef[] = [
  { name: "VEX-9", type: "battle", variant: 1, rarity: "common", price: 500, output: 6.4, gachaOnly: true },
  { name: "ARC-LITE", type: "battle", variant: 1, rarity: "common", price: 550, output: 7.1, gachaOnly: true },
  { name: "SHLD-1", type: "battle", variant: 1, rarity: "uncommon", price: 5500, output: 42, gachaOnly: true },
  { name: "RAV-7", type: "battle", variant: 1, rarity: "uncommon", price: 6200, output: 48, gachaOnly: true },
  { name: "HEX-BOLT", type: "battle", variant: 1, rarity: "rare", price: 32000, output: 150, gachaOnly: true },
  { name: "NOVA-R", type: "battle", variant: 1, rarity: "rare", price: 38000, output: 168, gachaOnly: true },
  { name: "WAR-CORE", type: "battle", variant: 1, rarity: "epic", price: 140000, output: 420, gachaOnly: true },
  { name: "APEX-X", type: "battle", variant: 1, rarity: "legendary", price: 650000, output: 1400, gachaOnly: true },
  { name: "ORB-1", type: "astro", variant: 1, rarity: "common", price: 520, output: 6.8, gachaOnly: true },
  { name: "NAV-BIT", type: "astro", variant: 1, rarity: "common", price: 580, output: 7.4, gachaOnly: true },
  { name: "STAR-4", type: "astro", variant: 1, rarity: "uncommon", price: 5800, output: 46, gachaOnly: true },
  { name: "LUME", type: "astro", variant: 1, rarity: "uncommon", price: 6400, output: 52, gachaOnly: true },
  { name: "PULSE-R", type: "astro", variant: 1, rarity: "rare", price: 34000, output: 160, gachaOnly: true },
  { name: "SKY-9", type: "astro", variant: 1, rarity: "rare", price: 40000, output: 176, gachaOnly: true },
  { name: "COMET", type: "astro", variant: 1, rarity: "epic", price: 150000, output: 480, gachaOnly: true },
  { name: "ORION", type: "astro", variant: 1, rarity: "legendary", price: 720000, output: 1550, gachaOnly: true },
  { name: "WELD-3", type: "building", variant: 1, rarity: "common", price: 480, output: 6.2, gachaOnly: true },
  { name: "BOLT", type: "building", variant: 1, rarity: "common", price: 540, output: 6.9, gachaOnly: true },
  { name: "CRANE-R", type: "building", variant: 1, rarity: "uncommon", price: 5200, output: 40, gachaOnly: true },
  { name: "RIV-1", type: "building", variant: 1, rarity: "uncommon", price: 6000, output: 50, gachaOnly: true },
  { name: "FORGE", type: "building", variant: 1, rarity: "rare", price: 30000, output: 145, gachaOnly: true },
  { name: "STACK-9", type: "building", variant: 1, rarity: "rare", price: 36000, output: 170, gachaOnly: true },
  { name: "TITAN-W", type: "building", variant: 1, rarity: "epic", price: 160000, output: 510, gachaOnly: true },
  { name: "PRIME-L", type: "building", variant: 1, rarity: "legendary", price: 780000, output: 1600, gachaOnly: true },
];


/** v1.3.0 Corruption Event pull-only droids (cannot be obtained anywhere else; original non-IP designs). */
export const CORRUPTION_DROIDS: DroidDef[] = [
  { name: "VEX-NULL", type: "battle", variant: 11, rarity: "rare", price: 0, output: 195, corruptionOnly: true },
  { name: "GLITCH-MK4", type: "building", variant: 11, rarity: "rare", price: 0, output: 205, corruptionOnly: true },
  { name: "HEX-SHARD", type: "astro", variant: 11, rarity: "epic", price: 0, output: 540, corruptionOnly: true },
  { name: "RIFT-WALKER", type: "battle", variant: 11, rarity: "epic", price: 0, output: 560, corruptionOnly: true },
  { name: "VOID-WEAVER", type: "astro", variant: 11, rarity: "legendary", price: 0, output: 1750, corruptionOnly: true },
  { name: "OBELISK-9", type: "building", variant: 11, rarity: "legendary", price: 0, output: 1820, corruptionOnly: true },
];

export const CORRUPTION_INDEX_DROIDS: DroidDef[] = [
  ...ALL_DROIDS,
  ...FUSION_ONLY,
  ...CORRUPTION_DROIDS,
];


/** v1.4.0 Expedition Event exclusive droids (cannot be obtained anywhere else; original non-IP designs). */
export const EXPEDITION_DROIDS: DroidDef[] = [
  { name: "ATLAS-7", type: "astro", variant: 1, rarity: "rare", price: 0, output: 190, expeditionOnly: true },
  { name: "ROVER-K2", type: "building", variant: 1, rarity: "rare", price: 0, output: 200, expeditionOnly: true },
  { name: "SCOUT-V9", type: "battle", variant: 1, rarity: "epic", price: 0, output: 520, expeditionOnly: true },
  { name: "DRIFT-ARC", type: "astro", variant: 1, rarity: "epic", price: 0, output: 550, expeditionOnly: true },
  { name: "HORIZON-X", type: "battle", variant: 1, rarity: "legendary", price: 0, output: 1720, expeditionOnly: true },
];

export const ICONIC_DROIDS: DroidDef[] = [
  { name: "R2-D2", type: "astro", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "double_job_rewards", shardPrice: 200, passive: "+50% mission credits & chips", overdrive: "×2.5 mission rewards & +1 active mission slot" },
  { name: "BB-8", type: "astro", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "double_building_speed", shardPrice: 200, passive: "+40% build speed on all stations", overdrive: "×2.5 build speed & auto-starts next Storage droid" },
  { name: "C-3PO", type: "astro", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "double_credits", shardPrice: 200, passive: "+35% global floor income", overdrive: "×2.5 global income & +25% offline earnings rate" },
  { name: "IG-11", type: "battle", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "shards", shardPrice: 200, passive: "+25% mission shard chance", overdrive: "100% mission shard drop & ×2 shards dropped" },
  { name: "Chopper", type: "astro", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "double_tap_power", shardPrice: 200, passive: "+50% tap power & build cut", overdrive: "×2.5 tap power & +50% Auto-Tap duration" },
  { name: "D-O", type: "building", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "double_fusion_building_speed", shardPrice: 200, passive: "+50% fusion build speed", overdrive: "×2.5 fusion speed & +1 fusion slot" },
  { name: "Mister Bones", type: "battle", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "gives_shards_from_jobs", shardPrice: 200, passive: "+5% chip upgrade odds (pity at 8 fails)", overdrive: "+10% upgrade odds & 25% chip refund on fails" },
  { name: "WG-22", type: "battle", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "halves_job_speed", shardPrice: 200, passive: "-25% mission duration", overdrive: "½ mission time & missions never fail" },
  { name: "CB-23", type: "astro", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "doubles_critical_chance", shardPrice: 200, passive: "+10% crit chance & +0.5× crit mult", overdrive: "×2 crit chance & crits shave extra build time" },
  { name: "DJ-R3X", type: "building", variant: 1, rarity: "iconic", price: 0, output: 2, iconic: true, boost: "halves_shop_price", shardPrice: 200, passive: "20% off belt prices & better rare odds", overdrive: "50% off belt prices & slower belt scroll speed" },
];

export function findDroidDef(type: TypeId, variant: Variant): DroidDef | undefined {
  const exact = ALL_DROIDS.find((d) => d.type === type && d.variant === variant)
    || ICONIC_DROIDS.find((d) => d.type === type && d.variant === variant)
    || FUSION_ONLY.find((d) => d.type === type && d.variant === variant);
  if (exact) return exact;
  const base = ALL_DROIDS.find((d) => d.type === type && d.variant === 1)
    || FUSION_ONLY.find((d) => d.type === type);
  if (!base) return undefined;
  return {
    ...base,
    variant,
    price: Math.floor(base.price * variantMult(variant)),
    output: Math.round(base.output * variantMult(variant) * 10) / 10,
  };
}

export function findByName(name: string): DroidDef | undefined {
  const key = name.trim().toLowerCase();
  const match = (d: DroidDef) => d.name.trim().toLowerCase() === key;
  return ALL_DROIDS.find(match)
    || GACHA_DROIDS.find(match)
    || CORRUPTION_DROIDS.find(match)
    || EXPEDITION_DROIDS.find(match)
    || ICONIC_DROIDS.find(match)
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
