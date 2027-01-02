import React, { useState, useEffect } from "react";

import { BOT_ROLE_SECTIONS, VARIANT_LABELS, findByName, ICONIC_BOTS } from "@/game/catalog";
import {
  sellBot, startMiniGame, cancelMiniGame, upgradeBot, chipCost, chipRange, sortBots, lineRates, queueMission, setCompanion, removeBuildQueue, moveBuildQueueFront, clearBuildQueue, removeMissionQueue, moveMissionQueueFront, clearMissionQueue, isRebirthNeeded, companionBonus, MISSION_PAYOUT_MULT, MISSION_CHIP_MULT, missionShardChance, INACTIVE_PRISM_INCOME, PRISM_ROLL_COST, PRISM_ROLL_ODDS, rollPrismVariant, canRerollPrism, botUpgradePity, floorSynergies, botEffectiveBaseIncome, upgradePityLimit, upgradeSuccessChance, missionRewardBasis, missionRewardMult, missionShardDropMult, hasIconicOverdrive, isCorruptedVariant, isBotOnExpedition, } from "@/game/sim";

import { commit, getGame } from "@/game/store";

import { playSfx } from "@/game/sound";

import type { GameState, TypeId, Bot } from "@/game/types";

import { RARITY_COLORS, VARIANT_COLORS, VARIANT_GLOW, botPhoto, compact, formatTime, prismCardClass, skipHiddenTab } from "@/components/ui/formatters";
import { Card } from "@/components/ui/GamePrimitives";
import { QueueChips, VariantTag } from "@/components/ui/GamePrimitives";
import { MissionScene } from "@/components/ui/WorkScene";
import { PrismRerollCard } from "./Work";
import { UpgradeWheel } from "../modals/InfoModals";

