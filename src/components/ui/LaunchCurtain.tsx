"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

export function LaunchCurtain() {
  const [show, setShow] = useState(true);
  const [fading, setFading] = useState(false);
  useEffect(() => {
    let fadeTimer: ReturnType<typeof setTimeout> | undefined;
    let removeTimer: ReturnType<typeof setTimeout> | undefined;
    const dismiss = () => {
      if (fadeTimer) clearTimeout(fadeTimer);
      if (removeTimer) clearTimeout(removeTimer);
      setFading(true);
      setShow(false);
    };
    window.addEventListener("pagehide", dismiss);
    window.addEventListener("pageshow", dismiss);
    window.addEventListener("popstate", dismiss);
    if (sessionStorage.getItem("oremus:launched")) {
      queueMicrotask(dismiss);
    } else {
      sessionStorage.setItem("oremus:launched", "1");
      if (document.documentElement.dataset.motion === "off" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        queueMicrotask(dismiss);
      } else {
        fadeTimer = setTimeout(() => setFading(true), 780);
        removeTimer = setTimeout(() => setShow(false), 1380);
      }
    }
    return () => {
      if (fadeTimer) clearTimeout(fadeTimer);
      if (removeTimer) clearTimeout(removeTimer);
      window.removeEventListener("pagehide", dismiss);
      window.removeEventListener("pageshow", dismiss);
      window.removeEventListener("popstate", dismiss);
    };
  }, []);
  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          animate={{ opacity: fading ? 0 : 1 }}
          exit={{ opacity: 0, y: -14, filter: "blur(5px)" }}
          transition={{ duration: 0.55, ease: EASE }}
          className="launch-curtain pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5"
        >
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.82 }}
            animate={{ opacity: 0.32, scale: 1 }}
            transition={{ duration: 1.2, ease: EASE }}
            className="launch-curtain__halo launch-curtain__halo--outer"
          />
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 0.42, scale: 1 }}
            transition={{ delay: 0.08, duration: 1.1, ease: EASE }}
            className="launch-curtain__halo"
          />

          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.8, ease: EASE }}
            className="gilt-hairline relative w-40"
          />

          <div className="relative flex h-14 w-14 items-center justify-center">
            <motion.span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border border-gilt/20"
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.12, duration: 0.9, ease: EASE }}
            />
            <svg width="30" height="42" viewBox="0 0 30 42" aria-hidden="true" className="relative">
              <motion.path
                d="M15 2 V40 M4 14 H26"
                stroke="var(--rubric)"
                strokeWidth="1.4"
                fill="none"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
              <motion.circle
                cx="15"
                cy="14"
                r="2.4"
                fill="var(--gilt)"
                initial={{ opacity: 0, scale: 0 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.46, duration: 0.4, ease: EASE }}
              />
            </svg>
          </div>

          <motion.p
            initial={{ opacity: 0, y: 8, letterSpacing: "0.2em" }}
            animate={{ opacity: 1, y: 0, letterSpacing: "0.38em" }}
            transition={{ delay: 0.16, duration: 0.7, ease: EASE }}
            className="font-serif text-3xl font-medium text-ink"
          >
            OREMUS
          </motion.p>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.36, duration: 0.45 }}
            className="font-serif text-xs italic tracking-[0.1em] text-muted"
          >
            Orémus · in silentio
          </motion.p>
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.9, ease: EASE }}
            className="gilt-hairline mt-1 w-24"
          />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
