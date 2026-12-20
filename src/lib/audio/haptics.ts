export type HapticKind = "bead" | "transition" | "complete";

/**
 * Trigger subtle tactile feedback using the browser Vibration API when enabled.
 * Safe no-op on unsupported browsers (including desktop and iOS Safari).
 */
export function triggerRosaryHaptic(
  enabled: boolean,
  kind: HapticKind = "bead",
): void {
  if (!enabled) return;
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }

  try {
    if (kind === "bead") {
      navigator.vibrate(14);
    } else if (kind === "transition") {
      navigator.vibrate([18, 48, 24]);
    } else {
      navigator.vibrate([22, 55, 22, 55, 34]);
    }
  } catch {
    // Ignore vibration permission/environment rejections
  }
}

/** Whether the current browser exposes the Vibration API. */
export function isVibrationSupported(): boolean {
  return (
    typeof navigator !== "undefined" && typeof navigator.vibrate === "function"
  );
}
