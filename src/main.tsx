import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { GameApp } from "@/components/game/GameApp";
import { bootGame, getGame, getSaveStatus, startLoop } from "@/game/store";
import { checkGithubUpdate } from "@/game/updates";
import "./styles.css";

function Gate() {
  const [saveLine, setSaveLine] = useState("Checking save...");
  const [updateLine, setUpdateLine] = useState("Waiting for save...");
  const [ready, setReady] = useState(false);
  const [enter, setEnter] = useState(false);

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
      const update = await checkGithubUpdate();
      if (!live) return;
      setUpdateLine(update);
      stop = startLoop();
      setReady(true);
    })();
    return () => {
      live = false;
      stop();
    };
  }, []);

  if (enter) return <GameApp />;

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-6 bg-ink px-6 text-center text-paper">
      <img src="/icon-only.png" alt="" className="h-24 w-24 rounded-2xl object-cover" />
      <h1 className="font-display text-3xl">Droid Tycoon</h1>
      <div className="w-full max-w-sm rounded-xl border border-line bg-panel p-4 text-sm">
        <p className="text-brass">{saveLine}</p>
        <p className="mt-2 text-mute">{updateLine}</p>
      </div>
      <button
        type="button"
        disabled={!ready}
        onClick={() => setEnter(true)}
        className="rounded-full bg-brass px-8 py-4 text-lg font-bold text-ink disabled:opacity-40"
      >
        {ready ? "Continue" : "Checking..."}
      </button>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Gate />);
