import React, { useState } from "react";

import { equipCosmetic } from "@/game/sim";

import {
  COSMETIC_SLOTS, PULLABLE_COSMETICS, cosmeticsBySlot, normalizeUnlockedCosmetics, normalizeEquippedCosmetics, } from "@/game/cosmetics";

import { commit, getGame } from "@/game/store";

import { playSfx } from "@/game/sound";

import type { GameState, CosmeticSlot } from "@/game/types";

import { COSMETIC_RARITY_STYLE } from "@/components/ui/formatters";

export function CosmeticsModal({ game, onClose }: { game: GameState; onClose: () => void }) {
  const [slot, setSlot] = useState<CosmeticSlot>("theme");
  const unlocked = new Set(normalizeUnlockedCosmetics(game.unlockedCosmetics));
  const equipped = normalizeEquippedCosmetics(game.equippedCosmetics, game.unlockedCosmetics);
  const pullableOwned = PULLABLE_COSMETICS.filter((c) => unlocked.has(c.id)).length;
  const items = cosmeticsBySlot(slot);

  return (
    <div className="fixed inset-0 z-[88] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="Themes and Cosmetics" onClick={onClose}>
      <div className="flex max-h-[84dvh] w-full max-w-md flex-col rounded-xl border border-line bg-panel p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-lg font-semibold text-brass">Themes &amp; Cosmetics</p>
            <p className="text-xs text-mute">
              Rare unlocks: {pullableOwned} / {PULLABLE_COSMETICS.length} · Kept across Rebirth &amp; Core Reforging
            </p>
          </div>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="mb-3 grid grid-cols-4 gap-1">
          {COSMETIC_SLOTS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`rounded-full py-1.5 text-[11px] font-semibold ${slot === s.id ? "bg-steel text-ink" : "bg-raised text-mute"}`}
              onClick={() => setSlot(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
          {items.map((item) => {
            const isUnlocked = unlocked.has(item.id);
            const isEquipped = equipped[item.slot] === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-lg border p-3 ${isEquipped ? "border-brass/80 bg-raised" : "border-line/60 bg-raised/60"} ${!isUnlocked ? "opacity-75" : ""}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex shrink-0 items-center gap-1 rounded-md border border-line/70 bg-ink/70 p-1">
                      {item.swatches.map((hex, i) => (
                        <span key={i} className="h-4 w-4 rounded-sm border border-white/15" style={{ background: hex }} />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-paper">{item.name}</span>
                        <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold capitalize ${COSMETIC_RARITY_STYLE[item.rarity]}`}>
                          {item.rarity}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-mute">{item.description}</p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {isUnlocked ? (
                      <button
                        type="button"
                        disabled={isEquipped}
                        onClick={() => {
                          playSfx("ui");
                          commit(equipCosmetic(getGame(), item.id));
                        }}
                        className={`rounded-full px-3 py-1.5 text-xs font-bold ${isEquipped ? "bg-brass text-ink" : "bg-steel text-ink"}`}
                      >
                        {isEquipped ? "Equipped" : "Equip"}
                      </button>
                    ) : (
                      <span className="inline-block rounded-full border border-line/70 bg-ink/70 px-2.5 py-1 text-[10px] font-semibold text-faint">
                        {item.exclusive === "weekly_event" ? "Event Exclusive" : "Locked · Pull"}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
