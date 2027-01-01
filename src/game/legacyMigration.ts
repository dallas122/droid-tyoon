/**
 * Isolated legacy compatibility layer for migrating pre-v1.7.0 saves,
 * save codes, and storage keys into Tavren Forge.
 *
 * This file is the single place that holds legacy unit names, role IDs,
 * field names, save-code prefixes, and storage identifiers.
 */

export const LEGACY_SAVE_CODE_PREFIX = "DT1:";

export const LEGACY_STORAGE = {
  key: "droid-tycoon",
  keyBak: "droid-tycoon-bak",
  file: "droid-save.json",
  fileBak: "droid-save.bak.json",
  dbName: "droid-tycoon",
  audioKey: "droid-audio",
  bundleVersionKey: "droid-bundle-version",
} as const;

export const LEGACY_ROLE_MAP: Record<string, "vanguard" | "navigator" | "building"> = {
  battle: "vanguard",
  astro: "navigator",
  building: "building",
};

export const LEGACY_EXPEDITION_ROUTE_MAP: Record<string, "drift_belt" | "nebula_vault" | "deep_trench"> = {
  outer_rim: "drift_belt",
  drift_belt: "drift_belt",
  nebula_vault: "nebula_vault",
  deep_trench: "deep_trench",
};

export const LEGACY_UNIT_NAME_MAP: Record<string, string> = {
  "R2-D2": "ORRIN-STAR",
  "BB-8": "KIVO-ORBIT",
  "C-3PO": "AURELIA-9",
  "IG-11": "VANTA-JUDGE",
  "Chopper": "RUST-SPARK",
  "D-O": "WOBBLE-NIX",
  "Mister Bones": "IRON-RATTLE",
  "WG-22": "MERCURY-31",
  "CB-23": "FORTUNE-CORE",
  "DJ-R3X": "SONATA-V5",
  "Imperial Probe": "LANTERN-04",
  "B1 Battle": "KORV-10",
  "DRK-1 Probe": "NIR-LENS",
  "ID10": "VECTOR-6",
  "B1 Security": "KORV-20 Warden",
  "HOV-R": "SKIFF-3",
  "VECT-ARM": "PINCER-8",
  "NAV-EX": "MERIDIAN-5",
  "B1 Heavy": "KORV-30 Breacher",
  "B2 Heavy": "THORN-40",
  "B2 Super": "THORN-60",
  "Strike-Orb": "HALO-SPIKE",
  "HAUL-R": "TUG-11",
  "LNG-SHOT": "FARLINE-9",
  "B2-RP": "THORN-80",
  "Cyclo-Grav": "GYRE-7",
  "OPTI-STRK": "PRISM-LANCE",
  "IG": "RAVEN-K9",
  "KX": "BASTION-12",
  "CB": "MICA-1",
  "R3": "LUMEN-03",
  "R5": "LUMEN-05",
  "R8": "LUMEN-08",
  "R4": "LUMEN-04",
  "2BB": "TWIN-SPARK",
  "A-LT": "ZEPHYR-2",
  "R9": "LUMEN-09",
  "BB": "SPHERE-4",
  "R2": "LUMEN-02",
  "R6": "LUMEN-06",
  "TRAK-R": "TREAD-6",
  "ORB-WALKER": "STRIDE-ORB",
  "UTIL-TEC": "MULTI-8",
  "MPH": "DASH-14",
  "BB9": "UMBRA-SPHERE",
  "R7": "LUMEN-07",
  "DRFT-R": "GLIDER-5",
  "Cyclens": "IRIS-10",
  "MO-TRAK": "ROAM-12",
  "TRI-TEK": "TRINE-3",
  "ECG": "PULSE-CORE",
  "Gonk": "VOLT-CRATE",
  "Pit": "SPARK-SPRIG",
  "Mouse": "SKITTER-1",
  "BDX Explorer": "TRAIL-STRIDER",
  "ARG": "CLAMP-4",
  "Senate Hovercam": "AERO-LENS",
  "B-U4D": "HOPPER-6",
  "BAL-CORE": "EQUIL-3",
  "ROLL-R": "TUMBLE-7",
  "EG-58": "ANVIL-58",
  "Groundmech": "TERRAN-8",
  "LO": "PIP-LOOM",
  "Amp Walker": "COIL-STILT",
  "SEN-TRI": "WATCH-6",
  "OPTI-POD": "NEXO-POD",
  "Gunrunner": "CARGO-JACK",
  "EGL": "TALON-2",
  "KT": "KESTREL-4",
  "Proto-Roller": "COG-WHEEL",
  "Mecha-Droid": "TITAN-FRAME",
  "MONO-WLKR": "PEG-STRIDER",
  "JO9-4MN": "MOSAIC-9",
  "PLNK": "SLAB-5",
  "Snow Mouse": "FROST-SKITTER",
  "RIC": "FERRO-3",
  "Loadlifter": "GANTRY-10",
  "LEP": "FERRY-8",
  "RIC-2000": "FERRO-90",
  "LFT-3R": "LIFT-BULWARK",
  "BTL-R": "STEEL-HOST",
  "ARM-CORE": "CORE-PLATE",
  "OPT-AR": "SIGHT-ARC",
  "ORB-XL": "BIG-HALO",
  "TOR-Q": "TWIST-CORE",
  "SRV-O": "SERVO-MONARCH",
  "X-ONK": "THUNDER-KEG",
  "AX-L": "AXLE-WARDEN",
  "Quad Sentry": "FOUR-SPIRE",
  "ZRO-TEC": "NULLPOINT-2",
  "SCRP-R": "RECLAIM-6",
  "BI-BIT": "DUO-BYTE",
  "QIK-BIT": "SWIFT-BYTE",
  "HV-EE": "GRANITE-3",
  "AXI-POD": "AXIS-NEST",
  "MO-TRO": "DRIVE-LINER",
  "SKM-MR": "WAVE-SKATER",
  "Ion Probe": "ARC-SEEKER",
  "WHL-EX": "RIMRUN-4",
  "N-UL": "BLANK-ECHO",
  "STRD-3": "LONG-STRIDE",
  "RO-TOR": "SPIN-VANE",
  "FUS-3": "MERGE-CORE",
  "RIV-3T": "SEAM-KNIGHT",
  "LUG-G": "CARRY-MAX",
  "LOW-MO": "SLOW-GIANT",
  "ROVER-K2": "ROVER-M7",
  "GNK": "VOLT-CRATE",
  "GNK Power Droid": "VOLT-CRATE",
  "IG-88": "VANTA-JUDGE",
};

