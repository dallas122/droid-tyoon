import type {
  ArenaAction,
  ArenaBattleState,
  ArenaBossDef,
  ArenaUnit,
  Droid,
  GameState,
  Rarity,
  Variant,
} from "./types";

export const ARENA_MAX_SQUAD = 3;
export const ARENA_MAX_ATTEMPTS = 5;
export const ARENA_ATTEMPT_REGEN_SEC = 7200; // 1 attempt every 2 hours
export const ARENA_MAX_ROUNDS = 40;
export const ARENA_SPECIAL_COOLDOWN = 3;

export const ARENA_RARITY_BASE: Record<Rarity, { hp: number; atk: number; def: number; spd: number }> = {
  common: { hp: 100, atk: 18, def: 8, spd: 10 },
  uncommon: { hp: 135, atk: 25, def: 12, spd: 12 },
  rare: { hp: 180, atk: 34, def: 16, spd: 14 },
  epic: { hp: 245, atk: 47, def: 22, spd: 16 },
  legendary: { hp: 330, atk: 64, def: 30, spd: 18 },
  iconic: { hp: 410, atk: 80, def: 38, spd: 20 },
};

export const ARENA_VARIANT_MULT: Record<Variant, number> = {
  1: 1.0,
  2: 1.12,
  3: 1.25,
  4: 1.4,
  5: 1.58,
  6: 1.78,
  7: 2.0,
  8: 2.25,
  9: 2.6,
  10: 2.15,
  11: 2.45,
};

export const ARENA_BOSSES: readonly ArenaBossDef[] = [
  {
    id: "boss_1",
    tier: 1,
    name: "SCRAP-WARDEN MK-I",
    title: "Foundry Gatekeeper",
    signatureName: "Magnet Slam",
    accentColor: "#f59e0b",
    maxHp: 340,
    atk: 34,
    def: 10,
    spd: 11,
    rewardShards: 6,
    rewardPrisms: 0,
    rewardPoints: 10,
  },
  {
    id: "boss_2",
    tier: 2,
    name: "VOLT-SERPENT X4",
    title: "Conduit Stalker",
    signatureName: "Arc Surge",
    accentColor: "#38bdf8",
    maxHp: 640,
    atk: 52,
    def: 18,
    spd: 15,
    rewardShards: 10,
    rewardPrisms: 1,
    rewardPoints: 16,
  },
  {
    id: "boss_3",
    tier: 3,
    name: "AEGIS-COLOSSUS",
    title: "Bastion Dreadnought",
    signatureName: "Siege Barrage",
    accentColor: "#a855f7",
    maxHp: 1100,
    atk: 76,
    def: 28,
    spd: 14,
    rewardShards: 16,
    rewardPrisms: 1,
    rewardPoints: 24,
  },
  {
    id: "boss_4",
    tier: 4,
    name: "CHRONO-MANTIS",
    title: "Rift Duelist",
    signatureName: "Phase Cleave",
    accentColor: "#ec4899",
    maxHp: 1750,
    atk: 108,
    def: 38,
    spd: 22,
    rewardShards: 24,
    rewardPrisms: 2,
    rewardPoints: 34,
  },
  {
    id: "boss_5",
    tier: 5,
    name: "APEX-TITAN OMEGA",
    title: "Colosseum Sovereign",
    signatureName: "Core Nova",
    accentColor: "#ef4444",
    maxHp: 2650,
    atk: 145,
    def: 52,
    spd: 20,
    rewardShards: 36,
    rewardPrisms: 3,
    rewardPoints: 46,
  },
];

export function findArenaBoss(bossId: string): ArenaBossDef | undefined {
  return ARENA_BOSSES.find((b) => b.id === bossId);
}

/** Seeded deterministic PRNG (LCG) — returns [value in [0,1), nextState]. */
export function nextArenaRand(state: number): [number, number] {
  const next = (Math.imul(state >>> 0, 1664525) + 1013904223) >>> 0;
  return [next / 0x100000000, next];
}

export function isQualifyingArenaDroid(d: Droid, onExpedition = false): boolean {
  return d.type === "battle" && !onExpedition;
}

/**
 * Derive deterministic combat stats (HP/ATK/DEF/SPD) from existing droid properties & upgrades.
 * Qualifies all type:"battle" droids (standard, Iconic, Corrupted, Prism, Shiny, Relic, pull-only, expedition-only).
 */
