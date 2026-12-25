import { Capacitor, registerPlugin } from "@capacitor/core";
import { getGame } from "./store";
import { buildTickSpeed } from "./sim";
import type { GameState } from "./types";

const IDS = { build: 100, mission: 200, daily: 300, offline: 400 };

const LocalNotifications = registerPlugin<{
  checkPermissions: () => Promise<{ display: string }>;
  requestPermissions: () => Promise<{ display: string }>;
  schedule: (o: { notifications: { id: number; title: string; body: string; schedule: { at: Date; allowWhileIdle: boolean } }[] }) => Promise<void>;
  getPending: () => Promise<{ notifications: { id: number }[] }>;
  cancel: (o: { notifications: { id: number }[] }) => Promise<void>;
}>("LocalNotifications");

function plugin() {
  try {
    if (!Capacitor.isNativePlatform()) return null;
    return LocalNotifications;
  } catch {
    return null;
  }
}

export async function enableNotifications() {
  const n = plugin();
  if (!n) return false;
  const perm = await n.checkPermissions();
  if (perm.display === "granted") return true;
  const asked = await n.requestPermissions();
  return asked.display === "granted";
}

function at(ms: number) {
  return new Date(Math.max(Date.now() + 1000, ms));
}

function appHidden() {
  return typeof document !== "undefined" ? document.hidden : true;
}

// Schedule and cancel calls are async. Running them one after another keeps a
// slow schedule from landing after a later cancel (which left alerts armed
// while the app was open) and keeps stale alerts from surviving a reschedule.
let chain: Promise<void> = Promise.resolve();
function enqueue(task: () => Promise<void>) {
  chain = chain.then(task, task).catch(() => {});
  return chain;
}

async function cancelAll(n: NonNullable<ReturnType<typeof plugin>>) {
  const pending = await n.getPending();
  if (pending.notifications.length) {
    await n.cancel({ notifications: pending.notifications.map((x) => ({ id: x.id })) });
  }
}

type Note = { id: number; title: string; body: string; schedule: { at: Date; allowWhileIdle: boolean } };

/** Build the alerts for the current state. Exported for verification. */
export function buildAlerts(game: GameState, now = Date.now()): Note[] {
  const notes: Note[] = [];
  const buildSpeed = buildTickSpeed(game);

  game.builds.forEach((b, i) => {
    if (b.left > 0 && Number.isFinite(b.left)) {
      notes.push({
        id: IDS.build + i,
        title: "Build finished",
        body: b.name + " is ready to collect.",
        schedule: { at: at(now + (b.left / buildSpeed) * 1000), allowWhileIdle: false },
      });
    }
  });
  game.fusionBuilds.forEach((b, i) => {
    if (b.left > 0 && Number.isFinite(b.left)) {
      notes.push({
        id: IDS.build + 50 + i,
        title: "Fusion finished",
        body: b.name + " is ready to collect.",
        schedule: { at: at(now + b.left * 1000), allowWhileIdle: false },
      });
    }
  });
  // Missions: only ones still running, each with its own id, at its real end time.
  // Queued missions have not started, so their finish time is not known yet and
  // they are not announced.
  const missions = (game.minigames ?? []).filter((m) => Number.isFinite(m.left) && m.left > 0);
  missions.forEach((m, i) => {
    notes.push({
      id: IDS.mission + i,
      title: "Mission complete",
      body: m.title + " is done.",
      schedule: { at: at(now + m.left * 1000), allowWhileIdle: false },
    });
  });

  const nextAt = game.daily?.nextAt ?? 0;
  if (nextAt > now + 60 * 1000) {
    notes.push({
      id: IDS.daily,
      title: "Daily reward ready",
      body: "Your daily login reward is waiting.",
      schedule: { at: new Date(nextAt), allowWhileIdle: false },
    });
  }

  const capMs = (game.offlineCap ?? 6 * 3600) * 1000;
  const fullAt = now + capMs;
  notes.push({
    id: IDS.offline,
    title: "Offline earnings are full",
    body: "Open Droid Tycoon to collect before the timer resets.",
    schedule: { at: at(fullAt), allowWhileIdle: false },
  });

  return notes;
}

export async function scheduleAlerts(game: GameState = getGame()) {
  const n = plugin();
  if (!n) return;
  return enqueue(async () => {
    // Only arm alerts while the app is actually in the background.
    if (!appHidden()) {
      await cancelAll(n);
      return;
    }
    // Drop every earlier alert first so finished, cancelled, or shifted
    // builds/missions cannot fire from an old schedule.
    await cancelAll(n);
    const notes = buildAlerts(getGame() ?? game);
    if (notes.length) await n.schedule({ notifications: notes });
    if (!appHidden()) await cancelAll(n);
  });
}

export async function clearAlerts() {
  const n = plugin();
  if (!n) return;
  return enqueue(async () => {
    await cancelAll(n);
  });
}
