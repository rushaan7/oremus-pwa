export type HapticKind = "bead" | "transition" | "complete";

/**
 * Tactile feedback. Call synchronously inside the tap gesture handler
 * (before any await) or browsers block vibration. Android: vibrate
 * patterns. iOS (no Vibration API): best-effort single Taptic tap via a
 * visually-hidden checkbox-switch label click.
 */
export function triggerRosaryHaptic(
  enabled: boolean,
  kind: HapticKind = "bead",
): void {
  if (!enabled || typeof navigator === "undefined") return;
  try {
    if (typeof navigator.vibrate !== "function") {
      document
        .querySelector<HTMLLabelElement>('label[for="oremus-haptic-switch"]')
        ?.click();
      return;
    }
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