export const Bots = React.memo(function Bots({ game, openBotReq }: { game: GameState; active: boolean; openBotReq: { id: string; seq: number } | null }) {
  const total = lineRates(game);
  const syn = floorSynergies(game);
  const [idleOnly, setIdleOnly] = useState(false);
  const [rebirthOnly, setRebirthOnly] = useState(false);
  const [roleFilter, setRoleFilter] = useState<"all" | TypeId>("all");
  const [botSort, setBotSort] = useState<"output" | "rarity" | "variant" | "name">("output");
  const [askSell, setAskSell] = useState<Bot | null>(null);
  const [wheel, setWheel] = useState<{ id: string; name: string; success: boolean; at: number } | null>(null);
  const [picked, setPicked] = useState<Bot | null>(null);
  useEffect(() => {
    if (!openBotReq) return;
    const target = game.bots.find((d) => d.id === openBotReq.id);
    if (target) setPicked(target);
  }, [openBotReq, game.bots]);
  const selected = picked ? game.bots.find((d) => d.id === picked.id) ?? null : null;
  const companion = game.bots.find((d) => d.id === game.companion);
  const missionPreview = (d: Bot) => {
    const def = findByName(d.name);
    const pull = !!def?.gachaOnly;
    const r2Mult = missionRewardMult(game);
    const base = Math.floor(
      missionRewardBasis(game, d) *
        12 *
        MISSION_PAYOUT_MULT *
        (companion?.type === "vanguard" && !companion.iconic ? companionBonus(companion) : 1) *
        r2Mult
    );
    const chips = chipRange(d.rarity)
      .split("–")
      .map((n) => String(Math.round(Number(n) * MISSION_CHIP_MULT * r2Mult)))
      .join("–");
    const shardChance = Math.round(missionShardChance(game, d.type, pull) * 100);
    const shardMult = missionShardDropMult(game);
    const shardAmount = pull ? `${2 * shardMult}–${4 * shardMult}` : d.type === "navigator" ? String(2 * shardMult) : String(1 * shardMult);
    const noFail = hasIconicOverdrive(game, "MERCURY-31");
    return [
      { tier: "easy" as const, cost: 0, pay: base, fail: noFail ? 0 : 2, chips, shardChance, shardAmount },
      { tier: "medium" as const, cost: 8000, pay: Math.floor(base * 1.6), fail: noFail ? 0 : 8, chips, shardChance, shardAmount },
      { tier: "hard" as const, cost: 50000, pay: Math.floor(base * 2.4), fail: noFail ? 0 : 16, chips, shardChance, shardAmount },
    ];
  };
  return (
    <Card title="Bots">
      <p className="text-sm font-medium text-brass">Total +{compact(total)} credits/s</p>
      <div className="rounded-sm border border-line/60 bg-raised/80 p-2.5 text-xs">
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-steel">Floor Synergies</p>
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span className={syn.balancedBonus > 0 ? "font-medium text-brass" : "text-mute"}>
              Balanced Squad ({syn.vanguardCount}V · {syn.navigatorCount}N · {syn.builderCount}B)
            </span>
            <span className={syn.balancedBonus > 0 ? "shrink-0 rounded-full bg-brass/20 px-2 py-0.5 text-[11px] font-semibold text-brass" : "shrink-0 text-[11px] text-faint"}>
              {syn.balancedBonus > 0 ? Math.min(5, syn.minRoleCount) + "/5 · +" + Number((syn.balancedBonus * 100).toFixed(1)) + "% inc" : "1+ each → +15%–25%"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className={syn.missionSpeedBonus > 0 ? "font-medium text-steel" : "text-mute"}>
              Rarity Diversity ({syn.distinctRarities}/5 rarities)
            </span>
            <span className={syn.missionSpeedBonus > 0 ? "shrink-0 rounded-full bg-steel/20 px-2 py-0.5 text-[11px] font-semibold text-steel" : "shrink-0 text-[11px] text-faint"}>
              {syn.missionSpeedBonus > 0 ? "+" + Math.round(syn.missionSpeedBonus * 100) + "% mission spd" : "3/4/5 → +5/10/20%"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className={syn.variantSetActive ? "font-medium text-violet" : "text-mute"}>
              Variant Set ({syn.topVariant ? syn.topVariantCount + "/3 " + (VARIANT_LABELS[syn.topVariant] ?? "") : "0/3"})
            </span>
            <span className={syn.variantSetActive ? "shrink-0 rounded-full bg-violet/20 px-2 py-0.5 text-[11px] font-semibold text-violet" : "shrink-0 text-[11px] text-faint"}>
              {syn.variantSetActive ? "✓ +10% build spd" : "3 same → +10% build"}
            </span>
          </div>
        </div>
      </div>
      <QueueChips
        label="Build queue"
        ids={game.buildQueue ?? []}
        nameOf={(id) => game.storage.find((s) => s.id === id)?.name ?? "bot"}
        onFront={(id) => commit(moveBuildQueueFront(getGame(), id))}
        onRemove={(id) => commit(removeBuildQueue(getGame(), id))}
        onClear={() => commit(clearBuildQueue(getGame()))}
      />
      <QueueChips
        label="Mission queue"
        ids={game.missionQueue ?? []}
        nameOf={(id) => game.bots.find((d) => d.id === id)?.name ?? "bot"}
        onFront={(id) => commit(moveMissionQueueFront(getGame(), id))}
        onRemove={(id) => commit(removeMissionQueue(getGame(), id))}
        onClear={() => commit(clearMissionQueue(getGame()))}
      />
      {(game.minigames ?? []).map((m) => {
        const bot = game.bots.find((d) => m.assigned.includes(d.id));
        const pct = Math.max(0, 100 - (m.left / m.total) * 100);
        return (
          <div key={m.id} className="mb-2 overflow-hidden rounded-sm bg-raised p-3 text-sm">
            <MissionScene role={m.role} pct={pct} />
            <p className="mt-2">{m.title} · {bot?.name ?? m.role}</p>
            <p className="text-xs text-mute">{formatTime(m.left)} · pays {compact(m.reward)} · chips {chipRange(bot?.rarity ?? "common")} · fail {Math.round((m.fail ?? 0) * 100)}%</p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink">
              <div className="h-full bg-steel" style={{ width: `${Math.min(100, pct)}%` }} />
            </div>
            <button className="mt-2 rounded-sm bg-rust px-2 py-1 text-xs font-medium text-paper" onClick={() => commit(cancelMiniGame(getGame(), m.id))}>Cancel mission</button>
          </div>
        );
      })}
      {(() => {
        const RARITY_RANK: Record<string, number> = { iconic: 6, legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
        const isFiltered = idleOnly || rebirthOnly || roleFilter !== "all";
        const filteredBots = game.bots
          .filter((d) => {
            if (idleOnly && d.duty !== "floor") return false;
            if (rebirthOnly && !isRebirthNeeded(game, d.name, d.variant)) return false;
            if (roleFilter !== "all" && d.type !== roleFilter) return false;
            return true;
          })
          .slice()
          .sort((a, b) => {
            if (botSort === "output") return botEffectiveBaseIncome(game, b) - botEffectiveBaseIncome(game, a);
            if (botSort === "rarity") return (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0) || b.variant - a.variant;
            if (botSort === "variant") return b.variant - a.variant || (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0);
            return a.name.localeCompare(b.name);
          });
        const sections = BOT_ROLE_SECTIONS.filter((sec) => roleFilter === "all" || sec.type === roleFilter);
        return (
          <>
            <div className="flex flex-col gap-1.5 rounded-sm bg-raised/60 p-2">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  className={"rounded-full px-2 py-1 text-xs font-medium " + (idleOnly ? "bg-steel text-ink" : "bg-raised text-mute")}
                  onClick={() => setIdleOnly((v) => !v)}
                >
                  Idle
                </button>
                <button
                  type="button"
                  className={"rounded-full px-2 py-1 text-xs font-medium " + (rebirthOnly ? "bg-brass text-ink" : "bg-raised text-mute")}
                  onClick={() => setRebirthOnly((v) => !v)}
                >
                  Rebirth
                </button>
                {(["all", "vanguard", "navigator", "building"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={"rounded-full px-2 py-1 text-xs capitalize " + (roleFilter === r ? "bg-steel text-ink" : "bg-raised text-mute")}
                    onClick={() => setRoleFilter(r)}
                  >
                    {r === "building" ? "builder" : r}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10px] uppercase tracking-wider text-faint">Sort:</span>
                  {([
                    { id: "output", label: "Income" },
                    { id: "rarity", label: "Rarity" },
                    { id: "variant", label: "Variant" },
                    { id: "name", label: "Name" },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={"rounded-full px-2 py-0.5 text-[11px] " + (botSort === opt.id ? "bg-brass/90 font-semibold text-ink" : "bg-raised text-mute")}
                      onClick={() => {
                        setBotSort(opt.id);
                        commit(sortBots(getGame(), opt.id));
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] tabular-nums text-mute">
                  {isFiltered ? filteredBots.length + " / " + game.bots.length + " bots" : game.bots.length + " bots"}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-4">
              {sections.map((section) => {
                const totalInRole = game.bots.filter((d) => d.type === section.type).length;
                const list = filteredBots.filter((d) => d.type === section.type);
          return (
            <div key={section.title} className="rounded-sm bg-raised p-3">
              <p className="mb-2 text-xs uppercase tracking-wider text-mute">{section.title} · {isFiltered ? list.length + " shown (" + totalInRole + "/20)" : totalInRole + "/20"}</p>
              <div className="grid grid-cols-2 gap-2">
              {list.map((d) => {
                const perSec = botEffectiveBaseIncome(game, d);
                const isCompanion = game.companion === d.id;
                const isOnExpedition = isBotOnExpedition(game, d.id);
                const isMutated = !!d.mutated;
                const isRelic = d.expeditionMutation === "relic";
                const isInactivePrism = !!d.prismInactive;
                return (
                <button
                  key={d.id}
                  type="button"
                  className={`bot-card relative flex flex-col gap-0.5 rounded-sm p-1 text-left text-[11px] ${isMutated ? "mutated-card " : isInactivePrism ? "prism-inactive " : prismCardClass(d.variant)}${isRelic ? "relic-mutated " : ""}${isRebirthNeeded(game, d.name, d.variant) ? "ring-2 ring-brass" : ""}`}
                  style={{
                    background: `${RARITY_COLORS[d.rarity] ?? "#6b7280"}33`,
                    border: `3px solid ${isInactivePrism ? "#cbd5e1" : (VARIANT_COLORS[d.variant] ?? "#6b7280")}`,
                    boxShadow: `${isRebirthNeeded(game, d.name, d.variant) ? "0 0 0 2px #ffc857, " : ""}0 0 0 1px #000, ${VARIANT_GLOW[d.variant] ?? "none"}`,
                    opacity: isCompanion || isOnExpedition ? 0.5 : 1,
                  }}
                  onClick={() => setPicked(d)}
                >
                  {isMutated && <span className="absolute left-1 top-1 rounded-full bg-steel px-1.5 py-0.5 text-[9px] font-bold text-ink">✦ Mutated</span>}
                  {!isMutated && isInactivePrism && <span className="absolute left-1 top-1 rounded-full bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold text-ink">◇ Prism</span>}
                  {!isMutated && !isInactivePrism && isCorruptedVariant(d.variant) && <span className="absolute left-1 top-1 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold text-ink">◈ Void</span>}
                  {!isMutated && !isInactivePrism && !isCorruptedVariant(d.variant) && isRelic && <span className="absolute left-1 top-1 rounded-full bg-sky-400 px-1.5 py-0.5 text-[9px] font-bold text-ink">✦ Relic</span>}
                  {isOnExpedition && <span className="absolute right-1 top-1 rounded-full bg-sky-500 px-1.5 py-0.5 text-[9px] font-bold text-ink">Away</span>}
                  {!isOnExpedition && isRebirthNeeded(game, d.name, d.variant) && <span className="absolute right-1 top-1 rounded-full bg-brass px-1.5 py-0.5 text-[9px] font-bold text-ink">Rebirth</span>}
                  <img src={botPhoto(d.name, d.type, d.rarity)} alt="" className="mx-auto h-10 w-10 rounded-sm object-cover bg-ink" />
                  <span className="truncate font-medium leading-tight">{d.name}</span>
                  <span className="truncate text-[10px] capitalize text-mute">{d.rarity} · {isInactivePrism ? <span className="font-semibold text-slate-200">◇ Inactive Prism</span> : <VariantTag v={d.variant} />}</span>
                  <span className="truncate text-[10px] text-brass">+{compact(perSec)}/s{isOnExpedition ? " · expedition" : isCompanion ? " · companion" : isRelic ? " · ✦ Relic" : ""}</span>
                </button>
                );
              })}
              </div>
              {list.length === 0 && <p className="text-xs text-faint">No matching bots</p>}
            </div>
          );
        })}
      </div>
          </>
        );
      })()}
      {selected && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-3" style={{ paddingBottom: "calc(11rem + env(safe-area-inset-bottom))" }} onClick={() => setPicked(null)}>
          <div className="max-h-[60dvh] w-full max-w-sm overflow-y-auto rounded-xl bg-panel p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center gap-2">
              <img src={botPhoto(selected.name, selected.type, selected.rarity)} alt="" className="h-12 w-12 rounded-sm object-cover" />
              <div>
                <p className="font-medium">
                  {selected.name}{" "}
                  {selected.mutated && <span className="ml-1 rounded-full bg-steel px-1.5 py-0.5 text-[10px] font-bold text-ink">✦ Mutated · 2×</span>}
                  {selected.expeditionMutation === "relic" && <span className="ml-1 rounded-full bg-sky-400 px-1.5 py-0.5 text-[10px] font-bold text-ink">✦ Relic · +35%</span>}
                  {isBotOnExpedition(game, selected.id) && <span className="ml-1 rounded-full bg-sky-500 px-1.5 py-0.5 text-[10px] font-bold text-ink">On Expedition</span>}
                </p>
                <p className="text-xs capitalize text-mute">{selected.rarity} · {selected.prismInactive ? <span className="font-semibold text-slate-200">◇ Inactive Prism</span> : <VariantTag v={selected.variant} />} · +{compact(botEffectiveBaseIncome(game, selected))}/s</p>
              </div>
            </div>
            {game.prismRoll?.id === selected.id && Date.now() - game.prismRoll.at < 20_000 && (
              <div className={`mb-2 rounded-sm border p-2.5 text-center text-xs ${prismCardClass(game.prismRoll.variant)}`} style={{ borderColor: VARIANT_COLORS[game.prismRoll.variant] }}>
                <p className="font-bold text-paper">{game.prismRoll.reroll ? (game.prismRoll.previousVariant === game.prismRoll.variant ? "◆ Prism Rerolled · Same Tier" : "◆ Prism Rerolled!") : "◆ Prism Awakened!"}</p>
                <p className="mt-0.5 text-mute">
                  {game.prismRoll.reroll && game.prismRoll.previousVariant ? <><VariantTag v={game.prismRoll.previousVariant} /> → </> : "Rolled "}
                  <span className="font-semibold"><VariantTag v={game.prismRoll.variant} /></span> · now earning +{compact(botEffectiveBaseIncome(game, selected))}/s base!
                </p>
              </div>
            )}
            {selected.prismInactive && !selected.iconic && (
              <div className="mb-2 rounded-sm border border-slate-300/60 bg-raised/95 p-3 text-xs prism-inactive">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-slate-100">◇ Prism Awakening</p>
                  <span className="rounded-full bg-slate-200/90 px-2 py-0.5 text-[10px] font-bold text-ink">◆ {compact(game.prisms ?? 0)} Prisms</span>
                </div>
                <p className="mt-1 text-mute">Currently an <span className="font-semibold text-paper">Inactive Prism</span> bot ({compact(INACTIVE_PRISM_INCOME)}/s base). Spend Prisms to roll a random Prism variant:</p>
                <p className="mt-1.5 text-[11px] font-medium text-paper">
                  {PRISM_ROLL_ODDS.map((o, idx) => (
                    <span key={o.variant}>{idx > 0 ? " · " : ""}<VariantTag v={o.variant} /> ({Math.round(o.weight * 100)}%)</span>
                  ))}
                </p>
                <button
                  type="button"
                  disabled={(game.prisms ?? 0) < PRISM_ROLL_COST}
                  className="mt-2.5 w-full rounded-full bg-gradient-to-r from-cyan-300 via-sky-200 to-violet-300 py-2 text-xs font-bold text-ink disabled:opacity-40"
                  onClick={() => {
                    const res = rollPrismVariant(getGame(), selected.id);
                    if (res.rolled) {
                      playSfx("rebirth");
                      commit(res.state);
                    }
                  }}
                >
                  {(game.prisms ?? 0) < PRISM_ROLL_COST
                    ? `Need ${PRISM_ROLL_COST} Prisms to Roll (have ${compact(game.prisms ?? 0)})`
                    : `Roll Prism Variant · ${PRISM_ROLL_COST} Prisms`}
                </button>
              </div>
            )}
            {canRerollPrism(selected) && <PrismRerollCard key={selected.id} game={game} bot={selected} />}
            {(selected.iconic || selected.rarity === "iconic") && (() => {
              const def = ICONIC_BOTS.find((x) => x.name === selected.name);
              const isOd = game.companion === selected.id;
              if (!def) return null;
              return (
                <div className="mb-2 rounded-sm border border-brass/40 bg-raised/90 p-2.5 text-xs">
                  <p className={isOd ? "text-mute" : "font-semibold text-brass"}>
                    Always-On Passive{!isOd ? " (Active)" : ""}: <span className="font-normal text-paper">{def.passive}</span>
                  </p>
                  <p className={"mt-1 " + (isOd ? "font-semibold text-steel" : "text-mute")}>
                    Companion Overdrive{isOd ? " (Active)" : ""}: <span className="font-normal text-paper">{def.overdrive}</span>
                  </p>
                </div>
              );
            })()}
            {selected.duty === "floor" && (
              <div className="mb-2 flex flex-col gap-2">
                {missionPreview(selected).map((m) => (
                  <button key={m.tier} className="rounded-sm bg-raised px-3 py-2 text-left text-sm" onClick={() => { playSfx("mission"); commit(startMiniGame(getGame(), selected.type, selected.id, m.tier)); setPicked(null); }}>
                    <span className="capitalize">{m.tier} mission</span>
                    <span className="block text-xs text-mute">Cost {compact(m.cost)} · pays {compact(m.pay)} · fail {m.fail}%</span>
                    <span className="block text-xs text-mute">Chips {m.chips} · shards {m.shardAmount} at {m.shardChance}%</span>
                  </button>
                ))}
                <button className="rounded-sm bg-raised px-3 py-2 text-sm" onClick={() => { commit(queueMission(getGame(), selected.id)); setPicked(null); }}>Queue mission</button>
                <button className="rounded-sm bg-raised px-3 py-2 text-sm" onClick={() => { commit(setCompanion(getGame(), game.companion === selected.id ? null : selected.id)); setPicked(null); }}>{game.companion === selected.id ? "Remove companion" : "Set as companion"}</button>
                {game.companionSlot2 && (
                  <button className="rounded-sm bg-raised px-3 py-2 text-sm" onClick={() => { commit(setCompanion(getGame(), game.companion2 === selected.id ? null : selected.id, 2)); setPicked(null); }}>{game.companion2 === selected.id ? "Remove companion 2" : "Set as companion 2"}</button>
                )}
              </div>
            )}
            {selected.duty !== "floor" && <p className="mb-2 text-sm text-mute">On a mission</p>}
            {!selected.iconic && !selected.prismInactive && selected.variant < 7 && (() => {
              const lim = upgradePityLimit(game);
              const cur = botUpgradePity(game, selected.id);
              const chancePct = Math.round(upgradeSuccessChance(game) * 100);
              return (
                <>
                  <p className={"mb-1 text-center text-xs font-semibold " + (cur >= lim ? "text-brass" : "text-mute")}>
                    {cur >= lim ? `Pity: ${lim}/${lim} · Guaranteed next spin!` : `Pity: ${cur}/${lim}`}
                  </p>
                  <button className="mb-2 w-full rounded-sm bg-violet px-3 py-2 text-sm font-semibold text-ink disabled:opacity-40" disabled={(game.chips ?? 0) < chipCost(selected.variant, selected.rarity)} onClick={() => {
                    const before = getGame().upgradeRoll;
                    commit(upgradeBot(getGame(), selected.id));
                    const roll = getGame().upgradeRoll;
                    if (roll && roll !== before) setWheel({ id: selected.id, name: roll.name, success: roll.success, at: roll.at });
                    setPicked(null);
                  }}>Upgrade → {VARIANT_LABELS[selected.variant + 1]} · {chipCost(selected.variant, selected.rarity)} chips · {chancePct}% chance</button>
                </>
              );
            })()}
            {!selected.iconic && !selected.prismInactive && selected.variant >= 8 && (
              <p className="mb-2 text-center text-xs font-semibold text-steel">✦ Awakened Prism Variant ({VARIANT_LABELS[selected.variant]})</p>
            )}
            <button className="mb-2 w-full rounded-sm bg-rust px-3 py-2 text-sm font-semibold text-paper" onClick={() => { setAskSell(selected); setPicked(null); }}>Sell</button>
            <button className="w-full rounded-full bg-raised py-2 text-sm" onClick={() => setPicked(null)}>Close</button>
          </div>
        </div>
      )}
      {askSell && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
            <p className="text-lg font-semibold text-brass">Sell {askSell.name}?</p>
            <p className="mt-2 text-sm text-mute">This removes it from your yard for a partial refund.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setAskSell(null)}>Cancel</button>
              <button type="button" className="flex-1 rounded-full bg-rust py-3 text-sm font-semibold text-paper" onClick={() => { playSfx("ui"); commit(sellBot(getGame(), askSell.id)); setAskSell(null); }}>Sell</button>
            </div>
          </div>
        </div>
      )}
      {wheel && <UpgradeWheel id={wheel.id} name={wheel.name} success={wheel.success} at={wheel.at} onDone={() => setWheel(null)} />}
    </Card>
  );
}, skipHiddenTab);
