import React from "react";

import { clearOfflineNotice, markPatchNotesSeen, offlineEarningsRate, claimPendingWeeklyEventRewards, dismissPendingWeeklyEventRewards, } from "@/game/sim";
import { WEEKLY_EVENT_TIERS } from "@/game/weeklyEvents";

import { findCosmetic } from "@/game/cosmetics";
import { PATCH_NOTES, CURRENT_VERSION } from "@/game/patchNotes";
import { commit, getGame, getSaveInfo, hardReset } from "@/game/store";

import { playSfx, getAudioSettings, setSfxVolume, setMusicVolume } from "@/game/sound";

import { updateIncidentSettings } from "@/game/incidents";
import { PLAYER_PORTRAITS, setPlayerProfile } from "@/game/story";
import { PortraitAvatar } from "../StoryUI";

import type { GameState } from "@/game/types";

import { compact, formatCountdownLong, formatSaveClock } from "@/components/ui/formatters";
import { WeeklyEventCard } from "../events/WeeklyEventPanels";

export interface SettingsOverlayProps {
  game: GameState;
  menu: boolean;
  setMenu: (v: boolean) => void;
  askReset: boolean;
  setAskReset: (v: boolean) => void;
  patchNotesOpen: boolean;
  setPatchNotesOpen: (v: boolean) => void;
  eventTrackOpen: boolean;
  setEventTrackOpen: (v: boolean) => void;
  audio: { sfx: number; music: number };
  setAudio: (v: { sfx: number; music: number }) => void;
  setTab: (t: "work" | "bots" | "shop" | "shards" | "index") => void;
  setReplayTutorialStep: (v: number | null) => void;
  setHelpOpen: (v: boolean) => void;
  setStatsOpen: (v: boolean) => void;
  setCosmeticsOpen: (v: boolean) => void;
  setExportOpen: (v: boolean) => void;
  setImportOpen: (v: boolean) => void;
  setBackupsOpen: (v: boolean) => void;
}

