"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

export interface WakeLockState {
  supported: boolean;
  active: boolean;
  error: string | null;
}

function emptySubscribe(): () => void {
  return () => {};
}

/**
 * Manage the Screen Wake Lock API while praying, automatically re-acquiring
 * when the document returns to the foreground and exposing honest fallback state.
 */
export function useWakeLock(enabled: boolean): WakeLockState {
  const supported = useSyncExternalStore(
    emptySubscribe,
    () => typeof navigator !== "undefined" && "wakeLock" in navigator,
    () => false,
  );

  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !supported) {
      return;
    }

    let released = false;
    let sentinel: WakeLockSentinel | null = null;

    const acquire = async () => {
      if (released || document.visibilityState !== "visible") return;
      try {
        sentinel = await navigator.wakeLock.request("screen");
        if (released) {
          await sentinel.release().catch(() => {});
          return;
        }
        setActive(true);
        setError(null);
        sentinel.addEventListener("release", () => {
          if (!released) {
            setActive(false);
          }
        });
      } catch (err) {
        if (!released) {
          setActive(false);
          setError(
            err instanceof Error
              ? err.message
              : "Screen Wake Lock could not be activated.",
          );
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && !released) {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      released = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (sentinel && !sentinel.released) {
        void sentinel.release().catch(() => {});
      }
      setActive(false);
    };
  }, [enabled, supported]);

  return {
    supported,
    active: enabled && supported ? active : false,
    error: enabled && supported ? error : null,
  };
}
