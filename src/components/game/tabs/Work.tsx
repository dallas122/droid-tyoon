import React, { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  VARIANT_LABELS, findByName, findRecipe, nextRarity, rarityBuildTime, } from "@/game/catalog";
import {
  fuseBots, scrapStorage, startBuild, fusionPriceOf, queueBuild, removeBuildQueue, moveBuildQueueFront, clearBuildQueue, isRebirthNeeded, fusionInsuranceCount, PRISM_ROLL_ODDS, PRISM_REROLL_STEP, rerollPrismVariant, prismRerollCost, prismRerollCount, buildTickSpeed, effectiveFusionSlots, isCorruptedVariant, isBotOnExpedition, } from "@/game/sim";

import { commit, getGame } from "@/game/store";

import { playSfx } from "@/game/sound";

import { isHandForgeUnlocked, qualityStars } from "@/game/handForge";

import { IncidentActionStrip, IncidentFloorMarker } from "../IncidentUI";
import type {
  GameState, TypeId, Rarity, StoredBot, Bot, } from "@/game/types";

import { RARITY_COLORS, botPhoto, compact, formatTime, skipHiddenTab } from "@/components/ui/formatters";
import { QueueChips } from "@/components/ui/GamePrimitives";
import { VariantTag } from "@/components/ui/GamePrimitives";
import { BuildArms, WorkScene } from "@/components/ui/WorkScene";