export function SettingsOverlay({
  game,
  menu,
  setMenu,
  askReset,
  setAskReset,
  patchNotesOpen,
  setPatchNotesOpen,
  eventTrackOpen,
  setEventTrackOpen,
  audio,
  setAudio,
  setTab,
  setReplayTutorialStep,
  setHelpOpen,
  setStatsOpen,
  setCosmeticsOpen,
  setExportOpen,
  setImportOpen,
  setBackupsOpen,
}: SettingsOverlayProps) {
  return (
    <>
      {askReset && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-6">
          <div className="w-full max-w-sm rounded-xl bg-panel p-6 text-center shadow-lg">
            <p className="text-lg font-semibold text-brass">Reset game?</p>
            <p className="mt-2 text-sm text-mute">This clears all progress and starts the tutorial again.</p>
            <div className="mt-5 flex gap-2">
              <button type="button" className="flex-1 rounded-full bg-raised py-3 text-sm font-semibold" onClick={() => setAskReset(false)}>Cancel</button>
              <button
                type="button"
                className="flex-1 rounded-full bg-rust py-3 text-sm font-semibold text-paper"
                onClick={() => {
                  setAskReset(false);
                  setMenu(false);
                  setReplayTutorialStep(null);
                  setTab("work");
                  hardReset();
                }}
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
      {menu && (() => {
        const saveInfo = getSaveInfo();
        const statusLabel = saveInfo.status === "saved" ? "Saved" : saveInfo.status === "save failed" ? "Save failed" : saveInfo.status === "load failed" ? "Load failed" : "Starting";
        const statusColor = saveInfo.status === "saved" ? "text-steel" : saveInfo.status === "save failed" || saveInfo.status === "load failed" ? "text-rust" : "text-mute";
        return (
          <div className="fixed inset-0 z-[70] bg-black/40" onClick={() => setMenu(false)}>
            <div className="absolute left-3 max-h-[75dvh] w-68 overflow-y-auto rounded-sm border border-line bg-panel p-3 shadow-lg" style={{ top: "calc(4.2rem + env(safe-area-inset-top))" }} onClick={(e) => e.stopPropagation()}>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium text-brass">Settings</p>
                <button type="button" className="rounded-full bg-raised px-2 py-1 text-xs" onClick={() => setMenu(false)}>Close</button>
              </div>
              <div className="mb-2.5 rounded-sm border border-line/70 bg-raised/70 px-2.5 py-1.5 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-mute">Save status</span>
                  <span className={"font-semibold " + statusColor}>{statusLabel}</span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-mute">
                  <span>Last saved</span>
                  <span className="tabular-nums text-paper/85">{saveInfo.lastSavedAt ? formatSaveClock(saveInfo.lastSavedAt) : "—"}</span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-mute">
                  <span>Last backup</span>
                  <span className="tabular-nums text-paper/85">{saveInfo.lastBackupAt ? formatSaveClock(saveInfo.lastBackupAt) : "Pending"}</span>
                </div>
              </div>
              <label className="mb-2 block text-xs text-mute">
                Effects {Math.round(audio.sfx * 100)}%
                <input className="mt-1 w-full" type="range" min="0" max="100" value={Math.round(audio.sfx * 100)} onChange={(e) => { const v = Number(e.target.value) / 100; setSfxVolume(v); setAudio(getAudioSettings()); playSfx("ui"); }} />
              </label>
              <label className="mb-2.5 block text-xs text-mute">
                Music {Math.round(audio.music * 100)}%
                <input className="mt-1 w-full" type="range" min="0" max="100" value={Math.round(audio.music * 100)} onChange={(e) => { const v = Number(e.target.value) / 100; setMusicVolume(v); setAudio(getAudioSettings()); }} />
              </label>
              <button
                type="button"
                className="mb-2 w-full rounded-sm border border-steel/40 bg-raised px-3 py-2 text-sm font-semibold text-steel"
                onClick={() => { setCosmeticsOpen(true); setMenu(false); }}
              >
                ✦ Themes &amp; Cosmetics
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold text-brass"
                onClick={() => { setPatchNotesOpen(true); setMenu(false); }}
              >
                Patch Notes (v{CURRENT_VERSION})
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold"
                onClick={() => { setStatsOpen(true); setMenu(false); }}
              >
                Stats
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold"
                onClick={() => { setExportOpen(true); setMenu(false); }}
              >
                Export save
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold"
                onClick={() => { setImportOpen(true); setMenu(false); }}
              >
                Import save
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold text-steel"
                onClick={() => { setBackupsOpen(true); setMenu(false); }}
              >
                Restore backup
              </button>
              {/* v1.8.0 Apprentice Identity Editor */}
              <div className="mb-2 rounded-md border border-line/60 bg-ink/50 p-2.5">
                <p className="text-xs font-semibold text-brass">Apprentice Identity</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <PortraitAvatar speaker="apprentice" portraitId={game.profile?.portrait} size={36} />
                  <input
                    type="text"
                    aria-label="Apprentice name"
                    maxLength={20}
                    value={game.profile?.name ?? "Apprentice"}
                    onChange={(e) => commit(setPlayerProfile(getGame(), { name: e.target.value, configured: true }))}
                    className="min-w-0 flex-1 rounded-sm border border-line bg-panel px-2 py-1 text-xs text-paper"
                  />
                </div>
                <div className="mt-2 grid grid-cols-6 gap-1">
                  {PLAYER_PORTRAITS.map((p) => {
                    const active = (game.profile?.portrait ?? PLAYER_PORTRAITS[0]!.id) === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-label={`Portrait ${p.label}`}
                        aria-pressed={active}
                        onClick={() => commit(setPlayerProfile(getGame(), { portrait: p.id, configured: true }))}
                        className={"flex items-center justify-center rounded border p-0.5 " + (active ? "border-brass bg-brass/20" : "border-line/50 bg-raised/40")}
                      >
                        <PortraitAvatar speaker="apprentice" portraitId={p.id} size={26} />
                      </button>
                    );
                  })}
                </div>
              </div>
              {/* v1.8.0 Floor Incidents & Hand-Forging Accessibility */}
              <div className="mb-2 rounded-md border border-line/60 bg-ink/50 p-2.5 text-xs">
                <p className="font-semibold text-steel">Incidents & Hand-Forging</p>
                {([
                  ["enabled", "Floor Incidents"],
                  ["fewer", "Fewer incidents (25–35m)"],
                  ["longerTimers", "Longer incident timers (+50%)"],
                  ["relaxedTiming", "Relaxed Hand-Forge timing"],
                ] as const).map(([key, label]) => {
                  const val = key === "enabled" ? (game.incidents?.settings?.enabled ?? true) : (game.incidents?.settings?.[key] ?? false);
                  return (
                    <label key={key} className="mt-1.5 flex cursor-pointer items-center justify-between gap-2 text-paper">
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={val}
                        onChange={(e) => commit(updateIncidentSettings(getGame(), { [key]: e.target.checked }))}
                      />
                    </label>
                  );
                })}
              </div>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-steel px-3 py-2 text-sm font-semibold text-ink"
                onClick={() => { setHelpOpen(true); setMenu(false); }}
              >
                Help & Field Guide
              </button>
              <button
                type="button"
                className="mb-2 w-full rounded-sm bg-brass px-3 py-2 text-sm font-semibold text-ink"
                onClick={() => { setReplayTutorialStep(0); setTab("shop"); setMenu(false); }}
              >
                Replay story tutorial
              </button>
              <button
                type="button"
                className="w-full rounded-sm bg-rust px-3 py-2 text-sm font-semibold text-paper"
                onClick={() => setAskReset(true)}
              >
                Reset game
              </button>
            </div>
          </div>
        );
      })()}
      {eventTrackOpen && (
        <div className="fixed inset-0 z-[87] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="Weekly Event Track" onClick={() => setEventTrackOpen(false)}>
          <div className="flex max-h-[84dvh] w-full max-w-md flex-col rounded-xl border border-line bg-panel p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-base font-semibold text-brass">Weekly Event</p>
              <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={() => setEventTrackOpen(false)}>
                Close
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
              <WeeklyEventCard game={game} compactHeader />
            </div>
          </div>
        </div>
      )}
      {game.weeklyEvent?.pendingClaim && game.weeklyEvent.pendingClaim.tierIds.length > 0 && game.offlineEarned <= 0 && !game.offlineSummary && (
        <div className="fixed inset-0 z-[82] flex items-center justify-center bg-black/75 p-5" role="dialog" aria-modal="true" aria-label="Unclaimed Weekly Event Rewards">
          <div className="w-full max-w-sm rounded-xl border border-brass/60 bg-panel p-5 shadow-lg">
            <p className="text-xs font-semibold uppercase tracking-wider text-steel">Last-Chance Claim</p>
            <p className="mt-0.5 text-lg font-semibold text-brass">{game.weeklyEvent.pendingClaim.eventName} Ended</p>
            <p className="mt-1.5 text-xs text-mute">
              You earned {game.weeklyEvent.pendingClaim.tierIds.length} unclaimed tier reward{game.weeklyEvent.pendingClaim.tierIds.length === 1 ? "" : "s"} before the event window ended:
            </p>
            <ul className="mt-2.5 space-y-1 rounded-md bg-raised p-2.5 text-xs text-paper">
              {game.weeklyEvent.pendingClaim.tierIds.map((tid) => {
                const t = WEEKLY_EVENT_TIERS.find((x) => x.id === tid);
                if (!t) return null;
                const cDef = t.cosmeticReward && game.weeklyEvent!.pendingClaim!.cosmeticId ? findCosmetic(game.weeklyEvent!.pendingClaim!.cosmeticId) : null;
                const label = t.cosmeticReward
                  ? `Exclusive: ${cDef?.name ?? "Event Cosmetic"}`
                  : [t.shards ? `${t.shards} shards` : "", t.prisms ? `${t.prisms} Prisms` : ""].filter(Boolean).join(" + ");
                return (
                  <li key={tid} className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-brass">{t.label}</span>
                    <span>{label}</span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-full bg-raised py-2.5 text-xs font-semibold text-mute"
                onClick={() => commit(dismissPendingWeeklyEventRewards(getGame()))}
              >
                Dismiss
              </button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-2.5 text-xs font-bold text-ink"
                onClick={() => commit(claimPendingWeeklyEventRewards(getGame()))}
              >
                Claim All
              </button>
            </div>
          </div>
        </div>
      )}
      {patchNotesOpen && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 p-4" onClick={() => setPatchNotesOpen(false)}>
          <div className="flex max-h-[82dvh] w-full max-w-md flex-col rounded-xl border border-line bg-panel p-5 shadow-lg" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-lg font-semibold text-brass">Patch Notes</p>
                <p className="text-xs text-mute">Current version: v{CURRENT_VERSION}</p>
              </div>
              <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={() => setPatchNotesOpen(false)}>
                Close
              </button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
              {PATCH_NOTES.map((note, idx) => (
                <div
                  key={note.version}
                  className={"rounded-sm p-3 text-sm " + (idx === 0 ? "border border-brass/60 bg-brass/10" : "bg-raised")}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className={"font-semibold " + (idx === 0 ? "text-brass" : "text-paper")}>
                      v{note.version}
                      {idx === 0 && <span className="ml-1.5 rounded-full bg-brass px-1.5 py-0.5 text-[10px] font-bold text-ink">Latest</span>}
                    </span>
                    <span className="text-xs text-mute">{note.date}</span>
                  </div>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-paper/90">
                    {note.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {game.seenIntro && game.lastSeenVersion !== CURRENT_VERSION && !patchNotesOpen && !askReset && game.offlineEarned <= 0 && (
        <div className="fixed inset-0 z-[78] flex items-center justify-center bg-black/75 p-5">
          <div className="w-full max-w-sm rounded-xl border border-brass/60 bg-panel p-5 shadow-lg">
            <p className="text-xs font-semibold uppercase tracking-wider text-steel">Update</p>
            <p className="mt-0.5 text-lg font-semibold text-brass">What&apos;s New in v{CURRENT_VERSION}</p>
            <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs text-paper/90">
              {(PATCH_NOTES[0]?.highlights ?? []).map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-full bg-raised py-2.5 text-xs font-semibold text-paper"
                onClick={() => {
                  commit(markPatchNotesSeen(getGame(), CURRENT_VERSION));
                  setPatchNotesOpen(true);
                }}
              >
                All Patch Notes
              </button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-2.5 text-xs font-bold text-ink"
                onClick={() => commit(markPatchNotesSeen(getGame(), CURRENT_VERSION))}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
      {(game.offlineEarned > 0 || !!game.offlineSummary) && (() => {
        const sum = game.offlineSummary;
        const credits = sum?.credits ?? game.offlineEarned;
        const built = sum?.built ?? game.offlineBuilt ?? 0;
        const awaySec = sum?.awaySec ?? 0;
        const cappedSec = sum?.cappedSec ?? awaySec;
        const wasCapped = awaySec > cappedSec + 30;
        const mWon = sum?.missionsWon ?? 0;
        const mFail = sum?.missionsFailed ?? 0;
        const mTotal = mWon + mFail;
        const surgesMissed = sum?.surgesMissed ?? 0;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="Welcome back summary">
            <div className="flex max-h-[84dvh] w-full max-w-sm flex-col rounded-xl border border-brass/50 bg-panel p-5 shadow-lg">
              <p className="text-center text-lg font-semibold text-brass">Welcome back!</p>
              {awaySec > 0 && (
                <p className="mt-0.5 text-center text-xs text-mute">
                  Away for {formatCountdownLong(awaySec)}
                  {wasCapped ? ` (capped at ${formatCountdownLong(cappedSec)})` : ""}
                </p>
              )}
              <div className="mt-3 rounded-lg bg-raised p-3 text-center">
                <p className="text-[11px] uppercase tracking-wider text-mute">Offline Earnings ({Math.round(offlineEarningsRate(game) * 100)}% rate)</p>
                <p className="mt-0.5 text-2xl font-bold text-paper">+{compact(credits)} credits</p>
                {sum?.eventName && (sum.eventActiveSec ?? 0) > 0 && (
                  <p className="mt-1 text-[11px] text-steel">★ {sum.eventName} active for {formatCountdownLong(sum.eventActiveSec!)}</p>
                )}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md bg-raised/80 p-2">
                  <p className="text-base font-bold text-paper tabular-nums">{built}</p>
                  <p className="text-[10px] text-mute">Bots built</p>
                </div>
                <div className="rounded-md bg-raised/80 p-2">
                  <p className="text-base font-bold text-paper tabular-nums">{mTotal}</p>
                  <p className="text-[10px] text-mute">{mTotal > 0 ? `${mWon}W / ${mFail}F` : "Missions"}</p>
                </div>
                <div className="rounded-md bg-raised/80 p-2">
                  <p className="text-base font-bold text-paper tabular-nums">{surgesMissed}</p>
                  <p className="text-[10px] text-mute">Surges missed</p>
                </div>
              </div>
              {sum && sum.missionResults.length > 0 && (
                <div className="mt-3 max-h-28 space-y-1 overflow-y-auto rounded-md border border-line/60 bg-ink/50 p-2 text-left">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-mute">Mission results</p>
                  {sum.missionResults.slice(0, 3).map((mr, i) => (
                    <p key={i} className={"text-[11px] leading-snug " + (mr.success ? "text-paper" : "text-rust")}>
                      {mr.success ? "✓ " : "✕ "}{mr.text}
                    </p>
                  ))}
                </div>
              )}
              <button
                type="button"
                className="mt-4 w-full rounded-full bg-gradient-to-r from-brass to-steel py-3.5 text-base font-bold text-ink"
                onClick={() => commit(clearOfflineNotice(getGame()))}
              >
                Continue playing
              </button>
            </div>
          </div>
        );
      })()}
    </>
  );
}