const LEGACY_UNIT_NAME_LOWER: Record<string, string> = Object.fromEntries(
  Object.entries(LEGACY_UNIT_NAME_MAP).map(([k, v]) => [k.toLowerCase(), v]),
);

export function migrateLegacyRole(role: unknown): "vanguard" | "navigator" | "building" {
  if (typeof role === "string") {
    const mapped = LEGACY_ROLE_MAP[role];
    if (mapped) return mapped;
    if (role === "vanguard" || role === "navigator" || role === "building") return role;
  }
  return "vanguard";
}

export function migrateLegacyUnitName(name: unknown): string {
  if (typeof name !== "string") return "";
  const exact = LEGACY_UNIT_NAME_MAP[name];
  if (exact) return exact;
  const trimmed = name.trim();
  const ci = LEGACY_UNIT_NAME_LOWER[trimmed.toLowerCase()];
  return ci ?? name;
}

export function migrateLegacyExpeditionRoute(routeId: unknown): "drift_belt" | "nebula_vault" | "deep_trench" {
  if (typeof routeId === "string" && routeId in LEGACY_EXPEDITION_ROUTE_MAP) {
    return LEGACY_EXPEDITION_ROUTE_MAP[routeId]!;
  }
  return "drift_belt";
}

function dedupeStrings(arr: unknown): string[] {
  if (!Array.isArray(arr)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of arr) {
    if (typeof item !== "string") continue;
    const mapped = migrateLegacyUnitName(item);
    if (!seen.has(mapped)) {
      seen.add(mapped);
      out.push(mapped);
    }
  }
  return out;
}

