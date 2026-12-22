"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useMotionValue, useTransform } from "motion/react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
export function BottomSheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const [closing, setClosing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const y = useMotionValue(0);
  const backdropOpacity = useTransform(y, [0, 300], [1, 0.2]);
  const close = () => {
    if (document.documentElement.dataset.motion === "off") { onClose(); return; }
    setClosing(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { setClosing(false); y.set(0); onClose(); }, 200);
  };
  useEffect(() => {
    document.body.classList.toggle("sheet-open", open);
    return () => document.body.classList.remove("sheet-open");
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(()=>document.querySelector<HTMLElement>('[aria-label="Close sheet"]')?.focus(),50);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); if(e.key==="Tab"){const els=[...document.querySelectorAll<HTMLElement>('[role="dialog"] button,[role="dialog"] input,[role="dialog"] textarea,[role="dialog"] a[href]')].filter(el=>el.offsetParent!==null); if(els.length){const first=els[0]!,last=els[els.length-1]!; if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();} else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}};
    window.addEventListener("keydown", onKey);
    return () => { clearTimeout(t); window.removeEventListener("keydown", onKey); prev?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  if (!open) return null;
  const full = typeof document !== "undefined" && document.documentElement.dataset.motion === "full";
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <motion.button type="button" aria-label="Close" onClick={close} style={{ opacity: backdropOpacity }} className="absolute inset-0 bg-ink/30 backdrop-blur-sm" />
      <motion.div
        drag={full ? "y" : false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.08, bottom: 0.6 }}
        style={{ y }}
        onDragEnd={(_, info) => { if (info.offset.y > 90 || info.velocity.y > 500) close(); }}
        className={`relative max-h-[85vh] w-full overflow-y-auto rounded-t-2xl border border-hairline bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:max-w-lg md:rounded-2xl ${closing ? "oremus-sheet-out pointer-events-none" : "oremus-sheet"}`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-xl text-ink">{title}</h2>
          <button type="button" aria-label="Close sheet" onClick={close} className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-muted hover:text-ink"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </motion.div>
    </div>
    , document.body);
}
