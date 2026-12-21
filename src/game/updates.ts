import { UPDATE } from "./update-config";

const VERSION_KEY = "droid-bundle-version";

function bundledVersion() {
  return "1.0.0";
}

async function native() {
  try {
    const core = "@capacitor/core";
    const { Capacitor } = await import(/* @vite-ignore */ core);
    return Capacitor.isNativePlatform();
  } catch {
    return false;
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

export async function checkGithubUpdate() {
  if (UPDATE.owner === "YOUR_GITHUB_NAME") return;
  if (!(await native())) return;
  try {
    const res = await fetch(`https://api.github.com/repos/${UPDATE.owner}/${UPDATE.repo}/releases/latest`);
    if (!res.ok) return;
    const release = await res.json() as { tag_name?: string; assets?: { name: string; browser_download_url: string }[] };
    const tag = release.tag_name || "";
    const local = await currentVersion();
    if (!tag || !newer(tag, local)) return;
    const asset = release.assets?.find((a) => a.name === "dist.zip");
    if (!asset) return;
    const updater = "@capgo/capacitor-updater";
    const { CapacitorUpdater } = await import(/* @vite-ignore */ updater);
    const bundle = await CapacitorUpdater.download({ url: asset.browser_download_url, version: tag });
    await CapacitorUpdater.next({ id: bundle.id });
    const { Preferences } = await import(/* @vite-ignore */ "@capacitor/preferences");
    await Preferences.set({ key: VERSION_KEY, value: tag });
    await CapacitorUpdater.reload();
  } catch (err) {
    console.log("[update] skipped", err);
  }
}
