"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";
import { useAudioDockStore } from "@/lib/tts/dock";
import {
  computeScrollTarget,
  nextFollowPaused,
  shouldShowJump,
} from "@/lib/ui/scroll-follow";
import { cn } from "@/lib/utils/cn";

function prefersInstantScroll(): boolean {
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.motion === "off"
  );
}

function safeScrollInsets(): { topInset: number; bottomInset: number } {
  const mobile = window.matchMedia("(max-width: 1023px)").matches;
  if (!mobile) return { topInset: 72, bottomInset: 96 };
  const header = document.querySelector<HTMLElement>(".oremus-mobile-header");
  const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
  return { topInset: Math.max(96, headerBottom + 16), bottomInset: 200 };
}

/**
 * A quiet floating control that appears only when the actively spoken
 * passage scrolls out of view. Tapping it returns the reader to the line
 * and re-enables auto-follow; manual scrolling pauses auto-follow.
 */
export function JumpToCurrent({
  activeKey,
  query = "[data-active-line]",
  label = "Jump to current",
}: {
  activeKey: number | null;
  query?: string;
  label?: string;
}) {
  const [visible, setVisible] = useState(false);
  const dockExpanded = useAudioDockStore((s) => s.expanded);
  const playing = useAudioDockStore((s) => Boolean(s.session?.isPlaying));
  const rafRef = useRef(0);
  const pausedRef = useRef(false);
  const lastKeyRef = useRef<number | null>(null);
  const previousPlayingRef = useRef(playing);

  const scrollToActive = useCallback(
    (force: boolean) => {
      const el = document.querySelector<HTMLElement>(query);
      const main = document.querySelector<HTMLElement>("main");
      if (!el || !main) return;
      const rect = el.getBoundingClientRect();
      const { topInset, bottomInset } = safeScrollInsets();
      const target = computeScrollTarget({
        rect,
        viewportHeight: window.innerHeight,
        currentScrollTop: main.scrollTop,
        topInset,
        bottomInset,
        force,
      });
      if (target === null) return;
      main.scrollTo({
        top: target,
        behavior: prefersInstantScroll() ? "auto" : "smooth",
      });
    },
    [query],
  );

  const check = useCallback(() => {
    if (activeKey === null || activeKey < 0) {
      setVisible(false);
      return;
    }
    const el = document.querySelector<HTMLElement>(query);
    if (!el) {
      setVisible(false);
      return;
    }
    const rect = el.getBoundingClientRect();
    setVisible((prev) => shouldShowJump(prev, rect, window.innerHeight));
  }, [activeKey, query]);

  useEffect(() => {
    const schedule = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(check);
    };
    schedule();
    const timers = [setTimeout(schedule, 160), setTimeout(schedule, 520)];
    const main = document.querySelector("main");
    main?.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(rafRef.current);
      main?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [activeKey, check]);

  // Starting or restarting playback re-enables auto-follow.
  useEffect(() => {
    if (playing && !previousPlayingRef.current) {
      pausedRef.current = nextFollowPaused(pausedRef.current, "play-start");
    }
    previousPlayingRef.current = playing;
  }, [playing]);

  // Follow the active spoken line only when the reader has not taken over.
  useEffect(() => {
    if (activeKey === null || activeKey < 0) {
      lastKeyRef.current = activeKey;
      return;
    }
    if (lastKeyRef.current === activeKey) return;
    lastKeyRef.current = activeKey;
    if (pausedRef.current) return;
    const frame = requestAnimationFrame(() => scrollToActive(false));
    return () => cancelAnimationFrame(frame);
  }, [activeKey, query, scrollToActive]);

  // Manual wheel / touch / pointer drag pauses auto-follow immediately.
  useEffect(() => {
    const main = document.querySelector<HTMLElement>("main");
    if (!main) return;
    const onManual = () => {
      pausedRef.current = nextFollowPaused(pausedRef.current, "manual");
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.buttons !== 0) onManual();
    };
    main.addEventListener("wheel", onManual, { passive: true });
    main.addEventListener("touchmove", onManual, { passive: true });
    main.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      main.removeEventListener("wheel", onManual);
      main.removeEventListener("touchmove", onManual);
      main.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  const jump = () => {
    pausedRef.current = nextFollowPaused(pausedRef.current, "jump");
    scrollToActive(true);
  };

  const show = visible && !dockExpanded && activeKey !== null && activeKey >= 0;

  return (
    <button
      type="button"
      onClick={jump}
      data-jump-to-current
      aria-hidden={!show}
      tabIndex={show ? 0 : -1}
      data-testid="jump-to-current"
      data-visible={show ? "true" : "false"}
      className={cn(
        "jump-current fixed bottom-[calc(10.7rem_+_env(safe-area-inset-bottom))] left-0 right-0 z-[45] mx-auto inline-flex w-fit items-center gap-2 rounded-full py-2 pl-2 pr-4 text-[12px] font-medium text-ink lg:bottom-28 lg:left-auto lg:right-8 lg:mx-0",
        show && "is-visible",
      )}
    >
      <span className="jump-current__orb" aria-hidden="true">
        <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.9} />
      </span>
      <span>{label}</span>
    </button>
  );
}
