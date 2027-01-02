import React, { useState, useEffect, useRef } from "react";
import { useSyncExternalStore } from "react";

import {
  reforgeRequirements, startBuild, tapAction, dismissMissionNotice, lineRates, CORE_REFORGING_CREDITS, CORE_REFORGING_MIN_REBIRTH, OVERDRIVE_TAPS, OVERDRIVE_SECONDS, overdriveActive, corruptionIndexProgress, CORRUPTION_INDEX_TIERS, } from "@/game/sim";
import {
  WEEKLY_EVENT_TIERS, getCurrentWeeklyEvent, isEventWindowOpen, getEventWindowRemainingSec, getNextEventWindowSec, getNextWeeklyEvent, } from "@/game/weeklyEvents";
import { nextSubTabIndex, swipeSubTabDirection } from "@/game/swipe";
import { normalizeEquippedCosmetics } from "@/game/cosmetics";
import { CURRENT_VERSION } from "@/game/patchNotes";
import { commit, getGame, subscribe } from "@/game/store";
import { enableNotifications, scheduleAlerts, clearAlerts } from "@/game/notify";
import {
  createRebirthBanner, rebirthBannerPing, rebirthBannerDismiss, REBIRTH_BANNER_MS, type RebirthBannerState, } from "@/game/rebirthBanner";
import { unlockAudio, playSfx, getAudioSettings } from "@/game/sound";
import { resolveActiveIncident } from "@/game/sim";
import { isHandForgeUnlocked } from "@/game/handForge";
import { INCIDENT_DEFS } from "@/game/incidents";
import {
  CHAPTER_BY_ID, PLAYER_PORTRAITS, STORY_TUTORIAL_STEPS, TIP_BY_ID, advanceStoryTutorialStep, completeChapter, completeSideScene, computeTutorialStep, getNextUnseenUnlockedChapter, markTipSeen, sanitizePlayerName, setPlayerProfile, skipStoryTutorial, type ChapterDef, type SideSceneDef, } from "@/game/story";
import { ChapterDialogueSheet, FirstTimeTipCard, StoryTutorialBar } from "./StoryUI";
import { HandForgeSheet } from "./HandForgeSheet";

import type { StoredBot } from "@/game/types";

import {
  VARIANT_COLORS, compact, eventBonusText, formatCountdownLong, formatTime, variantBoostText } from "@/components/ui/formatters";
import { CosmeticsModal } from "./modals/CosmeticsModal";
import { ExportSaveModal, ImportSaveModal, RestoreBackupModal } from "./modals/SaveModals";
import { Help, StatsPanel, UpgradeWheel } from "./modals/InfoModals";
import { SettingsOverlay } from "./modals/Settings";
import { WorkHub } from "./tabs/Work";
import { Bots } from "./tabs/Bots";
import { MarketHub } from "./tabs/Shop";
import { ShardShop } from "./tabs/Shards";
import { Index } from "./tabs/Index";
import { CompanionBadge } from "./CompanionBadge";

