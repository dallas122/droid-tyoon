import React, { useState, useEffect } from "react";

import { getGame, encodeSaveCode, decodeSaveInput, summarizeSave, importHydratedSave, listBackups, restoreBackup, type BackupEntry, } from "@/game/store";

import type { GameState } from "@/game/types";

import { compact, downloadSaveFile, formatSaveDateTime } from "@/components/ui/formatters";
import { SaveSummaryCard } from "@/components/ui/GamePrimitives";

export function ExportSaveModal({ onClose }: { onClose: () => void }) {
  const [code] = useState(() => encodeSaveCode(getGame()));
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        setCopyFailed(false);
        return;
      }
      setCopyFailed(true);
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[88] flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div className="flex max-h-[84dvh] w-full max-w-md flex-col rounded-xl border border-line bg-panel p-4 shadow-lg" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-base font-semibold text-brass">Export save</p>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={onClose}>Close</button>
        </div>
        <p className="mb-3 text-xs text-mute">
          Copy this save code to back up or move your game (works on phones too), or download a JSON file.
        </p>
        <button
          type="button"
          className="mb-2 w-full rounded-sm bg-brass px-3 py-2.5 text-sm font-semibold text-ink"
          onClick={() => void handleCopy()}
        >
          {copied ? "Copied save code!" : "Copy save code"}
        </button>
        {copyFailed && (
          <p className="mb-2 text-xs text-rust">Clipboard blocked — select and copy the code below manually.</p>
        )}
        <textarea
          readOnly
          value={code}
          rows={4}
          onFocus={(e) => e.currentTarget.select()}
          className="mb-3 w-full resize-none rounded-sm border border-line bg-ink p-2 font-mono text-[11px] text-paper/90"
          aria-label="Save code"
        />
        <button
          type="button"
          className="w-full rounded-sm bg-raised px-3 py-2 text-sm font-semibold"
          onClick={() => downloadSaveFile()}
        >
          Download .json file
        </button>
      </div>
    </div>
  );
}

export function ImportSaveModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<GameState | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = (file?: File) => {
    if (!file) return;
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const hydrated = decodeSaveInput(String(reader.result ?? ""));
      if (!hydrated) {
        setError("This file isn't a Tavren Forge save.");
        return;
      }
      setPending(hydrated);
    };
    reader.onerror = () => setError("Could not read that file.");
    reader.readAsText(file);
  };

  const handleCodeCheck = () => {
    setError(null);
    const hydrated = decodeSaveInput(text);
    if (!hydrated) {
      setError("This file isn't a Tavren Forge save.");
      return;
    }
    setPending(hydrated);
  };

  const handleConfirm = async () => {
    if (!pending || busy) return;
    setBusy(true);
    await importHydratedSave(pending);
    setBusy(false);
    onImported();
  };

  return (
    <div className="fixed inset-0 z-[88] flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div className="flex max-h-[84dvh] w-full max-w-md flex-col overflow-y-auto rounded-xl border border-line bg-panel p-4 shadow-lg" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-base font-semibold text-brass">{pending ? "Replace current game?" : "Import save"}</p>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={onClose}>Close</button>
        </div>

        {pending ? (
          <div>
            <p className="mb-2 text-xs text-mute">
              Your current game will be backed up first before replacing it with this save:
            </p>
            <SaveSummaryCard summary={summarizeSave(pending)} />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-full bg-raised py-2.5 text-sm font-semibold"
                onClick={() => setPending(null)}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-2.5 text-sm font-semibold text-ink disabled:opacity-50"
                onClick={() => void handleConfirm()}
                disabled={busy}
              >
                {busy ? "Replacing..." : "Replace"}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p className="mb-3 text-xs text-mute">
              Import from a .json save file or paste a TF1: save code, an older save code, or raw JSON below.
            </p>
            <label className="mb-3 block w-full cursor-pointer rounded-sm bg-raised px-3 py-2.5 text-center text-sm font-semibold">
              Choose .json file
              <input
                type="file"
                accept="application/json,.json,text/plain"
                className="hidden"
                onChange={(e) => {
                  handleFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <p className="mb-1 text-xs font-medium text-mute">Import save code</p>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError(null);
              }}
              rows={4}
              placeholder="Paste TF1:... save code or JSON here"
              className="mb-2 w-full resize-none rounded-sm border border-line bg-ink p-2 font-mono text-[11px] text-paper"
            />
            {error && <p className="mb-2 text-xs font-medium text-rust">{error}</p>}
            <button
              type="button"
              disabled={!text.trim()}
              className="w-full rounded-sm bg-brass px-3 py-2.5 text-sm font-semibold text-ink disabled:opacity-40"
              onClick={handleCodeCheck}
            >
              Load save code
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function RestoreBackupModal({ onClose, onRestored }: { onClose: () => void; onRestored: () => void }) {
  const [backups, setBackups] = useState<BackupEntry[] | null>(null);
  const [selected, setSelected] = useState<BackupEntry | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    listBackups().then((list) => {
      if (live) setBackups(list);
    }).catch(() => {
      if (live) setBackups([]);
    });
    return () => { live = false; };
  }, []);

  const handleRestore = async () => {
    if (!selected || busy) return;
    setBusy(true);
    const restored = await restoreBackup(selected.id);
    setBusy(false);
    if (restored) onRestored();
  };

  return (
    <div className="fixed inset-0 z-[88] flex items-center justify-center bg-black/75 p-4" onClick={onClose}>
      <div className="flex max-h-[84dvh] w-full max-w-md flex-col rounded-xl border border-line bg-panel p-4 shadow-lg" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between">
          <p className="text-base font-semibold text-brass">{selected ? "Restore this backup?" : "Restore backup"}</p>
          <button type="button" className="rounded-full bg-raised px-3 py-1 text-xs font-semibold" onClick={onClose}>Close</button>
        </div>

        {selected ? (
          <div>
            <p className="mb-2 text-xs text-mute">
              Your current game will be backed up first before restoring {selected.label}:
            </p>
            <SaveSummaryCard summary={selected.summary} />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-full bg-raised py-2.5 text-sm font-semibold"
                onClick={() => setSelected(null)}
                disabled={busy}
              >
                Cancel
              </button>
              <button
                type="button"
                className="flex-1 rounded-full bg-brass py-2.5 text-sm font-semibold text-ink disabled:opacity-50"
                onClick={() => void handleRestore()}
                disabled={busy}
              >
                {busy ? "Restoring..." : "Restore"}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
            {backups === null && <p className="py-4 text-center text-xs text-mute">Loading backups...</p>}
            {backups && backups.length === 0 && (
              <p className="py-4 text-center text-xs text-mute">
                No backups saved yet. Automatic backups are created every 5 minutes and once a day.
              </p>
            )}
            {backups && backups.map((b) => (
              <button
                key={b.id}
                type="button"
                className="w-full rounded-sm border border-line bg-raised p-2.5 text-left hover:border-brass/60"
                onClick={() => setSelected(b)}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-brass">{b.label}</span>
                  <span className="text-[11px] tabular-nums text-mute">{formatSaveDateTime(b.savedAt)}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-paper/85">
                  <span>{compact(b.summary.credits)} cr</span>
                  <span>{b.summary.bots} bots</span>
                  <span>R{b.summary.rebirth}{b.summary.archive > 0 ? ` · SR${b.summary.archive}` : ""}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
