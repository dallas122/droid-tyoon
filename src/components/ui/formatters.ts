import { variantBoostName } from "@/game/sim";
import { getGame } from "@/game/store";
import type { CosmeticRarity, CosmeticSlot, VariantBoostEvent } from "@/game/types";

export const VARIANT_COLORS: Record<number, string> = {
  1: "#6b7280",
  2: "#d6f3ff",
  3: "#e2a14a",
  4: "#60a5fa",
  5: "#67e8f9",
  6: "#e879f9",
  7: "#18181b",
  8: "#fde68a",
  9: "#f472b6",
  10: "#a5f3fc",
  11: "#f43f5e",
};

export const VARIANT_GLOW: Record<number, string> = {
  1: "0 0 10px #9ca3af",
  2: "0 0 14px #d6f3ff",
  3: "0 0 16px #e2a14a",
  4: "0 0 16px #60a5fa",
  5: "0 0 18px #67e8f9",
  6: "0 0 18px #e879f9",
  7: "0 0 18px #f5f5f5",
  8: "0 0 18px #fde68a, 0 0 26px rgba(255, 251, 235, 0.7)",
  9: "0 0 18px #f472b6, 0 0 26px rgba(192, 132, 252, 0.7)",
  10: "0 0 18px #a5f3fc, 0 0 28px rgba(244, 114, 182, 0.65)",
  11: "0 0 18px #f43f5e, 0 0 28px rgba(168, 85, 247, 0.78)",
};

export function prismCardClass(variant: number): string {
  if (variant === 8) return "prism-solar ";
  if (variant === 9) return "prism-nova ";
  if (variant === 10) return "prism-radiant ";
  if (variant === 11) return "corrupted-card ";
  return "";
}

export const RARITY_COLORS: Record<string, string> = {
  common: "#6b7280",
  uncommon: "#34d399",
  rare: "#60a5fa",
  epic: "#c084fc",
  legendary: "#fbbf24",
  iconic: "#fb923c",
};

const photoCache = new Map<string, string>();

export function botPhoto(name?: string, type?: string, rarity?: string) {
  const key = `${name ?? ""}|${type ?? ""}|${rarity ?? ""}`;
  const cached = photoCache.get(key);
  if (cached) return cached;
  const url = buildBotPhoto(name, type, rarity);
  photoCache.set(key, url);
  return url;
}

