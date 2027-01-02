import React, { useState, useEffect, useRef } from "react";

import { VARIANT_LABELS, findByName, ALL_BOTS, ICONIC_BOTS, GACHA_BOTS, CORRUPTION_BOTS, variantIncome, rarityIncome, } from "@/game/catalog";
import {
  buyOffer, rotateShop, gachaPull, iconicPull, GACHA_COST, GACHA_FIVE, ICONIC_PULL_COST, isRebirthNeeded, ownedIconicCount, INACTIVE_PRISM_INCOME, beltScrollSpeedPxPerSec, COSMETIC_PULL_COST, COSMETIC_PULL_ODDS, cosmeticPull, equipCosmetic, CORRUPTION_PULL_COST, CORRUPTION_PULL_FIVE, CORRUPTION_EXCLUSIVE_CHANCE, corruptionPull, } from "@/game/sim";
import { isWeeklyEventActive } from "@/game/weeklyEvents";

import {
  PULLABLE_COSMETICS, findCosmetic, normalizeUnlockedCosmetics, normalizeEquippedCosmetics, type CosmeticDef, } from "@/game/cosmetics";

import { commit, getGame } from "@/game/store";

import { playSfx } from "@/game/sound";

import { isBeltPausedByIncident } from "@/game/incidents";

import type { GameState, StoredBot } from "@/game/types";

import {
  COSMETIC_RARITY_STYLE, COSMETIC_SLOT_LABEL, RARITY_COLORS, VARIANT_COLORS, VARIANT_GLOW, botPhoto, compact, formatTime, prismCardClass, skipHiddenTab, variantBoostText } from "@/components/ui/formatters";
import { Card, VariantTag } from "@/components/ui/GamePrimitives";

export const MarketHub = React.memo(function MarketHub({ game, mode, onMode, active, onOpenCosmetics }: { game: GameState; mode: "shop" | "pull"; onMode: (m: "shop" | "pull") => void; active: boolean; onOpenCosmetics: () => void }) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
      <div className="mb-2 flex shrink-0 gap-2">
        <button type="button" className={`flex-1 rounded-full py-2 text-sm font-semibold ${mode === "shop" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => onMode("shop")}>Shop</button>
        <button type="button" className={`flex-1 rounded-full py-2 text-sm font-semibold ${mode === "pull" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => onMode("pull")}>Pull</button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden" style={{ display: mode === "shop" ? "flex" : "none" }}><Shop game={game} active={active && mode === "shop"} /></div>
      <div className="min-h-0 flex-1 overflow-y-auto" style={{ display: mode === "pull" ? "block" : "none" }}><Gacha game={game} onOpenCosmetics={onOpenCosmetics} /></div>
    </div>
  );
}, skipHiddenTab);

