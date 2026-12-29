"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** 2px liturgical-accent reading progress ribbon on long reading routes. */
export function ReadingProgress() {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const active =
    pathname.startsWith("/bible") ||
    pathname.startsWith("/office") ||
    pathname.startsWith("/missal") ||
    pathname.startsWith("/prayers") ||
    pathname.startsWith("/rites");

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const update = () => {
      const el = ref.current;
      if (!el) return;
      const m = document.querySelector("main");
      const max = (m?.scrollHeight ?? 0) - (m?.clientHeight ?? 0);
      const ratio =
        max > 0 ? Math.min(1, (m?.scrollTop ?? 0) / max) : 0;
      el.style.transform = `scaleX(${ratio})`;
      el.style.opacity = ratio > 0.005 ? "1" : "0";
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    document.querySelector("main")?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      document.querySelector("main")?.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [active, pathname]);

  if (!active) return null;
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="reading-ribbon pointer-events-none fixed inset-x-0 top-0 z-[45] h-[2.5px] origin-left opacity-0 transition-opacity duration-200"
      style={{ transform: "scaleX(0)" }}
    />
  );
}
