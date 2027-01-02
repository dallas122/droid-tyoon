import React from "react";
import { VARIANT_LABELS } from "@/game/catalog";
import type { SaveSummary } from "@/game/store";
import { VARIANT_COLORS, VARIANT_GLOW, compact, formatSaveDateTime } from "./formatters";

export function VariantTag({ v }: { v: number }) {
  return (
    <span style={{ color: VARIANT_COLORS[v] ?? "#b7b6ae", textShadow: VARIANT_GLOW[v] }}>
      {VARIANT_LABELS[v] ?? `v${v}`}
    </span>
  );
}


export function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="game-card rounded-xl border border-line/60 bg-panel/90 p-3.5">
      <h2 className="mb-3 text-base font-semibold tracking-tight text-brass">{title}</h2>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

/** Skip re-rendering a tab while it stays hidden. When it becomes visible again it renders the latest game. */

export function SaveSummaryCard({ summary }: { summary: SaveSummary }) {
  return (
    <div className="rounded-sm border border-line bg-raised p-3 text-xs">
      <div className="grid grid-cols-2 gap-y-1.5">
        <span className="text-mute">Credits</span>
        <span className="text-right font-semibold tabular-nums text-brass">{compact(summary.credits)}</span>
        <span className="text-mute">Bots</span>
        <span className="text-right font-semibold tabular-nums">{summary.bots}</span>
        <span className="text-mute">Rebirths</span>
        <span className="text-right font-semibold tabular-nums">{summary.rebirth}</span>
        <span className="text-mute">Core Reforgings</span>
        <span className="text-right font-semibold tabular-nums">{summary.archive}</span>
        <span className="text-mute">Saved</span>
        <span className="text-right tabular-nums text-paper/85">{formatSaveDateTime(summary.lastWall)}</span>
      </div>
    </div>
  );
}

export function QueueChips({ label, ids, nameOf, onFront, onRemove, onClear }: {
  label: string;
  ids: string[];
  nameOf: (id: string) => string;
  onFront: (id: string) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  if (!ids.length) return null;
  return (
    <div className="mb-1 flex flex-wrap items-center gap-1">
      <span className="text-xs text-mute">{label}</span>
      {ids.map((id, i) => (
        <span key={`${id}-${i}`} className="inline-flex items-center overflow-hidden rounded-full border border-brass/40 bg-raised text-[11px] text-brass">
          <button
            type="button"
            className="max-w-[7.5rem] truncate px-2 py-0.5"
            title={i === 0 ? "Next in queue" : "Move to front"}
            onClick={() => onFront(id)}
          >
            {i + 1}. {nameOf(id)}
          </button>
          <button
            type="button"
            aria-label={`Remove ${nameOf(id)} from queue`}
            className="border-l border-brass/30 px-1.5 py-0.5 font-bold text-mute"
            onClick={() => onRemove(id)}
          >
            ×
          </button>
        </span>
      ))}
      {ids.length >= 2 && (
        <button type="button" className="rounded-full px-2 py-0.5 text-[11px] text-mute" onClick={onClear}>Clear</button>
      )}
    </div>
  );
}
