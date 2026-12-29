"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Gilded reading progress ribbon on long reading routes. */
export function ReadingProgress() {
  const pathname = usePathname();
  const portRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLSpanElement>(null);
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
      const port = portRef.current;
      const bar = barRef.current;
      const head = headRef.current;
      if (!port || !bar || !head) return;
      const m = document.querySelector("main");
      const max = (m?.scrollHeight ?? 0) - (m?.clientHeight ?? 0);
      const ratio = max > 0 ? Math.min(1, (m?.scrollTop ?? 0) / max) : 0;
      bar.style.transform = `scaleX(${ratio})`;
      head.style.left = `${(ratio * 100).toFixed(2)}%`;
      port.style.opacity = ratio > 0.004 ? "1" : "0";
      head.style.opacity = ratio > 0.015 && ratio < 0.995 ? "1" : "0";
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
      ref={portRef}
      aria-hidden="true"
      className="reading-ribbon-port pointer-events-none fixed inset-x-0 top-0 z-[45] h-[2.5px] opacity-0 transition-opacity duration-300"
    >
      <div
        ref={barRef}
        className="reading-ribbon h-full origin-left"
        style={{ transform: "scaleX(0)" }}
      />
      <span ref={headRef} className="reading-ribbon-head" />
    </div>
  );
}
