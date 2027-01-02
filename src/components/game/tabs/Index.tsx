import React from "react";

import { Button } from "@/components/ui/button";
import {
  TYPES, VARIANT_LABELS, ALL_BOTS, ICONIC_BOTS, FUSION_ONLY, FUSION_RECIPES, GACHA_BOTS, } from "@/game/catalog";
import {
  claimDaily, reforge, reforgeRequirements, coreReforging, buyBackIconic, coreReforgingPreview, CORE_REFORGING_CREDITS, CORE_REFORGING_MIN_REBIRTH, setRebirthSkipIndex, claimAchievement, ACHIEVEMENT_REWARDS, ownsIconic, botIndexProgress, REBIRTH_MULT_BASE, CORE_REFORGING_MULT_BASE, indexCollectionBonus, hasIconicOverdrive, hasIconicPassive, DAILY_QUEST_ALL3_BONUS, LOGIN_CALENDAR_REWARDS, nextDailyCalendarState, corruptionIndexProgress, CORRUPTION_INDEX_TIERS, } from "@/game/sim";
import {
  WEEKLY_EVENT_TIERS, getCurrentWeeklyEvent, isEventWindowOpen, getNextEventWindowSec, getNextWeeklyEvent, } from "@/game/weeklyEvents";

import { commit, getGame } from "@/game/store";

import { playSfx } from "@/game/sound";

import { type ChapterDef, type SideSceneDef } from "@/game/story";
import { ChroniclePanel } from "../StoryUI";

import type { GameState } from "@/game/types";

import { VARIANT_COLORS, compact, formatCountdownLong, formatTime, skipHiddenTab } from "@/components/ui/formatters";
import { Card } from "@/components/ui/GamePrimitives";
import { CorruptionIndexPanel } from "../events/CorruptionPanels";
import { WeeklyEventCard, WeeklyGoalsCard } from "../events/WeeklyEventPanels";

