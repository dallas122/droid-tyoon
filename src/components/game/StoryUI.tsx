import React, { useMemo, useState } from "react";
import type { GameState } from "@/game/types";
import {
  CHAPTERS,
  CHRONICLE_FRAGMENTS,
  FIRST_TIME_TIPS,
  PLAYER_PORTRAITS,
  SIDE_SCENES,
  SPEAKER_META,
  STORY_TUTORIAL_STEPS,
  type ChapterDef,
  type FirstTimeTipDef,
  type SideSceneDef,
  type SpeakerId,
  formatStoryText,
  isSideSceneUnlocked,
  sanitizePlayerName,
} from "@/game/story";

export function PortraitAvatar({
  speaker,
  portraitId,
  size = 44,
}: {
  speaker: SpeakerId;
  portraitId?: string;
  size?: number;
}) {
  if (speaker === "apprentice") {
    const p = PLAYER_PORTRAITS.find((x) => x.id === portraitId) ?? PLAYER_PORTRAITS[0]!;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        aria-hidden="true"
        className="shrink-0 rounded-lg border border-line/70"
        style={{ background: p.bg }}
      >
        <circle cx="24" cy="20" r="10" fill={p.secondary} fillOpacity="0.2" stroke={p.accent} strokeWidth="2" />
        <path d="M10 42 C12 31, 36 31, 38 42" fill={p.accent} fillOpacity="0.25" stroke={p.accent} strokeWidth="2" />
        {p.visor === "goggles" && (
          <>
            <circle cx="19" cy="19" r="3.5" fill={p.accent} />
            <circle cx="29" cy="19" r="3.5" fill={p.accent} />
            <line x1="22.5" y1="19" x2="25.5" y2="19" stroke={p.secondary} strokeWidth="2" />
          </>
        )}
        {p.visor === "visor" && (
          <rect x="14" y="16" width="20" height="6" rx="3" fill={p.accent} />
        )}
        {p.visor === "spark" && (
          <polygon points="24,11 27,18 34,19 28,23 30,30 24,25 18,30 20,23 14,19 21,18" fill={p.accent} />
        )}
        {p.visor === "crown" && (
          <>
            <path d="M15 16 L18 10 L24 14 L30 10 L33 16 Z" fill={p.accent} />
            <circle cx="20" cy="21" r="2" fill={p.secondary} />
            <circle cx="28" cy="21" r="2" fill={p.secondary} />
          </>
        )}
        {p.visor === "star" && (
          <>
            <polygon points="24,12 26,18 32,20 26,22 24,28 22,22 16,20 22,18" fill={p.accent} />
            <circle cx="24" cy="20" r="2.2" fill={p.secondary} />
          </>
        )}
        {p.visor === "prism" && (
          <polygon points="24,10 34,20 24,30 14,20" fill={p.accent} fillOpacity="0.85" stroke={p.secondary} strokeWidth="1.5" />
        )}
      </svg>
    );
  }

  const meta = SPEAKER_META[speaker];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="shrink-0 rounded-lg border border-line/70"
      style={{ background: meta.bg }}
    >
      {speaker === "hesta" && (
        <>
          <rect x="12" y="10" width="24" height="8" rx="3" fill={meta.color} />
          <circle cx="24" cy="24" r="9" fill={meta.color} fillOpacity="0.22" stroke={meta.color} strokeWidth="2" />
          <circle cx="20" cy="23" r="1.8" fill={meta.color} />
          <circle cx="28" cy="23" r="1.8" fill={meta.color} />
          <path d="M19 28 Q24 31 29 28" fill="none" stroke={meta.color} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {speaker === "pip" && (
        <>
          <line x1="24" y1="6" x2="24" y2="13" stroke={meta.color} strokeWidth="2" />
          <circle cx="24" cy="6" r="2.5" fill={meta.color} />
          <rect x="13" y="14" width="22" height="19" rx="6" fill={meta.color} fillOpacity="0.22" stroke={meta.color} strokeWidth="2" />
          <circle cx="20" cy="23" r="2.6" fill={meta.color} />
          <circle cx="28" cy="23" r="2.6" fill={meta.color} />
          <rect x="19" y="34" width="10" height="5" rx="2" fill={meta.color} fillOpacity="0.5" />
        </>
      )}
      {speaker === "cassia" && (
        <>
          <polygon points="12,38 24,10 36,38" fill={meta.color} fillOpacity="0.18" stroke={meta.color} strokeWidth="2" />
          <rect x="16" y="19" width="16" height="4" rx="2" fill={meta.color} />
          <path d="M18 30 L30 28" stroke={meta.color} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {speaker === "hollow" && (
        <>
          <circle cx="24" cy="24" r="13" fill={meta.color} fillOpacity="0.12" stroke={meta.color} strokeWidth="1.5" strokeDasharray="4 3" />
          <polygon points="24,11 33,24 24,37 15,24" fill={meta.color} fillOpacity="0.35" stroke={meta.color} strokeWidth="2" />
          <circle cx="24" cy="24" r="3" fill="#ffffff" />
        </>
      )}
      {speaker === "aurelia" && (
        <>
          <polygon points="24,8 37,24 24,40 11,24" fill={meta.color} fillOpacity="0.2" stroke={meta.color} strokeWidth="2" />
          <circle cx="24" cy="24" r="5" fill={meta.color} />
        </>
      )}
      {speaker === "orrin" && (
        <>
          <circle cx="24" cy="24" r="12" fill="none" stroke={meta.color} strokeWidth="2" />
          <line x1="24" y1="8" x2="24" y2="40" stroke={meta.color} strokeWidth="1.5" />
          <line x1="8" y1="24" x2="40" y2="24" stroke={meta.color} strokeWidth="1.5" />
          <circle cx="24" cy="24" r="4" fill={meta.color} />
        </>
      )}
      {speaker === "kivo" && (
        <>
          <polygon points="24,9 37,17 34,35 24,40 14,35 11,17" fill={meta.color} fillOpacity="0.2" stroke={meta.color} strokeWidth="2" />
          <path d="M17 22 L24 17 L31 22 L24 29 Z" fill={meta.color} />
        </>
      )}
    </svg>
  );
}

export function ChapterDialogueSheet({
  chapter,
  sideScene,
  playerName,
  playerPortrait,
  needsIdentitySetup,
  onSaveIdentity,
  onComplete,
  onClose,
}: {
  chapter?: ChapterDef | null;
  sideScene?: SideSceneDef | null;
  playerName: string;
  playerPortrait: string;
  needsIdentitySetup?: boolean;
  onSaveIdentity?: (name: string, portrait: string) => void;
  onComplete: (choiceIndex?: number) => void;
  onClose: () => void;
}) {
  const lines = chapter?.lines ?? sideScene?.lines ?? [];
  const title = chapter ? `Chapter ${chapter.number} · ${chapter.title}` : (sideScene?.title ?? "Chronicle");
  const [setupDone, setSetupDone] = useState(!needsIdentitySetup);
  const [draftName, setDraftName] = useState(playerName === "Apprentice" ? "" : playerName);
  const [draftPortrait, setDraftPortrait] = useState(playerPortrait);
  const [lineIdx, setLineIdx] = useState(0);
  const [pickedChoice, setPickedChoice] = useState<number | undefined>(undefined);
  const [showingReply, setShowingReply] = useState(false);

  const effectiveName = sanitizePlayerName(setupDone ? (draftName || playerName) : playerName);

  if (!setupDone) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose your Apprentice name and portrait"
        className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/80 p-3 backdrop-blur-sm sm:items-center"
      >
        <div className="w-full max-w-md rounded-xl border border-brass/50 bg-panel p-4 text-paper shadow-2xl">
          <div className="flex items-center gap-3">
            <PortraitAvatar speaker="hesta" size={44} />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-brass">Chapter 0 · Welcome to Tavren Forge</p>
              <h2 className="font-display text-lg text-paper">Who is taking the keys?</h2>
            </div>
          </div>
          <p className="mt-2 text-xs text-mute">
            Pick your Apprentice name and portrait. Dialogue will use your name, and you can change both anytime in Settings.
          </p>
          <label className="mt-3 block text-xs font-medium text-paper">
            Apprentice name
            <input
              type="text"
              maxLength={20}
              placeholder="Apprentice"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              className="mt-1 w-full rounded-md border border-line bg-ink px-3 py-2 text-sm text-paper outline-none focus:border-brass"
            />
          </label>
          <div className="mt-3">
            <p className="text-xs font-medium text-paper">Choose portrait</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {PLAYER_PORTRAITS.map((p) => {
                const selected = draftPortrait === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setDraftPortrait(p.id)}
                    className={
                      "flex flex-col items-center gap-1 rounded-lg border p-2 text-xs transition " +
                      (selected ? "border-brass bg-brass/15 text-brass" : "border-line/70 bg-raised/60 text-mute")
                    }
                  >
                    <PortraitAvatar speaker="apprentice" portraitId={p.id} size={42} />
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              className="flex-1 rounded-full bg-raised py-2.5 text-sm font-medium text-mute"
              onClick={() => {
                onSaveIdentity?.(sanitizePlayerName(draftName), draftPortrait);
                onComplete(undefined);
              }}
            >
              Skip intro
            </button>
            <button
              type="button"
              className="flex-1 rounded-full bg-brass py-2.5 text-sm font-bold text-ink"
              onClick={() => {
                onSaveIdentity?.(sanitizePlayerName(draftName), draftPortrait);
                setSetupDone(true);
              }}
            >
              Begin Shift
            </button>
          </div>
        </div>
      </div>
    );
  }

  const current = lines[lineIdx];
  if (!current) {
    return null;
  }

  const activeSpeaker = showingReply && pickedChoice !== undefined && current.choices
    ? current.choices[pickedChoice]!.reply.speaker
    : current.speaker;
  const activeText = showingReply && pickedChoice !== undefined && current.choices
    ? current.choices[pickedChoice]!.reply.text
    : current.text;
  const speakerMeta = SPEAKER_META[activeSpeaker];
  const displayName = activeSpeaker === "apprentice" ? effectiveName : speakerMeta.name;
  const isLast = lineIdx >= lines.length - 1 && (!current.choices || showingReply);

  const handleNext = () => {
    if (isLast) {
      onComplete(pickedChoice);
      return;
    }
    setShowingReply(false);
    setLineIdx((i) => Math.min(lines.length - 1, i + 1));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/75 p-3 backdrop-blur-sm sm:items-center"
    >
      <div className="w-full max-w-lg rounded-xl border border-brass/50 bg-panel p-4 text-paper shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-line/60 pb-2">
          <p className="text-xs font-semibold text-brass">{title}</p>
          <span className="text-[11px] text-mute tabular-nums">
            {lineIdx + 1}/{lines.length}
          </span>
        </div>

        <div className="mt-3 flex items-start gap-3">
          <PortraitAvatar speaker={activeSpeaker} portraitId={draftPortrait} size={52} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold" style={{ color: speakerMeta.color }}>
              {displayName}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-paper">
              {formatStoryText(activeText, effectiveName)}
            </p>
          </div>
        </div>

        {current.choices && !showingReply ? (
          <div className="mt-4 flex flex-col gap-2">
            {current.choices.map((ch, idx) => (
              <button
                key={ch.label}
                type="button"
                className="w-full rounded-lg border border-brass/40 bg-raised px-3 py-2.5 text-left text-sm font-medium text-paper hover:border-brass"
                onClick={() => {
                  setPickedChoice(idx);
                  setShowingReply(true);
                }}
              >
                “{ch.label}”
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              className="rounded-full bg-raised px-4 py-2 text-xs font-medium text-mute"
              onClick={() => onComplete(pickedChoice)}
            >
              Skip
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                className="rounded-full bg-raised px-3 py-2 text-xs text-mute"
                onClick={onClose}
              >
                Later
              </button>
              <button
                type="button"
                className="rounded-full bg-brass px-5 py-2 text-sm font-bold text-ink"
                onClick={handleNext}
              >
                {isLast ? "Finish" : "Next"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function StoryTutorialBar({
  game,
  step,
  onAdvance,
  onSkip,
  onNavigate,
}: {
  game: GameState;
  step: number;
  onAdvance: (nextStep: number) => void;
  onSkip: () => void;
  onNavigate: (tab: "work" | "bots" | "shop" | "shards" | "index", workMode?: "build" | "fuse") => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const clamped = Math.max(0, Math.min(STORY_TUTORIAL_STEPS.length - 1, step));
  const cur = STORY_TUTORIAL_STEPS[clamped]!;

  const progressText = useMemo(() => {
    const acquired = game.bots.length + game.storage.length + game.builds.length;
    if (clamped === 0) return `${Math.min(3, acquired)}/3 bought`;
    if (clamped === 1) return `${Math.min(3, game.bots.length)}/3 built`;
    if (clamped === 2) return (game.stats?.missions ?? 0) > 0 ? "1/1 done" : "0/1 sent";
    if (clamped === 3) return (game.stats?.fusions ?? 0) > 0 ? "1/1 done" : "0/1 fused";
    return game.rebirth > 0 ? "1/1 done" : "Ready in Index → Goals";
  }, [clamped, game.bots.length, game.storage.length, game.builds.length, game.stats?.missions, game.stats?.fusions, game.rebirth]);

  return (
    <div
      role="region"
      aria-label="Story tutorial"
      className="story-tutorial-bar shrink-0 border-t border-brass/50 bg-panel/95 px-2.5 py-1.5 text-paper backdrop-blur"
    >
      <div className="mx-auto flex w-full max-w-[1100px] items-center gap-2">
        <PortraitAvatar speaker="hesta" size={36} />
        <button
          type="button"
          className="min-w-0 flex-1 text-left"
          onClick={() => onNavigate(cur.tab, "workMode" in cur ? cur.workMode : undefined)}
        >
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-brass">
              Step {clamped + 1}/5 · {cur.title}
            </span>
            <span className="text-[10px] text-steel">{progressText}</span>
          </div>
          <p className="truncate text-xs text-paper">{cur.text}</p>
        </button>
        <button
          type="button"
          aria-label={expanded ? "Collapse tutorial bar" : "Expand tutorial bar"}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-raised text-xs text-mute"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "⌄" : "⌃"}
        </button>
        <button
          type="button"
          aria-label="Dismiss tutorial step"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-raised text-sm font-bold text-mute"
          onClick={() => onAdvance(clamped + 1)}
        >
          ×
        </button>
      </div>
      {expanded && (
        <div className="mx-auto mt-1.5 flex w-full max-w-[1100px] items-center justify-between gap-2 border-t border-line/50 pt-1.5 text-xs">
          <p className="text-mute">{cur.text}</p>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              className="rounded-full bg-steel/20 px-2.5 py-1 text-[11px] font-semibold text-steel"
              onClick={() => onNavigate(cur.tab, "workMode" in cur ? cur.workMode : undefined)}
            >
              Go there
            </button>
            <button
              type="button"
              className="rounded-full bg-raised px-2.5 py-1 text-[11px] text-mute underline"
              onClick={onSkip}
            >
              Skip tutorial
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function FirstTimeTipCard({
  tip,
  onDismiss,
}: {
  tip: FirstTimeTipDef;
  onDismiss: () => void;
}) {
  const meta = SPEAKER_META[tip.speaker];
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto mb-2 flex w-full max-w-lg items-start gap-2.5 rounded-lg border border-steel/45 bg-panel/95 p-3 text-paper shadow-md"
    >
      <PortraitAvatar speaker={tip.speaker} size={38} />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold" style={{ color: meta.color }}>
          {tip.title} · {meta.name}
        </p>
        <p className="mt-0.5 text-xs leading-snug text-paper/90">{tip.body}</p>
      </div>
      <button
        type="button"
        className="shrink-0 rounded-full bg-steel px-3 py-1 text-xs font-bold text-ink"
        onClick={onDismiss}
      >
        Got it
      </button>
    </div>
  );
}

export function ChroniclePanel({
  game,
  onPlayChapter,
  onPlaySideScene,
  onOpenSettings,
}: {
  game: GameState;
  onPlayChapter: (ch: ChapterDef) => void;
  onPlaySideScene: (sc: SideSceneDef) => void;
  onOpenSettings: () => void;
}) {
  const completed = new Set(game.story?.completed ?? []);
  const fragments = new Set(game.story?.fragments ?? []);
  const sideDone = new Set(game.story?.sideScenes ?? []);
  const playerName = sanitizePlayerName(game.profile?.name);
  const playerPortrait = game.profile?.portrait ?? PLAYER_PORTRAITS[0]!.id;

  const acts: ChapterDef["arc"][] = ["Act I · Awakening", "Act II · Fractures", "Act III · The Heartcore"];

  return (
    <div className="flex flex-col gap-3">
      {/* Apprentice Identity summary */}
      <div className="rounded-lg border border-line/70 bg-panel p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <PortraitAvatar speaker="apprentice" portraitId={playerPortrait} size={44} />
            <div>
              <p className="text-xs font-bold text-brass">{playerName}</p>
              <p className="text-[11px] text-mute">
                Chapters completed: {completed.size}/{CHAPTERS.length} · Fragments: {fragments.size}/{CHRONICLE_FRAGMENTS.length}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="rounded-full bg-raised px-3 py-1.5 text-xs font-medium text-paper"
            onClick={onOpenSettings}
          >
            Edit Profile
          </button>
        </div>
      </div>

      {/* Chapters by Act */}
      {acts.map((act) => (
        <div key={act} className="rounded-lg border border-line/70 bg-panel p-3">
          <p className="text-xs font-bold uppercase tracking-wide text-brass">{act}</p>
          <div className="mt-2 flex flex-col gap-2">
            {CHAPTERS.filter((c) => c.arc === act).map((ch) => {
              const unlocked = ch.isUnlocked(game);
              const done = completed.has(ch.id);
              const rewardSummary = [
                ch.reward.shards ? `+${ch.reward.shards} shards` : "",
                ch.reward.prisms ? `+${ch.reward.prisms} Prism${ch.reward.prisms > 1 ? "s" : ""}` : "",
                ch.reward.themeId ? "Chronicle Theme" : "",
              ].filter(Boolean).join(" · ");
              return (
                <div
                  key={ch.id}
                  className={
                    "flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 " +
                    (done
                      ? "border-steel/40 bg-raised/50"
                      : unlocked
                        ? "border-brass/60 bg-brass/10"
                        : "border-line/50 bg-ink/40 opacity-75")
                  }
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-paper">
                        Ch {ch.number} · {ch.title}
                      </span>
                      {done && <span className="rounded-full bg-steel/25 px-1.5 py-0.5 text-[10px] font-semibold text-steel">Done</span>}
                      {!done && unlocked && <span className="rounded-full bg-brass px-1.5 py-0.5 text-[10px] font-bold text-ink">New</span>}
                    </div>
                    <p className="mt-0.5 text-[11px] text-mute">
                      {unlocked ? ch.tieIn : `Unlock: ${ch.unlockSummary}`}
                    </p>
                    {rewardSummary && (
                      <p className="text-[10px] text-brass/90">Reward: {rewardSummary}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked}
                    onClick={() => onPlayChapter(ch)}
                    className={
                      "shrink-0 rounded-full px-3 py-1.5 text-xs font-bold disabled:opacity-40 " +
                      (done ? "bg-raised text-paper" : "bg-brass text-ink")
                    }
                  >
                    {done ? "Replay" : unlocked ? "Read" : "Locked"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* Side Scenes & Fragments */}
      <div className="rounded-lg border border-line/70 bg-panel p-3">
        <p className="text-xs font-bold uppercase tracking-wide text-steel">Side Pages & Fragments</p>
        <p className="mt-0.5 text-[11px] text-mute">
          Resolve Floor Incidents (and Void Echoes from Chapter 6) to uncover Chronicle fragments and unlock bonus scenes.
        </p>
        <div className="mt-2 flex flex-col gap-2">
          {SIDE_SCENES.map((sc) => {
            const unlocked = isSideSceneUnlocked(game, sc.id);
            const done = sideDone.has(sc.id);
            const foundCount = sc.requiredFragments.filter((f) => fragments.has(f)).length;
            return (
              <div key={sc.id} className="flex items-center justify-between gap-2 rounded-md border border-line/60 bg-raised/40 px-2.5 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-paper">{sc.title}</p>
                  <p className="text-[11px] text-mute">
                    Fragments: {foundCount}/{sc.requiredFragments.length} · Reward: +{sc.rewardShards} shards
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onPlaySideScene(sc)}
                  className={
                    "shrink-0 rounded-full px-3 py-1.5 text-xs font-bold disabled:opacity-40 " +
                    (done ? "bg-raised text-paper" : "bg-steel text-ink")
                  }
                >
                  {done ? "Replay" : unlocked ? "Read" : "Locked"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tips Library quick reference */}
      <div className="rounded-lg border border-line/70 bg-panel p-3">
        <p className="text-xs font-bold uppercase tracking-wide text-mute">Field Notes ({FIRST_TIME_TIPS.length})</p>
        <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {FIRST_TIME_TIPS.map((t) => (
            <div key={t.id} className="rounded border border-line/40 bg-ink/40 p-2">
              <p className="text-[11px] font-semibold text-paper">{t.title}</p>
              <p className="mt-0.5 text-[10px] leading-snug text-mute">{t.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
