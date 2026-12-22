"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
const MARKS: [RegExp, string, string][] = [
  [/^\/$/, "Hodie", "✦"], [/^\/rosary/, "Rosarium", "◉"], [/^\/office/, "Liturgia Horarum", "☰"],
  [/^\/missal/, "Missale", "†"], [/^\/prayers\/litany/, "Litaniae", "℟"], [/^\/prayers/, "Preces", "✚"],
  [/^\/bible\/[^/]+\/([A-Z0-9]+)\/(\d+)/, "Sacra Scriptura", "§"], [/^\/settings/, "Ordinatio", "⚙"], [/^\/bible/, "Sacra Scriptura", "§"], [/^\/more/, "Thesaurus", "✦"], [/^\/rites/, "Rituale", "†"], [/^\/calendar/, "Calendarium", "☰"], [/^\/progress/, "Progressus", "◉"],
];
export function RouteFolio() {
  const pathname = usePathname();
  const first = useRef(true);
  const [mark, setMark] = useState<string | null>(null);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (document.documentElement.dataset.motion !== "full") return;
    const m = MARKS.find(([re]) => re.test(pathname));
    if (!m) return;
    let label = m[1];
    if (pathname.startsWith("/bible/")) { const p = pathname.split("/"); label = `Sacra Scriptura · ${p[3]} ${p[4]}`; }
    const raf = requestAnimationFrame(() => setMark(`${m[2]}  ${label}`));
    const t = setTimeout(() => setMark(null), 400);
    return () => { cancelAnimationFrame(raf); clearTimeout(t); };
  }, [pathname]);
  return (
    <AnimatePresence>
      {mark ? (
        <motion.div key={mark} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
          className="pointer-events-none fixed inset-0 z-[65] flex items-center justify-center bg-page/25 backdrop-blur-md will-change-[opacity]">
          <motion.p initial={{ y: 10, clipPath: "inset(0 0 100% 0)" }} animate={{ y: 0, clipPath: "inset(0 0 0% 0)" }} transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="font-serif text-2xl italic tracking-wide text-ink">{mark}</motion.p>
          <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="absolute top-0 left-0 h-[2px] w-full origin-left bg-liturgical" />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
