import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { registerPlugin } from "@capacitor/core";
import { GameApp } from "@/components/game/GameApp";
import {
  bootGame,
  decodeSaveInput,
  getGame,
  getRecoveryState,
  getSaveStatus,
  recoverFromImport,
  recoverStartNew,
  restoreBackup,
  startLoop,
  summarizeSave,
  type BackupEntry,
  type RecoveryState,
} from "@/game/store";
import { downloadUpdate, peekUpdate, type UpdateOffer } from "@/game/updates";
import type { GameState } from "@/game/types";
import "./styles.css";

const AppState = registerPlugin<{
  addListener: (event: string, cb: (state: { isActive: boolean }) => void) => Promise<{ remove: () => void }>;
}>("App");

function formatRecoveryTime(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return "Unknown time";
  try {
    return new Date(ts).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return "Unknown time";
  }
}

function RecoveryScreen({
  recovery,
  onResolved,
}: {
  recovery: RecoveryState;
  onResolved: () => void;
}) {
  const [mode, setMode] = useState<"menu" | "backups" | "import" | "confirm-new">("menu");
  const [selectedBackup, setSelectedBackup] = useState<BackupEntry | null>(null);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{ raw: string; state: GameState } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleRestore = async () => {
    if (!selectedBackup || busy) return;
    setBusy(true);
    const restored = await restoreBackup(selectedBackup.id);
    setBusy(false);
    if (restored) onResolved();
  };

  const handleFile = (file?: File) => {
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      const hydrated = decodeSaveInput(raw);
      if (!hydrated) {
        setImportError("This file isn't a Droid Tycoon save.");
        return;
      }
      setPendingImport({ raw, state: hydrated });
    };
    reader.onerror = () => setImportError("Could not read that file.");
    reader.readAsText(file);
  };

  const handleCheckCode = () => {
    setImportError(null);
    const hydrated = decodeSaveInput(importText);
    if (!hydrated) {
      setImportError("This file isn't a Droid Tycoon save.");
      return;
    }
    setPendingImport({ raw: importText, state: hydrated });
  };

  const handleConfirmImport = async () => {
    if (!pendingImport || busy) return;
    setBusy(true);
    const restored = await recoverFromImport(pendingImport.raw);
    setBusy(false);
    if (restored) onResolved();
  };

  const handleDownloadRaw = () => {
    const raw = recovery.rawCandidates[0] ?? "";
    const blob = new Blob([raw], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "droid-tycoon-unreadable-save.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 overflow-y-auto bg-ink px-4 py-6 text-paper">
      <div className="mx-auto flex w-full max-w-sm flex-col gap-4">
        <div className="flex flex-col items-center gap-2 text-center">
          <img src="/icon-only.png" alt="" className="h-16 w-16 rounded-2xl object-cover" />
          <h1 className="font-display text-2xl text-brass">Save Recovery</h1>
          <p className="text-xs text-mute">{recovery.reason}</p>
        </div>

        <div className="rounded-xl border border-rust/50 bg-panel p-4 text-sm">
          {mode === "menu" && (
            <div className="flex flex-col gap-2.5">
              <p className="text-xs text-paper/90">
                Choose how to recover your workshop. Autosave is paused until you pick an option.
              </p>
              <button
                type="button"
                className="w-full rounded-sm bg-brass px-4 py-3 text-sm font-semibold text-ink disabled:opacity-40"
                disabled={recovery.backups.length === 0}
                onClick={() => setMode("backups")}
              >
                {recovery.backups.length > 0
                  ? `Restore backup (${recovery.backups.length} available)`
                  : "Restore backup (none found)"}
              </button>
              <button
                type="button"
                className="w-full rounded-sm bg-raised px-4 py-3 text-sm font-semibold text-paper"
                onClick={() => setMode("import")}
              >
                Import save
              </button>
              {recovery.rawCandidates.length > 0 && (
                <button
                  type="button"
                  className="w-full rounded-sm border border-line bg-ink px-4 py-2 text-xs font-medium text-mute"
                  onClick={handleDownloadRaw}
                >
                  Download raw save data
                </button>
              )}
              <button
                type="button"
                className="w-full rounded-sm bg-rust px-4 py-3 text-sm font-semibold text-paper"
                onClick={() => setMode("confirm-new")}
              >
                Start new game
              </button>
            </div>
          )}

          {mode === "backups" && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-brass">
                  {selectedBackup ? "Confirm restore" : "Available backups"}
                </p>
                <button
                  type="button"
                  className="rounded-full bg-raised px-2.5 py-1 text-xs"
                  onClick={() => {
                    if (selectedBackup) setSelectedBackup(null);
                    else setMode("menu");
                  }}
                >
                  Back
                </button>
              </div>
              {selectedBackup ? (
                <div className="flex flex-col gap-3">
                  <div className="rounded-sm border border-line bg-raised p-3 text-xs">
                    <p className="font-semibold text-brass">{selectedBackup.label}</p>
                    <p className="mt-1 text-mute">Saved {formatRecoveryTime(selectedBackup.savedAt)}</p>
                    <p className="mt-1 text-paper">
                      {Math.floor(selectedBackup.summary.credits).toLocaleString()} credits · {selectedBackup.summary.droids} droids · R{selectedBackup.summary.rebirth}
                      {selectedBackup.summary.archive > 0 ? ` · SR${selectedBackup.summary.archive}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="flex-1 rounded-full bg-raised py-2.5 text-xs font-semibold"
                      onClick={() => setSelectedBackup(null)}
                      disabled={busy}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="flex-1 rounded-full bg-brass py-2.5 text-xs font-semibold text-ink disabled:opacity-50"
                      onClick={() => void handleRestore()}
                      disabled={busy}
                    >
                      {busy ? "Restoring..." : "Restore"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
                  {recovery.backups.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className="w-full rounded-sm border border-line bg-raised p-2.5 text-left"
                      onClick={() => setSelectedBackup(b)}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-brass">{b.label}</span>
                        <span className="text-[11px] text-mute">{formatRecoveryTime(b.savedAt)}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-paper/85">
                        {Math.floor(b.summary.credits).toLocaleString()} cr · {b.summary.droids} droids · R{b.summary.rebirth}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {mode === "import" && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-brass">
                  {pendingImport ? "Confirm import" : "Import save"}
                </p>
                <button
                  type="button"
                  className="rounded-full bg-raised px-2.5 py-1 text-xs"
                  onClick={() => {
                    if (pendingImport) setPendingImport(null);
                    else setMode("menu");
                  }}
                >
                  Back
                </button>
              </div>
              {pendingImport ? (
                (() => {
                  const s = summarizeSave(pendingImport.state);
                  return (
                    <div className="flex flex-col gap-3">
                      <div className="rounded-sm border border-line bg-raised p-3 text-xs">
                        <p className="text-paper">
                          {Math.floor(s.credits).toLocaleString()} credits · {s.droids} droids · R{s.rebirth}
                          {s.archive > 0 ? ` · SR${s.archive}` : ""}
                        </p>
                        <p className="mt-1 text-mute">Saved {formatRecoveryTime(s.lastWall)}</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="flex-1 rounded-full bg-raised py-2.5 text-xs font-semibold"
                          onClick={() => setPendingImport(null)}
                          disabled={busy}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="flex-1 rounded-full bg-brass py-2.5 text-xs font-semibold text-ink disabled:opacity-50"
                          onClick={() => void handleConfirmImport()}
                          disabled={busy}
                        >
                          {busy ? "Importing..." : "Replace"}
                        </button>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <>
                  <label className="block w-full cursor-pointer rounded-sm bg-raised px-3 py-2.5 text-center text-xs font-semibold">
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
                  <textarea
                    value={importText}
                    onChange={(e) => {
                      setImportText(e.target.value);
                      if (importError) setImportError(null);
                    }}
                    rows={4}
                    placeholder="Paste DT1:... save code or JSON"
                    className="w-full resize-none rounded-sm border border-line bg-ink p-2 font-mono text-[11px] text-paper"
                  />
                  {importError && <p className="text-xs font-medium text-rust">{importError}</p>}
                  <button
                    type="button"
                    disabled={!importText.trim()}
                    className="w-full rounded-sm bg-brass px-3 py-2.5 text-xs font-semibold text-ink disabled:opacity-40"
                    onClick={handleCheckCode}
                  >
                    Load save code
                  </button>
                </>
              )}
            </div>
          )}

          {mode === "confirm-new" && (
            <div className="flex flex-col gap-3">
              <p className="text-sm font-semibold text-rust">Start a brand-new game?</p>
              <p className="text-xs text-mute">
                This will overwrite the unreadable save data and start fresh from the beginning.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="flex-1 rounded-full bg-raised py-2.5 text-xs font-semibold"
                  onClick={() => setMode("menu")}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="flex-1 rounded-full bg-rust py-2.5 text-xs font-semibold text-paper"
                  onClick={() => {
                    recoverStartNew();
                    onResolved();
                  }}
                >
                  Start new game
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Gate() {
  const [saveLine, setSaveLine] = useState("Checking save...");
  const [updateLine, setUpdateLine] = useState("Waiting for save...");
  const [ready, setReady] = useState(false);
  const [enter, setEnter] = useState(false);
  const [offer, setOffer] = useState<UpdateOffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [recovery, setRecovery] = useState<RecoveryState | null>(null);
  const busyRef = useRef(false);
  const stopLoopRef = useRef<() => void>(() => {});

  useEffect(() => {
    let live = true;
    let checking = false;
    const refresh = async () => {
      if (!live || checking || busyRef.current) return;
      checking = true;
      setUpdateLine("Checking updates...");
      const update = await peekUpdate();
      checking = false;
      if (!live) return;
      setUpdateLine(update.line);
      setOffer(update.offer);
    };
    (async () => {
      try {
        await bootGame();
        if (!live) return;
        const rec = getRecoveryState();
        if (rec?.active) {
          setRecovery(rec);
          setSaveLine("Save could not be read");
          return;
        }
        const game = getGame();
        const status = getSaveStatus();
        setSaveLine(
          game && (game.droids.length > 0 || game.credits > 120 || game.rebirth > 0)
            ? `Save loaded · ${Math.floor(game.credits)} credits · ${game.droids.length} droids`
            : status === "saved"
              ? "New save ready"
              : `Save: ${status}`,
        );
        await refresh();
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setUpdateLine(message.slice(0, 140) || "update check failed");
      }
      if (!live) return;
      stopLoopRef.current = startLoop();
      setReady(true);
    })();
    const onShow = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    let removeApp: (() => void) | undefined;
    AppState.addListener("appStateChange", (state) => {
      if (state.isActive) void refresh();
    }).then((handle) => {
      removeApp = () => handle.remove();
    }).catch(() => {
      /* ignore non-native AppState listener */
    });
    return () => {
      live = false;
      stopLoopRef.current();
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
      removeApp?.();
    };
  }, []);

  const download = async () => {
    if (!offer || busy) return;
    setBusy(true);
    busyRef.current = true;
    setUpdateLine(`Downloading ${offer.version}...`);
    try {
      const line = await downloadUpdate(offer);
      setUpdateLine(line);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setUpdateLine(message.slice(0, 140) || "download failed");
      setBusy(false);
      busyRef.current = false;
    }
  };

  if (recovery) {
    return (
      <RecoveryScreen
        recovery={recovery}
        onResolved={() => {
          setRecovery(null);
          stopLoopRef.current = startLoop();
          setReady(true);
          setEnter(true);
        }}
      />
    );
  }

  if (enter) return <GameApp />;

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-6 bg-ink px-6 text-center text-paper">
      <img src="/icon-only.png" alt="" className="h-24 w-24 rounded-2xl object-cover" />
      <h1 className="font-display text-3xl">Droid Tycoon</h1>
      <div className="w-full max-w-sm rounded-xl border border-line bg-panel p-4 text-sm">
        <p className="text-brass">{saveLine}</p>
        <p className="mt-2 text-mute">{updateLine}</p>
      </div>
      {offer && (
        <button
          type="button"
          disabled={busy}
          onClick={download}
          className="rounded-full bg-steel px-8 py-4 text-lg font-bold text-ink disabled:opacity-40"
        >
          {busy ? "Downloading..." : `Download update ${offer.version}`}
        </button>
      )}
      <button
        type="button"
        disabled={!ready || busy}
        onClick={() => setEnter(true)}
        className="rounded-full bg-brass px-8 py-4 text-lg font-bold text-ink disabled:opacity-40"
      >
        {ready ? "Continue" : "Checking..."}
      </button>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Gate />);
