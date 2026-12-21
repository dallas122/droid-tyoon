import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { GameApp } from "@/components/game/GameApp";
import { bootGame, getGame, getSaveStatus, startLoop } from "@/game/store";
import { downloadUpdate, peekUpdate, type UpdateOffer } from "@/game/updates";
import "./styles.css";

function Gate() {
  const [saveLine, setSaveLine] = useState("Checking save...");
  const [updateLine, setUpdateLine] = useState("Waiting for save...");
  const [ready, setReady] = useState(false);
  const [enter, setEnter] = useState(false);
  const [offer, setOffer] = useState<UpdateOffer | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let stop = () => {};
    let live = true;
    (async () => {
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
      setUpdateLine("Checking updates...");
      const update = await peekUpdate();
      if (!live) return;
      setUpdateLine(update.line);
      setOffer(update.offer);
      stop = startLoop();
      setReady(true);
    })();
    return () => {
      live = false;
      stop();
    };
  }, []);

  const download = async () => {
    if (!offer || busy) return;
    setBusy(true);
    setUpdateLine(`Downloading ${offer.version}...`);
    try {
      const line = await downloadUpdate(offer);
      setUpdateLine(line);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setUpdateLine(message.slice(0, 140) || "download failed");
      setBusy(false);
    }
  };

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
