"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useAudioDockStore } from "@/lib/tts/dock";

/**
 * Stops reader audio and removes the floating dock when the reader leaves its
 * section or opens a different prayer. Scrolling, expanding, and opening Aa
 * keep the same key, so playback continues inside the current prayer.
 */
function RouteAudioGuardInner() {
  const pathname = usePathname();
  const slug = useSearchParams().get("slug");
  const key = pathname === "/prayers/read" ? `${pathname}?${slug ?? ""}` : pathname;
  const previousKey = useRef(key);
  useEffect(() => {
    if (previousKey.current === key) return;
    previousKey.current = key;
    const { session, clearSession } = useAudioDockStore.getState();
    session?.onDismiss?.();
    clearSession();
  }, [key]);
  return null;
}

export function RouteAudioGuard() {
  return (
    <Suspense fallback={null}>
      <RouteAudioGuardInner />
    </Suspense>
  );
}