function migrateBotList(arr: unknown) {
  if (!Array.isArray(arr)) return;
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.name === "string") rec.name = migrateLegacyUnitName(rec.name);
    if (typeof rec.type === "string") rec.type = migrateLegacyRole(rec.type);
    if (typeof rec.section === "string") rec.section = migrateLegacyRole(rec.section);
  }
}

/**
 * Migrate a parsed raw save object in-place from pre-v1.7.0 format (field names,
 * role IDs, unit names, Index keys, Corruption Index, recipes, missions,
 * expeditions, Arena squads) into v1.7.0 Tavren Forge format.
 * Safe and idempotent to call multiple times.
 */
export function migrateLegacySaveData(raw: Record<string, unknown>): void {
  // 1. Top-level field renames
  if (!Array.isArray(raw.bots) && Array.isArray(raw.droids)) {
    raw.bots = raw.droids;
  }
  delete raw.droids;

  if (typeof raw.maxBots !== "number" && typeof raw.maxDroids === "number") {
    raw.maxBots = raw.maxDroids;
  }
  delete raw.maxDroids;

  // 2. Unit lists (bots, storage, builds, fusionBuilds, shop.offers)
  migrateBotList(raw.bots);
  migrateBotList(raw.storage);
  migrateBotList(raw.builds);
  migrateBotList(raw.fusionBuilds);
  if (raw.shop && typeof raw.shop === "object") {
    const shop = raw.shop as Record<string, unknown>;
    migrateBotList(shop.offers);
    if (shop.iconic && typeof shop.iconic === "object") migrateBotList([shop.iconic]);
  }

  // 3. Rebirth requirements
  if (Array.isArray(raw.rebirthNeed)) {
    for (const req of raw.rebirthNeed) {
      if (req && typeof req === "object") {
        const rec = req as Record<string, unknown>;
        if (typeof rec.name === "string") rec.name = migrateLegacyUnitName(rec.name);
      }
    }
  }

  // 4. Index (seen: Record<"role:name", Variant[]>)
  if (raw.seen && typeof raw.seen === "object" && !Array.isArray(raw.seen)) {
    const oldSeen = raw.seen as Record<string, unknown>;
    const newSeen: Record<string, number[]> = {};
    for (const [k, val] of Object.entries(oldSeen)) {
      if (!Array.isArray(val)) continue;
      const sep = k.indexOf(":");
      let nextKey = k;
      if (sep > 0) {
        const role = migrateLegacyRole(k.slice(0, sep));
        const name = migrateLegacyUnitName(k.slice(sep + 1));
        nextKey = `${role}:${name}`;
      }
      const existing = newSeen[nextKey] ?? [];
      for (const v of val) {
        if (typeof v === "number" && Number.isFinite(v) && !existing.includes(v)) {
          existing.push(v);
        }
      }
      newSeen[nextKey] = existing;
    }
    raw.seen = newSeen;
  }

  // 5. Owned Iconics & unlocked fusion recipes
  if (Array.isArray(raw.ownedIconics)) {
    raw.ownedIconics = dedupeStrings(raw.ownedIconics);
  }
  if (Array.isArray(raw.unlockedRecipes)) {
    raw.unlockedRecipes = dedupeStrings(raw.unlockedRecipes);
  }

  // 6. Roll popups
  for (const k of ["upgradeRoll", "prismRoll"]) {
    const roll = raw[k];
    if (roll && typeof roll === "object") {
      const rec = roll as Record<string, unknown>;
      if (typeof rec.name === "string") rec.name = migrateLegacyUnitName(rec.name);
    }
  }

  // 7. Stats field renames
  if (raw.stats && typeof raw.stats === "object") {
    const st = raw.stats as Record<string, unknown>;
    const statRenames: [string, string][] = [
      ["droidsBought", "botsBought"],
      ["droidsBuilt", "botsBuilt"],
      ["droidsSold", "botsSold"],
      ["droidsScrapped", "botsScrapped"],
    ];
    for (const [oldK, newK] of statRenames) {
      if (typeof st[newK] !== "number" && typeof st[oldK] === "number") {
        st[newK] = st[oldK];
      }
      delete st[oldK];
    }
  }

  // 8. Mission notices & minigames / jobs
  if (Array.isArray(raw.missionNotices)) {
    for (const notice of raw.missionNotices) {
      if (notice && typeof notice === "object") {
        const rec = notice as Record<string, unknown>;
        if (typeof rec.botId !== "string" && typeof rec.droidId === "string") {
          rec.botId = rec.droidId;
        }
        delete rec.droidId;
      }
    }
  }
  if (Array.isArray(raw.minigames)) {
    for (const mg of raw.minigames) {
      if (mg && typeof mg === "object") {
        const rec = mg as Record<string, unknown>;
        if (typeof rec.role === "string") rec.role = migrateLegacyRole(rec.role);
        if (typeof rec.type === "string") rec.type = migrateLegacyRole(rec.type);
      }
    }
  }

  // 9. Event data: Corruption Index, Expedition, Arena
  if (raw.eventData && typeof raw.eventData === "object") {
    const ev = raw.eventData as Record<string, unknown>;

    if (ev.corruption && typeof ev.corruption === "object") {
      const c = ev.corruption as Record<string, unknown>;
      if (Array.isArray(c.seen)) c.seen = dedupeStrings(c.seen);
      if (Array.isArray(c.claimedEntries)) c.claimedEntries = dedupeStrings(c.claimedEntries);
    }

    if (ev.expedition && typeof ev.expedition === "object") {
      const exp = ev.expedition as Record<string, unknown>;
      if (!Array.isArray(exp.discoveredBots) && Array.isArray(exp.discoveredDroids)) {
        exp.discoveredBots = exp.discoveredDroids;
      }
      delete exp.discoveredDroids;
      if (Array.isArray(exp.discoveredBots)) {
        exp.discoveredBots = dedupeStrings(exp.discoveredBots);
      }
      if (exp.active && typeof exp.active === "object") {
        const act = exp.active as Record<string, unknown>;
        if (typeof act.routeId === "string") {
          act.routeId = migrateLegacyExpeditionRoute(act.routeId);
        }
        if (!Array.isArray(act.botIds) && Array.isArray(act.droidIds)) {
          act.botIds = act.droidIds;
        }
        delete act.droidIds;
      }
      if (exp.lastResult && typeof exp.lastResult === "object") {
        const lr = exp.lastResult as Record<string, unknown>;
        if (typeof lr.routeId === "string") {
          lr.routeId = migrateLegacyExpeditionRoute(lr.routeId);
        }
        if (lr.mutatedBotName === undefined && lr.mutatedDroidName !== undefined) {
          lr.mutatedBotName = lr.mutatedDroidName;
        }
        delete lr.mutatedDroidName;
        if (typeof lr.mutatedBotName === "string") {
          lr.mutatedBotName = migrateLegacyUnitName(lr.mutatedBotName);
        }
        if (lr.droppedBotName === undefined && lr.droppedDroidName !== undefined) {
          lr.droppedBotName = lr.droppedDroidName;
        }
        delete lr.droppedDroidName;
        if (typeof lr.droppedBotName === "string") {
          lr.droppedBotName = migrateLegacyUnitName(lr.droppedBotName);
        }
      }
    }

    if (ev.arena && typeof ev.arena === "object") {
      const arena = ev.arena as Record<string, unknown>;
      if (arena.activeBattle && typeof arena.activeBattle === "object") {
        const ab = arena.activeBattle as Record<string, unknown>;
        if (Array.isArray(ab.squad)) {
          for (const unit of ab.squad) {
            if (unit && typeof unit === "object") {
              const u = unit as Record<string, unknown>;
              if (typeof u.name === "string") u.name = migrateLegacyUnitName(u.name);
            }
          }
        }
      }
    }
  }
}
