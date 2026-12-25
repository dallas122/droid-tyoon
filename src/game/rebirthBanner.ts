/**
 * Rebirth banner state machine.
 *
 * The shop conveyor rewrites `rebirthPing` (label + timestamp) whenever a droid
 * matching the rebirth requirement is added. The old banner effect cleared its
 * hide timer whenever the ping string changed, so repeated rewrites kept the
 * banner on screen. This machine treats each ping once, never restarts or
 * extends the hide timer while the banner is visible, and suppresses repeats of
 * the same droid for a short cooldown after it was shown.
 */
export const REBIRTH_BANNER_MS = 6000;
export const REBIRTH_BANNER_COOLDOWN_MS = 30000;

export type RebirthBannerState = {
  visible: boolean;
  shownAt: number;
  seenPing: string | null;
  labelAt: Record<string, number>;
  label: string | null;
};

export function createRebirthBanner(): RebirthBannerState {
  return { visible: false, shownAt: 0, seenPing: null, labelAt: {}, label: null };
}

export function rebirthBannerPing(state: RebirthBannerState, ping: string | null | undefined, now: number): { state: RebirthBannerState; action: "none" | "show" | "update" } {
  if (!ping || ping === state.seenPing) return { state, action: "none" };
  const next: RebirthBannerState = { ...state, labelAt: { ...state.labelAt }, seenPing: ping };
  const label = (ping.split("|")[0] ?? "").trim();
  if (next.visible && now - next.shownAt < REBIRTH_BANNER_MS) {
    next.label = label;
    next.labelAt[label] = now;
    return { state: next, action: "update" };
  }
  // Timer elapsed but the hide callback has not run yet: treat as hidden.
  next.visible = false;
  const last = next.labelAt[label] ?? 0;
  if (last && now - last < REBIRTH_BANNER_COOLDOWN_MS) return { state: next, action: "none" };
  next.visible = true;
  next.shownAt = now;
  next.label = label;
  next.labelAt[label] = now;
  return { state: next, action: "show" };
}

export function rebirthBannerTick(state: RebirthBannerState, now: number): RebirthBannerState {
  if (state.visible && now - state.shownAt >= REBIRTH_BANNER_MS) return { ...state, visible: false };
  return state;
}

export function rebirthBannerDismiss(state: RebirthBannerState): RebirthBannerState {
  return { ...state, visible: false };
}