export function computeArenaUnitStats(
  d: Droid,
  upgrades?: { tap?: number; money?: number }
): Omit<ArenaUnit, "id" | "name" | "rarity" | "variant" | "hp" | "guarding" | "specialCd"> {
  const base = ARENA_RARITY_BASE[d.rarity] ?? ARENA_RARITY_BASE.common;
  const rawVarMult = ARENA_VARIANT_MULT[d.variant] ?? 1;
  const varMult = d.variant === 9 && d.prismInactive ? 2.25 : rawVarMult;
  const shinyMult = d.mutated ? 1.15 : 1;
  const relicMult = d.expeditionMutation === "relic" ? 1.2 : 1;
  const iconicBonus = d.iconic && d.rarity !== "iconic" ? 1.1 : 1;
  const upgSum = (upgrades?.tap ?? 0) + (upgrades?.money ?? 0);
  const upgMult = 1 + Math.min(0.5, Math.max(0, upgSum) * 0.025);
  const totalMult = varMult * shinyMult * relicMult * iconicBonus * upgMult;

  const variantSpd = Math.min(8, Math.max(0, d.variant - 1));
  const traitSpd = (d.mutated ? 2 : 0) + (d.expeditionMutation === "relic" ? 2 : 0);

  return {
    maxHp: Math.max(1, Math.round(base.hp * totalMult)),
    atk: Math.max(1, Math.round(base.atk * totalMult)),
    def: Math.max(0, Math.round(base.def * totalMult)),
    spd: base.spd + variantSpd + traitSpd,
    mutated: !!d.mutated,
    relic: d.expeditionMutation === "relic",
    corrupted: d.variant === 11,
  };
}

export function createArenaBattle(
  boss: ArenaBossDef,
  squadDroids: Droid[],
  upgrades: GameState["upgrades"] | undefined,
  seed: number
): ArenaBattleState {
  const squad: ArenaUnit[] = squadDroids.map((d) => {
    const st = computeArenaUnitStats(d, upgrades);
    return {
      id: d.id,
      name: d.name,
      rarity: d.rarity,
      variant: d.variant,
      hp: st.maxHp,
      maxHp: st.maxHp,
      atk: st.atk,
      def: st.def,
      spd: st.spd,
      guarding: false,
      specialCd: 0,
      mutated: st.mutated,
      relic: st.relic,
      corrupted: st.corrupted,
    };
  });

  // Sort squad by speed descending for turn order
  squad.sort((a, b) => b.spd - a.spd || a.id.localeCompare(b.id));

  const battle: ArenaBattleState = {
    bossId: boss.id,
    bossName: boss.name,
    bossHp: boss.maxHp,
    bossMaxHp: boss.maxHp,
    bossAtk: boss.atk,
    bossDef: boss.def,
    bossSpd: boss.spd,
    bossStaggered: false,
    bossTurnCount: 0,
    squad,
    activeSquadIndex: 0,
    round: 1,
    rngState: (seed >>> 0) || 1337,
    status: "ongoing",
    rewardClaimed: false,
    log: [`Entered Arena vs ${boss.name} (${boss.maxHp} HP)!`],
  };

  return battle;
}

function appendLog(battle: ArenaBattleState, line: string) {
  battle.log.push(line);
  if (battle.log.length > 18) {
    battle.log = battle.log.slice(-18);
  }
}

function nextLivingIndex(squad: ArenaUnit[], afterIdx: number): number {
  for (let i = afterIdx + 1; i < squad.length; i++) {
    if (squad[i]!.hp > 0) return i;
  }
  return -1;
}

function firstLivingIndex(squad: ArenaUnit[]): number {
  for (let i = 0; i < squad.length; i++) {
    if (squad[i]!.hp > 0) return i;
  }
  return -1;
}

function runBossTurn(battle: ArenaBattleState) {
  const living = battle.squad.filter((u) => u.hp > 0);
  if (!living.length || battle.bossHp <= 0) return;

  battle.bossTurnCount += 1;
  const bossDef = findArenaBoss(battle.bossId);
  const sigName = bossDef?.signatureName ?? "Power Strike";
  const staggerMult = battle.bossStaggered ? 0.8 : 1.0;
  battle.bossStaggered = false;

  const isSignature = battle.bossTurnCount % 3 === 0;
  if (isSignature && living.length > 1) {
    let totalDmg = 0;
    for (const target of living) {
      const [r, nextR] = nextArenaRand(battle.rngState);
      battle.rngState = nextR;
      const variance = 0.92 + r * 0.16;
      const raw = (battle.bossAtk * 0.95 * staggerMult - target.def * 0.45) * variance;
      const guarded = target.guarding ? raw * 0.5 : raw;
      const dmg = Math.max(1, Math.round(guarded));
      target.hp = Math.max(0, target.hp - dmg);
      totalDmg += dmg;
    }
    appendLog(battle, `${battle.bossName} uses ${sigName} for ${totalDmg} total dmg!`);
  } else {
    // Target lowest HP% living droid
    const sorted = [...living].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.id.localeCompare(b.id));
    const target = sorted[0]!;
    const [r, nextR] = nextArenaRand(battle.rngState);
    battle.rngState = nextR;
    const variance = 0.92 + r * 0.16;
    const atkScale = isSignature ? 1.45 : 1.0;
    const raw = (battle.bossAtk * atkScale * staggerMult - target.def * 0.45) * variance;
    const guarded = target.guarding ? raw * 0.5 : raw;
    const dmg = Math.max(1, Math.round(guarded));
    target.hp = Math.max(0, target.hp - dmg);
    appendLog(
      battle,
      `${battle.bossName} ${isSignature ? `unleashes ${sigName} on` : "strikes"} ${target.name} for ${dmg}${target.guarding ? " (Guarded)" : ""}!`
    );
  }

  // Clear guarding after boss acts
  for (const u of battle.squad) {
    u.guarding = false;
  }

  if (battle.squad.every((u) => u.hp <= 0)) {
    battle.status = "loss";
    appendLog(battle, `Squad defeated by ${battle.bossName}.`);
  }
}

