import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StoredBot } from "@/game/types";
import {
  evaluateRingHit,
  handForgeDifficulty,
  qualityLabel,
  qualityStars,
  scoreHandForge,
  type HandForgeHit,
} from "@/game/handForge";

const PART_NAMES = ["Chassis Plate", "Heartcore Cell", "Optic Array", "Servo Arms", "Drive Treads", "Thermal Seal"];

export function HandForgeSheet({
  item,
  relaxedTiming,
  corruptionFlicker,
  onComplete,
  onCancel,
}: {
  item: StoredBot;
  relaxedTiming: boolean;
  corruptionFlicker: boolean;
  onComplete: (quality: 0 | 1 | 2) => void;
  onCancel: () => void;
}) {
  const diff = useMemo(
    () => handForgeDifficulty(item.rarity, item.variant, relaxedTiming),
    [item.rarity, item.variant, relaxedTiming]
  );
  const [partIdx, setPartIdx] = useState(0);
  const [selectedPart, setSelectedPart] = useState(true);
  const [hits, setHits] = useState<HandForgeHit[]>([]);
  const [lastHit, setLastHit] = useState<HandForgeHit | null>(null);
  const [ringPos, setRingPos] = useState(0); // 0..1 oscillating
  const [flickerHidden, setFlickerHidden] = useState(false);
  const targetPos = 0.5;
  const done = hits.length >= diff.parts;

  const ringRef = useRef(0);
  const startRef = useRef<number>(performance.now());

  useEffect(() => {
    if (done) return;
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const phase = (elapsed % diff.ringMs) / diff.ringMs;
      // Smooth triangle wave 0 -> 1 -> 0
      const pos = phase <= 0.5 ? phase * 2 : (1 - phase) * 2;
      ringRef.current = pos;
      setRingPos(pos);
      if (corruptionFlicker) {
        const flick = Math.floor(elapsed / 320) % 7 === 0;
        setFlickerHidden(flick);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [diff.ringMs, done, corruptionFlicker]);

  const placePart = useCallback(() => {
    if (done) return;
    const hit = evaluateRingHit(ringRef.current, targetPos, diff);
    setHits((prev) => [...prev, hit]);
    setLastHit(hit);
    setPartIdx((i) => i + 1);
    setSelectedPart(true);
  }, [diff, done]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (done) return;
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        placePart();
      } else if (e.code === "Escape") {
        if (hits.length === 0) onCancel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, hits.length, onCancel, placePart]);

  const finalScore = useMemo(() => scoreHandForge(hits), [hits]);
  const perfects = hits.filter((h) => h === "perfect").length;
  const goods = hits.filter((h) => h === "good").length;
  const looses = hits.filter((h) => h === "loose").length;
  const currentPartName = PART_NAMES[partIdx % PART_NAMES.length]!;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Hand-Forge ${item.name ?? "Bot"}`}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-ink/90 p-3 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-xl border border-brass/60 bg-panel p-4 text-paper shadow-2xl">
        <div className="flex items-center justify-between border-b border-line/60 pb-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-brass">⚒ Hand-Forge Bench</p>
            <h2 className="font-display text-lg text-paper">
              {item.name ?? "Bot"} · <span className="capitalize text-steel">{item.rarity}</span>
            </h2>
          </div>
          <span className="rounded-full bg-raised px-2.5 py-1 text-xs font-semibold text-mute tabular-nums">
            Part {Math.min(diff.parts, partIdx + (done ? 0 : 1))}/{diff.parts}
          </span>
        </div>

        {!done ? (
          <>
            <p className="mt-2 text-xs text-mute">
              Tap the glowing socket (or press Space/Enter) when the ring hits the center bright zone.
              {corruptionFlicker ? " Corruption flicker active!" : ""}
            </p>

            {/* Socket + Timing Bar/Ring */}
            <div className="mt-4 flex flex-col items-center gap-3 rounded-lg border border-line/70 bg-ink/80 p-4">
              {/* Visual Timing Gauge (accessible for both motion & reduced motion) */}
              <div className="relative h-7 w-full overflow-hidden rounded-full border border-line bg-raised">
                {/* Good zone */}
                <div
                  className="absolute top-0 bottom-0 bg-steel/30"
                  style={{
                    left: `${(targetPos - diff.goodWindow) * 100}%`,
                    width: `${diff.goodWindow * 200}%`,
                  }}
                />
                {/* Perfect zone */}
                <div
                  className="absolute top-0 bottom-0 bg-brass/75"
                  style={{
                    left: `${(targetPos - diff.perfectWindow) * 100}%`,
                    width: `${diff.perfectWindow * 200}%`,
                  }}
                />
                {/* Moving indicator */}
                <div
                  className="absolute top-0 bottom-0 w-2 -translate-x-1/2 rounded-full bg-paper shadow"
                  style={{
                    left: `${ringPos * 100}%`,
                    opacity: flickerHidden ? 0.15 : 1,
                  }}
                />
              </div>

              {/* Bot socket target button */}
              <button
                type="button"
                onClick={placePart}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  placePart();
                }}
                className="flex h-28 w-28 flex-col items-center justify-center rounded-full border-2 border-brass bg-brass/15 text-center shadow-lg active:scale-95"
              >
                <span className="text-2xl" aria-hidden="true">⚒</span>
                <span className="mt-1 text-xs font-bold text-brass">SNAP PART</span>
                <span className="text-[10px] text-paper/80">{currentPartName}</span>
              </button>

              {/* Part tray (supports tap or drag) */}
              <div className="flex flex-wrap justify-center gap-1.5">
                {Array.from({ length: diff.parts }).map((_, i) => {
                  const placed = i < hits.length;
                  const active = i === partIdx;
                  const h = hits[i];
                  return (
                    <span
                      key={i}
                      draggable={active}
                      onClick={() => active && setSelectedPart(true)}
                      className={
                        "rounded-md border px-2 py-1 text-[11px] font-semibold " +
                        (placed
                          ? h === "perfect"
                            ? "border-brass bg-brass/20 text-brass"
                            : h === "good"
                              ? "border-steel bg-steel/20 text-steel"
                              : "border-line bg-raised text-mute"
                          : active && selectedPart
                            ? "border-brass bg-brass text-ink"
                            : "border-line/60 bg-raised/50 text-mute")
                      }
                    >
                      {placed
                        ? h === "perfect"
                          ? "★ Perfect"
                          : h === "good"
                            ? "◆ Good"
                            : "○ Loose"
                        : PART_NAMES[i % PART_NAMES.length]}
                    </span>
                  );
                })}
              </div>

              {lastHit && (
                <p className="text-xs font-bold text-brass" aria-live="polite">
                  {lastHit === "perfect" ? "★ PERFECT FIT!" : lastHit === "good" ? "◆ GOOD FIT" : "○ LOOSE FIT"}
                </p>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-mute">
              <span>★ {perfects} · ◆ {goods} · ○ {looses}</span>
              <button
                type="button"
                className="rounded-full bg-raised px-3.5 py-1.5 text-xs font-medium text-mute"
                onClick={() => {
                  if (hits.length === 0) onCancel();
                  else onComplete(0);
                }}
              >
                {hits.length === 0 ? "Skip (Refund Charge)" : "Skip (Standard)"}
              </button>
            </div>
          </>
        ) : (
          <div className="mt-4 flex flex-col items-center gap-3 text-center">
            <div className="rounded-full border-2 border-brass bg-brass/15 px-5 py-2">
              <p className="text-lg font-bold text-brass">
                {qualityLabel(finalScore.quality)} {qualityStars(finalScore.quality)}
              </p>
            </div>
            <p className="text-sm text-paper">
              {finalScore.quality === 2
                ? "+10% permanent income & 0.20% Shiny odds locked in for this build!"
                : finalScore.quality === 1
                  ? "+5% permanent income & 0.10% Shiny odds locked in for this build!"
                  : "Standard quality build (same as Auto)."}
            </p>
            <p className="text-xs text-mute">
              Score: {Math.round(finalScore.score * 100)}% · ★ {perfects} Perfect · ◆ {goods} Good · ○ {looses} Loose
            </p>
            <button
              type="button"
              className="mt-2 w-full rounded-full bg-brass py-3 text-sm font-bold text-ink"
              onClick={() => onComplete(finalScore.quality)}
            >
              Start Build with {qualityLabel(finalScore.quality)} Quality
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
