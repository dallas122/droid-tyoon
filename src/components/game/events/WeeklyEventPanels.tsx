import React from "react";

import { CORRUPTION_INDEX_BOTS } from "@/game/catalog";
import { claimWeeklyGoal, claimWeeklyEventTier, CORRUPTION_INDEX_MILESTONES } from "@/game/sim";
import {
  WEEKLY_EVENT_TIERS, WEEKLY_RESET_LABEL, getCurrentWeeklyEvent, getWeekRemainingSec, isEventWindowOpen, getEventWindowRemainingSec, getNextEventWindowSec, getNextWeeklyEvent, getScheduledWeeklyEvent, type ActiveWeeklyEvent, } from "@/game/weeklyEvents";

import { findCosmetic } from "@/game/cosmetics";

import { commit, getGame } from "@/game/store";

import type { GameState } from "@/game/types";

import { formatCountdownLong } from "@/components/ui/formatters";
import { Card } from "@/components/ui/GamePrimitives";
import { ExpeditionPanel } from "./ExpeditionPanel";
import { ArenaPanel } from "./ArenaPanel";
import { CorruptionIndexTiersCard } from "./CorruptionPanels";

export function WeeklyEventPanelSlot({ game, ev }: { game: GameState; ev: ActiveWeeklyEvent }) {
  const hasInFlightExpedition = !!game.eventData?.expedition?.active;
  if (ev.panelKind === "expedition" && ev.implemented) {
    return <ExpeditionPanel game={game} activeWeek={true} />;
  }
  if (ev.panelKind === "arena" && ev.implemented) {
    return (
      <div className="flex flex-col gap-2">
        {hasInFlightExpedition && <ExpeditionPanel game={game} activeWeek={false} />}
        <ArenaPanel game={game} />
      </div>
    );
  }
  if (!ev.implemented) {
    return (
      <div className="flex flex-col gap-2">
        {hasInFlightExpedition && <ExpeditionPanel game={game} activeWeek={false} />}
        <div className="rounded-md border border-line/70 bg-raised/70 px-3 py-2 text-xs text-mute">
          <span className="font-semibold text-paper">{ev.name}</span> mechanics arrive in <span className="font-semibold text-steel">{ev.comingInVersion ?? "a future update"}</span>. Track points &amp; shard/Prism tier rewards are live now.
        </div>
      </div>
    );
  }
  if (ev.panelKind === "corruption") {
    const c = game.eventData?.corruption;
    const seenCount = c?.seen.length ?? 0;
    const unclaimedEntries = (c?.seen ?? []).filter((n) => !(c?.claimedEntries ?? []).includes(n)).length;
    const unclaimedMilestones = CORRUPTION_INDEX_MILESTONES.filter(
      (m) => seenCount >= m.goal && !(c?.claimedMilestones ?? []).includes(m.id)
    ).length;
    return (
      <div className="flex flex-col gap-2">
      {hasInFlightExpedition && <ExpeditionPanel game={game} activeWeek={false} />}
      <div className="rounded-md border border-rose-500/50 bg-rose-950/30 px-3 py-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-rose-300">◈ Corruption Status</span>
          <span className="tabular-nums text-mute">{seenCount}/{CORRUPTION_INDEX_BOTS.length} Corrupted</span>
        </div>
        <p className="mt-1 text-[11px] text-paper/85">
          8% Belt · 8% Capsule · 5% Build Corrupted odds · Event-only <span className="font-semibold text-rose-300">Corruption Pull</span> open in the Pull tab.
        </p>
        {(unclaimedEntries > 0 || unclaimedMilestones > 0) && (
          <p className="mt-1 text-[11px] font-semibold text-brass">
            Unclaimed in Corruption Index: {unclaimedEntries > 0 ? `${unclaimedEntries} entr${unclaimedEntries === 1 ? "y" : "ies"}` : ""}{unclaimedEntries > 0 && unclaimedMilestones > 0 ? " · " : ""}{unclaimedMilestones > 0 ? `${unclaimedMilestones} milestone${unclaimedMilestones === 1 ? "" : "s"}` : ""}
          </p>
        )}
      </div>
      </div>
    );
  }
  return null;
}