export function Gacha({ game, onOpenCosmetics }: { game: GameState; onOpenCosmetics: () => void }) {
  const [confirmIconic, setConfirmIconic] = useState(false);
  const [confirmCosmetic, setConfirmCosmetic] = useState(false);
  const [confirmCorruption, setConfirmCorruption] = useState<1 | 5 | null>(null);
  const [results, setResults] = useState<StoredBot[]>([]);
  const [reel, setReel] = useState<StoredBot[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [shown, setShown] = useState(0);
  const [offset, setOffset] = useState(0);
  const pullsRef = useRef<StoredBot[]>([]);
  const finish = (pulls: StoredBot[], state: GameState) => {
    if (!pulls.length) return;
    playSfx(pulls.some((p) => p.rarity === "legendary" || p.iconic) ? "rebirth" : "buy");
    if (navigator.vibrate) navigator.vibrate(pulls.some((p) => p.rarity === "legendary" || p.rarity === "epic" || p.iconic) ? 40 : 18);
    commit(state);
    pullsRef.current = pulls;
    setResults(pulls);
    setShown(0);
    setOffset(0);
    setSpinning(false);
    window.setTimeout(() => startReel(pulls[0], 0), 40);
  };
  const startReel = (hit: StoredBot, index = 0) => {
    const pool = hit.iconic ? ICONIC_BOTS : hit.id.startsWith("cp") ? [...CORRUPTION_BOTS, ...ALL_BOTS] : hit.id.startsWith("b") ? ALL_BOTS : GACHA_BOTS;
    const cards: StoredBot[] = [];
    for (let i = 0; i < 28; i++) {
      const def = pool[Math.floor(Math.random() * pool.length)] ?? hit;
      cards.push({
        id: `reel${index}-${i}`,
        type: def.type,
        variant: hit.variant,
        rarity: def.rarity,
        price: 0,
        name: def.name,
        iconic: !!def.iconic,
        boost: def.boost,
        boughtAt: 0,
      });
    }
    cards[22] = { ...hit, id: `reel-hit-${index}-${hit.id}` };
    setShown(index);
    setReel(cards);
    setOffset(0);
    setSpinning(true);
    window.setTimeout(() => setOffset(22 * 92), 50);
    window.setTimeout(() => {
      setSpinning(false);
      if (navigator.vibrate) navigator.vibrate(20);
      if (index < pullsRef.current.length - 1) {
        window.setTimeout(() => startReel(pullsRef.current[index + 1], index + 1), 700);
      }
    }, 2500);
  };
  const nextReel = () => {
    const next = shown + 1;
    if (next >= pullsRef.current.length) return;
    setOffset(0);
    setSpinning(false);
    window.setTimeout(() => startReel(pullsRef.current[next], next), 40);
  };
  const pull = (count: 1 | 5) => {
    const { state, pulls } = gachaPull(getGame(), count);
    finish(pulls, state);
  };
  const pullIconic = () => {
    const { state, pulls } = iconicPull(getGame());
    finish(pulls, state);
  };
  const pullCorruption = (count: 1 | 5) => {
    const { state, pulls } = corruptionPull(getGame(), count);
    finish(pulls, state);
  };
  const corruptionActive = isWeeklyEventActive("corruption");
  const ownedIconics = ownedIconicCount(game);
  const current = results[shown];
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-base font-semibold text-brass">Pull</h2>
      <p className="text-xs text-mute">All pulls go to storage and still have to be built. Storage holds 100.</p>
      <Card title="Capsule">
        <p className="text-xs text-mute">Gacha-only bots. Common 55% · Uncommon 26% · Rare 13% · Epic 5.5% · Legendary 0.5% · 4% Inactive Prism (20% during Prism Surge).</p>
        <button type="button" disabled={game.credits < GACHA_COST || game.storage.length >= 100} className="rounded-full bg-brass py-3 text-sm font-bold text-ink disabled:opacity-40" onClick={() => pull(1)}>
          Pull 1 · {compact(GACHA_COST)}
        </button>
        <button type="button" disabled={game.credits < GACHA_FIVE || game.storage.length > 95} className="rounded-full bg-steel py-3 text-sm font-bold text-ink disabled:opacity-40" onClick={() => pull(5)}>
          Pull 5 · {compact(GACHA_FIVE)}
        </button>
      </Card>
      <Card title="Corruption Pull">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold" style={{ color: "#f43f5e" }}>◈ Event-Only Pull</span>
          <span className={"rounded-full px-2 py-0.5 text-[10px] font-bold " + (corruptionActive ? "bg-rose-500/25 text-rose-300 border border-rose-500/60" : "bg-raised text-mute")}>
            {corruptionActive ? "Active Now" : "Corruption Event Only"}
          </span>
        </div>
        <p className="text-xs text-mute">
          Guaranteed <span className="font-semibold text-rose-300">Corrupted</span> bots (9th variant). {Math.round(CORRUPTION_EXCLUSIVE_CHANCE * 100)}% chance for one of {CORRUPTION_BOTS.length} pull-only Corrupted bots (Rare 60% · Epic 30% · Legendary 10%), 65% for a Corrupted catalog bot.
        </p>
        <p className="text-[11px] text-faint">
          Exclusives: {CORRUPTION_BOTS.map((d) => d.name).join(" · ")}
        </p>
        {corruptionActive ? (
          <div className="flex gap-2">
            <button
              type="button"
              disabled={game.shards < CORRUPTION_PULL_COST || game.storage.length >= 100}
              className="flex-1 rounded-full bg-rose-500 py-3 text-sm font-bold text-ink disabled:opacity-40"
              onClick={() => setConfirmCorruption(1)}
            >
              Pull 1 · {CORRUPTION_PULL_COST} Shards
            </button>
            <button
              type="button"
              disabled={game.shards < CORRUPTION_PULL_FIVE || game.storage.length > 95}
              className="flex-1 rounded-full bg-gradient-to-r from-rose-500 to-purple-500 py-3 text-sm font-bold text-ink disabled:opacity-40"
              onClick={() => setConfirmCorruption(5)}
            >
              Pull 5 · {CORRUPTION_PULL_FIVE} Shards
            </button>
          </div>
        ) : (
          <p className="rounded-md bg-raised/80 px-3 py-2 text-xs text-mute">
            Corruption Pull unlocks during the Corruption event (Sunday–Tuesday). Previously obtained Corrupted bots and your Corruption Index stay permanently.
          </p>
        )}
      </Card>
      <Card title="Iconic pull">
        <p className="text-xs text-mute">Spend shards for a random iconic you do not own. One of each. {ownedIconics}/{ICONIC_BOTS.length} owned.</p>
        <button type="button" disabled={game.shards < ICONIC_PULL_COST || ownedIconics >= ICONIC_BOTS.length || game.storage.length >= 100} className="rounded-full bg-violet py-3 text-sm font-bold text-ink disabled:opacity-40" onClick={() => setConfirmIconic(true)}>
          {ownedIconics >= ICONIC_BOTS.length ? "All iconics owned" : `Pull iconic · ${ICONIC_PULL_COST} shards`}
        </button>
      </Card>
      {(() => {
        const unlockedSet = new Set(normalizeUnlockedCosmetics(game.unlockedCosmetics));
        const equipped = normalizeEquippedCosmetics(game.equippedCosmetics, game.unlockedCosmetics);
        const pullableUnlocked = PULLABLE_COSMETICS.filter((c) => unlockedSet.has(c.id)).length;
        const allCosmeticsOwned = pullableUnlocked >= PULLABLE_COSMETICS.length;
        const lastPulled: CosmeticDef | undefined = game.lastCosmeticPull ? findCosmetic(game.lastCosmeticPull.id) : undefined;
        const lastIsEquipped = lastPulled ? equipped[lastPulled.slot] === lastPulled.id : false;
        return (
          <Card title="Cosmetic Pull">
            <p className="text-xs text-mute">
              Rare themes, belt skins, bot card frames &amp; tap styles. Rare {Math.round(COSMETIC_PULL_ODDS.rare * 100)}% · Epic {Math.round(COSMETIC_PULL_ODDS.epic * 100)}% · Legendary {Math.round(COSMETIC_PULL_ODDS.legendary * 100)}%.
            </p>
            <p className="text-[11px] text-steel">
              No duplicates — always unlocks a new item · {pullableUnlocked} / {PULLABLE_COSMETICS.length} unlocked
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={allCosmeticsOwned || game.shards < COSMETIC_PULL_COST}
                className="flex-1 rounded-full bg-gradient-to-r from-steel to-violet py-3 text-sm font-bold text-ink disabled:opacity-40"
                onClick={() => setConfirmCosmetic(true)}
              >
                {allCosmeticsOwned ? "All Cosmetics Unlocked" : `Cosmetic Pull · ${COSMETIC_PULL_COST} Shards`}
              </button>
              <button
                type="button"
                className="rounded-full border border-line bg-raised px-3.5 py-3 text-xs font-semibold text-paper"
                onClick={onOpenCosmetics}
              >
                Wardrobe
              </button>
            </div>
            {lastPulled && (
              <div className="mt-1 rounded-lg border border-brass/50 bg-raised/90 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="flex shrink-0 items-center gap-1 rounded-md border border-line/70 bg-ink/70 p-1">
                      {lastPulled.swatches.map((hex, i) => (
                        <span key={i} className="h-3.5 w-3.5 rounded-sm border border-white/15" style={{ background: hex }} />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-paper">{lastPulled.name}</span>
                        <span className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold capitalize ${COSMETIC_RARITY_STYLE[lastPulled.rarity]}`}>
                          {lastPulled.rarity}
                        </span>
                        <span className="text-[10px] text-faint">{COSMETIC_SLOT_LABEL[lastPulled.slot]}</span>
                      </div>
                      <p className="truncate text-[11px] text-mute">{lastPulled.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={lastIsEquipped}
                    onClick={() => {
                      playSfx("ui");
                      commit(equipCosmetic(getGame(), lastPulled.id));
                    }}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${lastIsEquipped ? "bg-brass text-ink" : "bg-steel text-ink"}`}
                  >
                    {lastIsEquipped ? "Equipped" : "Equip Now"}
                  </button>
                </div>
              </div>
            )}
          </Card>
        );
      })()}
      {game.storage.length >= 100 && <p className="text-xs text-rust">Storage full. Build or scrap bots first.</p>}
      {results.length > 0 && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl bg-panel p-4">
            <p className="mb-3 text-center text-lg font-semibold text-brass">{spinning ? "Pulling..." : `Pull ${shown + 1} of ${results.length}`}</p>
            <div className="relative h-28 overflow-hidden rounded-lg border border-line bg-ink">
              <div className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-24 -translate-x-1/2 border-x-2 border-brass bg-brass/10" />
              <div className="flex h-full items-center" style={{ transform: `translateX(calc(50% - 46px - ${offset}px))`, transition: spinning ? "transform 2.3s cubic-bezier(.12,.72,.12,1)" : "none" }}>
                {reel.map((d) => (
                  <div key={d.id} className="mx-1 flex h-24 w-[84px] shrink-0 flex-col items-center justify-center rounded-sm p-1 text-[10px]" style={{ background: `${RARITY_COLORS[d.rarity] ?? "#6b7280"}55` }}>
                    <img src={botPhoto(d.name, d.type, d.rarity)} alt="" className="h-10 w-10 rounded-sm object-cover bg-ink" />
                    <span className="mt-1 w-full truncate text-center">{d.name}</span>
                  </div>
                ))}
              </div>
            </div>
            {!spinning && current && (
              <div className="mt-3 text-center">
                <p className="text-base font-semibold">{current.name}</p>
                <p className="capitalize text-sm text-mute">{current.rarity} · {current.iconic ? current.boost : current.prismInactive ? "◇ Inactive Prism" : VARIANT_LABELS[current.variant]}</p>
              </div>
            )}
            <div className="mt-4 flex gap-2">
              {!spinning && shown < results.length - 1 && (
                <button type="button" className="flex-1 rounded-full bg-steel py-3 font-bold text-ink" onClick={nextReel}>Next</button>
              )}
              {!spinning && (
                <button type="button" className="flex-1 rounded-full bg-brass py-3 font-bold text-ink" onClick={() => setResults([])}>Close</button>
              )}
            </div>
          </div>
        </div>
      )}
    {confirmCorruption !== null && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-6" role="dialog" aria-modal="true" aria-label="Confirm corruption pull">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
            <p className="text-lg font-semibold" style={{ color: "#f43f5e" }}>
              Spend {confirmCorruption === 5 ? CORRUPTION_PULL_FIVE : CORRUPTION_PULL_COST} shards on {confirmCorruption}× Corruption Pull?
            </p>
            <p className="mt-2 text-sm text-mute">
              Drops {confirmCorruption} guaranteed Corrupted bot{confirmCorruption === 5 ? "s" : ""} (35% pull-only exclusives, 65% Corrupted catalog). You have {game.shards} shards.
            </p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setConfirmCorruption(null)}>Cancel</button>
              <button
                type="button"
                className="flex-1 rounded-full bg-rose-500 py-3 text-sm font-bold text-ink"
                onClick={() => {
                  const count = confirmCorruption;
                  setConfirmCorruption(null);
                  pullCorruption(count);
                }}
              >
                Pull
              </button>
            </div>
          </div>
        </div>
      )}
    {confirmCosmetic && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-6" role="dialog" aria-modal="true" aria-label="Confirm cosmetic pull">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
            <p className="text-lg font-semibold text-brass">Spend {COSMETIC_PULL_COST} shards on Cosmetic Pull?</p>
            <p className="mt-2 text-sm text-mute">
              Unlocks a guaranteed new Rare (60%), Epic (28%), or Legendary (12%) theme or cosmetic. You have {game.shards} shards.
            </p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setConfirmCosmetic(false)}>Cancel</button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-3 text-sm font-bold text-ink"
                onClick={() => {
                  setConfirmCosmetic(false);
                  const res = cosmeticPull(getGame());
                  if (res.item) {
                    playSfx("buy");
                    commit(res.state);
                  }
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    {confirmIconic && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-6" role="dialog" aria-modal="true" aria-label="Confirm iconic pull">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
            <p className="text-lg font-semibold text-brass">Spend {ICONIC_PULL_COST} shards on Iconic Pull?</p>
            <p className="mt-2 text-sm text-mute">You get a random iconic you do not own. You have {game.shards} shards.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setConfirmIconic(false)}>Cancel</button>
              <button type="button" className="flex-1 rounded-full bg-brass py-3 text-sm font-bold text-ink" onClick={() => { setConfirmIconic(false); pullIconic(); }}>Confirm</button>
            </div>
          </div>
        </div>
      )}
      </div>
  );
}

