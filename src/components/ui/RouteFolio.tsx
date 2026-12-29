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

export function RouteFolio() {
  const pathname = usePathname();
  const first = useRef(true);
  const [mark, setMark] = useState<string | null>(null);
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
    const raf = requestAnimationFrame(() => setMark(`${match[2]}  ${label}`));
    const t = setTimeout(() => setMark(null), 560);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [pathname]);

  return (
    <AnimatePresence>
      {mark ? (
        <motion.div
          key={mark}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="pointer-events-none fixed inset-0 z-[65] flex items-center justify-center"
          aria-hidden="true"
        >
          <motion.div
            initial={{ scaleX: 0, opacity: 0.9 }}
            animate={{ scaleX: 1, opacity: 0 }}
            transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 top-0 h-[2px] origin-left bg-gradient-to-r from-transparent via-liturgical to-transparent"
          />
          <motion.p
            initial={{ y: 12, opacity: 0, filter: "blur(6px)" }}
            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={{ y: -8, opacity: 0, filter: "blur(4px)" }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-full border border-hairline/70 bg-page/70 px-5 py-2 font-serif text-lg italic tracking-wide text-ink shadow-[var(--shadow-float)] backdrop-blur-md"
          >
            {mark}
          </motion.p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
