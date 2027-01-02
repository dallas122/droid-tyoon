import React from "react";
import { companionLabel } from "@/game/sim";
import { botPhoto } from "@/components/ui/formatters";
import type { GameState } from "@/game/types";

export interface CompanionBadgeProps {
  game: GameState;
  companionOpen: boolean;
  setCompanionOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenBot: (botId: string) => void;
}

export function CompanionBadge({
  game,
  companionOpen,
  setCompanionOpen,
  onOpenBot,
}: CompanionBadgeProps) {
  const openCompanionBot = (botId: string) => {
    setCompanionOpen(false);
    onOpenBot(botId);
  };
  return (
    <>
      {(() => {
        const companion = game.bots.find((d) => d.id === game.companion);
        if (!companion) return null;
        const boost = companionLabel(companion);
        const photo = botPhoto(companion.name, companion.type, companion.rarity);
        return (
          <>
            {companionOpen && (
              <button
                type="button"
                aria-label="Collapse companion details"
                className="fixed inset-0 z-[55] cursor-default bg-transparent"
                onClick={() => setCompanionOpen(false)}
              />
            )}
            <div
              className="companion-dock fixed right-2 z-[56] flex items-center justify-end"
              style={{ top: "calc(5.45rem + env(safe-area-inset-top))" }}
            >
              {companionOpen ? (
                <div
                  role="dialog"
                  aria-label={`${companion.name} companion`}
                  className="companion-pill flex max-w-[min(19rem,calc(100vw-1rem))] items-center gap-2 rounded-full border border-brass/50 bg-panel/95 py-1 pl-3 pr-1 text-left text-xs shadow-lg backdrop-blur"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-paper">{companion.name}</p>
                    <p className="truncate text-[11px] text-brass">{boost}</p>
                  </div>
                  <button
                    type="button"
                    className="shrink-0 rounded-full bg-brass px-2.5 py-1 text-[11px] font-bold text-ink"
                    onClick={() => {
                      openCompanionBot(companion.id);
                    }}
                  >
                    Info
                  </button>
                  <button
                    type="button"
                    aria-label={`Collapse ${companion.name} companion`}
                    aria-expanded={true}
                    onClick={() => setCompanionOpen(false)}
                    className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full ring-2 ring-brass/70"
                  >
                    <img src={photo} alt="" className="h-full w-full object-cover" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label={`${companion.name} companion, ${boost}. Show details`}
                  aria-expanded={false}
                  onClick={() => setCompanionOpen(true)}
                  className="companion-avatar relative h-10 w-10 overflow-hidden rounded-full border border-brass/60 bg-panel shadow-lg ring-2 ring-brass/30"
                >
                  <img src={photo} alt="" className="h-full w-full object-cover" />
                  <span aria-hidden="true" className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full border border-ink bg-steel" />
                </button>
              )}
            </div>
          </>
        );
      })()}
      {(() => {
        if (!game.companionSlot2 || !game.companion2) return null;
        const c2 = game.bots.find((d) => d.id === game.companion2);
        if (!c2) return null;
        const boost = companionLabel(c2);
        return (
          <button
            type="button"
            data-testid="companion2-avatar"
            aria-label={`${c2.name} companion 2, ${boost}. Open bot`}
            onClick={() => { openCompanionBot(c2.id); }}
            className="companion-avatar fixed right-2 z-[56] h-10 w-10 overflow-hidden rounded-full border border-steel/70 bg-panel shadow-lg ring-2 ring-steel/40"
            style={{ top: "calc(8.35rem + env(safe-area-inset-top))" }}
          >
            <img src={botPhoto(c2.name, c2.type, c2.rarity)} alt="" className="h-full w-full object-cover" />
            <span aria-hidden="true" className="absolute bottom-0 right-0 rounded-full bg-steel px-1 text-[8px] font-bold leading-3 text-ink">2</span>
          </button>
        );
      })()}
    </>
  );
}