export const WorkHub = React.memo(function WorkHub({
  game,
  mode,
  onMode,
  onStartHandForge,
  incidentOpen,
  onOpenIncident,
  onCloseIncident,
  onResolveIncident,
}: {
  game: GameState;
  mode: "build" | "fuse";
  onMode: (m: "build" | "fuse") => void;
  active: boolean;
  onStartHandForge: (item: StoredBot) => void;
  incidentOpen: boolean;
  onOpenIncident: () => void;
  onCloseIncident: () => void;
  onResolveIncident: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
      <div className="mb-2 flex shrink-0 gap-2">
        <button type="button" className={`flex-1 rounded-full py-2 text-sm font-semibold ${mode === "build" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => onMode("build")}>Build</button>
        <button type="button" className={`flex-1 rounded-full py-2 text-sm font-semibold ${mode === "fuse" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => onMode("fuse")}>Fuse</button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden" style={{ display: mode === "build" ? "flex" : "none" }}>
        <Build
          game={game}
          onStartHandForge={onStartHandForge}
          incidentOpen={incidentOpen}
          onOpenIncident={onOpenIncident}
          onCloseIncident={onCloseIncident}
          onResolveIncident={onResolveIncident}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden" style={{ display: mode === "fuse" ? "flex" : "none" }}><Fuse game={game} /></div>
    </div>
  );
}, skipHiddenTab);

export function PrismRerollCard({ game, bot }: { game: GameState; bot: Bot }) {
  const [confirmCost, setConfirmCost] = useState<number | null>(null);
  const cost = prismRerollCost(bot);
  const count = prismRerollCount(bot);
  const have = game.prisms ?? 0;
  const away = isBotOnExpedition(game, bot.id);
  const short = have < cost;
  const disabled = short || away;
  const confirming = confirmCost !== null && confirmCost === cost;

  return (
    <div className="mb-2 rounded-sm border border-sky-200/50 bg-raised/95 p-2.5 text-xs" data-testid="prism-reroll">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-paper">◆ Prism Reroll</p>
        <span className="rounded-full bg-slate-200/90 px-2 py-0.5 text-[10px] font-bold text-ink">◆ {compact(have)} Prisms</span>
      </div>
      <p className="mt-1 text-mute tabular-nums">
        Rerolls so far: <span className="font-semibold text-paper">{count}</span> · Each reroll costs +{PRISM_REROLL_STEP} Prisms
      </p>
      <p className="mt-1 text-[11px] font-medium text-paper leading-relaxed">
        {PRISM_ROLL_ODDS.map((o, idx) => (
          <span key={o.variant}>{idx > 0 ? " · " : ""}<VariantTag v={o.variant} /> ({Math.round(o.weight * 100)}%)</span>
        ))}
      </p>
      {confirming ? (
        <div className="mt-2" role="group" aria-label="Confirm Prism reroll">
          <p className="mb-1.5 text-paper">
            Spend <span className="font-semibold">{cost} Prisms</span> to reroll {bot.name}? It may land on the same tier.
          </p>
          <div className="flex gap-2">
            <button type="button" className="flex-1 rounded-full bg-raised py-1.5 text-xs font-semibold ring-1 ring-line" onClick={() => setConfirmCost(null)}>Cancel</button>
            <button
              type="button"
              disabled={disabled}
              className="flex-1 rounded-full bg-brass py-1.5 text-xs font-bold text-ink disabled:opacity-40"
              onClick={() => {
                const current = getGame();
                const live = current.bots.find((d) => d.id === bot.id);
                setConfirmCost(null);
                if (!live || prismRerollCost(live) !== confirmCost) return;
                const res = rerollPrismVariant(current, bot.id);
                if (res.rolled) {
                  playSfx("rebirth");
                  commit(res.state);
                }
              }}
            >
              Confirm · {cost} Prisms
            </button>
          </div>
        </div>
      ) : (
        <>
          <button
            type="button"
            disabled={disabled}
            className="mt-2 w-full rounded-full bg-gradient-to-r from-cyan-300 via-sky-200 to-violet-300 py-2 text-xs font-bold text-ink disabled:opacity-40"
            onClick={() => setConfirmCost(cost)}
          >
            Reroll Prism · {cost} Prisms
          </button>
          {away && <p className="mt-1 text-center text-[11px] text-mute">Unavailable while on an expedition.</p>}
          {!away && short && <p className="mt-1 text-center text-[11px] text-mute">Need {cost} Prisms to reroll (have {compact(have)})</p>}
        </>
      )}
    </div>
  );
}

export function Build({
  game,
  onStartHandForge,
  incidentOpen,
  onOpenIncident,
  onCloseIncident,
  onResolveIncident,
}: {
  game: GameState;
  onStartHandForge: (item: StoredBot) => void;
  incidentOpen: boolean;
  onOpenIncident: () => void;
  onCloseIncident: () => void;
  onResolveIncident: () => void;
}) {
  // Latest tap feedback drives a short pulse on active stations.
  const lastTap = (game.feedback ?? []).filter((f) => f.text.includes("build -") || /^(CRIT )?\+/.test(f.text)).slice(-1)[0];
  const tapPulse = lastTap && Date.now() - lastTap.at < 450 ? { at: lastTap.at, crit: !!lastTap.crit } : null;
  const unlocked = Math.min(3, game.upgrades.slots ?? 1);
  const needFor = (i: number) => (i === 1 ? 1 : 3);
  const [storeFilter, setStoreFilter] = useState<"all" | TypeId>("all");
  const [storeRebirthOnly, setStoreRebirthOnly] = useState(false);
  const [storeSort, setStoreSort] = useState<"newest" | "rarity" | "variant" | "name">("newest");
  const [askScrap, setAskScrap] = useState<StoredBot | null>(null);
  const RARITY_RANK: Record<string, number> = { iconic: 6, legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
  const isStoreFiltered = storeFilter !== "all" || storeRebirthOnly;
  const stored = game.storage
    .filter((item) => {
      if (storeFilter !== "all" && item.type !== storeFilter) return false;
      if (storeRebirthOnly && !isRebirthNeeded(game, item.name, item.variant)) return false;
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (storeSort === "newest") return (b.boughtAt ?? 0) - (a.boughtAt ?? 0);
      if (storeSort === "rarity") return (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0) || b.variant - a.variant;
      if (storeSort === "variant") return b.variant - a.variant || (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0);
      return (a.name ?? a.type).localeCompare(b.name ?? b.type);
    });
  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2 overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-brass">Build</h2>
        <div className="flex items-center gap-2 text-xs text-mute">
          {isHandForgeUnlocked(game) && (
            <span className="rounded-full bg-brass/15 px-2 py-0.5 font-semibold text-brass" title="Hand-Forge charges (1 per 30 min)">
              ⚒ {game.handForge?.charges ?? 0}/{game.handForge?.maxCharges ?? 3}
            </span>
          )}
          <span>{unlocked}/3 stations</span>
        </div>
      </div>
      {game.incidents?.active && (
        <div className="shrink-0">
          {!incidentOpen ? (
            <IncidentFloorMarker incident={game.incidents.active} nowMs={Date.now()} onOpen={onOpenIncident} />
          ) : (
            <IncidentActionStrip
              incident={game.incidents.active}
              nowMs={Date.now()}
              relaxedTiming={game.incidents.settings?.relaxedTiming ?? false}
              onResolve={onResolveIncident}
              onClose={onCloseIncident}
            />
          )}
        </div>
      )}
      {game.combo > 1 && <p className="text-sm text-brass">Combo x{game.combo}</p>}
      <div className="tf-two-col flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
      <div className="flex shrink-0 flex-col gap-2">
      <div className="grid grid-cols-3 gap-1.5">
        {Array.from({ length: 3 }).map((_, i) => {
          const locked = i >= unlocked;
          const b = locked ? undefined : game.builds[i];
          const pct = b ? Math.max(0, 100 - (b.left / b.total) * 100) : 0;
          return (
            <div key={i} className={`${b ? "bot-card " : ""}relative flex min-w-0 flex-col overflow-hidden rounded-md border border-steel/30 bg-ink/80 text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] ${b?.prismInactive ? "prism-inactive" : ""}`}>
              {locked ? (
                <div className="flex h-full min-h-[90px] flex-col items-center justify-center gap-0.5 px-1.5 text-center text-[10px] leading-tight text-faint">
                  <span className="text-sm">🔒</span>
                  <span className="font-medium">Station {i + 1}</span>
                  <span>Rebirth {needFor(i)}</span>
                </div>
              ) : b ? (
                <div className="flex flex-1 flex-col">
                  <BuildArms active pct={pct} name={b.name} station={i + 1} tap={tapPulse} />
                  <div className="px-1.5 py-1">
                    <div className="mb-1 flex items-center justify-between gap-1 text-[10px]">
                      <span className="truncate font-medium">{b.prismInactive ? "◇ " : isCorruptedVariant(b.variant) ? "◈ " : ""}{b.name}{b.quality ? ` ${qualityStars(b.quality)}` : ""}</span>
                      <span className="shrink-0 text-brass">{formatTime(b.left)}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-raised">
                      <div className="h-full bg-steel" style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-1 flex-col">
                  <BuildArms active={false} pct={0} station={i + 1} />
                  <div className="flex flex-1 items-center justify-center px-1.5 py-1 text-[10px] text-faint">
                    Standby
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-1 flex items-center justify-between gap-2">
          <p className="text-xs text-mute">
            Storage · {isStoreFiltered ? stored.length + "/" + game.storage.length : game.storage.length}/100
          </p>
          {isStoreFiltered && (
            <button
              type="button"
              className="text-[11px] text-steel underline"
              onClick={() => { setStoreFilter("all"); setStoreRebirthOnly(false); }}
            >
              Clear filters
            </button>
          )}
        </div>
        <QueueChips
          label="Queued"
          ids={game.buildQueue ?? []}
          nameOf={(id) => game.storage.find((s) => s.id === id)?.name ?? "bot"}
          onFront={(id) => commit(moveBuildQueueFront(getGame(), id))}
          onRemove={(id) => commit(removeBuildQueue(getGame(), id))}
          onClear={() => commit(clearBuildQueue(getGame()))}
        />
        <div className="mb-1 flex flex-wrap items-center gap-1">
          <button
            type="button"
            className={"rounded-full px-2 py-1 text-xs font-medium " + (storeRebirthOnly ? "bg-brass text-ink" : "bg-raised text-mute")}
            onClick={() => setStoreRebirthOnly((v) => !v)}
          >
            Rebirth
          </button>
          {(["all", "vanguard", "navigator", "building"] as const).map((t) => (
            <button key={t} type="button" className={"rounded-full px-2 py-1 text-xs capitalize " + (storeFilter === t ? "bg-steel text-ink" : "bg-raised text-mute")} onClick={() => setStoreFilter(t)}>
              {t === "building" ? "builder" : t}
            </button>
          ))}
        </div>
        <div className="mb-1.5 flex flex-wrap items-center gap-1">
          <span className="text-[10px] uppercase tracking-wider text-faint">Sort:</span>
          {(["newest", "rarity", "variant", "name"] as const).map((by) => (
            <button
              key={by}
              type="button"
              className={"rounded-full px-2 py-0.5 text-[11px] capitalize " + (storeSort === by ? "bg-brass/90 font-semibold text-ink" : "bg-raised text-mute")}
              onClick={() => setStoreSort(by)}
            >
              {by}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-1 pt-1 pb-1">
          {stored.length === 0 && <p className="text-xs text-faint">No bots waiting</p>}
          {stored.map((item) => {
            const baseOut = findByName(item.name ?? "")?.output ?? 5;
            const raw = rarityBuildTime(item.rarity, item.variant, baseOut);
            const speed = (1 + (game.rebirth ?? 0) * 0.25) * buildTickSpeed(game);
            const eta = Math.floor(raw / speed);
            return (
            <div key={item.id} className={`storage-row bot-card relative mb-1 flex items-center gap-2 rounded-sm bg-raised px-2 py-2 text-sm ${item.prismInactive ? "prism-inactive border border-slate-300/70 " : isCorruptedVariant(item.variant) ? "corrupted-card border border-rose-500/80 " : ""}${isRebirthNeeded(game, item.name, item.variant) ? "ring-2 ring-brass" : ""}`}>
              <img src={botPhoto(item.name, item.type, item.rarity)} alt="" className="h-10 w-10 shrink-0 rounded-sm object-cover bg-ink" />
              <span className="min-w-0 flex-1 truncate">{item.name ?? item.type}{item.prismInactive && <span className="ml-1 rounded-full bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-ink">◇ Inactive Prism</span>}{!item.prismInactive && isCorruptedVariant(item.variant) && <span className="ml-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold text-ink">◈ Corrupted</span>}{isRebirthNeeded(game, item.name, item.variant) && <span className="ml-1 rounded-full bg-brass px-1.5 py-0.5 text-[9px] font-bold text-ink">Rebirth</span>}<br /><span className="text-xs text-mute">{item.prismInactive ? <span className="text-slate-200">Inactive Prism</span> : <VariantTag v={item.variant} />} · {formatTime(eta)}</span></span>
              <button className="shrink-0 rounded-sm bg-steel px-2.5 py-2 text-xs font-semibold text-ink disabled:opacity-40" disabled={game.bots.filter((d) => d.type === item.type).length >= 20 || game.builds.length >= unlocked} onClick={() => { playSfx("build"); commit(startBuild(getGame(), item.id, 0)); }}>Build</button>
              {isHandForgeUnlocked(game) && (
                <button
                  type="button"
                  title="Hand-Forge at build start (uses 1 charge)"
                  className="shrink-0 rounded-sm bg-brass px-2 py-2 text-xs font-bold text-ink disabled:opacity-40"
                  disabled={(game.handForge?.charges ?? 0) <= 0 || game.bots.filter((d) => d.type === item.type).length >= 20 || game.builds.length >= unlocked}
                  onClick={() => onStartHandForge(item)}
                >
                  ⚒
                </button>
              )}
              <button className="shrink-0 rounded-sm bg-raised px-3 py-2 text-sm font-medium" onClick={() => commit(queueBuild(getGame(), item.id))}>Queue</button>
              {!item.iconic && <button className="shrink-0 rounded-sm bg-rust px-3 py-2 text-sm font-medium text-paper" onClick={() => setAskScrap(item)}>Scrap</button>}
            </div>
            );
          })}
        </div>
        {askScrap && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6">
            <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
              <p className="text-lg font-semibold text-brass">Scrap {askScrap.name}?</p>
              <p className="mt-2 text-sm text-mute">This sells it for a partial refund. It cannot be undone.</p>
              <div className="mt-5 flex gap-2">
                <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setAskScrap(null)}>Cancel</button>
                <button type="button" className="flex-1 rounded-full bg-rust py-3 text-sm font-semibold text-paper" onClick={() => { commit(scrapStorage(getGame(), askScrap.id)); setAskScrap(null); }}>Scrap</button>
              </div>
            </div>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}

export function Fuse({ game }: { game: GameState }) {
  const [slots, setSlots] = useState<(string | null)[]>([null, null, null]);
  const [insureOn, setInsureOn] = useState(false);
  const insuranceOwned = fusionInsuranceCount(game);
  const useInsurance = insureOn && insuranceOwned > 0;
  const [fuseWarn, setFuseWarn] = useState<string[] | null>(null);
  const [sortBy, setSortBy] = useState<"name" | "rarity" | "variant">("name");
  const [typeFilter, setTypeFilter] = useState<"all" | TypeId>("all");
  const selected = slots.map((id) => game.bots.find((d) => d.id === id)).filter(Boolean);
  const names = selected.map((d) => d!.name);
  const recipe = names.length === 3 ? findRecipe(names) : null;
  const rarityOf = (d: { rarity?: string; name: string }) => d.rarity || findByName(d.name)?.rarity || "common";
  const sameNameVariant = selected.length === 3
    && new Set(names).size === 1
    && new Set(selected.map((d) => d!.variant)).size === 1
    && !selected[0]!.prismInactive
    && selected[0]!.variant < 7;
  const sameRarity = selected.length === 3 && new Set(selected.map((d) => rarityOf(d!))).size === 1;
  const nextR = sameRarity && !recipe && !sameNameVariant ? nextRarity(rarityOf(selected[0]!) as Rarity) : null;
  const canFuse = (recipe || sameNameVariant || nextR) && game.fusionBuilds.length < (game.upgrades.fusionSlots ?? 1);
  const cost = selected.reduce((sum, d) => sum + fusionPriceOf(d!), 0);
  const rank: Record<string, number> = { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 };
  const seen = new Set<string>();
  const list = game.bots.filter((d) => {
    if (d.iconic || seen.has(d.id)) return false;
    seen.add(d.id);
    return typeFilter === "all" || d.type === typeFilter;
  });
  const sorted = [...list].sort((a, b) => {
    let cmp = 0;
    if (sortBy === "variant") cmp = b.variant - a.variant;
    else if (sortBy === "rarity") cmp = (rank[b.rarity] ?? 0) - (rank[a.rarity] ?? 0);
    else cmp = a.name.localeCompare(b.name);
    return cmp || a.id.localeCompare(b.id);
  });

  const runFuse = (ids: string[]) => {
    const before = getGame().fusionBuilds.length;
    commit(fuseBots(getGame(), ids as [string, string, string], useInsurance));
    playSfx("fuse");
    if (getGame().fusionBuilds.length > before) setSlots([null, null, null]);
  };
  const select = (id: string) => {
    const idx = slots.indexOf(null);
    if (idx === -1 || slots.includes(id)) return;
    const next = [...slots];
    next[idx] = id;
    setSlots(next);
  };
  const clear = (i: number) => {
    const next = [...slots];
    next[i] = null;
    setSlots(next);
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-2 overflow-hidden">
      <h2 className="shrink-0 text-base font-semibold text-brass">Fuse</h2>
      <p className="shrink-0 text-xs text-mute">Shop and gacha fuse together if they share a rarity. Cost uses each bot's own price.</p>
      <div className="flex shrink-0 gap-2">
        {slots.map((id, i) => {
          const d = game.bots.find((x) => x.id === id);
          return (
            <div key={i} className="flex min-w-0 flex-1 items-center gap-1 truncate rounded-sm border border-dashed border-line bg-raised p-1 text-center text-[11px]" onClick={() => clear(i)}>
              {d ? <><img src={botPhoto(d.name, d.type, d.rarity)} alt="" className="h-10 w-10 shrink-0 rounded-sm object-cover bg-ink" /><span className="truncate">{d.name}<br />{VARIANT_LABELS[d.variant] ?? "Default"}</span></> : `Slot ${i + 1}`}
            </div>
          );
        })}
      </div>
      {recipe && <p className="shrink-0 text-sm text-brass">Recipe → {recipe}</p>}
      {sameNameVariant && !recipe && <p className="shrink-0 text-sm text-steel">Variant upgrade → {selected[0]?.name}</p>}
      {nextR && <p className="shrink-0 text-sm text-steel">Rarity upgrade → random {nextR}</p>}
      {!canFuse && selected.length === 3 && <p className="shrink-0 text-xs text-rust">These 3 cannot fuse. Need a recipe, same name+variant, or same rarity.</p>}
      {canFuse && game.credits < cost && <p className="shrink-0 text-xs text-rust">Need {compact(cost)} credits.</p>}
      {insuranceOwned > 0 && (
        <button
          type="button"
          role="switch"
          aria-checked={useInsurance}
          data-testid="fusion-insurance-toggle"
          onClick={() => setInsureOn((v) => !v)}
          className={"flex shrink-0 items-center justify-between rounded-full border px-3 py-1.5 text-xs font-semibold " + (useInsurance ? "border-brass bg-brass/20 text-brass" : "border-line bg-raised text-mute")}
        >
          <span>Fusion Insurance · {insuranceOwned} owned</span>
          <span>{useInsurance ? "On · inputs returned" : "Off"}</span>
        </button>
      )}
      <Button variant="primary" disabled={!canFuse || game.credits < cost} onClick={() => {
        const ids = slots.filter(Boolean) as string[];
        if (ids.length !== 3) return;
        const needed = ids
          .map((id) => game.bots.find((d) => d.id === id))
          .filter((d): d is Bot => !!d && isRebirthNeeded(game, d.name, d.variant))
          .map((d) => `${d.name} ${VARIANT_LABELS[d.variant] ?? ""}`.trim());
        if (needed.length && !useInsurance) {
          setFuseWarn(needed);
          return;
        }
        runFuse(ids);
      }}>
        Fuse · {compact(cost)} credits
      </Button>
      {fuseWarn && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6">
          <div className="w-full max-w-sm rounded-xl border border-brass/40 bg-panel p-6 text-center shadow-lg">
            <p className="text-lg font-semibold text-brass">Rebirth bot in this fusion</p>
            <p className="mt-2 text-sm text-mute">
              {fuseWarn.length === 1 ? "Uses a bot needed for your next rebirth: " : "Uses bots needed for your next rebirth: "}
              {fuseWarn.join(", ")}. Fuse anyway?
            </p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setFuseWarn(null)}>Cancel</button>
              <button type="button" className="flex-1 rounded-full bg-rust py-3 text-sm font-semibold text-paper" onClick={() => {
                const ids = slots.filter(Boolean) as string[];
                setFuseWarn(null);
                if (ids.length === 3) runFuse(ids);
              }}>Fuse anyway</button>
            </div>
          </div>
        </div>
      )}
      <div className="shrink-0">
        <p className="mb-1 text-xs text-mute">Chambers {game.fusionBuilds.length}/{effectiveFusionSlots(game)}</p>
        {game.fusionBuilds.map((b, i) => {
          const pct = Math.max(0, 100 - (b.left / b.total) * 100);
          return (
            <div key={i} className="mb-1 overflow-hidden rounded-sm bg-raised text-xs">
              <WorkScene role="building" pct={pct} name={b.name} />
              <p className="px-2 py-1 text-mute"><VariantTag v={b.variant} /> · {formatTime(b.left)}</p>
            </div>
          );
        })}
      </div>
      <div className="flex shrink-0 flex-wrap gap-1">
        {(["all", "vanguard", "navigator", "building"] as const).map((t) => (
          <button key={t} className={`rounded-full px-2 py-1 text-xs capitalize ${typeFilter === t ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => setTypeFilter(t)}>
            {t === "building" ? "builder" : t}
          </button>
        ))}
        {(["name", "rarity", "variant"] as const).map((by) => (
          <button key={by} className={`rounded-full px-2 py-1 text-xs capitalize ${sortBy === by ? "bg-brass text-ink" : "bg-raised text-mute"}`} onClick={() => setSortBy(by)}>
            sort {by}
          </button>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2 overflow-y-auto px-2 pt-2 pb-4">
        {sorted.map((d) => {
          const picked = slots.includes(d.id);
          const rebirth = isRebirthNeeded(game, d.name, d.variant);
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => select(d.id)}
              className={`relative flex min-h-[112px] flex-col gap-0.5 rounded-sm border border-white/10 p-2 text-left text-[12px] ${rebirth ? "ring-2 ring-brass" : ""}`}
              style={{
                background: `${RARITY_COLORS[d.rarity] ?? "#6b7280"}33`,
                boxShadow: picked ? "inset 0 0 0 2px #e2a14a" : `inset 0 0 0 1px ${RARITY_COLORS[d.rarity] ?? "#6b7280"}55`,
              }}
            >
              {rebirth && <span className="absolute right-1 top-1 rounded-full bg-brass px-1.5 py-0.5 text-[9px] font-bold text-ink">Rebirth</span>}
              <img src={botPhoto(d.name, d.type, d.rarity)} alt="" className="mx-auto h-12 w-12 shrink-0 rounded-sm object-cover bg-ink" />
              <span className="truncate font-medium leading-tight">{d.name}</span>
              <span className="truncate text-[11px] capitalize text-mute">{d.rarity}</span>
              <span className="truncate text-[11px] text-brass">{VARIANT_LABELS[d.variant] ?? "Default"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
