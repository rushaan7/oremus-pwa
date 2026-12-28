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
import { AnimatePresence, motion, useDragControls, useReducedMotion } from "motion/react";
import { X } from "lucide-react";

const SPRING_SHEET = { type: "spring" as const, stiffness: 360, damping: 36, mass: 0.82 };
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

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
  const [showScrollFade, setShowScrollFade] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const dragControls = useDragControls();
  const prefersReducedMotion = useReducedMotion();

  const close = useCallback(() => {
    onClose();
  }, [onClose]);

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
      80,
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

  if (typeof document === "undefined") return null;

  const fullMotion =
    !prefersReducedMotion &&
    document.documentElement.dataset.motion !== "off" &&
    document.documentElement.dataset.motion !== "subtle";

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    if (!fullMotion) return;
    if ((event.target as HTMLElement).closest("button")) return;
    dragControls.start(event);
  };

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div
          key="oremus-sheet-root"
          className="fixed inset-0 z-[80] flex h-[100dvh] items-end justify-center md:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.button
            type="button"
            aria-label="Close"
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className="absolute inset-0 bg-ink/35 backdrop-blur-[6px]"
          />
          <motion.div
            data-testid="bottom-sheet-panel"
            drag={fullMotion ? "y" : false}
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.55 }}
            dragSnapToOrigin
            initial={{ y: 56, opacity: 0, scale: 0.985 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 72, opacity: 0, scale: 0.985 }}
            transition={fullMotion ? SPRING_SHEET : { duration: 0.18, ease: EASE_OUT }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 96 || info.velocity.y > 560) close();
            }}
            style={{
              maxHeight:
                "min(88dvh, 720px, calc(100dvh - env(safe-area-inset-top, 0px) - 24px))",
              willChange: "transform, opacity",
            }}
            className="oremus-sheet-surface relative flex w-full flex-col overflow-hidden rounded-t-[28px] border-x-0 border-b-0 border-t border-hairline md:max-w-lg md:rounded-[26px] md:border"
          >
            <div
              data-testid="bottom-sheet-header"
              onPointerDown={startDrag}
              style={{ touchAction: fullMotion ? "none" : undefined }}
              className="shrink-0 px-5 pb-3 pt-2.5"
            >
              <div
                aria-hidden="true"
                className="mx-auto mb-2.5 h-1 w-11 rounded-full bg-ink/20"
              />
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-[1.4rem] font-medium leading-tight text-ink">
                  {title}
                </h2>
                <button
                  type="button"
                  aria-label="Close sheet"
                  onClick={close}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-muted hover:bg-elevated/70 hover:text-ink"
                >
                  <X className="h-5 w-5" strokeWidth={1.5} />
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
                    "calc(env(safe-area-inset-bottom, 0px) + 30px)",
                }}
              >
                <div ref={contentRef}>{children}</div>
              </div>
              <div
                aria-hidden="true"
                data-testid="bottom-sheet-scroll-fade"
                className={`pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-card via-card/80 to-transparent transition-opacity duration-200 ${
                  showScrollFade ? "opacity-100" : "opacity-0"
                }`}
              />
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
