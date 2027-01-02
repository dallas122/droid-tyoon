import React, { useState } from "react";

import { Button } from "@/components/ui/button";
import { VARIANT_LABELS } from "@/game/catalog";
import {
  buyUpgrade, buyTapLevel, buyFusionSlots, buyShardPack, buyCritLevel, buyCritMultLevel, reforgeRequirements, buyRecipe, nextRecipeOffer, buyMultiTap, buyAutoTap, creditPackAmount, ICONIC_PULL_COST, buyCompanionSlot2, buyFusionInsurance, buyRebirthSkip, setRebirthSkipIndex, buyMutationUpgrade, mutationUpgradeBlocker, fusionInsuranceCount, COMPANION_SLOT_2_COST, FUSION_INSURANCE_COST, REBIRTH_SKIP_COST, MUTATION_UPGRADE_COST, INSTANT_FINISH_SHARDS, PRISM_PACK_SHARDS, PRISM_PACK_AMOUNT, VARIANT_BOOST_TARGETS, VARIANT_BOOST_COSTS, VARIANT_BOOST_DURATION, variantBoostName, buyVariantBoost, tapLevelCost, tapLevelBulkCost, tapLevelMaxCount, MONEY_UPGRADE_STEP, OFFLINE_CAP_MAX, OFFLINE_CAP_STEP_SHARDS, OFFLINE_EFFICIENCY_STEPS, OFFLINE_EFFICIENCY_COSTS, offlineEfficiencyLevelOf, offlineEarningsRate, buyOfflineEfficiency, } from "@/game/sim";

import { commit, getGame } from "@/game/store";

import { CHARGE_CELL_COST, HAND_FORGE_ABS_MAX, buyChargeCell } from "@/game/handForge";

import type { GameState } from "@/game/types";

import { VARIANT_COLORS, compact, formatTime, skipHiddenTab } from "@/components/ui/formatters";
import { Card } from "@/components/ui/GamePrimitives";

