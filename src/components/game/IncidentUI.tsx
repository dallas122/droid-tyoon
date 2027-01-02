import React, { useEffect, useRef, useState } from "react";
import type { ActiveIncident } from "@/game/types";
import { INCIDENT_DEFS } from "@/game/incidents";

export function IncidentFloorMarker({
  incident,
  nowMs,
  onOpen,
}: {
  incident: ActiveIncident;
  nowMs: number;
  onOpen: () => void;
}) {
  const def = INCIDENT_DEFS[incident.kind];
  const total = Math.max(1, incident.expiresAt - incident.startedAt);
  const leftMs = Math.max(0, incident.expiresAt - nowMs);
  const leftSec = Math.ceil(leftMs / 1000);
  const pct = Math.max(0, Math.min(1, leftMs / total));
  const dash = 125.6 * pct;

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${def.name} incident, ${leftSec} seconds remaining. ${def.actionHint}`}
      className="flex items-center gap-2 rounded-full border border-amber-400/70 bg-panel/95 px-3 py-1.5 text-left shadow-lg"
    >
      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
        <svg className="absolute inset-0 -rotate-90" width="40" height="40" viewBox="0 0 44 44" aria-hidden="true">
          <circle cx="22" cy="22" r="20" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="3" />
          <circle
            cx="22"
            cy="22"
            r="20"
            fill="none"
            stroke={incident.kind === "void_echo" ? "#c084fc" : "#fbbf24"}
            strokeWidth="3"
            strokeDasharray={`${dash} 125.6`}
          />
        </svg>
        <span className="text-base" aria-hidden="true">{def.icon}</span>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-bold text-amber-300">{def.name} · {leftSec}s</p>
        <p className="truncate text-[10px] text-paper/90">Tap to fix</p>
      </div>
    </button>
  );
}

export function IncidentActionStrip({
  incident,
  nowMs,
  relaxedTiming,
  onResolve,
  onClose,
}: {
  incident: ActiveIncident;
  nowMs: number;
  relaxedTiming: boolean;
  onResolve: () => void;
  onClose: () => void;
}) {
  const def = INCIDENT_DEFS[incident.kind];
  const leftSec = Math.max(0, Math.ceil((incident.expiresAt - nowMs) / 1000));
  const [taps, setTaps] = useState(0);
  const [needle, setNeedle] = useState(0);
  const [holding, setHolding] = useState(false);
  const holdStartRef = useRef<number | null>(null);
  const [roguePos, setRoguePos] = useState(20);

  // Reset local interaction state when incident changes
  useEffect(() => {
    setTaps(0);
    setHolding(false);
    holdStartRef.current = null;
    setRoguePos(25);
  }, [incident.id]);

  // Power surge needle animation
  useEffect(() => {
    if (incident.kind !== "power_surge") return;
    let raf = 0;
    const t0 = performance.now();
    const period = relaxedTiming ? 2200 : 1500;
    const tick = (now: number) => {
      const p = ((now - t0) % period) / period;
      setNeedle(p <= 0.5 ? p * 2 : (1 - p) * 2);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [incident.kind, relaxedTiming]);

  // Station fire hold timer (1.5s)
  useEffect(() => {
    if (!holding || incident.kind !== "station_fire") return;
    const id = window.setInterval(() => {
      if (holdStartRef.current && Date.now() - holdStartRef.current >= 1500) {
        setHolding(false);
        onResolve();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [holding, incident.kind, onResolve]);

  const greenHalf = relaxedTiming ? 0.22 : 0.16;

  return (
    <div
      role="region"
      aria-live="polite"
      aria-label={`${def.name} action`}
      className="mt-2 rounded-lg border border-amber-400/70 bg-panel p-3 text-paper shadow-lg"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-amber-300">
          {def.icon} {def.name} · {leftSec}s left
        </p>
        <button type="button" className="text-xs text-mute" onClick={onClose}>
          Hide
        </button>
      </div>
      <p className="mt-0.5 text-[11px] text-mute">{def.actionHint}</p>

      {/* 1. Belt Jam / 7. Void Echo: 3 taps */}
      {(incident.kind === "belt_jam" || incident.kind === "void_echo") && (
        <button
          type="button"
          className={
            "mt-2 w-full rounded-full py-2.5 text-sm font-bold text-ink " +
            (incident.kind === "void_echo" ? "bg-purple-400" : "bg-amber-400")
          }
          onClick={() => {
            const next = taps + 1;
            setTaps(next);
            if (next >= 3) onResolve();
          }}
        >
          {incident.kind === "void_echo"
            ? `Listen to the Ripple (${taps}/3)`
            : `Clear Jammed Crate (${taps}/3)`}
        </button>
      )}

      {/* 2. Bot Malfunction / 6. Coolant Leak: tap 1 -> 2 -> 3 in order */}
      {(incident.kind === "bot_malfunction" || incident.kind === "coolant_leak") && (
        <div className="mt-2 grid grid-cols-3 gap-2">
          {[1, 2, 3].map((n) => {
            const done = taps >= n;
            const nextTarget = taps + 1 === n;
            const noun = incident.kind === "bot_malfunction" ? "Bolt" : "Valve";
            return (
              <button
                key={n}
                type="button"
                disabled={done}
                onClick={() => {
                  if (nextTarget) {
                    setTaps(n);
                    if (n >= 3) onResolve();
                  }
                }}
                className={
                  "rounded-md border py-2 text-xs font-bold " +
                  (done
                    ? "border-steel/50 bg-steel/20 text-steel"
                    : nextTarget
                      ? "border-amber-400 bg-amber-400 text-ink"
                      : "border-line bg-raised text-mute")
                }
              >
                {done ? `✓ ${noun} ${n}` : `${noun} ${n}`}
              </button>
            );
          })}
        </div>
      )}

      {/* 3. Power Surge: gauge needle */}
      {incident.kind === "power_surge" && (
        <div className="mt-2 flex flex-col gap-2">
          <div className="relative h-5 w-full overflow-hidden rounded-full border border-line bg-raised">
            <div
              className="absolute top-0 bottom-0 bg-emerald-400/60"
              style={{ left: `${(0.5 - greenHalf) * 100}%`, width: `${greenHalf * 200}%` }}
            />
            <div
              className="absolute top-0 bottom-0 w-2 -translate-x-1/2 rounded-full bg-paper"
              style={{ left: `${needle * 100}%` }}
            />
          </div>
          <button
            type="button"
            className="w-full rounded-full bg-emerald-400 py-2 text-sm font-bold text-ink"
            onClick={() => {
              if (Math.abs(needle - 0.5) <= greenHalf) {
                onResolve();
              }
            }}
          >
            Stabilize Voltage
          </button>
        </div>
      )}

      {/* 4. Rogue Unit: tap 3 times as it shifts */}
      {incident.kind === "rogue_unit" && (
        <div className="relative mt-2 h-11 w-full rounded-md border border-line bg-ink/70">
          <button
            type="button"
            style={{ left: `${roguePos}%` }}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-steel px-3 py-1.5 text-xs font-bold text-ink transition-all"
            onClick={() => {
              const next = taps + 1;
              setTaps(next);
              setRoguePos((p) => (p > 55 ? 24 : 76));
              if (next >= 3) onResolve();
            }}
          >
            🛸 Catch ({taps}/3)
          </button>
        </div>
      )}

      {/* 5. Station Fire: hold 1.5s OR tap 4 times */}
      {incident.kind === "station_fire" && (
        <button
          type="button"
          className="mt-2 w-full rounded-full bg-rose-500 py-2.5 text-sm font-bold text-ink"
          onPointerDown={() => {
            holdStartRef.current = Date.now();
            setHolding(true);
          }}
          onPointerUp={() => setHolding(false)}
          onPointerLeave={() => setHolding(false)}
          onClick={() => {
            const next = taps + 1;
            setTaps(next);
            if (next >= 4) onResolve();
          }}
        >
          {holding ? "Extinguishing…" : `Hold Extinguish or Tap (${taps}/4)`}
        </button>
      )}
    </div>
  );
}