function buildBotPhoto(name?: string, type?: string, rarity?: string) {
  const seed = hashName(name || type || "bot");
  const bg = RARITY_COLORS[rarity ?? "common"] ?? "#6b7280";
  const metal = `hsl(${seed % 360} 18% ${28 + (seed % 18)}%)`;
  const accent = `hsl(${(seed * 7) % 360} 70% 62%)`;
  const eye = `hsl(${(seed * 13) % 360} 80% 70%)`;
  const kind = type === "navigator" ? 0 : type === "building" ? 1 : 2;
  const head = 18 + (seed % 10);
  const bodyW = 28 + (seed % 16);
  const antenna = seed % 3;
  const eyes = 1 + (seed % 3);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <rect width="80" height="80" rx="8" fill="${bg}"/>
    <rect x="6" y="6" width="68" height="68" rx="6" fill="${shade(bg, -28)}" opacity="0.35"/>
    ${kind === 0 ? astroBody(seed, metal, accent, eye, head) : kind === 1 ? workerBody(seed, metal, accent, eye, bodyW) : battleBody(seed, metal, accent, eye, head, bodyW, antenna, eyes)}
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function hashName(name: string) {
  let h = 2166136261;
  for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function shade(hex: string, amt: number) {
  const n = hex.replace("#", "");
  const num = parseInt(n.length === 3 ? n.split("").map((c) => c + c).join("") : n, 16);
  const c = (i: number) => Math.max(0, Math.min(255, ((num >> i) & 255) + amt));
  return `#${[16, 8, 0].map((i) => c(i).toString(16).padStart(2, "0")).join("")}`;
}

function battleBody(seed: number, metal: string, accent: string, eye: string, head: number, bodyW: number, antenna: number, eyes: number) {
  const arm = seed % 2 ? "gun" : "claw";
  return `
    <rect x="${40 - bodyW / 2}" y="34" width="${bodyW}" height="28" rx="5" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    <rect x="${42 - bodyW / 2}" y="40" width="${bodyW - 8}" height="8" rx="2" fill="${accent}"/>
    <circle cx="40" cy="${22}" r="${head / 2}" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    ${eyes === 1 ? `<rect x="33" y="18" width="14" height="6" rx="2" fill="${eye}"/>` : `<circle cx="35" cy="21" r="2.4" fill="${eye}"/><circle cx="45" cy="21" r="2.4" fill="${eye}"/>`}
    ${antenna ? `<rect x="39" y="6" width="2" height="8" fill="${accent}"/><circle cx="40" cy="6" r="2" fill="${eye}"/>` : ""}
    <rect x="${40 - bodyW / 2 - 6}" y="38" width="6" height="14" rx="2" fill="${metal}"/>
    <rect x="${40 + bodyW / 2}" y="38" width="6" height="14" rx="2" fill="${metal}"/>
    ${arm === "gun" ? `<rect x="${40 + bodyW / 2 + 4}" y="40" width="8" height="3" rx="1" fill="${accent}"/>` : `<circle cx="${40 - bodyW / 2 - 3}" cy="54" r="3" fill="${accent}"/>`}
    <rect x="${38 - bodyW / 4}" y="60" width="6" height="12" rx="2" fill="${metal}"/>
    <rect x="${36 + bodyW / 4}" y="60" width="6" height="12" rx="2" fill="${metal}"/>
  `;
}

function astroBody(seed: number, metal: string, accent: string, eye: string, _head: number) {
  const dome = 16 + (seed % 8);
  return `
    <ellipse cx="40" cy="58" rx="16" ry="8" fill="${shade(metal, -20)}"/>
    <circle cx="40" cy="42" r="16" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    <path d="M24 42 A16 16 0 0 1 56 42" fill="${accent}" opacity="0.85"/>
    <circle cx="40" cy="28" r="${dome / 2}" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    <circle cx="40" cy="28" r="4" fill="${eye}"/>
    <rect x="38" y="12" width="4" height="8" rx="1" fill="${accent}"/>
    <circle cx="40" cy="11" r="2.2" fill="${eye}"/>
    <rect x="22" y="40" width="8" height="5" rx="2" fill="${accent}"/>
    <rect x="50" y="40" width="8" height="5" rx="2" fill="${accent}"/>
    <circle cx="28" cy="62" r="5" fill="${metal}" stroke="#111"/>
    <circle cx="52" cy="62" r="5" fill="${metal}" stroke="#111"/>
  `;
}

function workerBody(seed: number, metal: string, accent: string, eye: string, bodyW: number) {
  const tool = seed % 3;
  return `
    <rect x="${38 - bodyW / 2}" y="32" width="${bodyW + 4}" height="30" rx="4" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    <rect x="${40 - bodyW / 2}" y="38" width="10" height="8" rx="1" fill="${accent}"/>
    <rect x="30" y="16" width="20" height="16" rx="3" fill="${metal}" stroke="#111" stroke-width="1.5"/>
    <rect x="34" y="21" width="12" height="5" rx="1" fill="${eye}"/>
    <rect x="18" y="36" width="8" height="6" rx="2" fill="${metal}"/>
    <rect x="54" y="36" width="8" height="6" rx="2" fill="${metal}"/>
    ${tool === 0 ? `<rect x="60" y="30" width="4" height="16" fill="${accent}"/>` : tool === 1 ? `<path d="M62 34 L70 42 L66 46 L58 38 Z" fill="${accent}"/>` : `<circle cx="64" cy="40" r="5" fill="none" stroke="${accent}" stroke-width="2"/>`}
    <rect x="30" y="60" width="7" height="12" rx="2" fill="${metal}"/>
    <rect x="43" y="60" width="7" height="12" rx="2" fill="${metal}"/>
  `;
}

export function compact(n: number) {
  const v = Math.floor(Math.abs(n));
  const sign = n < 0 ? "-" : "";
  const units = ["", "K", "M", "B", "T", "Qa", "Qi"];
  let x = v;
  let i = 0;
  while (x >= 1000 && i < units.length - 1) { x /= 1000; i += 1; }
  if (i === 0) return `${sign}${v}`;
  const text = x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2);
  return `${sign}${text.replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1")}${units[i]}`;
}

export function eventBonusText(event: { kind: string; multiplier: number }) {
  switch (event.kind) {
    case "credits": return `Event: credits ×${(event.multiplier || 1.8).toFixed(1)} income`;
    case "shop": return "Event: shop stocks more rare, epic & legendary bots";
    case "build": return `Event: builds ×${(event.multiplier || 1.6).toFixed(1)} speed`;
    case "shards": return "Event: +1 shard every 20 taps";
    case "chips": return "Event: +1 chip every 10 taps";
    default: return `Event active: ${event.kind}`;
  }
}

export function formatCountdownLong(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

export function variantBoostText(boost: VariantBoostEvent) {
  if (boost.target === "prism") {
    return "◆ Prism Surge: 5× Inactive Prism rate on belt & pulls";
  }
  return `★ ${variantBoostName(boost.target)} Surge: boosted ${variantBoostName(boost.target)} rate on belt`;
}

export function formatTime(sec: number) {
  const s = Math.max(0, Math.ceil(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

export function skipHiddenTab<P extends { active: boolean }>(prev: P, next: P) {
  if (prev.active || next.active) return false;
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)] as (keyof P)[]);
  for (const key of keys) {
    if (key === "game") continue;
    if (prev[key] !== next[key]) return false;
  }
  return true;
}

export const COSMETIC_RARITY_STYLE: Record<CosmeticRarity, string> = {
  starter: "bg-raised text-mute border-line/70",
  rare: "bg-sky-400/20 text-sky-300 border-sky-400/50",
  epic: "bg-violet/20 text-violet border-violet/50",
  legendary: "bg-brass/20 text-brass border-brass/60",
};

export const COSMETIC_SLOT_LABEL: Record<CosmeticSlot, string> = {
  theme: "Theme",
  belt: "Belt Skin",
  frame: "Card Frame",
  tap: "Tap Effect",
};

export function formatSaveClock(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return "Unknown";
  try {
    return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
  } catch {
    return "Unknown";
  }
}

export function formatSaveDateTime(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return "Unknown time";
  try {
    return new Date(ts).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return "Unknown time";
  }
}

export function downloadSaveFile() {
  const data = JSON.stringify(getGame(), null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tavren-forge-save.json";
  a.click();
  URL.revokeObjectURL(url);
}
