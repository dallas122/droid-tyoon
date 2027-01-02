import type { GameState } from "../types";
import { LEGACY_SAVE_CODE_PREFIX } from "../legacyMigration";
import { SAVE_CODE_PREFIX } from "./types";
import { hydrateSave } from "./hydrate";

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/** Encode a GameState into a copyable TF1: base64 save code. */
export function encodeSaveCode(game: GameState): string {
  const json = JSON.stringify(game);
  const bytes = new TextEncoder().encode(json);
  return SAVE_CODE_PREFIX + bytesToBase64(bytes);
}

const INVISIBLE_CHARS = /[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;

const SAVE_CODE_HEADER = new RegExp(
  "^[^\\p{L}\\p{N}]*(?:" +
    [SAVE_CODE_PREFIX, LEGACY_SAVE_CODE_PREFIX].map((prefix) => prefix.slice(0, -1)).join("|") +
    ")\\s*[:：]",
  "iu",
);

/**
 * Decode either a prefixed base64 save code or raw JSON text and validate through hydrateSave.
 * Prefixed codes tolerate characters commonly added by copying and pasting.
 * Returns null for any invalid or non-save input.
 */
export function decodeSaveInput(input: string): GameState | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    let jsonText = trimmed.replace(INVISIBLE_CHARS, "").trim();
    if (jsonText.startsWith("{")) {
      // Preserve the exact contents of valid raw JSON, including its text fields.
      if (trimmed.startsWith("{")) return hydrateSave(JSON.parse(trimmed));
      return hydrateSave(JSON.parse(jsonText));
    }

    // Restore characters that may have been percent-encoded when copying a code.
    jsonText = jsonText.replace(/%(3A|2B|2F|3D)/gi, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    );
    const header = SAVE_CODE_HEADER.exec(jsonText);
    if (header) {
      let b64 = jsonText
        .slice(header[0].length)
        .replace(/\\(?:r\\n|[nrt])/g, "")
        .replace(/-/g, "+")
        .replace(/_/g, "/")
        .replace(/[^A-Za-z0-9+/]/g, "");
      if (!b64 || b64.length % 4 === 1) return null;
      if (b64.length % 4 !== 0) b64 += "=".repeat(4 - (b64.length % 4));
      const bytes = base64ToBytes(b64);
      jsonText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    }
    const parsed: unknown = JSON.parse(jsonText);
    return hydrateSave(parsed);
  } catch {
    return null;
  }
}