export function WeeklyEventCard({ game, compactHeader = false }: { game: GameState; compactHeader?: boolean }) {
  const ev = getCurrentWeeklyEvent();
  const rem = getEventWindowRemainingSec();
  if (!isEventWindowOpen()) {
    const next = getNextWeeklyEvent();
    const scheduled = getScheduledWeeklyEvent();
    const offInner = (
      <div className="flex flex-col gap-2.5">
        <div className="rounded-lg border border-line/70 p-2.5" style={{ background: "rgba(15, 23, 42, 0.72)" }}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-paper">No event right now</span>
            <span className="text-[11px] tabular-nums text-mute">Starts in {formatCountdownLong(getNextEventWindowSec())}</span>
          </div>
          <p className="mt-1 text-xs text-paper/90">
            Weekly events run <span className="font-semibold">Sunday–Tuesday</span> (local time). Wednesday–Saturday the game plays normally.
          </p>
          <p className="mt-1 text-[11px] text-mute">
            Next event: <span className="font-semibold" style={{ color: next.accentColor }}>{next.name}</span> starts Sunday.
            {scheduled.id === "expedition" ? " An expedition already running can still finish and be claimed." : ""}
          </p>
        </div>
        {game.eventData?.expedition?.active && <ExpeditionPanel game={game} activeWeek={false} />}
        <CorruptionIndexTiersCard game={game} />
      </div>
    );
    if (compactHeader) return offInner;
    return <Card title="Weekly Event &amp; Track">{offInner}</Card>;
  }
  const evState = game.weeklyEvent;
  const points = evState?.points ?? 0;
  const claimed = evState?.claimedTiers ?? [];
  const cosmeticDef = findCosmetic(ev.exclusiveCosmeticId);

  const inner = (
    <div className="flex flex-col gap-2.5">
      <div className="rounded-lg border p-2.5" style={{ borderColor: ev.accentColor + "70", background: "rgba(15, 23, 42, 0.72)" }}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold" style={{ color: ev.accentColor }}>★ {ev.name}</span>
          <span className="text-[11px] tabular-nums text-mute">Ends in {formatCountdownLong(rem)}</span>
        </div>
        <p className="mt-1 text-xs text-paper/90">{ev.description}</p>
        {ev.id === "corruption" ? (
          <p className="mt-1 text-[11px] text-mute">
            Corruption rewards come from <span className="font-semibold text-paper">Corruption Index completion</span> (25% / 50% / 75% / 100%). Activities this week do not earn event points.
          </p>
        ) : (
          <p className="mt-1 text-[11px] text-mute">
            Points: <span className="font-semibold text-paper tabular-nums">{points}</span> · Earn by building, missions, fusions, pulls, upgrades &amp; taps · Ends Tuesday 23:59 local time
          </p>
        )}
      </div>
      <WeeklyEventPanelSlot game={game} ev={ev} />
      {ev.id === "corruption" ? (
        <CorruptionIndexTiersCard game={game} />
      ) : (
      <div className="flex flex-col gap-1.5">
        {WEEKLY_EVENT_TIERS.map((t) => {
          const isClaimed = claimed.includes(t.id);
          const ready = points >= t.goal && !isClaimed;
          const pct = Math.min(100, Math.round((points / t.goal) * 100));
          const rewardLabel = t.cosmeticReward
            ? (cosmeticDef
                ? `Exclusive: ${cosmeticDef.name}`
                : `${t.fallbackShards ?? 15} shards + ${t.fallbackPrisms ?? 3} Prisms`)
            : [t.shards ? `${t.shards} shards` : "", t.prisms ? `${t.prisms} Prisms` : ""].filter(Boolean).join(" + ");
          return (
            <div key={t.id} className={"rounded-md px-2.5 py-2 text-xs " + (ready ? "bg-brass/15 ring-1 ring-brass/70" : "bg-raised/70")}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-paper">{t.label}</span>
                  <span className="ml-1.5 text-mute">({t.goal} pts) · {rewardLabel}</span>
                </div>
                {isClaimed ? (
                  <span className="shrink-0 font-semibold text-brass">✓ Claimed</span>
                ) : ready ? (
                  <button
                    type="button"
                    className="shrink-0 rounded-full bg-brass px-3 py-1 text-[11px] font-bold text-ink"
                    onClick={() => commit(claimWeeklyEventTier(getGame(), t.id))}
                  >
                    Claim
                  </button>
                ) : (
                  <span className="shrink-0 tabular-nums text-mute">{Math.min(points, t.goal)}/{t.goal}</span>
                )}
              </div>
              {!isClaimed && !ready && (
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink">
                  <div className="h-full" style={{ width: `${pct}%`, background: ev.accentColor }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}
    </div>
  );

  if (compactHeader) return inner;
  return <Card title="Weekly Event &amp; Track">{inner}</Card>;
}

export function WeeklyGoalsCard({ game }: { game: GameState }) {
  const wg = game.weeklyGoals;
  const rem = getWeekRemainingSec();
  if (!wg || !wg.goals.length) return null;
  return (
    <Card title="Weekly Goals">
      <p className="text-xs text-mute">Resets {WEEKLY_RESET_LABEL} ({formatCountdownLong(rem)} left). Kept across Rebirth.</p>
      <div className="flex flex-col gap-2">
        {wg.goals.map((g) => {
          const ready = !g.claimed && g.progress >= g.goal;
          const pct = g.goal > 0 ? Math.min(100, Math.round((g.progress / g.goal) * 100)) : 0;
          return (
            <div key={g.id} className={"rounded-md px-3 py-2 text-xs " + (ready ? "bg-steel/15 ring-1 ring-steel/60" : "bg-raised/70")}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className={g.claimed ? "font-semibold text-brass" : "font-medium text-paper"}>
                    {g.claimed ? "✓ " : ""}{g.text}
                  </p>
                  <p className="text-[11px] text-mute">Reward: +{g.rewardText}</p>
                </div>
                {g.claimed ? (
                  <span className="shrink-0 font-semibold text-brass">Claimed</span>
                ) : ready ? (
                  <button
                    type="button"
                    className="shrink-0 rounded-full bg-steel px-3 py-1 text-[11px] font-bold text-ink"
                    onClick={() => commit(claimWeeklyGoal(getGame(), g.id))}
                  >
                    Claim
                  </button>
                ) : (
                  <span className="shrink-0 tabular-nums text-mute">{g.progress}/{g.goal}</span>
                )}
              </div>
              {!g.claimed && !ready && (
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink">
                  <div className="h-full bg-steel" style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

