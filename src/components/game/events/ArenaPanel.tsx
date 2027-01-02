import React, { useState, useEffect } from "react";

import { ARENA_ATTEMPT_REGEN_SEC, ARENA_BOSSES, ARENA_MAX_ATTEMPTS, ARENA_MAX_SQUAD, computeArenaUnitStats, findArenaBoss, getQualifyingArenaBots, isArenaBossUnlocked, startArenaBattle as simStartArenaBattle, actInArenaBattle as simActInArenaBattle, leaveArenaBattle as simLeaveArenaBattle, } from "@/game/sim";

import { commit, getGame } from "@/game/store";

import { playSfx } from "@/game/sound";

import type { GameState } from "@/game/types";

import { formatTime } from "@/components/ui/formatters";

export function ArenaPanel({ game }: { game: GameState }) {
  const startArenaBattle = (bossId: string, squadIds: string[]) => {
    const next = simStartArenaBattle(getGame(), bossId, squadIds);
    if (next !== getGame()) { playSfx("ui"); commit(next); }
  };
  const actInArenaBattle = (action: "attack" | "guard" | "special") => {
    const next = simActInArenaBattle(getGame(), action);
    if (next !== getGame()) {
      const won = next.eventData?.arena?.activeBattle?.status === "win";
      playSfx(won ? "rebirth" : "ui");
      commit(next);
    }
  };
  const leaveArenaBattle = () => {
    const next = simLeaveArenaBattle(getGame());
    if (next !== getGame()) { playSfx("ui"); commit(next); }
  };

  const arena = game.eventData?.arena;
  const attempts = arena?.attempts ?? ARENA_MAX_ATTEMPTS;
  const regenLeft = Math.ceil(arena?.regenLeft ?? 0);
  const clearedIds = arena?.clearedBossIds ?? [];
  const claimedIds = arena?.claimedBossIds ?? [];
  const battle = arena?.activeBattle ?? null;

  const qualifying = getQualifyingArenaBots(game);

  // Default to the highest unlocked un-cleared boss
  const defaultBossId = (ARENA_BOSSES.find((b) => isArenaBossUnlocked(game, b.id) && !clearedIds.includes(b.id)) ?? ARENA_BOSSES[0]!).id;

  const [selectedBossId, setSelectedBossId] = useState<string>(defaultBossId);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!isArenaBossUnlocked(game, selectedBossId)) {
      setSelectedBossId(defaultBossId);
    }
  }, [game, selectedBossId, defaultBossId]);

  const validSelected = selectedIds.filter((id) => qualifying.some((d) => d.id === id)).slice(0, ARENA_MAX_SQUAD);
  const selectedBoss = findArenaBoss(selectedBossId) ?? ARENA_BOSSES[0]!;

  const toggleBot = (id: string) => {
    setSelectedIds((prev) => {
      const cleaned = prev.filter((x) => qualifying.some((d) => d.id === x));
      if (cleaned.includes(id)) return cleaned.filter((x) => x !== id);
      if (cleaned.length >= ARENA_MAX_SQUAD) return [...cleaned.slice(1), id];
      return [...cleaned, id];
    });
  };

  return (
    <div className="rounded-md border border-amber-400/50 bg-amber-950/25 px-3 py-2.5 text-xs flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-amber-300">⚔ Arena Colosseum</span>
        <span className="tabular-nums text-[11px] text-mute">
          {clearedIds.length}/{ARENA_BOSSES.length} Bosses · {attempts}/{ARENA_MAX_ATTEMPTS} Attempts
          {attempts < ARENA_MAX_ATTEMPTS && regenLeft > 0 ? ` (${formatTime(regenLeft)})` : ""}
        </span>
      </div>

      {battle ? (
        <div className="flex flex-col gap-2">
          {/* Boss Header */}
          <div className="rounded-md border border-amber-400/40 bg-ink/70 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-semibold text-paper">{battle.bossName}</div>
                <div className="text-[10px] text-mute">
                  Round {battle.round} · ATK {battle.bossAtk} · DEF {battle.bossDef} · SPD {battle.bossSpd}
                  {battle.bossStaggered ? " · Staggered (-20% ATK)" : ""}
                </div>
              </div>
              <span className="tabular-nums text-xs font-bold text-rose-400">
                {battle.bossHp}/{battle.bossMaxHp} HP
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-raised">
              <div
                className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                style={{ width: `${Math.max(0, Math.min(100, (battle.bossHp / Math.max(1, battle.bossMaxHp)) * 100))}%` }}
              />
            </div>
          </div>

          {/* Squad Status */}
          <div className="grid grid-cols-1 gap-1.5">
            {battle.squad.map((u, idx) => {
              const isActive = battle.status === "ongoing" && idx === battle.activeSquadIndex && u.hp > 0;
              const hpPct = Math.max(0, Math.min(100, (u.hp / Math.max(1, u.maxHp)) * 100));
              return (
                <div
                  key={u.id}
                  className={`rounded-md border px-2 py-1.5 ${
                    u.hp <= 0
                      ? "border-line/40 bg-ink/30 opacity-50"
                      : isActive
                        ? "border-amber-400 bg-amber-500/15"
                        : "border-line/60 bg-ink/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-semibold text-paper truncate">
                      {isActive ? "▶ " : ""}{u.name}
                      {u.relic ? " ✦" : ""}{u.corrupted ? " ◈" : ""}
                    </span>
                    <span className="tabular-nums text-mute shrink-0">
                      {u.hp <= 0 ? "KO" : `${u.hp}/${u.maxHp} HP`}
                      {u.guarding ? " · 🛡" : ""}
                      {u.specialCd > 0 && u.hp > 0 ? ` · CD ${u.specialCd}` : ""}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-raised">
                    <div className="h-full bg-emerald-400 transition-all" style={{ width: `${hpPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Controls */}
          {battle.status === "ongoing" ? (
            (() => {
              const activeUnit = battle.squad[battle.activeSquadIndex];
              const cd = activeUnit?.specialCd ?? 0;
              return (
                <div className="flex flex-col gap-1.5">
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => actInArenaBattle("attack")}
                      className="rounded-md bg-amber-400 px-2 py-2 text-xs font-bold text-ink"
                    >
                      ⚔ Attack
                    </button>
                    <button
                      type="button"
                      onClick={() => actInArenaBattle("guard")}
                      className="rounded-md border border-sky-400/60 bg-sky-500/20 px-2 py-2 text-xs font-semibold text-sky-200"
                    >
                      🛡 Guard
                    </button>
                    <button
                      type="button"
                      disabled={cd > 0}
                      onClick={() => actInArenaBattle("special")}
                      className="rounded-md border border-rose-400/60 bg-rose-500/25 px-2 py-2 text-xs font-semibold text-rose-100 disabled:opacity-40"
                    >
                      {cd > 0 ? `⚡ CD ${cd}` : "⚡ Special"}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => leaveArenaBattle()}
                    className="self-end text-[10px] text-mute underline"
                  >
                    Retreat
                  </button>
                </div>
              );
            })()
          ) : (
            <div className="rounded-md border border-amber-400/50 bg-ink/80 p-2 text-center">
              <div className={`text-sm font-bold ${battle.status === "win" ? "text-amber-300" : "text-rose-400"}`}>
                {battle.status === "win" ? "Victory! Boss Defeated" : "Squad Defeated"}
              </div>
              <button
                type="button"
                onClick={() => leaveArenaBattle()}
                className="mt-1.5 w-full rounded-md bg-amber-400 px-3 py-1.5 text-xs font-bold text-ink"
              >
                Return to Boss Ladder
              </button>
            </div>
          )}

          {/* Compact Battle Log */}
          <div className="rounded border border-line/50 bg-ink/50 px-2 py-1.5 text-[10px] text-mute flex flex-col gap-0.5">
            {battle.log.slice(-4).map((line, i) => (
              <div key={i} className="truncate">{line}</div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {/* 5-Boss Ladder */}
          <div className="flex flex-col gap-1">
            {ARENA_BOSSES.map((b) => {
              const unlocked = isArenaBossUnlocked(game, b.id);
              const cleared = clearedIds.includes(b.id);
              const claimed = claimedIds.includes(b.id);
              const active = selectedBoss.id === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => setSelectedBossId(b.id)}
                  className={`w-full rounded-md border px-2 py-1.5 text-left transition-colors ${
                    active
                      ? "border-amber-400 bg-amber-500/20 text-paper"
                      : unlocked
                        ? "border-line/60 bg-ink/40 text-paper/85"
                        : "border-line/30 bg-ink/20 text-mute/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold truncate">
                      T{b.tier} · {b.name}
                    </span>
                    <span className="shrink-0 text-[10px] tabular-nums">
                      {cleared ? (claimed ? "✓ Claimed" : "✓ Cleared") : unlocked ? `${b.maxHp} HP · ${b.atk} ATK` : "Locked"}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[10px] text-mute flex items-center justify-between gap-2">
                    <span>{b.title}</span>
                    <span className="text-amber-300/90 tabular-nums">
                      +{b.rewardShards}s{b.rewardPrisms > 0 ? ` · +${b.rewardPrisms}P` : ""} · +{b.rewardPoints} pts
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Squad Picker */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] text-mute">
              <span>Battle Squad ({validSelected.length}/{ARENA_MAX_SQUAD}) · No floor lock</span>
              <span className="text-[10px]">Vanguard bots only</span>
            </div>
            {qualifying.length === 0 ? (
              <div className="rounded border border-line/50 bg-ink/40 px-2 py-1.5 text-[11px] text-mute">
                No qualifying Vanguard bots on floor. Build or pull a Vanguard bot to enter!
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1 max-h-32 overflow-y-auto pr-0.5">
                {qualifying.map((d) => {
                  const chosen = validSelected.includes(d.id);
                  const st = computeArenaUnitStats(d, game.upgrades);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleBot(d.id)}
                      className={`rounded border px-2 py-1 text-left text-[10px] ${
                        chosen
                          ? "border-amber-400 bg-amber-500/20 text-paper font-semibold"
                          : "border-line/60 bg-ink/40 text-mute"
                      }`}
                    >
                      <div className="truncate text-[11px] text-paper">
                        {d.name}{d.expeditionMutation === "relic" ? " ✦" : ""}{d.variant === 11 ? " ◈" : ""}
                      </div>
                      <div className="tabular-nums text-[9px] text-mute">
                        {st.maxHp} HP · {st.atk} ATK · {st.spd} SPD
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={attempts < 1 || validSelected.length < 1 || !isArenaBossUnlocked(game, selectedBoss.id)}
            onClick={() => startArenaBattle(selectedBoss.id, validSelected)}
            className="w-full rounded-md bg-amber-400 px-3 py-2 text-xs font-bold text-ink disabled:opacity-40"
          >
            {attempts < 1
              ? `Out of Attempts (Next in ${formatTime(regenLeft || ARENA_ATTEMPT_REGEN_SEC)})`
              : `Fight ${selectedBoss.name} (${validSelected.length}/${ARENA_MAX_SQUAD})`}
          </button>
        </div>
      )}
    </div>
  );
}
