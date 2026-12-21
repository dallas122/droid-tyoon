import { UPDATE } from "./update-config";

const VERSION_KEY = "droid-bundle-version";

function bundledVersion() {
  return "1.0.0";
}

async function phoneInfo() {
  const bridge = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor;
  const platform = bridge?.getPlatform?.() || "";
  if (bridge?.isNativePlatform?.() || platform === "android" || platform === "ios") return platform || "phone";
  try {
    const core = "@capacitor/core";
    const { Capacitor } = await import(/* @vite-ignore */ core);
    const got = Capacitor.getPlatform();
    if (Capacitor.isNativePlatform() || got === "android" || got === "ios") return got;
    return `web (${got})`;
  } catch (err) {
    return bridge ? `bridge ${platform || "unknown"}` : "no phone shell";
  }
}

async function currentVersion() {
  try {
    const { Preferences } = await import(/* @vite-ignore */ "@capacitor/preferences");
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

export async function checkGithubUpdate(): Promise<string> {
  const set = (text: string) => {
    const el = document.getElementById("update-status");
    if (el) el.textContent = text;
    console.log("[update]", text);
    return text;
  };
  if (UPDATE.owner === "YOUR_GITHUB_NAME") return set("no github name");
  const info = await phoneInfo();
  if (info === "web (web)" || info === "no phone shell" || info.startsWith("web")) {
    return set(`${info} — this is not the installed app`);
  }
  try {
    const updater = "@capgo/capacitor-updater";
    const { CapacitorUpdater } = await import(/* @vite-ignore */ updater);
    await CapacitorUpdater.notifyAppReady();
    set("checking github");
    const res = await fetch(`https://api.github.com/repos/${UPDATE.owner}/${UPDATE.repo}/releases/latest`);
    if (!res.ok) return set(`github ${res.status}`);
    const release = await res.json() as { tag_name?: string; assets?: { name: string; browser_download_url: string }[] };
    const tag = release.tag_name || "";
    const local = await currentVersion();
    if (!tag) return set("no release");
    if (!newer(tag, local)) return set(`up to date ${local}`);
    const asset = release.assets?.find((a) => a.name === "dist.zip");
    if (!asset) return set("no dist.zip");
    const url = asset.browser_download_url || `https://github.com/${UPDATE.owner}/${UPDATE.repo}/releases/download/${tag}/dist.zip`;
    set(`downloading ${tag}`);
    const bundle = await CapacitorUpdater.download({ url, version: tag });
    await CapacitorUpdater.next({ id: bundle.id });
    const { Preferences } = await import(/* @vite-ignore */ "@capacitor/preferences");
    await Preferences.set({ key: VERSION_KEY, value: tag });
    set(`reloading ${tag}`);
    await CapacitorUpdater.reload();
    return `reloading ${tag}`;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log("[update] skipped", err);
    return set(message.slice(0, 80) || "update failed");
  }
}
