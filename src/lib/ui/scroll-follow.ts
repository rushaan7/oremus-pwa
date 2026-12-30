export interface LineRect {
  top: number;
  bottom: number;
  height: number;
}

/** Clearance below the sticky mobile header for floating reader controls. */
export const JUMP_TOP_SAFE_PX = 120;
/** Clearance above the bottom nav / audio dock / Jump pill. */
export const JUMP_BOTTOM_SAFE_PX = 190;
/** Keeps the Jump pill from bouncing on the threshold during momentum scroll. */
export const JUMP_HYSTERESIS_PX = 16;
/** Comfortable breathing room inside the safe reading band. */
export const AUTO_SCROLL_EDGE_PX = 16;

export type FollowPauseEvent = "manual" | "jump" | "play-start";

/**
 * Auto-scroll pauses when the reader scrolls by hand and resumes only when
 * they tap Jump to current or start/restart playback.
 */
export function nextFollowPaused(
  paused: boolean,
  event: FollowPauseEvent,
): boolean {
  if (event === "manual") return true;
  if (event === "jump" || event === "play-start") return false;
  return paused;
}

/**
 * Hysteresis around the visibility band so momentum scrolling cannot bounce
 * the Jump to current pill in and out.
 */
export function shouldShowJump(
  visible: boolean,
  rect: LineRect,
  viewportHeight: number,
): boolean {
  const topSafe = JUMP_TOP_SAFE_PX;
  const bottomSafe = viewportHeight - JUMP_BOTTOM_SAFE_PX;
  const outside = rect.bottom < topSafe || rect.top > bottomSafe;
  if (!visible) return outside;
  const clearlyInside =
    rect.top >= topSafe + JUMP_HYSTERESIS_PX &&
    rect.bottom <= bottomSafe - JUMP_HYSTERESIS_PX;
  return !clearlyInside;
}

/**
 * Scroll target that centers an active spoken line inside the safe reading
 * band. Returns null when the line is already comfortably visible unless
 * `force` is set (Jump to current).
 */
export function computeScrollTarget(input: {
  rect: LineRect;
  viewportHeight: number;
  currentScrollTop: number;
  topInset: number;
  bottomInset: number;
  force?: boolean;
}): number | null {
  const {
    rect,
    viewportHeight,
    currentScrollTop,
    topInset,
    bottomInset,
    force = false,
  } = input;
  const safeTop = topInset;
  const safeBottom = viewportHeight - bottomInset;
  const insideComfort =
    rect.top >= safeTop + AUTO_SCROLL_EDGE_PX &&
    rect.bottom <= safeBottom - AUTO_SCROLL_EDGE_PX;
  if (!force && insideComfort) return null;
  const band = Math.max(1, safeBottom - safeTop);
  const visibleHeight = Math.min(Math.max(1, rect.height), band);
  const desiredTop = safeTop + (band - visibleHeight) / 2;
  return Math.max(0, currentScrollTop + rect.top - desiredTop);
}
