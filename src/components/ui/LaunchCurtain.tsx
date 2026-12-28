"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

export function LaunchCurtain() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    if (sessionStorage.getItem("oremus:launched")) {
      queueMicrotask(() => setShow(false));
      return;
    }
    sessionStorage.setItem("oremus:launched", "1");
    if (document.documentElement.dataset.motion === "off") {
      queueMicrotask(() => setShow(false));
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      queueMicrotask(() => setShow(false));
      return;
    }
    const t = setTimeout(() => setShow(false), 760);
    return () => clearTimeout(t);
  }, []);
  return (
    <AnimatePresence>
      {show ? (
        <motion.div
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
