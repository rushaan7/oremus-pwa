"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
export function LaunchCurtain() {
  const [show, setShow] = useState(true);
  useEffect(() => {
    // iOS swipe-back/forward can restore this page from the bfcache with
    // the curtain still shown and its dismissal timer frozen. Hide it
    // before the snapshot (pagehide) and on any history restore.
    const dismiss = () => setShow(false);
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) dismiss();
    };
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("pagehide", dismiss);
    window.addEventListener("popstate", dismiss);
    let t: number | undefined;
    if (sessionStorage.getItem("oremus:launched")) { queueMicrotask(dismiss); }
    else {
      sessionStorage.setItem("oremus:launched", "1");
      if (document.documentElement.dataset.motion === "off" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { queueMicrotask(dismiss); }
      else t = window.setTimeout(dismiss, 650);
    }
    const cap = window.setTimeout(dismiss, 1200);
    return () => {
      if (t) window.clearTimeout(t);
      window.clearTimeout(cap);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("pagehide", dismiss);
      window.removeEventListener("popstate", dismiss);
    };
  }, []);
  return (
    <AnimatePresence>
      {show ? (
        <motion.div data-testid="launch-curtain" exit={{ opacity: 0, y: -24 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed inset-0 launch-curtain z-[100] flex flex-col items-center justify-center gap-4 bg-page">
          <svg width="28" height="40" viewBox="0 0 28 40" aria-hidden>
            <motion.path d="M14 2 V38 M4 14 H24" stroke="var(--rubric)" strokeWidth="1.5" fill="none"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, ease: "easeOut" }} />
          </svg>
          <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.5 }}
            className="font-serif text-3xl tracking-[0.35em] text-ink">OREMUS</motion.p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
