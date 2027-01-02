import { Capacitor, registerPlugin } from "@capacitor/core";
import { UPDATE } from "./update-config";
import { LEGACY_STORAGE } from "./legacyMigration";

const VERSION_KEY = "tavren-forge-bundle-version";

const CapacitorUpdater = registerPlugin<{
  notifyAppReady: () => Promise<void>;
  download: (opts: { url: string; version: string; checksum?: string }) => Promise<{ id: string }>;
  next: (opts: { id: string }) => Promise<void>;
  reload: () => Promise<void>;
  reset: () => Promise<void>;
}>("CapacitorUpdater");

const Preferences = registerPlugin<{
  get: (opts: { key: string }) => Promise<{ value: string | null }>;
  set: (opts: { key: string; value: string }) => Promise<void>;
}>("Preferences");

export type UpdateOffer = { version: string; url: string; checksum: string };

function bundledVersion() {
  return "1.9.0";
}

function phonePlatform() {
  try {
    const platform = Capacitor.getPlatform();
    if (Capacitor.isNativePlatform() || platform === "android" || platform === "ios") return platform;
    return `web (${platform})`;
  } catch {
    return "no phone shell";
  }
}

async function currentVersion() {
  try {
    const got = await Preferences.get({ key: VERSION_KEY });
    if (got.value) return got.value;
    const legacy = await Preferences.get({ key: LEGACY_STORAGE.bundleVersionKey }).catch(() => ({ value: null }));
    if (legacy.value) {
      await Preferences.set({ key: VERSION_KEY, value: legacy.value }).catch(() => {});
      return legacy.value;
    }
    return bundledVersion();
  } catch {
    return bundledVersion();
  }
}

function newer(remote: string, local: string) {
  const a = remote.replace(/^v/, "").split(".").map(Number);
  const b = local.replace(/^v/, "").split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] || 0) > (b[i] || 0)) return true;
    if ((a[i] || 0) < (b[i] || 0)) return false;
  }
  return false;
}

export async function ensureBuiltin(): Promise<void> {
  return;
}

export async function peekUpdate(): Promise<{ line: string; offer: UpdateOffer | null; hideOnWeb?: boolean }> {
  const info = phonePlatform();
  if (info.startsWith("web") || info === "no phone shell") {
    return { line: "", offer: null, hideOnWeb: true };
  }
  try {
    await CapacitorUpdater.notifyAppReady().catch(() => {});
    const res = await fetch(`${UPDATE.pages}/version.json?t=${Date.now()}`);
    if (!res.ok) return { line: "Couldn't check for updates. You can keep playing offline.", offer: null };
    const infoFile = await res.json() as { version?: string; url?: string; checksum?: string };
    const version = (infoFile.version || "").replace(/^v/, "");
    const url = `${UPDATE.pages}/dist.zip`;
    const checksum = infoFile.checksum || "";
    if (!version || !checksum) return { line: "Couldn't check for updates. You can keep playing offline.", offer: null };
    const installed = await currentVersion();
    if (!newer(version, installed)) return { line: "Your game is up to date", offer: null };
    return { line: `Update ${version} is ready`, offer: { version, url, checksum } };
  } catch {
    return { line: "Couldn't check for updates. You can keep playing offline.", offer: null };
  }
}

export async function downloadUpdate(offer: UpdateOffer): Promise<string> {
  const bundle = await CapacitorUpdater.download({
    url: offer.url,
    version: offer.version,
    checksum: offer.checksum,
  });
  await CapacitorUpdater.next({ id: bundle.id });
  await Preferences.set({ key: VERSION_KEY, value: offer.version });
  await CapacitorUpdater.reload();
  return `reloading ${offer.version}`;
}
