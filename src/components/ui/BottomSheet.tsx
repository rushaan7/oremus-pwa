"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { motion, useDragControls, useMotionValue, useTransform } from "motion/react";
import { X } from "lucide-react";

export function BottomSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const [closing, setClosing] = useState(false);
  const [showScrollFade, setShowScrollFade] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const y = useMotionValue(0);
  const dragControls = useDragControls();
  const backdropOpacity = useTransform(y, [0, 300], [1, 0.2]);

  const close = useCallback(() => {
    if (document.documentElement.dataset.motion === "off") {
      onClose();
      return;
    }
    setClosing(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setClosing(false);
      y.set(0);
      onClose();
    }, 200);
  }, [onClose, y]);

  const updateScrollFade = useCallback(() => {
    const body = bodyRef.current;
    if (!body) return;
    const remaining = body.scrollHeight - body.clientHeight - body.scrollTop;
    setShowScrollFade(remaining > 8);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("sheet-open", open);
    if (!open) return;

    // The locked shell scrolls in <main>, not document.body. Lock that
    // scroller while a sheet is open; the sheet body remains independently
    // scrollable with overscroll containment.
    const main = document.querySelector<HTMLElement>("main");
    const previousOverflow = main?.style.overflowY ?? "";
    const lockCount = Number(document.body.dataset.sheetLockCount ?? "0") + 1;
    document.body.dataset.sheetLockCount = String(lockCount);
    if (main) main.style.overflowY = "hidden";

    return () => {
      document.body.classList.remove("sheet-open");
      const nextCount = Math.max(
        0,
        Number(document.body.dataset.sheetLockCount ?? "1") - 1,
      );
      if (nextCount === 0) {
        delete document.body.dataset.sheetLockCount;
        if (main) main.style.overflowY = previousOverflow;
      } else {
        document.body.dataset.sheetLockCount = String(nextCount);
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(updateScrollFade);
    const body = bodyRef.current;
    const content = contentRef.current;
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateScrollFade)
        : null;
    if (body) observer?.observe(body);
    if (content) observer?.observe(content);
    window.addEventListener("resize", updateScrollFade);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", updateScrollFade);
    };
  }, [open, updateScrollFade]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const focusTimer = setTimeout(
      () =>
        document
          .querySelector<HTMLElement>('[aria-label="Close sheet"]')
          ?.focus(),
      50,
    );
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "Tab") {
        const elements = [
          ...document.querySelectorAll<HTMLElement>(
            '[role="dialog"] button,[role="dialog"] input,[role="dialog"] textarea,[role="dialog"] a[href]',
          ),
        ].filter((element) => element.offsetParent !== null);
        if (!elements.length) return;
        const first = elements[0]!;
        const last = elements[elements.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [close, open]);

  if (!open) return null;

  const full =
    typeof document !== "undefined" &&
    document.documentElement.dataset.motion === "full";

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    if (!full) return;
    if ((event.target as HTMLElement).closest("button")) return;
    dragControls.start(event);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex h-[100dvh] items-end justify-center md:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <motion.button
        type="button"
        aria-label="Close"
        onClick={close}
        style={{ opacity: backdropOpacity }}
        className="absolute inset-0 bg-ink/30 backdrop-blur-sm"
      />
      <motion.div
        data-testid="bottom-sheet-panel"
        drag={full ? "y" : false}
        dragListener={false}
        dragControls={dragControls}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.08, bottom: 0.6 }}
        style={{
          y,
          maxHeight:
            "min(88dvh, 720px, calc(100dvh - env(safe-area-inset-top, 0px) - 24px))",
        }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 90 || info.velocity.y > 500) close();
        }}
        className={`relative flex w-full flex-col overflow-hidden rounded-t-2xl border-x-0 border-b-0 border-t border-hairline bg-card md:max-w-lg md:rounded-2xl md:border ${
          closing ? "oremus-sheet-out pointer-events-none" : "oremus-sheet"
        }`}
      >
        <div
          data-testid="bottom-sheet-header"
          onPointerDown={startDrag}
          style={{ touchAction: full ? "none" : undefined }}
          className="shrink-0 px-5 pb-3 pt-2"
        >
          <div
            aria-hidden="true"
            className="mx-auto mb-2 h-1 w-10 rounded-full bg-muted/35"
          />
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-xl text-ink">{title}</h2>
            <button
              type="button"
              aria-label="Close sheet"
              onClick={close}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-muted hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <div
            ref={bodyRef}
            data-testid="bottom-sheet-body"
            onScroll={updateScrollFade}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1"
            style={{
              WebkitOverflowScrolling: "touch",
              touchAction: "pan-y",
              paddingBottom:
                "calc(env(safe-area-inset-bottom, 0px) + 28px)",
            }}
          >
            <div ref={contentRef}>{children}</div>
          </div>
          <div
            aria-hidden="true"
            data-testid="bottom-sheet-scroll-fade"
            className={`pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-card to-transparent transition-opacity duration-200 ${
              showScrollFade ? "opacity-100" : "opacity-0"
            }`}
          />
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}