/**
 * Execute one player turn action for the active squad droid.
 * Pure & deterministic given battle.rngState.
 */
export function stepArenaBattle(prev: ArenaBattleState, action: ArenaAction): ArenaBattleState {
  if (prev.status !== "ongoing") return prev;
  const battle: ArenaBattleState = structuredClone(prev);

  let idx = battle.activeSquadIndex;
  if (idx < 0 || idx >= battle.squad.length || battle.squad[idx]!.hp <= 0) {
    idx = firstLivingIndex(battle.squad);
  }
  if (idx === -1) {
    battle.status = "loss";
    return battle;
  }

  const actor = battle.squad[idx]!;
  // If special is on cooldown, gracefully fall back to attack
  const effectiveAction: ArenaAction = action === "special" && actor.specialCd > 0 ? "attack" : action;

  // Decrement own special cooldown before acting (if not using special)
  if (actor.specialCd > 0) actor.specialCd = Math.max(0, actor.specialCd - 1);
  actor.guarding = false;

  if (effectiveAction === "guard") {
    actor.guarding = true;
    const heal = Math.max(1, Math.round(actor.maxHp * 0.12));
    actor.hp = Math.min(actor.maxHp, actor.hp + heal);
    appendLog(battle, `${actor.name} Guards (+50% mitigation, +${heal} HP).`);
  } else if (effectiveAction === "special") {
    const [r, nextR] = nextArenaRand(battle.rngState);
    battle.rngState = nextR;
    const variance = 0.95 + r * 0.1;
    const dmg = Math.max(1, Math.round((actor.atk * 1.75 - battle.bossDef * 0.3) * variance));
    battle.bossHp = Math.max(0, battle.bossHp - dmg);
    battle.bossStaggered = true;
    actor.specialCd = ARENA_SPECIAL_COOLDOWN;
    appendLog(battle, `${actor.name} fires Special for ${dmg} dmg (Staggered Boss)!`);
  } else {
    const [r1, nextR1] = nextArenaRand(battle.rngState);
    const [r2, nextR2] = nextArenaRand(nextR1);
    battle.rngState = nextR2;
    const crit = r1 < 0.1;
    const variance = 0.92 + r2 * 0.16;
    const raw = (actor.atk - battle.bossDef * 0.45) * variance * (crit ? 1.5 : 1);
    const dmg = Math.max(1, Math.round(raw));
    battle.bossHp = Math.max(0, battle.bossHp - dmg);
    appendLog(battle, `${actor.name} attacks for ${dmg}${crit ? " CRIT!" : "."}`);
  }

  if (battle.bossHp <= 0) {
    battle.status = "win";
    appendLog(battle, `Victory! ${battle.bossName} defeated in ${battle.round} rounds!`);
    return battle;
  }

  const nextIdx = nextLivingIndex(battle.squad, idx);
  if (nextIdx !== -1) {
    battle.activeSquadIndex = nextIdx;
    return battle;
  }

  // End of squad phase -> Boss acts
  runBossTurn(battle);
  if (battle.status !== "ongoing") return battle;

  battle.round += 1;
  if (battle.round > ARENA_MAX_ROUNDS) {
    battle.status = "loss";
    appendLog(battle, `Round limit (${ARENA_MAX_ROUNDS}) reached — Boss holds the Arena.`);
    return battle;
  }

  const first = firstLivingIndex(battle.squad);
  if (first === -1) {
    battle.status = "loss";
  } else {
    battle.activeSquadIndex = first;
  }
  return battle;
}