export function GameApp() {
  const game = useSyncExternalStore(subscribe, getGame);
  const [tab, setTab] = useState<"work" | "bots" | "shop" | "shards" | "index">("work");
  const [openBotReq, setOpenBotReq] = useState<{ id: string; seq: number } | null>(null);
  const [workMode, setWorkMode] = useState<"build" | "fuse">("build");
  const [marketMode, setMarketMode] = useState<"shop" | "pull">("shop");
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [indexPage, setIndexPage] = useState<"index" | "corruption" | "achievements" | "chronicle">("index");
  const [activeChapter, setActiveChapter] = useState<ChapterDef | null>(null);
  const [activeSideScene, setActiveSideScene] = useState<SideSceneDef | null>(null);
  const [handForgeItem, setHandForgeItem] = useState<StoredBot | null>(null);
  const [incidentOpen, setIncidentOpen] = useState(false);
  const [storyBannerNotice, setStoryBannerNotice] = useState<string | null>(null);
  const [replayTutorialStep, setReplayTutorialStep] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [askReset, setAskReset] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [audio, setAudio] = useState(getAudioSettings());
  const [toast, setToast] = useState<string | null>(null);
  const [statsOpen, setStatsOpen] = useState(false);
  const [patchNotesOpen, setPatchNotesOpen] = useState(false);
  const [cosmeticsOpen, setCosmeticsOpen] = useState(false);
  const [eventTrackOpen, setEventTrackOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [backupsOpen, setBackupsOpen] = useState(false);
  const [companionOpen, setCompanionOpen] = useState(false);
  const [tapBursts, setTapBursts] = useState<{ id: number; x: number; y: number }[]>([]);
  const tapBurstSeq = useRef(0);
  const [wheel, setWheel] = useState<{ id: string; name: string; success: boolean; at: number } | null>(null);

  useEffect(() => {
    enableNotifications();
    const onHide = () => {
      if (document.hidden) scheduleAlerts(getGame());
      else clearAlerts();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", () => scheduleAlerts(getGame()));
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  // v1.8.0: Open Chapter 0 automatically for brand-new players, or play a pending chapter scene.
  useEffect(() => {
    if (!game || activeChapter || activeSideScene) return;
    if (game.tutorialDone === false && !(game.story?.seenScenes ?? []).includes("ch0")) {
      const ch0 = CHAPTER_BY_ID["ch0"];
      if (ch0) setActiveChapter(ch0);
      return;
    }
    if (game.story?.pendingScene) {
      const pending = CHAPTER_BY_ID[game.story.pendingScene];
      if (pending && !(game.story.seenScenes ?? []).includes(pending.id)) {
        setActiveChapter(pending);
      }
    }
  }, [game, activeChapter, activeSideScene]);

  // Rebirth banner. See src/game/rebirthBanner.ts: each ping is handled once, a
  // rewrite never restarts or extends the hide timer, and the banner hides
  // itself 6s after it appeared (timer plus a render-time expiry check).
  const rebirthBanner = useRef<RebirthBannerState>(createRebirthBanner());
  const rebirthTimer = useRef<number | null>(null);

  const hideRebirthBanner = () => {
    if (rebirthTimer.current !== null) window.clearTimeout(rebirthTimer.current);
    rebirthTimer.current = null;
    rebirthBanner.current = rebirthBannerDismiss(rebirthBanner.current);
    setToast(null);
  };

  useEffect(() => {
    const result = rebirthBannerPing(rebirthBanner.current, game?.rebirthPing ?? null, Date.now());
    rebirthBanner.current = result.state;
    if (result.action === "none") return;
    setToast(`Rebirth bot just hit the shop: ${result.state.label ?? ""}`);
    if (result.action === "update") return; // keep the original hide timer
    if (rebirthTimer.current !== null) window.clearTimeout(rebirthTimer.current);
    rebirthTimer.current = window.setTimeout(() => {
      rebirthTimer.current = null;
      rebirthBanner.current = rebirthBannerDismiss(rebirthBanner.current);
      setToast(null);
    }, REBIRTH_BANNER_MS);
  }, [game?.rebirthPing]);

  useEffect(() => () => {
    if (rebirthTimer.current !== null) window.clearTimeout(rebirthTimer.current);
  }, []);

  // Mission results: remember when each notice was first shown so it auto-hides.
  const noticeSeenAt = useRef<Record<string, number>>({});
  const [, bumpNotices] = useState(0);
  const noticeKey = (game?.missionNotices ?? []).map((n) => n.id).join("|");
  useEffect(() => {
    const list = game?.missionNotices ?? [];
    if (!list.length) return;
    const now = Date.now();
    for (const n of list) if (!noticeSeenAt.current[n.id]) noticeSeenAt.current[n.id] = now;
    const t = window.setTimeout(() => bumpNotices((v) => v + 1), 8000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noticeKey]);

  const equippedCosmetics = normalizeEquippedCosmetics(game?.equippedCosmetics, game?.unlockedCosmetics);
  useEffect(() => {
    document.documentElement.dataset.theme = equippedCosmetics.theme;
  }, [equippedCosmetics.theme]);

  // Surge popup: track each distinct surge so its floating notice can be dismissed for that surge only.
  // A new surge session begins when a surge starts after none was active, or when the active surge target changes.
  const activeSurgeTarget =
    game?.variantBoost && game.variantBoost.left > 0 ? String(game.variantBoost.target) : null;
  const [surgeTrack, setSurgeTrack] = useState<{ target: string | null; session: number }>({ target: null, session: 0 });
  const [dismissedSurgeSession, setDismissedSurgeSession] = useState<number | null>(null);
  if (activeSurgeTarget !== surgeTrack.target) {
    setSurgeTrack({
      target: activeSurgeTarget,
      session: activeSurgeTarget === null ? surgeTrack.session : surgeTrack.session + 1,
    });
  }
  const surgeNoticeDismissed = dismissedSurgeSession !== null && dismissedSurgeSession === surgeTrack.session;

  if (!game) return <div className="flex h-dvh items-center justify-center bg-ink text-paper">Loading...</div>;

  return (
    <div
      className="app-root fixed inset-0 flex flex-col overflow-hidden bg-ink text-paper"
      data-theme={equippedCosmetics.theme}
      data-belt-skin={equippedCosmetics.belt}
      data-card-frame={equippedCosmetics.frame}
      data-tap-fx={equippedCosmetics.tap}
      style={{ touchAction: tab === "shop" && marketMode === "shop" ? "none" : "auto", overscrollBehavior: "none" }}
    >
      <header className="relative z-50 border-b border-line/60 bg-ink/90 px-2 py-2 backdrop-blur" style={{ paddingTop: "calc(0.4rem + env(safe-area-inset-top))" }}>
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 font-display text-base">
            <button type="button" aria-label="Settings" className="flex h-8 w-8 shrink-0 flex-col items-center justify-center gap-1 rounded-sm bg-raised" onClick={() => { unlockAudio(); setMenu((v) => !v); }}>
              <span className="block h-0.5 w-4 bg-paper" />
              <span className="block h-0.5 w-4 bg-paper" />
              <span className="block h-0.5 w-4 bg-paper" />
            </button>
            <img src="/icon-only.png" alt="" className="h-6 w-6 shrink-0 rounded-sm object-cover" />
            <span className="truncate">Tavren Forge</span>
          </span>
          <button
            type="button"
            className="shrink-0 rounded-full border border-line/60 bg-raised px-2 py-0.5 text-[11px] font-medium text-mute hover:text-brass"
            onClick={() => setPatchNotesOpen(true)}
            title="View Patch Notes"
          >
            v{CURRENT_VERSION}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
          <span className="hud-pill flex min-w-0 items-center gap-1 rounded-full bg-brass px-2 py-1 text-xs font-bold tabular-nums text-ink">
            <svg viewBox="0 0 32 32" className="h-4 w-4 shrink-0" aria-label="credits"><circle cx="16" cy="16" r="14" fill="#e2a14a" /><circle cx="16" cy="16" r="10" fill="none" stroke="#0c1020" strokeWidth="2" /><text x="16" y="21" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0c1020">C</text></svg>
            {compact(game.credits)}
          </span>
          <span className="hud-pill flex items-center gap-1 rounded-full bg-steel px-2 py-1 text-xs font-bold tabular-nums text-ink">
            <svg viewBox="0 0 32 32" className="h-4 w-4 shrink-0" aria-label="shards"><path d="M16 3 L26 13 L16 29 L6 13 Z" fill="#7ee0ff" /><path d="M16 3 L16 29 L6 13 Z" fill="#3a9bb5" /></svg>
            {game.shards}
          </span>
          <span className="hud-pill flex items-center gap-1 rounded-full bg-violet px-2 py-1 text-xs font-bold tabular-nums text-ink">
            <svg viewBox="0 0 32 32" className="h-4 w-4 shrink-0" aria-label="chips"><rect x="6" y="6" width="20" height="20" rx="3" fill="#b388ff" /><rect x="12" y="12" width="8" height="8" fill="#0c1020" /><path d="M16 6 V2 M16 30 V26 M6 16 H2 M30 16 H26" stroke="#b388ff" strokeWidth="2" /></svg>
            {game.chips ?? 0}
          </span>
          <span title="Prisms" className="hud-pill flex items-center gap-1 rounded-full border border-cyan-300/60 bg-gradient-to-r from-cyan-300 via-sky-200 to-violet-300 px-2 py-1 text-xs font-bold tabular-nums text-ink">
            <span aria-hidden="true">◆</span>
            {compact(game.prisms ?? 0)}
          </span>
          <span className="hud-pill shrink-0 rounded-full border border-line/60 bg-raised px-2 py-1 text-[11px] font-medium tabular-nums text-brass">+{compact(lineRates(game))}/s</span>
        </div>
      </header>
      <SettingsOverlay
        game={game}
        menu={menu}
        setMenu={setMenu}
        askReset={askReset}
        setAskReset={setAskReset}
        patchNotesOpen={patchNotesOpen}
        setPatchNotesOpen={setPatchNotesOpen}
        eventTrackOpen={eventTrackOpen}
        setEventTrackOpen={setEventTrackOpen}
        audio={audio}
        setAudio={setAudio}
        setTab={setTab}
        setReplayTutorialStep={setReplayTutorialStep}
        setHelpOpen={setHelpOpen}
        setStatsOpen={setStatsOpen}
        setCosmeticsOpen={setCosmeticsOpen}
        setExportOpen={setExportOpen}
        setImportOpen={setImportOpen}
        setBackupsOpen={setBackupsOpen}
      />
      {exportOpen && (
        <ExportSaveModal onClose={() => setExportOpen(false)} />
      )}
      {importOpen && (
        <ImportSaveModal
          onClose={() => setImportOpen(false)}
          onImported={() => {
            setImportOpen(false);
            setToast("Save imported");
          }}
        />
      )}
      {backupsOpen && (
        <RestoreBackupModal
          onClose={() => setBackupsOpen(false)}
          onRestored={() => {
            setBackupsOpen(false);
            setToast("Backup restored");
          }}
        />
      )}
      {cosmeticsOpen && (
        <CosmeticsModal game={game} onClose={() => setCosmeticsOpen(false)} />
      )}
      {game.feedback.map((f, i) => (
        <div
          key={i}
          className="pointer-events-none absolute left-1/2 z-40 -translate-x-1/2 text-lg font-bold text-brass"
          style={{ top: 180 + i * 28, animation: "floatUp 1.6s ease-out forwards" }}
        >
          {f.text}
        </div>
      ))}
      <style>{`
        @keyframes floatUp { 0% { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); } 100% { opacity: 0; transform: translateX(-50%) translateY(-48px) scale(1.15); } }
        @keyframes tapGlow { 0%, 100% { box-shadow: 0 0 0 0 #ffc85755; } 50% { box-shadow: 0 0 22px 4px #7ee0ff66; } }
        @keyframes miniBounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        @keyframes miniPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.65; } }
        @keyframes conveyor { 0% { transform: translateY(0); } 100% { transform: translateY(-50%); } }
        @keyframes stars { 0% { background-position: 0 0; } 100% { background-position: -200px 60px; } }
        @keyframes shipFly { 0% { transform: translateX(0); } 50% { transform: translateX(48px) translateY(-8px); } 100% { transform: translateX(0); } }
        @keyframes laser { 0% { transform: scaleX(0.15); opacity: 0.3; } 50% { transform: scaleX(1); opacity: 1; } 100% { transform: scaleX(0.15); opacity: 0.3; } }
        @keyframes botShake { 0%, 100% { transform: translateX(0); } 50% { transform: translateX(6px); } }
        @keyframes workBob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
        @keyframes buildGrow { 0% { height: 10px; } 100% { height: 40px; } }
        @keyframes spinWheel { from { transform: rotate(0deg); } to { transform: rotate(1080deg); } }
      `}</style>
      {(() => {
        // v1.8.0: Non-overlapping notice stack directly below <header>, capped at 3 visible notices, newest first.
        const now = Date.now();
        const items: { id: string; node: React.ReactNode }[] = [];

        if (game.incidents?.active) {
          const act = game.incidents.active;
          const def = INCIDENT_DEFS[act.kind];
          const sec = Math.max(0, Math.ceil((act.expiresAt - now) / 1000));
          items.push({
            id: "incident-" + act.id,
            node: (
              <button
                key={"incident-" + act.id}
                type="button"
                onClick={() => { setTab("work"); setWorkMode("build"); setIncidentOpen(true); }}
                className="flex w-full items-center justify-between gap-2 rounded-md border border-amber-400/70 bg-amber-950/90 px-3 py-1.5 text-left text-xs font-semibold text-amber-200 shadow"
              >
                <span>{def.icon} {def.name} · {sec}s</span>
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-ink">Fix on Work</span>
              </button>
            ),
          });
        }

        if (storyBannerNotice) {
          items.push({
            id: "story-banner",
            node: (
              <div key="story-banner" className="flex items-center justify-between gap-2 rounded-md border border-brass/50 bg-panel px-3 py-1.5 text-xs text-paper shadow">
                <span className="min-w-0 flex-1 truncate">{storyBannerNotice}</span>
                <button type="button" aria-label="Dismiss notice" className="shrink-0 px-1.5 font-bold text-mute" onClick={() => setStoryBannerNotice(null)}>×</button>
              </div>
            ),
          });
        }

        const nextUnlockedCh = getNextUnseenUnlockedChapter(game);
        if (nextUnlockedCh && !activeChapter) {
          items.push({
            id: "ch-ready-" + nextUnlockedCh.id,
            node: (
              <div key={"ch-ready-" + nextUnlockedCh.id} className="flex items-center justify-between gap-2 rounded-md border border-brass/60 bg-panel px-3 py-1.5 text-xs text-paper shadow">
                <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold text-brass" onClick={() => setActiveChapter(nextUnlockedCh)}>
                  📖 New Chapter {nextUnlockedCh.number}: {nextUnlockedCh.title} · Tap to read
                </button>
              </div>
            ),
          });
        }

        if (toast && !(rebirthBanner.current.visible && now - rebirthBanner.current.shownAt >= REBIRTH_BANNER_MS + 500)) {
          items.push({
            id: "rebirth-toast",
            node: (
              <div key="rebirth-toast" className="flex items-stretch gap-1 overflow-hidden rounded-md border border-brass/50 bg-brass text-ink shadow">
                <button type="button" className="min-w-0 flex-1 px-3 py-1.5 text-center text-xs font-semibold" onClick={() => { setTab("shop"); hideRebirthBanner(); }}>
                  {toast} · tap to open shop
                </button>
                <button type="button" aria-label="Dismiss rebirth alert" className="shrink-0 px-3 text-base font-bold" onClick={hideRebirthBanner}>×</button>
              </div>
            ),
          });
        }

        if (game.variantBoost && game.variantBoost.left > 0 && !surgeNoticeDismissed) {
          items.push({
            id: "surge-notice",
            node: (
              <div
                key="surge-notice"
                className="flex items-stretch gap-1 overflow-hidden rounded-md border text-xs font-semibold shadow"
                style={{
                  borderColor: game.variantBoost.target === "prism" ? "#67e8f9" : (VARIANT_COLORS[game.variantBoost.target] ?? "#fbbf24"),
                  background: game.variantBoost.target === "prism" ? "rgba(15, 23, 42, 0.94)" : "rgba(24, 24, 27, 0.94)",
                  color: game.variantBoost.target === "prism" ? "#a5f3fc" : (VARIANT_COLORS[game.variantBoost.target] === "#18181b" ? "#f5f5f5" : (VARIANT_COLORS[game.variantBoost.target] ?? "#fde68a")),
                }}
              >
                <div className="min-w-0 flex-1 px-3 py-1.5 text-center">
                  {variantBoostText(game.variantBoost)} · {formatTime(game.variantBoost.left)} left
                </div>
                <button
                  type="button"
                  aria-label="Dismiss surge notice"
                  className="shrink-0 px-3 text-base font-bold leading-none"
                  onClick={() => setDismissedSurgeSession(surgeTrack.session)}
                >
                  ×
                </button>
              </div>
            ),
          });
        }

        if (game.event) {
          items.push({
            id: "event-notice",
            node: (
              <div key="event-notice" className="rounded-md border border-steel/40 bg-steel px-3 py-1.5 text-center text-xs font-semibold text-ink shadow">
                {eventBonusText(game.event)} · {formatTime(game.event.left)} left
              </div>
            ),
          });
        }

        const visibleMissions = (game.missionNotices ?? []).filter((n) => now - (noticeSeenAt.current[n.id] ?? now) < 8000).slice(-3).reverse();
        for (const n of visibleMissions) {
          items.push({
            id: "mission-" + n.id,
            node: (
              <div
                key={n.id}
                role="button"
                tabIndex={0}
                aria-label={(n.success ? "Mission succeeded" : "Mission failed") + ". Open bot"}
                className={"flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs shadow " + (n.success ? "border-steel/50 bg-panel/95 text-paper" : "border-rust/60 bg-panel/95 text-paper")}
                onClick={() => {
                  setTab("bots");
                  if (n.botId && game.bots.some((d) => d.id === n.botId)) {
                    setOpenBotReq((prev) => ({ id: n.botId!, seq: (prev?.seq ?? 0) + 1 }));
                  }
                  commit(dismissMissionNotice(getGame(), n.id));
                }}
              >
                <span className={"shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold " + (n.success ? "bg-steel text-ink" : "bg-rust text-ink")}>{n.success ? "SUCCESS" : "FAILED"}</span>
                <span className="min-w-0 flex-1 truncate">{n.text}</span>
                <button type="button" aria-label="Dismiss mission result" className="shrink-0 px-1 text-sm font-bold text-mute" onClick={(e) => { e.stopPropagation(); commit(dismissMissionNotice(getGame(), n.id)); }}>×</button>
              </div>
            ),
          });
        }

        const capped = items.slice(0, 3);
        if (!capped.length) return null;
        return (
          <div className="notice-stack shrink-0 px-2 pt-1.5">
            <div className="tf-notice-inner flex flex-col gap-1">
              {capped.map((it) => it.node)}
            </div>
          </div>
        );
      })()}
      {(game.combo ?? 0) > 1 && (
        <div className="pointer-events-none fixed right-4 z-50 rounded-full bg-ink/80 px-3 py-1 text-sm font-bold text-brass" style={{ bottom: "calc(10.2rem + env(safe-area-inset-bottom))" }}>
          Combo x{Math.min(3, 1 + Math.max(0, game.combo - 1) * 0.18).toFixed(1)}
        </div>
      )}
      <CompanionBadge
        game={game}
        companionOpen={companionOpen}
        setCompanionOpen={setCompanionOpen}
        onOpenBot={(id) => {
          setTab("bots");
          setOpenBotReq((r) => ({ id, seq: (r?.seq ?? 0) + 1 }));
        }}
      />
      {statsOpen && <StatsPanel game={game} onClose={() => setStatsOpen(false)} />}
      {wheel && <UpgradeWheel id={wheel.id} name={wheel.name} success={wheel.success} at={wheel.at} onDone={() => setWheel(null)} />}
      {helpOpen && (
        <Help
          onClose={() => setHelpOpen(false)}
          onWalk={() => { setHelpOpen(false); setReplayTutorialStep(0); setTab("shop"); }}
          onOpenChronicle={() => { setHelpOpen(false); setTab("index"); setIndexPage("chronicle"); }}
        />
      )}
      <main
        className={`tf-main-inner flex min-h-0 flex-1 flex-col p-3 ${tab === "shop" || tab === "work" ? "overflow-hidden overscroll-none" : "overflow-y-auto"} ${tab === "index" ? "" : "no-scrollbar"}`}
        style={{ paddingBottom: "calc(10.5rem + env(safe-area-inset-bottom))", WebkitOverflowScrolling: "touch" }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStart.current = t && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchCancel={() => { touchStart.current = null; }}
        onTouchEnd={(e) => {
          const st = touchStart.current;
          touchStart.current = null;
          const t = e.changedTouches[0];
          if (!st || !t) return;
          // Pages with separate sub-tabs: Work (Build/Fuse), Shop (Shop/Pull), Index (Index/Corruption/Goals/Chronicle).
          const groups = {
            work: ["build", "fuse"],
            shop: ["shop", "pull"],
            index: ["index", "corruption", "achievements", "chronicle"],
          } as const;
          const group = tab === "work" || tab === "shop" || tab === "index" ? groups[tab] : null;
          const modalOpen = menu || !!document.querySelector('[aria-modal="true"], [role="dialog"]');
          const dir = swipeSubTabDirection({
            startX: st.x,
            startY: st.y,
            endX: t.clientX,
            endY: t.clientY,
            width: window.innerWidth || 390,
            subTabCount: group ? group.length : 0,
            modalOpen,
          });
          if (!dir || !group) return;
          if (tab === "work") setWorkMode(groups.work[nextSubTabIndex(groups.work.indexOf(workMode), 2, dir)]!);
          else if (tab === "shop") setMarketMode(groups.shop[nextSubTabIndex(groups.shop.indexOf(marketMode), 2, dir)]!);
          else if (tab === "index") setIndexPage(groups.index[nextSubTabIndex(groups.index.indexOf(indexPage), 4, dir)]!);
        }}
      >
        {(() => {
          if (!isEventWindowOpen()) {
            const next = getNextWeeklyEvent();
            const ciClaimedOff = game.eventData?.corruption?.claimedIndexTiers ?? [];
            const ciReady = CORRUPTION_INDEX_TIERS.filter((t) => corruptionIndexProgress(game) >= t.goal && !ciClaimedOff.includes(t.id)).length;
            return (
              <button
                type="button"
                onClick={() => setEventTrackOpen(true)}
                className="mb-2 flex shrink-0 items-center justify-between gap-2 rounded-lg border border-line/70 px-2.5 py-1.5 text-left text-xs shadow-sm"
                style={{ background: "rgba(15, 23, 42, 0.78)" }}
                data-testid="next-event-banner"
              >
                <span className="min-w-0 truncate">
                  <span className="font-semibold text-paper">Next event:</span>
                  <span className="ml-1 font-semibold" style={{ color: next.accentColor }}>{next.name}</span>
                  <span className="ml-1 text-paper/85">starts Sunday</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[11px] tabular-nums text-mute">{formatCountdownLong(getNextEventWindowSec())}</span>
                  {ciReady > 0 && <span className="rounded-full bg-brass px-2 py-0.5 text-[10px] font-bold text-ink">Claim ({ciReady})</span>}
                </span>
              </button>
            );
          }
          const ev = getCurrentWeeklyEvent();
          const rem = getEventWindowRemainingSec();
          const evPts = game.weeklyEvent?.points ?? 0;
          const evClaimed = game.weeklyEvent?.claimedTiers ?? [];
          const ciClaimed = game.eventData?.corruption?.claimedIndexTiers ?? [];
          const ciCount = corruptionIndexProgress(game);
          const claimable = ev.id === "corruption"
            ? CORRUPTION_INDEX_TIERS.filter((t) => ciCount >= t.goal && !ciClaimed.includes(t.id)).length
            : WEEKLY_EVENT_TIERS.filter((t) => evPts >= t.goal && !evClaimed.includes(t.id)).length;
          return (
            <button
              type="button"
              onClick={() => setEventTrackOpen(true)}
              className="mb-2 flex shrink-0 items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs shadow-sm"
              style={{ borderColor: ev.accentColor + "70", background: "rgba(15, 23, 42, 0.78)" }}
            >
              <span className="min-w-0 truncate">
                <span className="font-semibold" style={{ color: ev.accentColor }}>★ {ev.name}</span>
                <span className="ml-1.5 text-paper/85">{ev.shortTag}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className="text-[11px] tabular-nums text-mute">{formatCountdownLong(rem)}</span>
                <span className={"rounded-full px-2 py-0.5 text-[10px] font-bold " + (claimable > 0 ? "bg-brass text-ink" : "bg-raised text-paper")}>
                  {claimable > 0 ? `Claim (${claimable})` : "Track"}
                </span>
              </span>
            </button>
          );
        })()}
        {(() => {
          const seen = new Set(game.onboarding?.seenTips ?? []);
          let tipId: string | null = null;
          if (tab === "work" && game.incidents?.active && !seen.has("incidents")) tipId = "incidents";
          else if (tab === "work" && isHandForgeUnlocked(game) && !seen.has("hand_forging")) tipId = "hand_forging";
          else if (tab === "shop" && game.variantBoost && game.variantBoost.left > 0 && !seen.has("surges")) tipId = "surges";
          else if (tab === "shop" && game.shop.offers.some((o) => o.prismInactive) && !seen.has("inactive_prism")) tipId = "inactive_prism";
          else if (tab === "bots" && game.bots.some((b) => b.mutated) && !seen.has("mutated")) tipId = "mutated";
          else if (tab === "bots" && game.bots.some((b) => b.iconic) && !seen.has("iconics")) tipId = "iconics";
          else if (tab === "index" && indexPage === "chronicle" && (game.story?.fragments?.length ?? 0) > 0 && !seen.has("chronicle")) tipId = "chronicle";
          else if (tab === "index" && indexPage === "corruption" && !seen.has("corruption")) tipId = "corruption";
          else if (game.rebirth >= CORE_REFORGING_MIN_REBIRTH && !seen.has("core_reforging")) tipId = "core_reforging";
          const tip = tipId ? TIP_BY_ID[tipId] : null;
          if (!tip) return null;
          return <FirstTimeTipCard tip={tip} onDismiss={() => commit(markTipSeen(getGame(), tip.id))} />;
        })()}
        <div className="min-h-0 flex-1 overflow-hidden" style={{ display: tab === "work" ? "flex" : "none" }}>
          <WorkHub
            game={game}
            mode={workMode}
            onMode={setWorkMode}
            active={tab === "work"}
            onStartHandForge={(item) => setHandForgeItem(item)}
            incidentOpen={incidentOpen}
            onOpenIncident={() => setIncidentOpen(true)}
            onCloseIncident={() => setIncidentOpen(false)}
            onResolveIncident={() => {
              const res = resolveActiveIncident(getGame());
              commit(res.state);
              setIncidentOpen(false);
              if (res.summary) setStoryBannerNotice(res.summary);
            }}
          />
        </div>
        <div style={{ display: tab === "bots" ? "block" : "none" }}><Bots game={game} active={tab === "bots"} openBotReq={openBotReq} /></div>
        <div className="min-h-0 flex-1 overflow-hidden overscroll-none" style={{ display: tab === "shop" ? "flex" : "none", touchAction: marketMode === "shop" ? "none" : "auto" }}><MarketHub game={game} mode={marketMode} onMode={setMarketMode} active={tab === "shop"} onOpenCosmetics={() => setCosmeticsOpen(true)} /></div>
        <div style={{ display: tab === "shards" ? "block" : "none" }}><ShardShop game={game} active={tab === "shards"} onOpenCosmetics={() => setCosmeticsOpen(true)} /></div>
        <div style={{ display: tab === "index" ? "block" : "none" }}>
          <Index
            game={game}
            active={tab === "index"}
            page={indexPage}
            onPage={setIndexPage}
            onPlayChapter={(ch) => setActiveChapter(ch)}
            onPlaySideScene={(sc) => setActiveSideScene(sc)}
            onOpenSettings={() => setMenu(true)}
          />
        </div>
      </main>
      {(() => {
        const odOn = overdriveActive(game);
        const odLeft = Math.max(0, game.overdriveLeft ?? 0);
        const odTaps = Math.max(0, Math.min(OVERDRIVE_TAPS, game.overdriveTaps ?? 0));
        const odPct = odOn ? Math.min(100, (odLeft / OVERDRIVE_SECONDS) * 100) : Math.min(100, (odTaps / OVERDRIVE_TAPS) * 100);
        const tapLabel = odOn
          ? `OVERDRIVE 2× · ${Math.ceil(odLeft)}s`
          : (game.autoTapUntil ?? 0) > Date.now()
            ? `AUTO ${Math.ceil(((game.autoTapUntil ?? 0) - Date.now()) / 1000)}s`
            : game.multiTap ? "TAP · multi" : "TAP";
        return (
          <button
            type="button"
            onPointerDown={(e) => {
              if (!game.multiTap && !e.isPrimary) return;
              e.preventDefault();
              const rect = e.currentTarget.getBoundingClientRect();
              const bx = e.clientX - rect.left;
              const by = e.clientY - rect.top;
              const bid = ++tapBurstSeq.current;
              setTapBursts((prev) => [...prev.slice(-7), { id: bid, x: bx, y: by }]);
              window.setTimeout(() => setTapBursts((prev) => prev.filter((b) => b.id !== bid)), 480);
              if (navigator.vibrate) navigator.vibrate(18);
              unlockAudio();
              playSfx("tap");
              commit(tapAction(getGame()));
            }}
            data-overdrive={odOn ? "1" : "0"}
            className={`tap-btn tf-tap-btn fixed left-4 right-4 z-50 overflow-hidden rounded-full py-3.5 text-lg font-bold text-ink shadow-lg active:scale-95 ${odOn ? "bg-gradient-to-r from-amber-300 via-yellow-200 to-cyan-300 ring-2 ring-amber-300/90" : "bg-gradient-to-r from-brass to-steel"}`}
            style={{ bottom: (game.tutorialDone === false || replayTutorialStep !== null) && !activeChapter ? "calc(7.6rem + env(safe-area-inset-bottom))" : "calc(5.5rem + env(safe-area-inset-bottom))", touchAction: "none" }}
          >
            {tapBursts.map((b) => (
              <span key={b.id} aria-hidden="true" className="tap-burst pointer-events-none" style={{ left: b.x, top: b.y }} />
            ))}
            <div className="flex flex-col items-center gap-1 px-4">
              <span className="leading-tight">{tapLabel}</span>
              <div className="flex w-full max-w-[220px] items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/25">
                  <div
                    className={`h-full rounded-full transition-[width] duration-100 ${odOn ? "bg-ink" : "bg-ink/75"}`}
                    style={{ width: `${odPct}%` }}
                  />
                </div>
                <span className="text-[10px] font-semibold leading-none text-ink/80">
                  {odOn ? "2× BUILD & TAP" : `OD ${odTaps}/${OVERDRIVE_TAPS}`}
                </span>
              </div>
            </div>
          </button>
        );
      })()}
      <nav className="tf-nav-inner fixed bottom-0 left-0 right-0 flex gap-1 border-t border-line/60 bg-panel/95 px-2 pt-2 backdrop-blur" style={{ paddingBottom: "calc(0.4rem + env(safe-area-inset-bottom))" }}>
        {(() => {
          const slots = Math.min(3, game.upgrades.slots ?? 1);
          const workReady = game.builds.length < slots && game.storage.length > 0;
          const unclaimed = (game.achievements ?? []).some((id) => !(game.claimedAchievements ?? []).includes(id));
          const dailyReady = (game.daily?.nextAt ?? 0) <= Date.now();
          const rebirthReady = reforgeRequirements(game).met;
          const superReady = game.rebirth >= CORE_REFORGING_MIN_REBIRTH && game.credits >= CORE_REFORGING_CREDITS;
          const indexReady = unclaimed || dailyReady || rebirthReady || superReady;
          const dots: Record<string, boolean> = { work: workReady, index: indexReady };
          return (["work", "bots", "shop", "shards", "index"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-label={dots[t] ? `${t}, action ready` : t}
              className={`relative flex-1 rounded-full py-3 text-[11px] font-semibold capitalize transition-colors ${tab === t ? "bg-steel text-ink shadow-[inset_0_-2px_0_rgba(12,16,32,0.25)]" : "text-mute"}`}
            >
              {t}
              {dots[t] && <span aria-hidden className="absolute right-[18%] top-1.5 h-1.5 w-1.5 rounded-full bg-brass shadow-[0_0_0_1.5px_#0c1020]" />}
            </button>
          ));
        })()}
      </nav>
      {/* v1.8.0 Story Tutorial Bar (docked above bottom nav, never covers main content) */}
      {(game.tutorialDone === false || replayTutorialStep !== null) && !activeChapter && (
        <div className="fixed left-0 right-0 z-[48]" style={{ bottom: "calc(3.4rem + env(safe-area-inset-bottom))" }}>
          <StoryTutorialBar
            game={game}
            step={replayTutorialStep !== null ? replayTutorialStep : computeTutorialStep(game)}
            onAdvance={(nextStep) => {
              if (replayTutorialStep !== null) {
                if (nextStep >= STORY_TUTORIAL_STEPS.length) setReplayTutorialStep(null);
                else setReplayTutorialStep(nextStep);
              } else {
                commit(advanceStoryTutorialStep(getGame(), nextStep));
              }
            }}
            onSkip={() => {
              if (replayTutorialStep !== null) {
                setReplayTutorialStep(null);
              } else {
                commit(skipStoryTutorial(getGame()));
              }
            }}
            onNavigate={(targetTab, targetWork) => {
              setTab(targetTab);
              if (targetWork) setWorkMode(targetWork);
            }}
          />
        </div>
      )}
      {/* v1.8.0 Chapter / Side Scene Dialogue Sheet */}
      {(activeChapter || activeSideScene) && (
        <ChapterDialogueSheet
          chapter={activeChapter}
          sideScene={activeSideScene}
          playerName={sanitizePlayerName(game.profile?.name)}
          playerPortrait={game.profile?.portrait ?? PLAYER_PORTRAITS[0]!.id}
          needsIdentitySetup={activeChapter?.id === "ch0" && !game.profile?.configured}
          onSaveIdentity={(name, portrait) => commit(setPlayerProfile(getGame(), { name, portrait, configured: true }))}
          onComplete={(choiceIdx) => {
            if (activeChapter) {
              commit(completeChapter(getGame(), activeChapter.id, choiceIdx));
              setActiveChapter(null);
            } else if (activeSideScene) {
              commit(completeSideScene(getGame(), activeSideScene.id));
              setActiveSideScene(null);
            }
          }}
          onClose={() => {
            setActiveChapter(null);
            setActiveSideScene(null);
          }}
        />
      )}
      {/* v1.8.0 Hand-Forge Bench Sheet (triggered at Build START) */}
      {handForgeItem && (
        <HandForgeSheet
          item={handForgeItem}
          relaxedTiming={game.incidents?.settings?.relaxedTiming ?? false}
          corruptionFlicker={isEventWindowOpen() && getCurrentWeeklyEvent().id === "corruption"}
          onCancel={() => setHandForgeItem(null)}
          onComplete={(quality) => {
            const target = handForgeItem;
            setHandForgeItem(null);
            playSfx("build");
            commit(startBuild(getGame(), target.id, 0, { quality }));
          }}
        />
      )}
    </div>
  );
}
