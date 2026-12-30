"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const REVEAL_AFTER_PX = 360;

/**
 * A quiet one-thumb return control for long readers on phones.
 * Desktop keeps the native scrollbar; this stays out of its way.
 */
export function BackToTop() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const main = document.querySelector<HTMLElement>("main");
    if (!main) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const modalOpen =
        document.body.classList.contains("sheet-open") ||
        document.body.dataset.overlay === "pocket";
      setVisible(main.scrollTop > REVEAL_AFTER_PX && !modalOpen);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    main.addEventListener("scroll", schedule, { passive: true });
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["class", "data-overlay"],
    });
    return () => {
      cancelAnimationFrame(frame);
      main.removeEventListener("scroll", schedule);
      observer.disconnect();
    };
  }, [pathname]);

  const scrollToTop = () => {
    const main = document.querySelector<HTMLElement>("main");
    if (!main) return;
    const reduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.dataset.motion === "off";
    main.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <button
      type="button"
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      data-testid="back-to-top"
      data-visible={visible ? "true" : "false"}
      onClick={scrollToTop}
      className={cn(
        "back-to-top fixed bottom-[calc(5.6rem_+_env(safe-area-inset-bottom))] left-3 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full border border-hairline bg-card text-ink shadow-[var(--shadow-float),inset_0_1px_0_var(--codex-edge)] lg:hidden",
        visible ? "is-visible" : "pointer-events-none",
      )}
    >
      <ArrowUp className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
      <span className="sr-only">Back to top</span>
    </button>
  );
}
