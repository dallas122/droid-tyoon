import React, { useState, useEffect } from "react";

import { EXPEDITION_BOTS } from "@/game/catalog";
import {
  isCompanionBot, EXPEDITION_ROUTES, EXPEDITION_MAX_BOOSTS, EXPEDITION_BOOST_COOLDOWN_SEC, findExpeditionRoute, startExpedition, playExpeditionMinigame, claimExpedition, } from "@/game/sim";

import { commit, getGame } from "@/game/store";

import { playSfx } from "@/game/sound";

import type { GameState, ExpeditionRouteId } from "@/game/types";

import { formatTime } from "@/components/ui/formatters";

export function ExpeditionPanel({ game, activeWeek }: { game: GameState; activeWeek: boolean }) {
  const [routeId, setRouteId] = useState<ExpeditionRouteId>("drift_belt");
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [cursorPos, setCursorPos] = useState(50);
  const [lastBoostMsg, setLastBoostMsg] = useState<string | null>(null);

  const exp = game.eventData?.expedition;
  const active = exp?.active ?? null;
  const activeRoute = active ? findExpeditionRoute(active.routeId) : null;
  const canBoost = !!active && active.left > 0 && active.boostsUsed < EXPEDITION_MAX_BOOSTS && active.boostCooldownLeft <= 0;

  useEffect(() => {
    if (!canBoost) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const phase = ((now - t0) / 1100) % 2;
      const pos = phase <= 1 ? phase * 100 : (2 - phase) * 100;
      setCursorPos(pos);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [canBoost]);

  const selectedRoute = findExpeditionRoute(routeId) ?? EXPEDITION_ROUTES[0]!;
  const availableBots = game.bots.filter((d) => d.duty === "floor" && !isCompanionBot(game, d.id));
  const validPicked = pickedIds.filter((id) => availableBots.some((d) => d.id === id)).slice(0, selectedRoute.slots);
  const discovered = new Set(exp?.discoveredBots ?? []);

  const togglePick = (id: string) => {
    setPickedIds((prev) => {
      const clean = prev.filter((x) => availableBots.some((d) => d.id === x));
      if (clean.includes(id)) return clean.filter((x) => x !== id);
      if (clean.length >= selectedRoute.slots) return [...clean.slice(1), id];
      return [...clean, id];
    });
  };

  const handleBoost = () => {
    const sweet = cursorPos >= 36 && cursorPos <= 64;
    const { state, shavedSec } = playExpeditionMinigame(getGame(), sweet);
    if (shavedSec > 0) {
      playSfx(sweet ? "rebirth" : "ui");
      commit(state);
      setLastBoostMsg(sweet ? `Perfect! Shaved ${formatTime(shavedSec)}` : `Boosted! Shaved ${formatTime(shavedSec)}`);
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-md border border-sky-400/50 bg-sky-950/30 p-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-sky-300">✦ Expedition Command</span>
        <span className="tabular-nums text-mute">{discovered.size}/{EXPEDITION_BOTS.length} Exclusives · {exp?.completed ?? 0} runs</span>
      </div>

      {active && activeRoute ? (
        <div className="flex flex-col gap-2 rounded-md bg-ink/60 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-paper">{activeRoute.name}</span>
            <span className={"font-semibold tabular-nums " + (active.left <= 0 ? "text-emerald-400" : "text-sky-300")}>
              {active.left <= 0 ? "Ready to Claim!" : formatTime(active.left)}
            </span>
          </div>
          <p className="text-[11px] text-mute">
            Squad: {active.botIds.map((id) => game.bots.find((d) => d.id === id)?.name ?? id).join(", ")}
          </p>
          <div className="h-1.5 overflow-hidden rounded-full bg-raised">
            <div
              className="h-full bg-sky-400"
              style={{ width: `${Math.min(100, Math.round(((active.total - active.left) / Math.max(1, active.total)) * 100))}%` }}
            />
          </div>

          {active.left <= 0 ? (
            <button
              type="button"
              className="w-full rounded-full bg-brass py-2 text-xs font-bold text-ink"
              onClick={() => { playSfx("rebirth"); setLastBoostMsg(null); commit(claimExpedition(getGame())); }}
            >
              Claim Expedition Rewards
            </button>
          ) : (
            <div className="flex flex-col gap-1.5 rounded-md border border-sky-400/35 bg-raised/70 p-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-sky-300">⚡ Signal Boost Minigame</span>
                <span className="tabular-nums text-mute">{active.boostsUsed}/{EXPEDITION_MAX_BOOSTS} used</span>
              </div>
              {active.boostsUsed >= EXPEDITION_MAX_BOOSTS ? (
                <p className="text-[11px] text-mute">All {EXPEDITION_MAX_BOOSTS} Signal Boosts used for this run (max 30% speedup).</p>
              ) : active.boostCooldownLeft > 0 ? (
                <p className="text-[11px] tabular-nums text-mute">
                  Recalibrating signal... ready in {Math.ceil(active.boostCooldownLeft)}s (cooldown {EXPEDITION_BOOST_COOLDOWN_SEC}s).
                </p>
              ) : (
                <>
                  <div className="relative h-4 overflow-hidden rounded-full bg-ink">
                    <div className="absolute inset-y-0 left-[36%] w-[28%] bg-sky-400/35 border-x border-sky-300/70" />
                    <div
                      className="absolute inset-y-0 w-2 -translate-x-1/2 rounded-full bg-brass shadow-[0_0_8px_#f59e0b]"
                      style={{ left: `${cursorPos}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    className="w-full rounded-full bg-sky-400 py-1.5 text-xs font-bold text-ink"
                    onClick={handleBoost}
                  >
                    Tap in Sweet Spot · -10% Time
                  </button>
                </>
              )}
              {lastBoostMsg && <p className="text-[10px] font-semibold text-brass">{lastBoostMsg}</p>}
            </div>
          )}
        </div>
      ) : activeWeek ? (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-3 gap-1">
            {EXPEDITION_ROUTES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => { setRouteId(r.id); setPickedIds([]); }}
                className={"rounded-md border px-1.5 py-1.5 text-left text-[10px] " + (routeId === r.id ? "border-sky-400 bg-sky-400/20 text-paper" : "border-line/60 bg-raised/60 text-mute")}
              >
                <div className="truncate font-semibold">{r.name.split(" ")[0]}</div>
                <div className="tabular-nums">{Math.round(r.durationSec / 60)}m · {r.slots}d</div>
              </button>
            ))}
          </div>
          <div className="rounded-md bg-ink/50 px-2.5 py-2 text-[11px]">
            <p className="font-semibold text-paper">{selectedRoute.name} · {Math.round(selectedRoute.durationSec / 60)} min ({selectedRoute.slots} bot{selectedRoute.slots > 1 ? "s" : ""})</p>
            <p className="mt-0.5 text-mute">
              Guaranteed: +{selectedRoute.shards} shards{selectedRoute.prisms ? ` + ${selectedRoute.prisms} Prism${selectedRoute.prisms > 1 ? "s" : ""}` : ""} · +{selectedRoute.eventPoints} pts
            </p>
            <p className="text-sky-300">
              {Math.round(selectedRoute.mutationChance * 100)}% Relic Mutation (+35% inc) · {Math.round(selectedRoute.botChance * 100)}% Event Bot
            </p>
          </div>
          <div>
            <p className="mb-1 text-[11px] text-mute">
              Select {validPicked.length}/{selectedRoute.slots} idle floor bot{selectedRoute.slots > 1 ? "s" : ""} (locked while away):
            </p>
            {availableBots.length === 0 ? (
              <p className="text-[11px] text-faint">No idle floor bots available (companions &amp; mission bots cannot depart).</p>
            ) : (
              <div className="grid max-h-28 grid-cols-2 gap-1 overflow-y-auto pr-0.5">
                {availableBots.slice(0, 12).map((d) => {
                  const chosen = validPicked.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => togglePick(d.id)}
                      className={"truncate rounded-md border px-2 py-1 text-left text-[11px] " + (chosen ? "border-sky-400 bg-sky-400/25 font-semibold text-paper" : "border-line/50 bg-raised/60 text-mute")}
                    >
                      {chosen ? "✓ " : ""}{d.name}{d.expeditionMutation === "relic" ? " ✦" : ""}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={validPicked.length !== selectedRoute.slots}
            className="w-full rounded-full bg-sky-400 py-2 text-xs font-bold text-ink disabled:opacity-40"
            onClick={() => {
              playSfx("ui");
              commit(startExpedition(getGame(), selectedRoute.id, validPicked));
              setPickedIds([]);
            }}
          >
            Launch Expedition ({validPicked.length}/{selectedRoute.slots})
          </button>
        </div>
      ) : null}

      {exp?.lastResult && (
        <p className="rounded-md bg-ink/50 px-2 py-1.5 text-[10px] text-paper/90">
          Last run: +{exp.lastResult.shards} shards{exp.lastResult.prisms ? ` + ${exp.lastResult.prisms} Prisms` : ""}{exp.lastResult.mutatedBotName ? ` · ✦ Relic on ${exp.lastResult.mutatedBotName}` : ""}{exp.lastResult.droppedBotName ? ` · Found ${exp.lastResult.droppedBotName}` : ""}
        </p>
      )}

      <div className="flex flex-wrap gap-1 pt-0.5">
        {EXPEDITION_BOTS.map((d) => {
          const found = discovered.has(d.name);
          return (
            <span
              key={d.name}
              className={"rounded-full border px-2 py-0.5 text-[10px] " + (found ? "border-sky-400/70 bg-sky-400/20 font-semibold text-paper" : "border-line/50 bg-raised/50 text-faint")}
            >
              {found ? `✦ ${d.name}` : "???"}
            </span>
          );
        })}
      </div>
    </div>
  );
}

