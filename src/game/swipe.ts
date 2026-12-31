/**
 * v1.5.4 swipe-to-switch-sub-tab gesture.
 * A swipe counts only if it starts in the middle 40% of the viewport width,
 * ends within 10% of the left or right edge, and is clearly horizontal.
 * It only switches sub-tabs on pages that have them; it never changes main tabs.
 */
export const SWIPE_MIDDLE_MIN = 0.3;
export const SWIPE_MIDDLE_MAX = 0.7;
export const SWIPE_EDGE_FRACTION = 0.1;
/** Horizontal travel must be at least this multiple of vertical travel. */
export const SWIPE_HORIZONTAL_RATIO = 1.5;

export type SwipeInput = {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  width: number;
  /** Number of sub-tabs on the current page (0 or 1 = no swipe switching). */
  subTabCount: number;
  modalOpen: boolean;
};

/** Returns -1 (previous sub-tab), +1 (next sub-tab) or 0 (no switch). */
export function swipeSubTabDirection(g: SwipeInput): -1 | 0 | 1 {
  const w = g.width;
  if (!(w > 0) || g.modalOpen || g.subTabCount < 2) return 0;
  if (![g.startX, g.startY, g.endX, g.endY].every((v) => Number.isFinite(v))) return 0;
  if (g.startX < w * SWIPE_MIDDLE_MIN || g.startX > w * SWIPE_MIDDLE_MAX) return 0;
  const dx = g.endX - g.startX;
  const dy = g.endY - g.startY;
  if (Math.abs(dx) <= Math.abs(dy) * SWIPE_HORIZONTAL_RATIO) return 0;
  if (dx < 0 && g.endX <= w * SWIPE_EDGE_FRACTION) return 1;
  if (dx > 0 && g.endX >= w * (1 - SWIPE_EDGE_FRACTION)) return -1;
  return 0;
}

/** Apply a direction to a sub-tab index, clamped (no wrap). */
export function nextSubTabIndex(index: number, count: number, dir: -1 | 0 | 1): number {
  if (dir === 0) return index;
  return Math.max(0, Math.min(count - 1, index + dir));
}
