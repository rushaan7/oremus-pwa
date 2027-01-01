"use client";

import { useEffect, useRef } from "react";
import { useAudioDockStore } from "@/lib/tts/dock";

/**
 * Stops reader audio and removes the floating dock when the reader leaves its
 * section or opens a different prayer. Scrolling, expanding, and opening Aa
 * keep the same key, so playback continues inside the current prayer.
 */
export function RouteAudioGuard() {
  const keyRef = useRef("");
  useEffect(() => {
    const read = () =>
      `${location.pathname}${location.pathname === "/prayers/read" ? location.search : ""}`;
    keyRef.current = read();
    const check = () => {
      const next = read();
      if (next === keyRef.current) return;
      keyRef.current = next;
      const { session, clearSession } = useAudioDockStore.getState();
      session?.onDismiss?.();
      clearSession();
    };
    window.addEventListener("popstate", check);
    // A page restored from the back-forward cache must not resume a session
    // that belonged to the page being left.
    window.addEventListener("pageshow", check);
    const push = history.pushState;
    const replace = history.replaceState;
    history.pushState = function (this: History, ...args: Parameters<History["pushState"]>) {
      push.apply(this, args);
      check();
    } as History["pushState"];
    history.replaceState = function (this: History, ...args: Parameters<History["replaceState"]>) {
      replace.apply(this, args);
      check();
    } as History["replaceState"];
    return () => {
      window.removeEventListener("popstate", check);
      window.removeEventListener("pageshow", check);
      history.pushState = push;
      history.replaceState = replace;
    };
  }, []);
  return null;
}
