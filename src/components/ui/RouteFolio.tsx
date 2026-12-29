"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";

const MARKS: [RegExp, string, string][] = [
  [/^\/$/, "Hodie", "✦"],
  [/^\/rosary/, "Rosarium", "◉"],
  [/^\/office/, "Liturgia Horarum", "☰"],
  [/^\/missal/, "Missale", "†"],
  [/^\/prayers\/read/, "Preces", "✚"],
  [/^\/prayers\/litany/, "Litaniae", "℟"],
  [/^\/prayers/, "Preces", "✚"],
  [/^\/rites/, "Rituale Romanum", "†"],
  [/^\/bible\/[^/]+\/([A-Z0-9]+)\/(\d+)/, "Sacra Scriptura", "§"],
  [/^\/settings/, "Ordinatio", "⚙"],
  [/^\/bible/, "Sacra Scriptura", "§"],
  [/^\/more/, "Thesaurus", "✦"],
  [/^\/calendar/, "Calendarium", "☰"],
  [/^\/progress/, "Progressus", "◉"],
];

interface FolioMark {
  symbol: string;
  label: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export function RouteFolio() {
  const pathname = usePathname();
  const first = useRef(true);
  const [mark, setMark] = useState<FolioMark | null>(null);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (document.documentElement.dataset.motion !== "full") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const match = MARKS.find(([re]) => re.test(pathname));
    if (!match) return;
    let label = match[1];
    if (pathname.startsWith("/bible/")) {
      const p = pathname.split("/");
      label = `Sacra Scriptura · ${p[3]} ${p[4]}`;
    }
    const raf = requestAnimationFrame(() =>
      setMark({ symbol: match[2], label }),
    );
    const t = setTimeout(() => setMark(null), 680);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [pathname]);

  return (
    <AnimatePresence>
      {mark ? (
        <motion.div
          key={`${mark.symbol}-${mark.label}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.32, ease: EASE } }}
          transition={{ duration: 0.2 }}
          className="pointer-events-none fixed inset-0 z-[65] flex items-center justify-center"
          aria-hidden="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.85, 0] }}
            transition={{ duration: 0.92, ease: EASE }}
            className="route-folio__wash absolute inset-0"
          />
          <motion.div
            initial={{ scaleX: 0, opacity: 0.95 }}
            animate={{ scaleX: 1, opacity: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="absolute inset-x-0 top-0 h-[2px] origin-left bg-gradient-to-r from-transparent via-liturgical to-transparent"
          />
          <motion.div
            initial={{ y: 14, opacity: 0, filter: "blur(6px)" }}
            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={{ y: -10, opacity: 0, filter: "blur(5px)" }}
            transition={{ duration: 0.46, ease: EASE }}
            className="route-folio__mark"
          >
            <motion.span
              initial={{ scale: 0.82, rotate: -8 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.04, duration: 0.52, ease: EASE }}
              className="route-folio__seal"
            >
              {mark.symbol}
            </motion.span>
            <motion.span
              initial={{ y: 6, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.08, duration: 0.42, ease: EASE }}
              className="route-folio__title"
            >
              {mark.label}
            </motion.span>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
