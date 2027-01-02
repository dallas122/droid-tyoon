import React, { useState, useEffect } from "react";
import { useSyncExternalStore } from "react";

import { VARIANT_LABELS, ALL_BOTS, FUSION_ONLY, GACHA_BOTS } from "@/game/catalog";
import {
  upgradeBot, chipCost, lineRates, ACHIEVEMENT_REWARDS, companionLabel, botIndexProgress, botUpgradePity, upgradePityLimit, } from "@/game/sim";

import { commit, getGame, subscribe } from "@/game/store";

import type { GameState } from "@/game/types";

import { compact } from "@/components/ui/formatters";

export function Help({ onClose, onWalk, onOpenChronicle }: { onClose: () => void; onWalk: () => void; onOpenChronicle: () => void }) {
  const tips = [
    { title: "Shop belt", body: "Bots scroll up the conveyor. Buy before they leave the top. The role (Vanguard, Navigator, Builder) is after the name, and the border color shows rarity." },
    { title: "Build & Queue", body: "Bought bots wait in Storage. Start builds on stations or queue them. Tapping the TAP button speeds up builds and fills Tap Overdrive." },
    { title: "Hand-Forging", body: "Unlocked in Chapter 3 (Rebirth 2 or 10 bots built). When starting a build from Storage, pick Auto or Hand-Forge (1 charge, regens 1 per 30 min up to 3, or 5 with Charge Cells). Score Fine (+5% income, 0.10% Shiny) or Masterwork (+10% income, 0.20% Shiny)—locked in at build start. Queued and offline builds are always Auto." },
    { title: "Floor Incidents", body: "Unlocked in Chapter 2 (Rebirth 1). Every 15–20 minutes of active play, a live problem can pop up on Work (Belt Jam, Bot Malfunction, Power Surge, Rogue Unit, Station Fire, Coolant Leak, and Void Echo from Chapter 6). Resolve them for credits, buffs, shards, or Chronicle fragments. Ignored incidents cause only a short mild slowdown, and nothing happens offline." },
    { title: "The Tavren Chronicle", body: "12 story chapters (Chapters 0–11) unlock by progress, plus side scenes unlocked by Chronicle fragments from incidents. Read or replay any unlocked chapter in Index → Chronicle." },
    { title: "Prisms & Inactive Prism", body: "Inactive Prisms appear on the belt and in pulls. Build one, then open its card in Bots to awaken it with 5 Prisms into Solar, Nova, or Radiant form (and reroll for 7, 9, 11… Prisms)." },
    { title: "Variant Surges", body: "Every 30–60 minutes a 2-minute Variant Surge boosts odds on the shop belt. You can also buy surges in the Shard Shop." },
    { title: "Cosmetics & Wardrobe", body: "Collect Themes, Belt Skins, Card Frames, and Tap Effects from Cosmetic Pulls (no duplicates) or Weekly Events and Chapter 11." },
    { title: "Mutated (Shiny) & Iconics", body: "Shiny bots earn 2× base income forever. Iconic bots are unique legends that earn 15% of your combined non-Iconic floor income plus passive bonuses." },
    { title: "Companions & 2nd Slot", body: "Assign a companion for a permanent bonus (Builder speeds builds, Navigator boosts credits, Vanguard boosts mission pay). Unlock a permanent 2nd Companion Slot in the Shard Shop." },
    { title: "Missions & Upgrade Chips", body: "Send floor bots on Easy (free), Medium, or Hard missions. Spend Upgrade Chips for a 15% chance (with pity at 10) to raise a bot's variant." },
    { title: "Weekly events (Sun–Tue)", body: "Corruption, Expedition, and Arena rotate weekly from Sunday 00:00 to Tuesday 23:59 local time. Wednesday–Saturday the Forge runs normally. Corruption Index tiers stay claimable any day." },
    { title: "Rebirth & Core Reforging", body: "Rebirth alerts are free. Tap the banner to open Shop. Core Reforging opens at Rebirth 9 and pays 30 shards (+3 per extra rebirth, up to 60) plus 15 Prisms." },
  ];
  return (
    <div className="fixed inset-0 z-[75] overflow-y-auto bg-ink/95 p-4" style={{ paddingTop: "calc(1.5rem + env(safe-area-inset-top))", paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}>
      <div className="mx-auto max-w-md">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-brass">Help & Field Guide</h2>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-sm" onClick={onClose}>Close</button>
        </div>
        <div className="mb-3 flex gap-2">
          <button type="button" className="flex-1 rounded-full bg-brass py-2.5 text-sm font-bold text-ink" onClick={onWalk}>Replay story tutorial</button>
          <button type="button" className="flex-1 rounded-full bg-steel py-2.5 text-sm font-bold text-ink" onClick={onOpenChronicle}>Open Chronicle</button>
        </div>
        {tips.map((t) => (
          <div key={t.title} className="mb-2 rounded-sm bg-panel p-3">
            <p className="font-medium text-brass">{t.title}</p>
            <p className="mt-1 text-sm text-mute">{t.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StatsPanel({ game, onClose }: { game: GameState; onClose: () => void }) {
  const stats = game.stats ?? { lifetimeCredits: 0, periodIncome: 0, superIncome: [], rebirths: game.rebirth, fusions: 0, missions: 0 };
  const achievements = game.achievements ?? [];
  const n = (v: number | undefined) => (Number.isFinite(v) ? (v as number) : 0);
  const pct = (won: number, total: number) => (total > 0 ? `${Math.round((won / total) * 100)}%` : "—");
  const play = n(stats.playTimeSec);
  const playLabel = play >= 3600 ? `${Math.floor(play / 3600)}h ${Math.floor((play % 3600) / 60)}m` : `${Math.floor(play / 60)}m ${Math.floor(play % 60)}s`;
  const regular = [...ALL_BOTS, ...GACHA_BOTS, ...FUSION_ONLY];
  const dexTotal = regular.length * 8;
  const dexSeen = regular.reduce((sum, d) => sum + botIndexProgress(game.seen?.[`${d.type}:${d.name}`]).count, 0);
  const companion = game.bots.find((d) => d.id === game.companion);
  const missionsWon = n(stats.missionsWon);
  const missionsFailed = n(stats.missionsFailed);
  const missionTotal = missionsWon + missionsFailed;
  const upgradesWon = n(stats.upgradesWon);
  const upgradesFailed = n(stats.upgradesFailed);
  const upgradeTotal = n(stats.upgradesAttempted) || upgradesWon + upgradesFailed;
  const ownedHighest = Math.max(0, ...game.bots.map((d) => d.variant), ...game.storage.map((d) => d.variant));
  const highest = Math.max(n(stats.highestVariant), ownedHighest);
  const taps = n(stats.totalTaps);

  const sections: { title: string; rows: [string, string][] }[] = [
    {
      title: "Economy",
      rows: [
        ["Credits now", compact(game.credits)],
        ["Income / sec", `+${compact(lineRates(game))}`],
        ["Peak income / sec", `+${compact(n(stats.peakIncomePerSec))}`],
        ["Lifetime credits", compact(stats.lifetimeCredits)],
        ["This run", compact(stats.periodIncome)],
        ["Credits spent", compact(n(stats.creditsSpent))],
        ["Shards now", String(game.shards)],
        ["Shards earned", compact(n(stats.totalShardsEarned))],
        ["Chips now", String(game.chips ?? 0)],
        ["Chips earned", compact(n(stats.totalChipsEarned))],
        ["Prisms now", compact(game.prisms ?? 0)],
        ["Total prisms earned", compact(n(stats.totalPrismsEarned))],
      ],
    },
    {
      title: "Tapping & time",
      rows: [
        ["Total taps", compact(taps)],
        ["Critical taps", compact(n(stats.critTaps))],
        ["Crit rate", pct(n(stats.critTaps), taps)],
        ["Play time", playLabel],
        ["Tap level", String(game.tapLevel)],
      ],
    },
    {
      title: "Bots & factory",
      rows: [
        ["Owned now", String(game.bots.length)],
        ["In storage", String(game.storage.length)],
        ["Bought", compact(n(stats.botsBought))],
        ["Built", compact(n(stats.botsBuilt))],
        ["Sold", compact(n(stats.botsSold))],
        ["Scrapped", compact(n(stats.botsScrapped))],
        ["Pulls", compact(n(stats.pulls))],
        ["Fusions", compact(stats.fusions)],
        ["Highest variant", highest > 0 ? (VARIANT_LABELS[highest] ?? String(highest)) : "—"],
      ],
    },
    {
      title: "Missions & upgrades",
      rows: [
        ["Missions finished", compact(stats.missions)],
        ["Missions won", compact(missionsWon)],
        ["Missions failed", compact(missionsFailed)],
        ["Mission win rate", pct(missionsWon, missionTotal)],
        ["Upgrade spins", compact(upgradeTotal)],
        ["Upgrades won", compact(upgradesWon)],
        ["Upgrades failed", compact(upgradesFailed)],
        ["Upgrade win rate", pct(upgradesWon, upgradeTotal)],
        ["Bots with upgrade pity", String(game.bots.filter((d) => !d.iconic && !d.prismInactive && d.variant < 7 && botUpgradePity(game, d.id) > 0).length)],
      ],
    },
    {
      title: "Rebirth & progress",
      rows: [
        ["Current rebirth", String(game.rebirth)],
        ["Lifetime rebirths", compact(stats.rebirths)],
        ["Core Reforgings", String(game.archive ?? 0)],
        ["Index completion", `${dexSeen}/${dexTotal} · ${pct(dexSeen, dexTotal)}`],
        ["Achievements unlocked", `${achievements.length}/${Object.keys(ACHIEVEMENT_REWARDS).length}`],
        ["Companion", companion ? `${companion.name} · ${companionLabel(companion)}` : "None"],
      ],
    },
  ];

  return (
    <div className="fixed inset-0 z-[75] overflow-y-auto bg-ink/95 p-4" style={{ paddingTop: "calc(1.5rem + env(safe-area-inset-top))", paddingBottom: "calc(6rem + env(safe-area-inset-bottom))" }}>
      <div className="mx-auto max-w-md">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-brass">Stats</h2>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-sm" onClick={onClose}>Close</button>
        </div>
        {sections.map((section) => (
          <div key={section.title} className="mb-3 rounded-xl border border-line/60 bg-panel/90 p-3 shadow-[0_1px_0_rgba(255,255,255,0.03)]">
            <p className="mb-2 text-sm font-semibold text-brass">{section.title}</p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
              {section.rows.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <p className="truncate text-[11px] text-mute">{label}</p>
                  <p className="truncate text-sm font-medium tabular-nums text-paper">{value}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="mb-3 rounded-xl border border-line/60 bg-panel/90 p-3">
          <p className="mb-2 text-sm font-semibold text-brass">Income by Core Reforging</p>
          {(stats.superIncome ?? []).length === 0 && <p className="text-sm text-mute">None yet</p>}
          {(stats.superIncome ?? []).map((v, i) => <p key={i} className="text-sm tabular-nums">Run {i + 1}: {compact(v)}</p>)}
        </div>
      </div>
    </div>
  );
}

export function UpgradeWheel({ id, name, success, at, onDone }: { id: string; name: string; success: boolean; at: number; onDone: () => void }) {
  const game = useSyncExternalStore(subscribe, getGame);
  const [result, setResult] = useState({ name, success, at });
  const [auto, setAuto] = useState(false);
  const [stopNote, setStopNote] = useState<string | null>(null);
  const [spins, setSpins] = useState(1);
  const land = result.success ? 1080 + 333 : 1080 + 180;
  const bot = game.bots.find((d) => d.id === id);
  const pity = bot ? botUpgradePity(game, bot.id) : 0;
  const pityLimit = upgradePityLimit(game);
  const guaranteed = pity >= pityLimit;
  const maxed = !bot || !!bot.iconic || !!bot.prismInactive || bot.variant >= 7;
  const cost = bot ? chipCost(bot.variant, bot.rarity) : 0;
  const canAfford = !!bot && (game.chips ?? 0) >= cost;

  const spinAgain = () => {
    const g = getGame();
    const d = g.bots.find((x) => x.id === id);
    if (!d || d.iconic || d.prismInactive || d.variant >= 7) {
      setAuto(false);
      setStopNote("This bot is at max chip-upgrade variant.");
      return false;
    }
    if ((g.chips ?? 0) < chipCost(d.variant, d.rarity)) {
      setAuto(false);
      setStopNote("Not enough chips for another spin.");
      return false;
    }
    const before = g.upgradeRoll;
    commit(upgradeBot(g, id));
    const roll = getGame().upgradeRoll;
    if (!roll || roll === before) {
      setAuto(false);
      return false;
    }
    setResult({ name: roll.name, success: roll.success, at: roll.at });
    setSpins((n) => n + 1);
    if (roll.success) {
      setAuto(false);
      setStopNote(null);
    }
    return true;
  };

  // Continue spins: one spin per wheel animation, until success, stop, no chips, or max variant.
  useEffect(() => {
    if (!auto || result.success) return;
    const t = window.setTimeout(() => {
      spinAgain();
    }, 1500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, result.success, result.at]);

  const close = () => {
    setAuto(false);
    onDone();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6">
      <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center">
        <p className="text-lg font-semibold text-brass">Upgrade {result.name}</p>
        <div className="relative mx-auto my-4 h-28 w-28 overflow-hidden rounded-full border-4 border-brass">
          <div key={result.at} className="upgrade-wheel absolute inset-0" style={{ background: "conic-gradient(#34d399 0 54deg, #6b7280 54deg 360deg)", ["--land" as string]: land + "deg" }} />
          <div className="absolute left-1/2 top-0 z-10 h-4 w-1 -translate-x-1/2 bg-paper" />
        </div>
        <p className="text-sm">{result.success ? "Success. Variant raised." : "Failed. Chips spent."}</p>
        <p className={"mt-2 text-xs font-semibold " + (guaranteed ? "text-brass" : "text-mute")}>
          {guaranteed ? `Pity: ${pityLimit}/${pityLimit} · Guaranteed next spin!` : `Pity: ${pity}/${pityLimit}`}
        </p>
        {spins > 1 && <p className="mt-1 text-xs text-mute">Spins this round: {spins}</p>}
        {auto && !result.success && <p className="mt-1 text-xs text-steel">Continuing spins…</p>}
        {stopNote && <p className="mt-1 text-xs text-rust">{stopNote}</p>}
        {!result.success && !maxed && (
          <div className="mt-4 flex gap-2">
            <button type="button" className="flex-1 rounded-full bg-violet py-3 text-sm font-bold text-ink disabled:opacity-40" disabled={!canAfford} onClick={() => { setStopNote(null); spinAgain(); }}>
              Spin again · {cost} chips
            </button>
            {auto ? (
              <button type="button" className="flex-1 rounded-full bg-rust py-3 text-sm font-bold text-paper" onClick={() => { setAuto(false); setStopNote("Stopped."); }}>
                Stop
              </button>
            ) : (
              <button type="button" className="flex-1 rounded-full bg-steel py-3 text-sm font-bold text-ink disabled:opacity-40" disabled={!canAfford} onClick={() => { setStopNote(null); setAuto(true); }}>
                Continue spins
              </button>
            )}
          </div>
        )}
        {!result.success && !maxed && !canAfford && <p className="mt-2 text-xs text-rust">Need {cost} chips to spin again.</p>}
        <button type="button" className="mt-3 w-full rounded-full bg-brass py-3 font-bold text-ink" onClick={close}>Close</button>
      </div>
    </div>
  );
}
