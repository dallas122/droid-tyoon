import { Capacitor, registerPlugin } from "@capacitor/core";
import { UPDATE } from "./update-config";

const VERSION_KEY = "droid-bundle-version";

const CapacitorUpdater = registerPlugin<{
  notifyAppReady: () => Promise<void>;
  download: (opts: { url: string; version: string }) => Promise<{ id: string }>;
  next: (opts: { id: string }) => Promise<void>;
  reload: () => Promise<void>;
}>("CapacitorUpdater");

const Preferences = registerPlugin<{
  get: (opts: { key: string }) => Promise<{ value: string | null }>;
  set: (opts: { key: string; value: string }) => Promise<void>;
}>("Preferences");

const Filesystem = registerPlugin<{
  writeFile: (o: { path: string; data: string; directory: string; recursive?: boolean }) => Promise<void>;
  getUri: (o: { path: string; directory: string }) => Promise<{ uri: string }>;
}>("Filesystem");

function bundledVersion() {
  return "1.0.0";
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
    return got.value || bundledVersion();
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

async function phoneFile(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`file ${res.status}`);
  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  const path = "update-dist.zip";
  await Filesystem.writeFile({ path, data: btoa(binary), directory: "CACHE", recursive: true });
  const uri = await Filesystem.getUri({ path, directory: "CACHE" });
  return uri.uri;
}

export async function checkGithubUpdate(): Promise<string> {
  const set = (text: string) => {
    const el = document.getElementById("update-status");
    if (el) el.textContent = text;
    console.log("[update]", text);
    return text;
  };
  if (UPDATE.owner === "YOUR_GITHUB_NAME") return set("no github name");
  const info = phonePlatform();
  if (info.startsWith("web") || info === "no phone shell") {
    return set(`${info} — this is not the installed app`);
  }
  try {
    await CapacitorUpdater.notifyAppReady();
    set("checking github");
    const res = await fetch(`https://api.github.com/repos/${UPDATE.owner}/${UPDATE.repo}/releases/latest`);
    if (!res.ok) return set(`github ${res.status}`);
    const release = await res.json() as { tag_name?: string; assets?: { name: string; browser_download_url: string }[] };
    const tag = release.tag_name || "";
    const installed = await currentVersion();
    if (!tag) return set("no release");
    if (!newer(tag, installed)) return set(`up to date ${installed}`);
    const asset = release.assets?.find((a) => a.name === "dist.zip");
    if (!asset) return set("no dist.zip");
    const version = tag.replace(/^v/, "");
    const start = asset.browser_download_url || `https://github.com/${UPDATE.owner}/${UPDATE.repo}/releases/download/${tag}/dist.zip`;
    set(`saving ${version}`);
    const local = await phoneFile(start);
    set(`loading ${version}`);
    let bundle: { id: string };
    try {
      bundle = await CapacitorUpdater.download({ url: local, version });
    } catch (localErr) {
      const followed = await fetch(start);
      const direct = followed.url || start;
      set(`retry ${version}`);
      try {
        bundle = await CapacitorUpdater.download({ url: direct, version });
      } catch (directErr) {
        const a = localErr instanceof Error ? localErr.message : String(localErr);
        const b = directErr instanceof Error ? directErr.message : String(directErr);
        return set(`${a} | ${b}`.slice(0, 140));
      }
    }
    await CapacitorUpdater.next({ id: bundle.id });
    await Preferences.set({ key: VERSION_KEY, value: version });
    set(`reloading ${version}`);
    await CapacitorUpdater.reload();
    return `reloading ${tag}`;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log("[update] skipped", err);
    return set(message.slice(0, 140) || "update failed");
  }
}
