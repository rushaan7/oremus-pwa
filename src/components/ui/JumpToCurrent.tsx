"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown } from "lucide-react";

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
    if (activeKey === null || activeKey < 0) {
      setVisible(false);
      return;
    }
    const schedule = () => {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(check);
    };
    check();
    const timers = [setTimeout(check, 160), setTimeout(check, 520)];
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

  return (
    <AnimatePresence>
      {visible ? (
        <motion.button
          key="jump-to-current"
          type="button"
          onClick={jump}
          initial={{ opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.8 }}
          className="audio-dock fixed bottom-[calc(10.6rem+env(safe-area-inset-bottom))] left-0 right-0 z-[45] mx-auto inline-flex w-fit items-center gap-2 rounded-full px-4 py-2.5 text-[12px] font-medium text-ink lg:bottom-28 lg:left-auto lg:right-8 lg:mx-0"
        >
          <ArrowDown className="h-3.5 w-3.5 text-liturgical" strokeWidth={1.75} />
          <span>{label}</span>
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}
