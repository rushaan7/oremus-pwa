"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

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
        fadeTimer = setTimeout(() => setFading(true), 650);
        removeTimer = setTimeout(() => setShow(false), 1200);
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
            exit={{ opacity: 0, y: -18, filter: "blur(6px)" }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="launch-curtain pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center gap-5 bg-page"
        >
          <motion.div
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="gilt-hairline w-36"
          />
          <svg width="30" height="42" viewBox="0 0 30 42" aria-hidden="true">
            <motion.path
              d="M15 2 V40 M4 14 H26"
              stroke="var(--rubric)"
              strokeWidth="1.4"
              fill="none"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.75, ease: "easeOut" }}
            />
          </svg>
          <motion.p
            initial={{ opacity: 0, y: 8, letterSpacing: "0.2em" }}
            animate={{ opacity: 1, y: 0, letterSpacing: "0.36em" }}
            transition={{ delay: 0.2, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="font-serif text-3xl font-medium text-ink"
          >
            OREMUS
          </motion.p>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.38, duration: 0.4 }}
            className="font-serif text-xs italic text-muted"
          >
            Orémus
          </motion.p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
