"use client";

import { useEffect, type RefObject } from "react";
import {
  classifyHorizontalSwipe,
  hasActiveTextSelection,
  isInteractiveSwipeTarget,
} from "@/lib/utils/swipe";

interface SwipeNavigationOptions {
  ref: RefObject<HTMLElement | null>;
  enabled: boolean;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
}

/**
 * Horizontal swipe navigation with passive pointer listeners. Nothing is
 * cancelled or prevented, so vertical scrolling and native gestures keep
 * working; the browser fires pointercancel once a scroll takes over.
 */
export function useSwipeNavigation({
  ref,
  enabled,
  onSwipeLeft,
  onSwipeRight,
}: SwipeNavigationOptions) {
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;

    let start: { pointerId: number; x: number; y: number } | null = null;

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || event.isPrimary === false) return;
      if (
        isInteractiveSwipeTarget(event.target as Element | null) ||
        hasActiveTextSelection()
      ) {
        start = null;
        return;
      }
      start = {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!start || start.pointerId !== event.pointerId) {
        start = null;
        return;
      }
      const { x, y } = start;
      start = null;
      if (hasActiveTextSelection()) return;
      const direction = classifyHorizontalSwipe(
        event.clientX - x,
        event.clientY - y,
      );
      if (direction === "left") onSwipeLeft();
      else if (direction === "right") onSwipeRight();
    };

    const cancel = () => {
      start = null;
    };

    element.addEventListener("pointerdown", onPointerDown, { passive: true });
    element.addEventListener("pointerup", onPointerUp, { passive: true });
    element.addEventListener("pointercancel", cancel, { passive: true });
    return () => {
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointerup", onPointerUp);
      element.removeEventListener("pointercancel", cancel);
    };
  }, [enabled, onSwipeLeft, onSwipeRight, ref]);
}
