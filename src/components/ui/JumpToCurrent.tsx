"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown } from "lucide-react";
import { useAudioDockStore } from "@/lib/tts/dock";

/**
 * A quiet floating control that appears only when the actively spoken
 * passage scrolls out of view. Tapping it returns the reader to the line.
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
  const rafRef = useRef(0);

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
    const topSafe = 120;
    const bottomSafe = window.innerHeight - 190;
    setVisible(rect.bottom < topSafe || rect.top > bottomSafe);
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

  const jump = () => {
    const el = document.querySelector<HTMLElement>(query);
    if (!el) return;
    const reduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.dataset.motion === "off";
    el.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "center",
    });
  };

  const show = visible && !dockExpanded && activeKey !== null && activeKey >= 0;

  return (
    <AnimatePresence>
      {show ? (
        <motion.button
          key="jump-to-current"
          type="button"
          onClick={jump}
          initial={{ opacity: 0, y: 12, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 440, damping: 34, mass: 0.76 }}
          className="jump-current fixed bottom-[calc(10.7rem_+_env(safe-area-inset-bottom))] left-0 right-0 z-[45] mx-auto inline-flex w-fit items-center gap-2 rounded-full py-2 pl-2 pr-4 text-[12px] font-medium text-ink lg:bottom-28 lg:left-auto lg:right-8 lg:mx-0"
        >
          <span className="jump-current__orb" aria-hidden="true">
            <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.9} />
          </span>
          <span>{label}</span>
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}