export const Index = React.memo(function Index({
  game,
  page,
  onPage,
  onPlayChapter,
  onPlaySideScene,
  onOpenSettings,
}: {
  game: GameState;
  active: boolean;
  page: "index" | "corruption" | "achievements" | "chronicle";
  onPage: (p: "index" | "corruption" | "achievements" | "chronicle") => void;
  onPlayChapter: (ch: ChapterDef) => void;
  onPlaySideScene: (sc: SideSceneDef) => void;
  onOpenSettings: () => void;
}) {
  const setPage = onPage;
  const regular = [...ALL_BOTS, ...FUSION_ONLY];
  const rarityOrder = ["common", "uncommon", "rare", "epic", "legendary"];
  const grouped = rarityOrder.map((rarity) => ({
    rarity,
    list: regular.filter((d) => d.rarity === rarity),
  })).filter((g) => g.list.length > 0);
  const req = reforgeRequirements(game);
  const labels: Record<string, string> = {
    credits_1k: "Earn 1K credits", credits_10k: "Earn 10K", credits_100k: "Earn 100K", credits_1m: "Earn 1M", credits_100m: "Earn 100M", credits_1b: "Earn 1B", credits_1t: "Earn 1T",
    fuse_1: "1 fusion", fuse_5: "5 fusions", fuse_10: "10 fusions", fuse_25: "25 fusions", fuse_50: "50 fusions", fuse_100: "100 fusions",
    mission_1: "1 mission", mission_10: "10 missions", mission_25: "25 missions", mission_50: "50 missions", mission_100: "100 missions",
    rebirth_1: "1 rebirth", rebirth_5: "5 rebirths", rebirth_10: "10 rebirths", rebirth_25: "25 rebirths",
    super_1: "1 Core Reforging", super_5: "5 Core Reforgings",
    dex_10: "10 dex entries", dex_25: "25 dex", dex_50: "50 dex", dex_100: "100 dex", dex_150: "150 dex", dex_300: "300 dex",
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-1.5">
        <button className={`flex-1 rounded-full py-2 text-xs font-semibold ${page === "index" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => setPage("index")}>Index</button>
        <button className={`flex-1 rounded-full py-2 text-xs font-semibold ${page === "corruption" ? "bg-rose-500 text-ink" : "bg-raised text-mute"}`} onClick={() => setPage("corruption")}>◈ Corruption</button>
        <button className={`flex-1 rounded-full py-2 text-xs font-semibold ${page === "achievements" ? "bg-steel text-ink" : "bg-raised text-mute"}`} onClick={() => setPage("achievements")}>Goals</button>
        <button className={`flex-1 rounded-full py-2 text-xs font-semibold ${page === "chronicle" ? "bg-brass text-ink" : "bg-raised text-mute"}`} onClick={() => setPage("chronicle")}>Chronicle</button>
      </div>
      {page === "chronicle" && (
        <ChroniclePanel
          game={game}
          onPlayChapter={onPlayChapter}
          onPlaySideScene={onPlaySideScene}
          onOpenSettings={onOpenSettings}
        />
      )}
      {page === "corruption" && <CorruptionIndexPanel game={game} />}
      {page === "achievements" && (
        <>
        <NextGoalsCard game={game} />
        <DailyRewardCard game={game} />
        <WeeklyEventCard game={game} />
        <WeeklyGoalsCard game={game} />
        <Card title="Achievements">
          <p className="text-xs text-mute">Permanent. Each one is claimed once and stays claimed through rebirth and Core Reforging.</p>
          {(() => {
            const tracks: { title: string; ids: string[]; value: number; unit: string }[] = [
              { title: "Credits earned", ids: ["credits_1k", "credits_10k", "credits_100k", "credits_1m", "credits_100m", "credits_1b", "credits_1t"], value: game.stats?.lifetimeCredits ?? 0, unit: "credits" },
              { title: "Fusions", ids: ["fuse_1", "fuse_5", "fuse_10", "fuse_25", "fuse_50", "fuse_100"], value: game.stats?.fusions ?? 0, unit: "fusions" },
              { title: "Missions", ids: ["mission_1", "mission_10", "mission_25", "mission_50", "mission_100"], value: game.stats?.missions ?? 0, unit: "missions" },
              { title: "Rebirths", ids: ["rebirth_1", "rebirth_5", "rebirth_10", "rebirth_25"], value: game.stats?.rebirths ?? 0, unit: "rebirths" },
              { title: "Core Reforgings", ids: ["super_1", "super_5"], value: game.archive ?? 0, unit: "Core Reforgings" },
              { title: "Index", ids: ["dex_10", "dex_25", "dex_50", "dex_100", "dex_150", "dex_300"], value: Object.values(game.seen ?? {}).reduce((n, v) => n + v.length, 0), unit: "entries" },
            ];
            const goalOf = (id: string) => {
              const tail = id.split("_")[1] ?? "0";
              const mult = tail.endsWith("k") ? 1e3 : tail.endsWith("m") ? 1e6 : tail.endsWith("b") ? 1e9 : tail.endsWith("t") ? 1e12 : 1;
              return parseFloat(tail) * mult;
            };
            const earned = game.achievements ?? [];
            const claimed = game.claimedAchievements ?? [];
            const rows = tracks.map((t) => {
              const next = t.ids.find((id) => !claimed.includes(id));
              return { ...t, next, ready: !!next && earned.includes(next), doneCount: t.ids.filter((id) => claimed.includes(id)).length };
            });
            // Ready-to-claim goals first, then the rest, completed tracks last.
            const ordered = [...rows.filter((r) => r.ready), ...rows.filter((r) => !r.ready && r.next), ...rows.filter((r) => !r.next)];
            const claimedTotal = Object.keys(labels).filter((id) => claimed.includes(id)).length;
            return (
              <>
                <p className="text-xs text-mute">{claimedTotal}/{Object.keys(labels).length} claimed · the next goal on each track is shown below.</p>
                {ordered.map((r) => {
                  if (!r.next) {
                    return (
                      <div key={r.title} className="flex items-center justify-between gap-2 rounded-sm bg-raised/60 px-3 py-2 text-sm">
                        <span className="text-brass">✓ {r.title}</span>
                        <span className="text-xs text-mute">All {r.ids.length} claimed</span>
                      </div>
                    );
                  }
                  const reward = ACHIEVEMENT_REWARDS[r.next] ?? 1;
                  const goal = goalOf(r.next);
                  const progress = Math.max(0, Math.min(goal, r.value));
                  const pct = goal > 0 ? Math.round((progress / goal) * 100) : 0;
                  return (
                    <div key={r.title} className={"rounded-sm px-3 py-2 text-sm " + (r.ready ? "bg-steel/15 ring-1 ring-steel/60" : "bg-raised/60")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0">
                          <span className="block text-[11px] uppercase tracking-wider text-mute">{r.title} · {r.doneCount}/{r.ids.length}</span>
                          <span className={r.ready ? "font-semibold text-brass" : "text-paper"}>{r.ready ? "✓ " : ""}{labels[r.next] ?? r.next}</span>
                        </span>
                        {r.ready ? (
                          <button className="shrink-0 rounded-sm bg-steel px-3 py-2 text-xs font-semibold text-ink" onClick={() => commit(claimAchievement(getGame(), r.next!))}>Claim {reward}</button>
                        ) : (
                          <span className="shrink-0 text-xs text-mute">{reward} shards</span>
                        )}
                      </div>
                      {!r.ready && (
                        <>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink">
                            <div className="h-full bg-brass" style={{ width: `${pct}%` }} />
                          </div>
                          <p className="mt-0.5 text-[11px] tabular-nums text-mute">{compact(progress)} / {compact(goal)} {r.unit}</p>
                        </>
                      )}
                    </div>
                  );
                })}
              </>
            );
          })()}
        </Card>
        </>
      )}
      {page === "index" && <>
      <Card title="Rebirth">
        <p className="text-sm text-mute">
          Rebirth {game.rebirth} (×{Math.pow(REBIRTH_MULT_BASE, game.rebirth).toFixed(2)} income) · Core Reforging {game.archive} (×{Math.pow(CORE_REFORGING_MULT_BASE, game.archive).toFixed(2)} income)
        </p>
        <div className="flex flex-col gap-1">
          {req.need.map((n, i) => {
            const owned = game.bots.some((d) => d.name === n.name && d.variant >= n.variant);
            const skipped = req.skipIndex === i;
            return (
              <div key={i} className="flex items-center justify-between gap-2">
                <p className={`text-sm ${skipped ? "font-medium text-brass" : owned ? "font-medium text-emerald-400" : "text-paper"}`}>
                  {skipped ? "↷" : owned ? "✓" : "○"} {n.name} {VARIANT_LABELS[n.variant] ?? "Default"}+{skipped ? " · skipped" : ""}
                </p>
                {game.rebirthSkip && (
                  <button
                    type="button"
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${skipped ? "bg-brass text-ink" : "bg-raised text-mute"}`}
                    onClick={() => commit(setRebirthSkipIndex(getGame(), skipped ? null : i))}
                  >
                    {skipped ? "Skip applied" : "Use skip here"}
                  </button>
                )}
              </div>
            );
          })}
          {game.rebirthSkip && (
            <p className="text-[11px] text-mute">
              Rebirth Bot Skip active: {req.skipIndex >= 0 ? "covers the marked bot" : "no missing bot to cover"}. {typeof game.rebirthSkipIndex === "number" ? "" : "Auto-covers the first missing bot unless you pick one. "}Used up when you rebirth.
            </p>
          )}
        </div>
        <p className="text-sm text-mute">Have {req.have.length}/{req.need.length} · {compact(game.credits)}/{compact(req.creditNeed)} credits</p>
        <Button variant="danger" disabled={!req.met} onClick={() => { playSfx("rebirth"); commit(reforge(getGame())); }}>Rebirth</Button>
        <div className="mt-3 rounded-sm bg-raised p-3 text-sm">
          <p>Core Reforging</p>
          <p className="text-xs text-mute">
            Opens at rebirth {CORE_REFORGING_MIN_REBIRTH} and {CORE_REFORGING_CREDITS.toLocaleString("en-US")} credits. Each Core Reforging grants ×1.5 permanent income and pays {compact(coreReforgingPreview(game))} shards. Starts at 30 shards at rebirth 9 and grows by 3 per extra rebirth, up to 60.
          </p>
          <Button variant="danger" disabled={game.rebirth < CORE_REFORGING_MIN_REBIRTH || game.credits < CORE_REFORGING_CREDITS} onClick={() => commit(coreReforging(getGame()))}>
            Core Reforging · {compact(coreReforgingPreview(game))} shards
          </Button>
        </div>
      </Card>
      <Card title="Fusion Recipes">
        {(game.unlockedRecipes ?? []).length === 0 && <p className="text-sm text-mute">No recipes yet. Buy them in the Shard Shop.</p>}
        {(game.unlockedRecipes ?? []).map((name) => {
          const rec = FUSION_RECIPES.find((r) => r.result === name);
          const def = FUSION_ONLY.find((d) => d.name === name);
          if (!rec) return null;
          return (
            <div key={name} className="rounded-sm bg-raised p-3 text-sm">
              <p className="font-medium">{rec.inputs.join(" + ")}</p>
              <p className="text-brass">→ {name}</p>
              <p className="text-xs capitalize text-mute">{def?.rarity ?? ""}</p>
            </div>
          );
        })}
      </Card>
      <Card title="Gacha Pool">
        <p className="text-xs text-mute">These bots only come from Pull. They have all 8 variants (7 standard + Prism, with Solar/Nova/Radiant sub-variants counting) and can arrive as Inactive Prism.</p>
        {GACHA_BOTS.map((d) => {
          const key = `${d.type}:${d.name}`;
          const seen = game.seen[key] ?? [];
          const prog = botIndexProgress(seen);
          const highestPrism = prog.prismSubVariants[prog.prismSubVariants.length - 1];
          const prismTitle = prog.hasPrism
            ? `Prism (${prog.prismSubVariants.map((v) => VARIANT_LABELS[v]).join(", ")})`
            : "Prism (Solar, Nova, or Radiant)";
          return (
            <div key={d.name} className="py-1 text-sm">
              <div className="flex justify-between items-center">
                <span>{d.name} <span className="text-xs capitalize text-mute">{TYPES[d.type].name}</span></span>
                {prog.complete ? (
                  <span className="rounded-full bg-brass px-1.5 py-0.5 text-[10px] font-bold text-ink">8/8 ★</span>
                ) : (
                  <span className="text-xs text-mute">{prog.count}/8</span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((v) => {
                  const owned = seen.includes(v);
                  return (
                    <span key={v} title={VARIANT_LABELS[v]} className="rounded-sm px-1 text-[10px]" style={{ background: owned ? VARIANT_COLORS[v] : "rgba(255,255,255,0.06)", color: owned ? "#111" : "#666" }}>
                      {VARIANT_LABELS[v]?.slice(0, 3) ?? v}
                    </span>
                  );
                })}
                <span
                  title={prismTitle}
                  className="rounded-sm px-1 text-[10px] font-semibold"
                  style={{
                    background: prog.hasPrism ? VARIANT_COLORS[highestPrism ?? 8] : "rgba(255,255,255,0.06)",
                    color: prog.hasPrism ? "#111" : "#666",
                    border: prog.hasPrism ? `1px solid ${VARIANT_COLORS[highestPrism ?? 8]}` : "1px solid rgba(103,232,249,0.28)",
                  }}
                >
                  ◆ {prog.hasPrism ? prog.prismSubVariants.map((v) => VARIANT_LABELS[v]?.slice(0, 3)).join("/") : "Pri"}
                </span>
              </div>
            </div>
          );
        })}
      </Card>
      <Card title="Iconics">
        <p className="text-xs text-mute">Each Iconic earns 15% of your combined non-Iconic floor income, gives an Always-On Passive when owned, and upgrades to Companion Overdrive when equipped.</p>
        {ICONIC_BOTS.map((d) => {
          const owned = ownsIconic(game, d.name);
          const onFloor = hasIconicPassive(game, d.name);
          const isOd = hasIconicOverdrive(game, d.name);
          const unlocked = (game.ownedIconics ?? []).includes(d.name) || (game.seen[`${d.type}:${d.name}`] ?? []).length > 0;
          const cost = Math.floor((d.price || 200000) * 4);
          return (
            <div key={d.name} className="border-b border-line/40 py-2 text-sm last:border-b-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">
                  {d.name} ★{" "}
                  {isOd ? (
                    <span className="ml-1 rounded-full bg-steel px-1.5 py-0.5 text-[10px] font-bold text-ink">Overdrive</span>
                  ) : onFloor ? (
                    <span className="ml-1 rounded-full bg-brass/25 px-1.5 py-0.5 text-[10px] font-semibold text-brass">Passive</span>
                  ) : null}
                </span>
                {owned ? (
                  <span className="text-xs text-brass">Owned</span>
                ) : unlocked ? (
                  <button className="rounded-sm bg-steel px-2 py-1 text-xs font-semibold text-ink" onClick={() => commit(buyBackIconic(getGame(), d.name))}>Buy back · {compact(cost)}</button>
                ) : (
                  <span className="text-xs text-mute">Locked</span>
                )}
              </div>
              <p className="mt-0.5 text-[11px] text-mute"><span className="text-brass">Passive:</span> {d.passive}</p>
              <p className="text-[11px] text-mute"><span className="text-steel">Overdrive:</span> {d.overdrive}</p>
            </div>
          );
        })}
      </Card>
      <Card title="Bot Index">
        {(() => {
          const cb = indexCollectionBonus(game);
          return (
            <div className="mb-2 rounded-sm border border-brass/40 bg-raised/90 p-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-brass">Collection Book · {cb.completed}/{cb.total} sets (8/8)</span>
                <span className="text-[11px] text-mute">+1% credits & +0.5% build/set</span>
              </div>
              <div className="mt-1 flex flex-wrap gap-2">
                <span className="rounded-full bg-brass/20 px-2 py-0.5 font-semibold text-brass">+{Math.round(cb.creditBonus * 100)}% credits</span>
                <span className="rounded-full bg-steel/20 px-2 py-0.5 font-semibold text-steel">+{Number((cb.buildBonus * 100).toFixed(1))}% build speed</span>
              </div>
            </div>
          );
        })()}
        {grouped.map(({ rarity, list }) => (
          <div key={rarity}>
            <p className="mb-1 text-xs uppercase text-mute">{rarity}</p>
            {list.map((d) => {
              const key = `${d.type}:${d.name}`;
              const seen = game.seen[key] ?? [];
              const prog = botIndexProgress(seen);
              const highestPrism = prog.prismSubVariants[prog.prismSubVariants.length - 1];
              const prismTitle = prog.hasPrism
                ? `Prism (${prog.prismSubVariants.map((v) => VARIANT_LABELS[v]).join(", ")})`
                : "Prism (Solar, Nova, or Radiant)";
              return (
                <div key={d.name} className="py-1 text-sm">
                  <div className="flex justify-between items-center">
                    <span>{d.name} <span className="text-xs capitalize text-mute">{TYPES[d.type].name}</span></span>
                    {prog.complete ? (
                      <span className="rounded-full bg-brass px-1.5 py-0.5 text-[10px] font-bold text-ink">8/8 ★</span>
                    ) : (
                      <span className="text-xs text-mute">{prog.count}/8</span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {[1, 2, 3, 4, 5, 6, 7].map((v) => {
                      const owned = seen.includes(v);
                      return (
                        <span
                          key={v}
                          title={VARIANT_LABELS[v]}
                          className="rounded-sm px-1 text-[10px]"
                          style={{
                            background: owned ? VARIANT_COLORS[v] : "rgba(255,255,255,0.06)",
                            color: owned ? "#111" : "#666",
                          }}
                        >
                          {VARIANT_LABELS[v]?.slice(0, 3) ?? v}
                        </span>
                      );
                    })}
                    <span
                      title={prismTitle}
                      className="rounded-sm px-1 text-[10px] font-semibold"
                      style={{
                        background: prog.hasPrism ? VARIANT_COLORS[highestPrism ?? 8] : "rgba(255,255,255,0.06)",
                        color: prog.hasPrism ? "#111" : "#666",
                        border: prog.hasPrism ? `1px solid ${VARIANT_COLORS[highestPrism ?? 8]}` : "1px solid rgba(103,232,249,0.28)",
                      }}
                    >
                      ◆ {prog.hasPrism ? prog.prismSubVariants.map((v) => VARIANT_LABELS[v]?.slice(0, 3)).join("/") : "Pri"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </Card>
      </>}
    </div>
  );
}, skipHiddenTab);

export function NextGoalsCard({ game }: { game: GameState }) {
  const rbReq = reforgeRequirements(game);
  const canSuper = (game.rebirth ?? 0) >= CORE_REFORGING_MIN_REBIRTH;
  const rbPct = rbReq.creditNeed > 0 ? Math.min(100, Math.round((game.credits / rbReq.creditNeed) * 100)) : 100;
  const srPct = Math.min(100, Math.round((game.credits / CORE_REFORGING_CREDITS) * 100));

  // Closest Index 8/8 set (non-iconic)
  const seen = game.seen ?? {};
  const catalogEntries = [...ALL_BOTS, ...GACHA_BOTS, ...FUSION_ONLY];
  let bestSet: { name: string; count: number } | null = null;
  for (const def of catalogEntries) {
    const key = `${def.type}:${def.name}`;
    const prog = botIndexProgress(seen[key]);
    if (prog.complete) continue;
    if (!bestSet || prog.count > bestSet.count) {
      bestSet = { name: def.name, count: prog.count };
    }
  }

  // Next unclaimed achievement
  const earned = game.achievements ?? [];
  const claimed = game.claimedAchievements ?? [];
  const readyAch = Object.keys(ACHIEVEMENT_REWARDS).find((id) => earned.includes(id) && !claimed.includes(id));
  const nextAch = readyAch ?? Object.keys(ACHIEVEMENT_REWARDS).find((id) => !claimed.includes(id));

  // Daily quests count
  const qs = game.quests;
  const qList = qs ? [qs.easy, qs.medium, qs.hard] : [];
  const qDone = qList.filter((q) => q?.done).length;

  // Next Weekly Event tier
  const ev = getCurrentWeeklyEvent();
  const evPts = game.weeklyEvent?.points ?? 0;
  const evClaimed = game.weeklyEvent?.claimedTiers ?? [];
  const nextTier = WEEKLY_EVENT_TIERS.find((t) => !evClaimed.includes(t.id));
  const ngCiClaimed = game.eventData?.corruption?.claimedIndexTiers ?? [];
  const ngCiCount = corruptionIndexProgress(game);
  const nextCiTier = CORRUPTION_INDEX_TIERS.find((t) => !ngCiClaimed.includes(t.id));

  return (
    <Card title="Next Goals">
      <div className="flex flex-col gap-2 text-xs">
        <div className="rounded-md bg-raised/70 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-brass">
              {canSuper ? "Core Reforging" : `Rebirth ${game.rebirth + 1}`}
            </span>
            <span className="tabular-nums text-mute">
              {canSuper
                ? `${compact(game.credits)} / ${compact(CORE_REFORGING_CREDITS)}`
                : `${compact(game.credits)} / ${compact(rbReq.creditNeed)} · ${rbReq.have.length}/${rbReq.need.length} bots`}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink">
            <div className="h-full bg-brass" style={{ width: `${canSuper ? srPct : rbPct}%` }} />
          </div>
        </div>
        {bestSet && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
            <span className="min-w-0 truncate text-paper">
              Closest Index 8/8: <span className="font-semibold text-steel">{bestSet.name}</span>
            </span>
            <span className="shrink-0 tabular-nums text-mute">{bestSet.count}/8</span>
          </div>
        )}
        {nextAch && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
            <span className="min-w-0 truncate text-paper">
              {readyAch ? "✓ Achievement ready: " : "Next Achievement: "}
              <span className="font-semibold text-brass">{nextAch.replace(/_/g, " ")}</span>
            </span>
            <span className="shrink-0 tabular-nums text-mute">+{ACHIEVEMENT_REWARDS[nextAch] ?? 1} shards</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
          <span className="text-paper">Daily Quests ({qDone}/3)</span>
          <span className="tabular-nums text-mute">
            {qs?.bonusPaid ? "✓ All-3 bonus paid" : `+${DAILY_QUEST_ALL3_BONUS.shards} shards & +${DAILY_QUEST_ALL3_BONUS.prisms} ◆ bonus`}
          </span>
        </div>
        {!isEventWindowOpen() && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
            <span className="min-w-0 truncate text-paper">
              Next event: <span className="font-semibold" style={{ color: getNextWeeklyEvent().accentColor }}>{getNextWeeklyEvent().name}</span> starts Sunday
            </span>
            <span className="shrink-0 tabular-nums text-mute">{formatCountdownLong(getNextEventWindowSec())}</span>
          </div>
        )}
        {isEventWindowOpen() && ev.id !== "corruption" && nextTier && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
            <span className="min-w-0 truncate text-paper">
              Event ({ev.name}): <span className="font-semibold" style={{ color: ev.accentColor }}>{nextTier.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-mute">{Math.min(evPts, nextTier.goal)}/{nextTier.goal} pts</span>
          </div>
        )}
        {nextCiTier && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-raised/70 px-2.5 py-2">
            <span className="min-w-0 truncate text-paper">
              Corruption Index: <span className="font-semibold text-rose-300">{nextCiTier.label} · {nextCiTier.pct}%</span>
            </span>
            <span className="shrink-0 tabular-nums text-mute">
              {ngCiCount >= nextCiTier.goal ? "Ready to claim" : `${ngCiCount}/${nextCiTier.goal} Corrupted`}
            </span>
          </div>
        )}
      </div>
    </Card>
  );
}

export function DailyRewardCard({ game }: { game: GameState }) {
  const now = Date.now();
  const cal = nextDailyCalendarState(game.daily, now);
  const nextAt = game.daily?.nextAt ?? 0;
  const streak = game.daily?.streak ?? 0;
  const wait = Math.max(0, Math.ceil((nextAt - now) / 1000));
  const quests = game.quests;
  return (
    <Card title="7-Day Login Calendar &amp; Daily Quests">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium">
            {cal.ready ? `Day ${cal.nextDay} ready to claim` : `Day ${cal.currentDay || 1} claimed`}
          </p>
          <p className="text-xs text-mute tabular-nums">
            Streak {streak}d
            {cal.ready ? ` · +${cal.reward.label}` : ` · next in ${formatTime(wait)}`}
          </p>
        </div>
        <Button size="sm" disabled={!cal.ready} onClick={() => commit(claimDaily(getGame()))}>
          {cal.ready ? `Claim Day ${cal.nextDay}` : "Claimed"}
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1 pt-1">
        {LOGIN_CALENDAR_REWARDS.map((r) => {
          const claimed = !cal.resets && cal.currentDay >= r.day;
          const isNext = cal.ready && cal.nextDay === r.day;
          return (
            <div
              key={r.day}
              className={
                "flex flex-col items-center justify-center rounded-md border px-0.5 py-1.5 text-center " +
                (isNext
                  ? "border-brass bg-brass/20 text-paper"
                  : claimed
                  ? "border-steel/50 bg-steel/15 text-steel"
                  : "border-line/60 bg-raised/60 text-mute")
              }
            >
              <span className="text-[10px] font-bold">D{r.day}</span>
              <span className="mt-0.5 text-[10px] font-semibold leading-tight tabular-nums">
                {claimed ? "✓" : `${r.shards}s`}
              </span>
              {!claimed && r.prisms > 0 && (
                <span className="text-[9px] font-semibold text-cyan-300 tabular-nums">+{r.prisms}◆</span>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-mute">Advances once per day. Missing a day resets the 7-day calendar.</p>
      {quests && (
        <div className="rounded-md border border-line/60 bg-raised/60 p-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-brass">Daily Quests</p>
            <span className="text-[11px] text-mute">
              {quests.bonusPaid
                ? "✓ All-3 bonus earned"
                : `All 3: +${DAILY_QUEST_ALL3_BONUS.shards}s +${DAILY_QUEST_ALL3_BONUS.prisms}◆`}
            </span>
          </div>
          <div className="space-y-1.5">
            {[quests.easy, quests.medium, quests.hard].map((q) => {
              const pct = q.goal > 0 ? Math.min(100, Math.round((q.progress / q.goal) * 100)) : 0;
              return (
                <div key={q.id} className="text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className={q.done ? "font-semibold text-brass" : "text-paper"}>
                      {q.done ? "✓ " : ""}{q.text}
                    </span>
                    <span className="shrink-0 tabular-nums text-mute">
                      {q.done ? q.reward : `${q.progress}/${q.goal} · ${q.reward}`}
                    </span>
                  </div>
                  {!q.done && (
                    <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-ink">
                      <div className="h-full bg-steel" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}

/** Shared per-event UI panel slot so Corruption (v1.3.0), Expedition (v1.4.0), and Arena (v1.5.0) plug into WeeklyEventCard cleanly. */
