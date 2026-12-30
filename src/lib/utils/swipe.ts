export type HorizontalSwipeDirection = "left" | "right" | null;

export const SWIPE_MIN_DISTANCE = 50;
export const SWIPE_AXIS_RATIO = 1.5;

const INTERACTIVE_SELECTOR = [
  "button",
  "a[href]",
  "input",
  "textarea",
  "select",
  "label",
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="radio"]',
  '[role="switch"]',
  '[role="slider"]',
  '[role="tab"]',
  '[role="menuitem"]',
  "[data-swipe-ignore]",
  '[data-testid="listen-bar"]',
].join(",");

/**
 * Classify a horizontal gesture. Left swipe advances (next), right swipe
 * rewinds (previous), matching Pocket Mode's swipe convention. Vertical
 * gestures stay free for scrolling: |dx| must exceed |dy| * 1.5.
 */
export function classifyHorizontalSwipe(
  dx: number,
  dy: number,
  options: { minDistance?: number; axisRatio?: number } = {},
): HorizontalSwipeDirection {
  const minDistance = options.minDistance ?? SWIPE_MIN_DISTANCE;
  const axisRatio = options.axisRatio ?? SWIPE_AXIS_RATIO;
  if (Math.abs(dx) <= minDistance) return null;
  if (Math.abs(dx) <= Math.abs(dy) * axisRatio) return null;
  return dx < 0 ? "left" : "right";
}

export function isInteractiveSwipeTarget(target: Element | null): boolean {
  if (!target || typeof target.closest !== "function") return false;
  return Boolean(target.closest(INTERACTIVE_SELECTOR));
}

export function hasActiveTextSelection(): boolean {
  if (typeof window === "undefined" || typeof window.getSelection !== "function") {
    return false;
  }
  const selection = window.getSelection();
  return Boolean(
    selection && !selection.isCollapsed && selection.toString().trim().length > 0,
  );
}
