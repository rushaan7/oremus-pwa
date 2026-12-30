"use client";
import { useSyncExternalStore } from "react";

import type { ReactNode } from "react";
import { useSettingsStore } from "@/lib/store/settings";
import { triggerRosaryHaptic, type HapticKind } from "@/lib/audio/haptics";
import { cn } from "@/lib/utils/cn";

/**
 * Tap surface with real haptics on every platform.
 * - Android/Chromium (navigator.vibrate): normal button, vibrate sync in click.
 * - iOS (no Vibration API): native checkbox-switch overlaid in-viewport
 *   (opacity 0.001, never off-screen/clipped) so the user's real finger tap
 *   fires Taptic feedback; action runs from onChange ONLY -> 1 tap = 1 action.
 * - Haptics setting OFF: plain button, no overlay.
 */
export function HapticTrigger({
  onAction,
  kind = "bead",
  className,
  ariaLabel,
  ariaPressed,
  disabled,
  children,
}: {
  onAction: () => void;
  kind?: HapticKind;
  className?: string;
  ariaLabel?: string;
  ariaPressed?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const hasVibrate = useSyncExternalStore(()=>()=>{}, ()=>typeof navigator.vibrate==="function", ()=>false);

  if (!hapticsEnabled || hasVibrate) {
    return (
      <button
        type="button"
        aria-label={ariaLabel}
        aria-pressed={ariaPressed}
        disabled={disabled}
        className={className}
        onClick={() => {
          triggerRosaryHaptic(hapticsEnabled, kind);
          onAction();
        }}
      >
        {children}
      </button>
    );
  }

  return (
    <span className={cn("relative inline-flex", className)}>
      <span aria-hidden="true" className="pointer-events-none contents">
        {children}
      </span>
      <input
        type="checkbox"
        aria-label={ariaLabel}
        aria-checked={ariaPressed}
        disabled={disabled}
        {...({ switch: "" } as Record<string, string>)}
        onChange={onAction}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          opacity: 0.001,
          margin: 0,
          cursor: "pointer",
        }}
      />
    </span>
  );
}
