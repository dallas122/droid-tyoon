import { useEffect, useRef, useState, Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { registerPlugin } from "@capacitor/core";
import { GameApp } from "@/components/game/GameApp";
import { bootGame, commit, getGame, getSaveStatus, startLoop } from "@/game/store";
import { completeTutorial } from "@/game/sim";
import { downloadUpdate, ensureBuiltin, peekUpdate, type UpdateOffer } from "@/game/updates";
import "./styles.css";

const AppState = registerPlugin<{
  addListener: (event: string, cb: (state: { isActive: boolean }) => void) => Promise<{ remove: () => void }>;
}>("App");

class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  continue = () => {
    try {
      const game = getGame();
      if (game) commit(completeTutorial(game));
    } catch {}
    this.setState({ failed: false });
  };
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-ink px-6 text-center text-paper">
        <p className="text-lg font-semibold text-brass">The game hit a snag after reset</p>
        <p className="text-sm text-mute">You can continue without the tutorial.</p>
        <button type="button" className="rounded-full bg-brass px-8 py-4 text-lg font-bold text-ink" onClick={this.continue}>
          Continue
        </button>
      </div>
    );
  }
}

function Gate() {
  const [saveLine, setSaveLine] = useState("Checking save...");
  const [updateLine, setUpdateLine] = useState("Waiting for save...");
  const [ready, setReady] = useState(false);
  const [enter, setEnter] = useState(false);
  const [offer, setOffer] = useState<UpdateOffer | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    let stop = () => {};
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
      stop = startLoop();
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
    }).catch(() => {});
    return () => {
      live = false;
      stop();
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

  if (enter) return <Guard><GameApp /></Guard>;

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