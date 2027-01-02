import React from "react";

import { TYPES, ALL_BOTS, FUSION_ONLY, CORRUPTION_BOTS, CORRUPTION_INDEX_BOTS, } from "@/game/catalog";
import {
  CORRUPTION_INDEX_MILESTONES, corruptionEntryRewardFor, claimCorruptionIndexEntry, claimCorruptionIndexTier, claimLegacyCorruptionTrack, corruptionIndexProgress, CORRUPTION_INDEX_TIERS, claimAllCorruptionIndexEntries, claimCorruptionMilestone, } from "@/game/sim";
import { isWeeklyEventActive } from "@/game/weeklyEvents";

import { findCosmetic } from "@/game/cosmetics";

import { commit, getGame } from "@/game/store";

import { playSfx } from "@/game/sound";

import type { GameState, Rarity } from "@/game/types";

import { botPhoto } from "@/components/ui/formatters";
import { Card } from "@/components/ui/GamePrimitives";

export function CorruptionIndexTiersCard({ game, compact = false }: { game: GameState; compact?: boolean }) {
  const claimed = new Set(game.eventData?.corruption?.claimedIndexTiers ?? []);
  const count = corruptionIndexProgress(game);
  const total = CORRUPTION_INDEX_BOTS.length;
  const voidTheme = findCosmetic("theme-corrupted-void");
  return (
    <Card title="Corruption Index Completion">
      <p className="text-xs text-mute">
        Completion tiers follow your Corruption Index (<span className="font-semibold text-paper tabular-nums">{count}/{total}</span>). Claimable any week, once each · never resets.
      </p>
      {(game.eventData?.corruption?.legacyTrackPending?.length ?? 0) > 0 && (
        <button
          type="button"
          className="w-full rounded-full bg-brass py-2 text-xs font-bold text-ink"
          onClick={() => { playSfx("ui"); commit(claimLegacyCorruptionTrack(getGame())); }}
        >
          Claim Previous Corruption Track · {game.eventData!.corruption!.legacyTrackPending!.map((id) => id.toUpperCase()).join(", ")}
        </button>
      )}
      <div className="flex flex-col gap-1.5">
        {CORRUPTION_INDEX_TIERS.map((t) => {
          const done = claimed.has(t.id);
          const ready = !done && count >= t.goal;
          const pct = Math.min(100, Math.round((count / t.goal) * 100));
          const rewardText = t.cosmeticReward
            ? `Exclusive: ${voidTheme?.name ?? "Corruption Void"} theme`
            : [t.shards ? `${t.shards} shards` : "", t.prisms ? `${t.prisms} Prisms` : ""].filter(Boolean).join(" + ");
          return (
            <div key={t.id} className={"rounded-md px-2.5 py-2 text-xs " + (ready ? "bg-rose-500/15 ring-1 ring-rose-500/70" : "bg-raised/70")}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-paper">{t.label}</span>
                  <span className="ml-1.5 text-mute">({t.pct}% · {t.goal}/{total}) · {rewardText}</span>
                </div>
                {done ? (
                  <span className="shrink-0 font-semibold text-brass">✓ Claimed</span>
                ) : ready ? (
                  <button
                    type="button"
                    className="shrink-0 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-bold text-ink"
                    onClick={() => { playSfx("ui"); commit(claimCorruptionIndexTier(getGame(), t.id)); }}
                  >
                    Claim
                  </button>
                ) : (
                  <span className="shrink-0 tabular-nums text-mute">{Math.min(count, t.goal)}/{t.goal}</span>
                )}
              </div>
              {!done && !ready && !compact && (
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink">
                  <div className="h-full bg-rose-500" style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function CorruptionIndexPanel({ game }: { game: GameState }) {
  const c = game.eventData?.corruption;
  const seenSet = new Set(c?.seen ?? []);
  const claimedSet = new Set(c?.claimedEntries ?? []);
  const claimedMilestones = new Set(c?.claimedMilestones ?? []);
  const totalCount = CORRUPTION_INDEX_BOTS.length;
  const seenCount = seenSet.size;
  const unclaimedNames = Array.from(seenSet).filter((n) => !claimedSet.has(n));
  const unclaimedShards = unclaimedNames.reduce((sum, n) => sum + corruptionEntryRewardFor(n), 0);
  const active = isWeeklyEventActive("corruption");
  const rarityOrder: Exclude<Rarity, "iconic">[] = ["common", "uncommon", "rare", "epic", "legendary"];
  const catalogBots = [...ALL_BOTS, ...FUSION_ONLY];

  return (
    <div className="flex flex-col gap-3">
      <Card title="Corruption Index">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-mute">
            Discovered <span className="font-semibold text-paper tabular-nums">{seenCount}/{totalCount}</span> Corrupted bots · Persists permanently
          </p>
          <span className={"shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold " + (active ? "bg-rose-500/25 text-rose-300 border border-rose-500/60" : "bg-raised text-mute")}>
            {active ? "Event Active" : "Inactive"}
          </span>
        </div>
        {unclaimedNames.length > 0 && (
          <button
            type="button"
            className="mt-1 w-full rounded-full bg-rose-500 py-2 text-xs font-bold text-ink"
            onClick={() => { playSfx("ui"); commit(claimAllCorruptionIndexEntries(getGame())); }}
          >
            Claim All {unclaimedNames.length} Entries · +{unclaimedShards} Shards
          </button>
        )}
      </Card>

      <CorruptionIndexTiersCard game={game} />

      <Card title="Corruption Milestones">
        <div className="flex flex-col gap-1.5">
          {CORRUPTION_INDEX_MILESTONES.map((m) => {
            const done = claimedMilestones.has(m.id);
            const ready = !done && seenCount >= m.goal;
            const pct = Math.min(100, Math.round((seenCount / m.goal) * 100));
            const rewardText = [m.shards ? `+${m.shards} shards` : "", m.prisms ? `+${m.prisms} Prisms` : ""].filter(Boolean).join(" & ");
            return (
              <div key={m.id} className={"rounded-md px-2.5 py-2 text-xs " + (ready ? "bg-rose-500/15 ring-1 ring-rose-500/70" : "bg-raised/70")}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-paper">{m.label}</span>
                    <span className="ml-1.5 text-mute">{rewardText}</span>
                  </div>
                  {done ? (
                    <span className="shrink-0 font-semibold text-brass">✓ Claimed</span>
                  ) : ready ? (
                    <button
                      type="button"
                      className="shrink-0 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-bold text-ink"
                      onClick={() => { playSfx("ui"); commit(claimCorruptionMilestone(getGame(), m.id)); }}
                    >
                      Claim
                    </button>
                  ) : (
                    <span className="shrink-0 tabular-nums text-mute">{Math.min(seenCount, m.goal)}/{m.goal}</span>
                  )}
                </div>
                {!done && !ready && (
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink">
                    <div className="h-full bg-rose-500" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Pull-Only Corrupted Bots">
        <p className="text-xs text-mute">Exclusive to the Corruption Pull during the Corruption event (Sunday–Tuesday).</p>
        <div className="grid grid-cols-2 gap-2">
          {CORRUPTION_BOTS.map((d) => {
            const unlocked = seenSet.has(d.name);
            const claimed = claimedSet.has(d.name);
            const reward = corruptionEntryRewardFor(d.name);
            return (
              <div
                key={d.name}
                className={"flex flex-col gap-1 rounded-md border p-2 text-xs " + (unlocked ? "corrupted-card border-rose-500/80" : "border-line/60 bg-raised/50 opacity-70")}
              >
                <div className="flex items-center gap-2">
                  <img
                    src={botPhoto(d.name, d.type, d.rarity)}
                    alt=""
                    className={"h-8 w-8 shrink-0 rounded-sm object-cover " + (unlocked ? "" : "brightness-0 opacity-40")}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-paper">{unlocked ? d.name : "???"}</p>
                    <p className="text-[10px] capitalize text-mute">{d.rarity} · {TYPES[d.type].name}</p>
                  </div>
                </div>
                {unlocked && !claimed ? (
                  <button
                    type="button"
                    className="mt-0.5 rounded-full bg-rose-500 py-1 text-[10px] font-bold text-ink"
                    onClick={() => { playSfx("ui"); commit(claimCorruptionIndexEntry(getGame(), d.name)); }}
                  >
                    Claim +{reward} Shards
                  </button>
                ) : (
                  <span className="text-[10px] text-mute">{claimed ? "✓ Claimed" : `Reward: +${reward} shards`}</span>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {rarityOrder.map((rar) => {
        const list = catalogBots.filter((d) => d.rarity === rar);
        const foundInRar = list.filter((d) => seenSet.has(d.name)).length;
        return (
          <Card key={rar} title={`${rar.charAt(0).toUpperCase() + rar.slice(1)} Corrupted (${foundInRar}/${list.length})`}>
            <div className="grid grid-cols-2 gap-1.5">
              {list.map((d) => {
                const unlocked = seenSet.has(d.name);
                const claimed = claimedSet.has(d.name);
                const reward = corruptionEntryRewardFor(d.name);
                return (
                  <div
                    key={d.name}
                    className={"flex items-center justify-between gap-1.5 rounded-md border px-2 py-1.5 text-[11px] " + (unlocked ? "border-rose-500/60 bg-rose-950/35" : "border-line/50 bg-raised/40 opacity-65")}
                  >
                    <span className="min-w-0 truncate font-medium text-paper">
                      {unlocked ? "◈ " : "○ "}{unlocked ? d.name : "???"}
                    </span>
                    {unlocked && !claimed ? (
                      <button
                        type="button"
                        className="shrink-0 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-ink"
                        onClick={() => { playSfx("ui"); commit(claimCorruptionIndexEntry(getGame(), d.name)); }}
                      >
                        +{reward}
                      </button>
                    ) : (
                      <span className="shrink-0 text-[10px] text-mute">{claimed ? "✓" : `+${reward}`}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