export const ShardShop = React.memo(function ShardShop({ game, onOpenCosmetics }: { game: GameState; active: boolean; onOpenCosmetics: () => void }) {
  const fusionSlots = game.upgrades.fusionSlots ?? 1;
  const fusionCost = fusionSlots === 1 ? 300 : 500;
  const critCost = Math.floor(25 * Math.pow(1.45, game.critLevel ?? 0));
  const critMultCost = Math.floor(45 * Math.pow(1.65, game.critMultLevel ?? 0));
  const moneyCost = Math.floor(50 * Math.pow(1.25, game.upgrades.money));
  const shopCost = Math.floor(75 * Math.pow(1.55, game.upgrades.shop));
  const tapCost = tapLevelCost(game.tapLevel);
  const [need, setNeed] = useState("");
  const [confirm, setConfirm] = useState<{ label: string; cost: number; run: () => void } | null>(null);
  const [tapBuy, setTapBuy] = useState<1 | 5 | 10 | "max">(1);
  const [mutationTarget, setMutationTarget] = useState("");
  // Every shard purchase asks first, so a mis-tap cannot burn shards.
  const tryBuy = (cost: number, run: () => void, currency: "shards" | "credits" = "shards", label = "this upgrade") => {
    const have = currency === "credits" ? getGame().credits : getGame().shards;
    if (have < cost) {
      setNeed(`Need ${compact(cost)} ${currency}. You have ${compact(have)}.`);
      return;
    }
    setNeed("");
    if (currency === "shards") {
      setConfirm({ label, cost, run });
      return;
    }
    run();
  };
  const tapMax = tapLevelMaxCount(game.credits, game.tapLevel);
  const tapCount = tapBuy === "max" ? tapMax : tapBuy;
  const tapBulkCost = tapLevelBulkCost(game.tapLevel, tapCount);
  return (
    <Card title="Shard Shop">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-mute">{game.shards} shards</p>
        <button
          type="button"
          className="rounded-full border border-steel/50 bg-raised px-3 py-1 text-xs font-semibold text-steel"
          onClick={onOpenCosmetics}
        >
          ✦ Themes &amp; Cosmetics
        </button>
      </div>
      {need && <p className="text-sm text-rust">{need}</p>}
      <div className="flex flex-col gap-2">
        <Button onClick={() => tryBuy(15, () => commit(buyShardPack(getGame(), "credits_s")), "shards", "Credit pack")}>
          Credit pack · {compact(creditPackAmount("credits_s", game.rebirth))} · 15 shards
        </Button>
        <Button onClick={() => tryBuy(50, () => commit(buyShardPack(getGame(), "credits_m")), "shards", "Credit pack")}>
          Credit pack · {compact(creditPackAmount("credits_m", game.rebirth))} · 50 shards
        </Button>
        <Button onClick={() => tryBuy(300, () => commit(buyShardPack(getGame(), "credits_l")), "shards", "Credit pack")}>
          Credit pack · {compact(creditPackAmount("credits_l", game.rebirth))} · 300 shards
        </Button>
        <Button disabled={(game.builds.length + game.fusionBuilds.length) === 0} onClick={() => tryBuy(INSTANT_FINISH_SHARDS, () => commit(buyShardPack(getGame(), "instant")), "shards", "Finish All Builds")}>
          Finish all builds · {INSTANT_FINISH_SHARDS} shards
        </Button>
        {fusionSlots < 3 && (
          <Button onClick={() => tryBuy(fusionCost, () => commit(buyFusionSlots(getGame())), "shards", "+ Fusion chamber")}>
            + Fusion chamber · {fusionCost} shards
          </Button>
        )}
        <div className="rounded-xl border border-brass/50 bg-raised p-3">
          <p className="text-base font-semibold text-brass">Tap level {game.tapLevel}</p>
          <p className="text-xs text-mute">+{compact(4 + game.tapLevel * 2)} base credits per tap · next level {compact(tapCost)} credits</p>
          <div className="mt-2 grid grid-cols-4 gap-1.5" role="group" aria-label="Tap levels to buy">
            {([1, 5, 10, "max"] as const).map((opt) => (
              <button
                key={String(opt)}
                type="button"
                aria-pressed={tapBuy === opt}
                className={"rounded-full py-2 text-sm font-bold " + (tapBuy === opt ? "bg-steel text-ink" : "bg-panel text-mute")}
                onClick={() => setTapBuy(opt)}
              >
                {opt === "max" ? "Max" : `×${opt}`}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={tapCount <= 0 || game.credits < tapBulkCost}
            className="mt-2 w-full rounded-xl bg-brass py-4 text-lg font-bold text-ink disabled:opacity-40"
            onClick={() => {
              const n = tapBuy === "max" ? tapLevelMaxCount(getGame().credits, getGame().tapLevel) : tapBuy;
              if (n <= 0) {
                setNeed(`Need ${compact(tapLevelCost(getGame().tapLevel))} credits. You have ${compact(getGame().credits)}.`);
                return;
              }
              tryBuy(tapLevelBulkCost(getGame().tapLevel, n), () => commit(buyTapLevel(getGame(), n)), "credits");
            }}
          >
            {tapCount > 0 ? `Buy ${tapCount} tap level${tapCount === 1 ? "" : "s"} · ${compact(tapBulkCost)} credits` : `Buy tap level · ${compact(tapCost)} credits`}
          </button>
          {tapCount > 0 && <p className="mt-1 text-center text-xs text-mute">Tap level {game.tapLevel} → {game.tapLevel + tapCount}</p>}
        </div>
        <Button disabled={(game.critLevel ?? 0) >= 20} onClick={() => tryBuy(critCost, () => commit(buyCritLevel(getGame())), "shards", "Crit chance")}>
          Crit chance lv{game.critLevel ?? 0}/20 · {Math.min(100, (game.critLevel ?? 0) * 5)}% · {critCost} shards
        </Button>
        <Button disabled={(game.critMultLevel ?? 0) >= 10} onClick={() => tryBuy(critMultCost, () => commit(buyCritMultLevel(getGame())), "shards", "Crit multiplier")}>
          Crit multiplier ×{(1 + (game.critMultLevel ?? 0) * 0.4).toFixed(1)} · {critMultCost} shards
        </Button>
        <Button onClick={() => tryBuy(moneyCost, () => commit(buyUpgrade(getGame(), "money")), "shards", "Money boost")}>
          Money boost lv{game.upgrades.money} (+{Math.round(game.upgrades.money * MONEY_UPGRADE_STEP * 100)}% · +{Math.round(MONEY_UPGRADE_STEP * 100)}%/lv) · {moneyCost} shards
        </Button>
        <Button disabled={game.upgrades.shop >= 5} onClick={() => tryBuy(shopCost, () => commit(buyUpgrade(getGame(), "shop")), "shards", "Shop boost")}>
          Shop boost lv{game.upgrades.shop}/5 · better rarities · {shopCost} shards
        </Button>
        <Button disabled={game.multiTap} onClick={() => tryBuy(100, () => commit(buyMultiTap(getGame())), "shards", "Multi-finger tap")}>
          {game.multiTap ? "Multi-finger tap owned" : "Multi-finger tap · 100 shards"}
        </Button>
        {(() => {
          const now = Date.now();
          const active = (game.autoTapUntil ?? 0) > now;
          const wait = Math.max(0, Math.ceil(((game.autoTapReady ?? 0) - now) / 1000));
          const label = active
            ? `Auto tap running · ${Math.ceil(((game.autoTapUntil ?? 0) - now) / 1000)}s`
            : wait > 0
              ? `Auto tap ready in ${formatTime(wait)}`
              : "Auto tap · 5 min · 60 shards";
          return (
            <Button disabled={active || wait > 0} onClick={() => tryBuy(60, () => commit(buyAutoTap(getGame())), "shards", "Auto tap")}>
              {label}
            </Button>
          );
        })()}
      </div>
      <div className="mt-4 rounded-xl border border-steel/40 bg-raised p-3">
        <div className="mb-1 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-steel">⏱ Offline Upgrades</p>
          <span className="text-[11px] text-mute tabular-nums">
            {Math.round((game.offlineCap ?? 21600) / 3600)}h cap · {Math.round(offlineEarningsRate(game) * 100)}% rate
          </span>
        </div>
        <p className="mb-2.5 text-xs text-mute">
          Extend how long your factory earns while away (up to 24h) and boost base offline efficiency (25% → 35% → 50%). Kept across Rebirth &amp; Core Reforging.
        </p>
        <div className="flex flex-col gap-2">
          {(() => {
            const curCap = game.offlineCap ?? 21600;
            const capHours = Math.round(curCap / 3600);
            const capMaxed = curCap >= OFFLINE_CAP_MAX;
            const effLv = offlineEfficiencyLevelOf(game);
            const effMaxed = effLv >= 2;
            const curPct = Math.round(OFFLINE_EFFICIENCY_STEPS[effLv] * 100);
            const nextPct = effMaxed ? curPct : Math.round(OFFLINE_EFFICIENCY_STEPS[effLv + 1]! * 100);
            const effCost = effMaxed ? 0 : OFFLINE_EFFICIENCY_COSTS[effLv === 0 ? 0 : 1];
            return (
              <>
                <Button
                  disabled={capMaxed}
                  onClick={() => tryBuy(OFFLINE_CAP_STEP_SHARDS, () => commit(buyShardPack(getGame(), "offline")), "shards", "+1h Offline Cap")}
                >
                  {capMaxed ? "Offline cap maxed (24h)" : `+1h Offline cap (${capHours}h → ${capHours + 1}h) · ${OFFLINE_CAP_STEP_SHARDS} shards`}
                </Button>
                <Button
                  disabled={effMaxed}
                  onClick={() => tryBuy(effCost, () => commit(buyOfflineEfficiency(getGame())), "shards", `Offline efficiency ${nextPct}%`)}
                >
                  {effMaxed
                    ? `Offline efficiency maxed (${curPct}%)`
                    : `Offline efficiency (${curPct}% → ${nextPct}%) · ${effCost} shards`}
                </Button>
              </>
            );
          })()}
        </div>
      </div>
      <div className="mt-4 rounded-xl border border-cyan-300/40 bg-raised p-3">
        <div className="mb-1 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-cyan-200">◆ Prisms</p>
          <span className="text-[11px] font-semibold text-cyan-200">◆ {compact(game.prisms ?? 0)} owned</span>
        </div>
        <p className="mb-2.5 text-xs text-mute">Buy Inactive Prism bots on the Shop belt or Capsule pulls, then spend Prisms in their info card to roll Solar, Nova, or Radiant Prism. Also earned from missions, Rebirth (+3), and Core Reforging (+15).</p>
        <Button onClick={() => tryBuy(PRISM_PACK_SHARDS, () => commit(buyShardPack(getGame(), "prisms")), "shards", `${PRISM_PACK_AMOUNT} Prisms`)}>
          <span>◆ {PRISM_PACK_AMOUNT} Prisms</span>
          <span className="text-brass">{PRISM_PACK_SHARDS} shards</span>
        </Button>
      </div>
      <div className="mt-4 rounded-xl border border-brass/40 bg-raised p-3">
        <div className="mb-1 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-brass">★ Variant Boost Events</p>
          <span className="text-[11px] text-mute">{Math.round(VARIANT_BOOST_DURATION / 60)} min each</span>
        </div>
        <p className="mb-2.5 text-xs text-mute">Start a {Math.round(VARIANT_BOOST_DURATION / 60)}-minute surge for any individual non-default variant on the Shop belt (Prism Surge also boosts Capsule pulls). Buying the active surge extends its timer.</p>
        <div className="grid grid-cols-2 gap-2">
          {VARIANT_BOOST_TARGETS.map((target) => {
            const cost = VARIANT_BOOST_COSTS[target];
            const name = variantBoostName(target);
            const isActive = game.variantBoost?.target === target && (game.variantBoost?.left ?? 0) > 0;
            const dotColor = target === "prism" ? "#67e8f9" : (VARIANT_COLORS[target] ?? "#fbbf24");
            return (
              <button
                key={String(target)}
                type="button"
                className={"flex flex-col items-start rounded-lg border px-2.5 py-2 text-left text-xs " + (isActive ? "border-brass bg-panel" : "border-line/60 bg-panel/70")}
                onClick={() => tryBuy(cost, () => commit(buyVariantBoost(getGame(), target)), "shards", `${name} Surge (${Math.round(VARIANT_BOOST_DURATION / 60)}m)`)}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5 font-semibold text-paper">
                    <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-white/40" style={{ background: dotColor }} />
                    {target === "prism" ? "◆ Prism" : name}
                  </span>
                  <span className="font-bold text-brass">{cost}</span>
                </div>
                <span className="mt-0.5 text-[10px] text-mute">
                  {isActive ? `Active · ${formatTime(game.variantBoost!.left)} (+${Math.round(VARIANT_BOOST_DURATION / 60)}m)` : target === "prism" ? "5× Inactive Prism" : "+30% belt rate"}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-4 rounded-sm bg-raised p-3">
        <p className="mb-1 text-xs uppercase tracking-wider text-mute">Iconic bots</p>
        <p className="text-sm text-mute">Iconics are pulled in the Pull tab for {ICONIC_PULL_COST} shards. You get a random one you do not own.</p>
      </div>
      <div className="mt-4 rounded-sm bg-raised p-3">
        <p className="mb-1 text-xs uppercase tracking-wider text-mute">Fusion recipes</p>
        <p className="mb-2 text-xs text-mute">Buy in order. The recipe stays hidden until you own it. Check Index to read it.</p>
        {(() => {
          const offer = nextRecipeOffer(game);
          if (!offer) return <p className="text-sm text-brass">All recipes unlocked</p>;
          return (
            <Button onClick={() => tryBuy(offer.cost, () => commit(buyRecipe(getGame())), "shards", `Unlock next ${offer.rarity} recipe`)}>
              Unlock next {offer.rarity} recipe · {offer.cost} shards
            </Button>
          );
        })()}
        <p className="mt-2 text-xs text-mute">{(game.unlockedRecipes ?? []).length} owned</p>
      </div>
      <div className="mt-4 rounded-sm bg-raised p-3" data-testid="shard-shop-v160">
        <p className="mb-2 text-xs uppercase tracking-wider text-mute">Companions, fusion &amp; rebirth</p>
        <div className="flex flex-col gap-2">
          <div>
            <Button
              disabled={!!game.companionSlot2}
              onClick={() => tryBuy(COMPANION_SLOT_2_COST, () => commit(buyCompanionSlot2(getGame())), "shards", "2nd Companion Slot")}
            >
              {game.companionSlot2 ? "2nd Companion Slot · owned" : `2nd Companion Slot · ${COMPANION_SLOT_2_COST} shards`}
            </Button>
            <p className="mt-1 text-[11px] text-mute">One-time purchase. Lets 2 companions be active at once; both bonuses apply and stack. Pick the second one from a bot's card. Kept across Rebirth and Core Reforging.</p>
          </div>
          <div>
            <Button onClick={() => tryBuy(FUSION_INSURANCE_COST, () => commit(buyFusionInsurance(getGame())), "shards", "Fusion Insurance")}>
              Fusion Insurance · {FUSION_INSURANCE_COST} shards · {fusionInsuranceCount(game)} owned
            </Button>
            <p className="mt-1 text-[11px] text-mute">One charge per insured fusion. Turn on Fusion Insurance in Fuse: the 3 input bots are returned and you still get the fused bot. Normal fusion requirements and credit cost still apply.</p>
          </div>
          <div>
            <Button
              disabled={!!game.rebirthSkip}
              onClick={() => tryBuy(REBIRTH_SKIP_COST, () => commit(buyRebirthSkip(getGame())), "shards", "Rebirth Bot Skip")}
            >
              {game.rebirthSkip ? "Rebirth Bot Skip · active" : `Rebirth Bot Skip · ${REBIRTH_SKIP_COST} shards`}
            </Button>
            <p className="mt-1 text-[11px] text-mute">Waives exactly 1 required bot for your next rebirth. It auto-covers the first missing bot; choose a different one in Index → Goals. Limit 1 per rebirth, used up on rebirth. Never covers credits.</p>
            {game.rebirthSkip && (() => {
              const rq = reforgeRequirements(game);
              return (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {rq.need.map((n, i) => (
                    <button
                      key={i}
                      type="button"
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${rq.skipIndex === i ? "bg-brass text-ink" : "bg-panel text-mute"}`}
                      onClick={() => commit(setRebirthSkipIndex(getGame(), rq.skipIndex === i ? null : i))}
                    >
                      {n.name} {VARIANT_LABELS[n.variant] ?? "Default"}+
                    </button>
                  ))}
                  <button type="button" className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${typeof game.rebirthSkipIndex === "number" ? "bg-panel text-mute" : "bg-steel text-ink"}`} onClick={() => commit(setRebirthSkipIndex(getGame(), null))}>Auto</button>
                </div>
              );
            })()}
          </div>
          <div>
            <Button
              disabled={game.shards < MUTATION_UPGRADE_COST || !mutationTarget}
              onClick={() => mutationTarget && tryBuy(MUTATION_UPGRADE_COST, () => commit(buyMutationUpgrade(getGame(), mutationTarget)), "shards", "Mutation upgrade")}
            >
              Mutation upgrade · {MUTATION_UPGRADE_COST} shards
            </Button>
            <select
              aria-label="Bot to mutate"
              className="mt-1 w-full rounded-sm bg-panel px-2 py-1.5 text-xs text-paper"
              value={mutationTarget}
              onChange={(e) => setMutationTarget(e.target.value)}
            >
              <option value="">Choose a bot…</option>
              {game.bots.filter((d) => !mutationUpgradeBlocker(game, d.id)).map((d) => (
                <option key={d.id} value={d.id}>{d.name} · {d.prismInactive ? "Inactive Prism" : VARIANT_LABELS[d.variant] ?? ""}{d.expeditionMutation === "relic" ? " · Relic" : ""}</option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-mute">Makes the chosen bot Shiny (×2 base income), the same mutation that rarely appears on builds. Works on Prism, Corrupted and Relic bots. Not for Iconics, Inactive Prisms, or bots that are already Shiny.</p>
          </div>
          <div>
            <Button
              disabled={game.shards < CHARGE_CELL_COST || (game.handForge?.maxCharges ?? 3) >= HAND_FORGE_ABS_MAX}
              onClick={() => tryBuy(CHARGE_CELL_COST, () => commit(buyChargeCell(getGame())), "shards", "Charge Cell")}
            >
              {(game.handForge?.maxCharges ?? 3) >= HAND_FORGE_ABS_MAX
                ? `Charge Cell · Maxed (${HAND_FORGE_ABS_MAX}/${HAND_FORGE_ABS_MAX})`
                : `Charge Cell (+1 max ⚒) · ${CHARGE_CELL_COST} shards`}
            </Button>
            <p className="mt-1 text-[11px] text-mute">Raises max Hand-Forge charges by +1 (up to {HAND_FORGE_ABS_MAX}) and grants +1 charge immediately.</p>
          </div>
        </div>
      </div>
      {confirm && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-6" role="dialog" aria-modal="true" aria-label="Confirm shard purchase">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
            <p className="text-lg font-semibold text-brass">Spend {confirm.cost} shards on {confirm.label}?</p>
            <p className="mt-2 text-sm text-mute">You have {game.shards} shards.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setConfirm(null)}>Cancel</button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-3 text-sm font-bold text-ink"
                onClick={() => {
                  const c = confirm;
                  setConfirm(null);
                  if (getGame().shards < c.cost) {
                    setNeed(`Need ${c.cost} shards. You have ${getGame().shards}.`);
                    return;
                  }
                  c.run();
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}, skipHiddenTab);