let shopScroll = 144;
let shopLast = 0;
let beltHeight = 480;

export function Shop({ game, active }: { game: GameState; active: boolean }) {
  const ITEM_H = 72;
  const beltRef = useRef<HTMLDivElement>(null);
  const [beltH, setBeltH] = useState(480);
  const [y, setY] = useState(shopScroll);
  const activeRef = useRef(active);
  activeRef.current = active;
  useEffect(() => {
    if (active) setY(shopScroll);
  }, [active]);
  useEffect(() => {
    const el = beltRef.current;
    if (!el) return;
    const measure = () => {
      const h = el.clientHeight || el.getBoundingClientRect().height || window.innerHeight * 0.55;
      beltHeight = h > 80 ? h : Math.max(320, window.innerHeight * 0.55);
      setBeltH(beltHeight);
    };
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    const again = window.setTimeout(measure, 300);
    return () => {
      obs.disconnect();
      window.clearTimeout(again);
    };
  }, [active]);
  useEffect(() => {
    shopLast = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - shopLast) / 1000);
      shopLast = now;
      if (!isBeltPausedByIncident(getGame())) shopScroll += dt * beltScrollSpeedPxPerSec(getGame());
      if (shopScroll >= 72) {
        shopScroll -= 72;
        const keep = Math.max(8, Math.ceil((beltHeight || 480) / 72) + 3);
        commit(rotateShop(getGame(), keep));
      }
      // The belt keeps rotating while the shop is hidden, but skip the
      // per-frame React update until the shop is on screen again.
      if (activeRef.current) setY(shopScroll);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const offers = game.shop.offers;

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
      <h2 className="mb-2 shrink-0 text-base font-semibold text-brass">Shop</h2>
      <p className="text-xs text-mute">Conveyor keeps moving · buy before it scrolls off · storage {game.storage.length}/100</p>
      {game.variantBoost && game.variantBoost.left > 0 ? (
        <div
          className="my-1.5 shrink-0 rounded-md border px-2.5 py-1.5 text-xs font-semibold"
          style={{
            borderColor: game.variantBoost.target === "prism" ? "#67e8f9" : (VARIANT_COLORS[game.variantBoost.target] ?? "#fbbf24"),
            background: "rgba(15, 23, 42, 0.7)",
            color: game.variantBoost.target === "prism" ? "#a5f3fc" : (VARIANT_COLORS[game.variantBoost.target] === "#18181b" ? "#f5f5f5" : (VARIANT_COLORS[game.variantBoost.target] ?? "#fde68a")),
          }}
        >
          {variantBoostText(game.variantBoost)} · {formatTime(game.variantBoost.left)}
        </div>
      ) : typeof game.variantBoostCooldown === "number" && game.variantBoostCooldown > 0 ? (
        <p className="mb-1 shrink-0 text-[11px] text-mute">Next variant boost event in {formatTime(game.variantBoostCooldown)} · or buy one in Shard Shop</p>
      ) : null}
      {game.storage.length >= 100 && <p className="text-xs text-rust">Storage full. Build or scrap bots first.</p>}
      <div ref={beltRef} className="belt-track relative min-h-[320px] flex-1 overflow-hidden rounded-xl border border-line/70 bg-panel/80">
        {offers.map((offer, i) => {
          const top = i * ITEM_H - y;
          if (top < -ITEM_H || top > (beltH || 480)) return null;
          const isRebirth = isRebirthNeeded(game, offer.name, offer.variant);
          const isInactivePrism = !!offer.prismInactive;
          const baseOut = findByName(offer.name ?? "")?.output ?? 2;
          const perSec = isInactivePrism ? INACTIVE_PRISM_INCOME : baseOut * variantIncome(offer.variant) * rarityIncome(offer.rarity) * 0.44;
          return (
            <button
              key={offer.id}
              type="button"
              disabled={game.credits < offer.price}
              onClick={() => { playSfx("buy"); commit(buyOffer(getGame(), offer.id, { ...offer, boughtAt: Date.now() })); }}
              className={`bot-card absolute left-0 right-0 mx-1 flex items-center gap-3 rounded-sm p-2 text-left text-xs disabled:opacity-50 ${isInactivePrism ? "prism-inactive " : prismCardClass(offer.variant)}${isRebirth ? "ring-2 ring-brass" : ""}`}
              style={{
                top: 0,
                transform: `translateY(${top}px)`,
                height: ITEM_H - 6,
                background: `${RARITY_COLORS[offer.rarity] ?? "#6b7280"}33`,
                border: `3px solid ${isInactivePrism ? "#cbd5e1" : (VARIANT_COLORS[offer.variant] ?? "#6b7280")}`,
                boxShadow: `0 0 0 1px #000, ${VARIANT_GLOW[offer.variant]}`,
              }}
            >
              <img src={botPhoto(offer.name, offer.type, offer.rarity)} alt="" className="h-10 w-10 shrink-0 rounded-sm object-cover" />
              <div className="flex-1 min-w-0">
                <div className="truncate">{offer.name} · {offer.type === "navigator" ? "Navigator" : offer.type === "vanguard" ? "Vanguard" : "Builder"}</div>
                <div>{isInactivePrism ? <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-ink">◇ Inactive Prism</span> : <VariantTag v={offer.variant} />} · {offer.rarity}</div>
                <div className="text-brass">+{compact(perSec)}/s</div>
              </div>
              <span className="rounded-sm bg-steel px-3 py-2 text-sm font-medium text-ink">{compact(offer.price)}</span>
            </button>
          );
        })}
        {/* v1.0.76: slim side rails for belt skins, painted over the card edges (no layout impact). */}
        <span aria-hidden="true" className="belt-side-rail belt-side-rail-left" />
        <span aria-hidden="true" className="belt-side-rail belt-side-rail-right" />
      </div>
    </div>
  );
}
