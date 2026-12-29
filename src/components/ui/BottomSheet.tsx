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

const SCRIM_ENTER = { duration: 0.2, ease: [0.22, 1, 0.36, 1] as const };
const SCRIM_EXIT = { duration: 0.17, ease: [0.4, 0, 0.2, 1] as const };
const PANEL_ENTER = { duration: 0.26, ease: [0.16, 1, 0.3, 1] as const };
const PANEL_EXIT = { duration: 0.18, ease: [0.4, 0, 0.2, 1] as const };
const REDUCED_MOTION = { duration: 0.12, ease: [0.22, 1, 0.36, 1] as const };

function SheetScrim({
  onClose,
  reducedMotion,
}: {
  onClose: () => void;
  reducedMotion: boolean;
}) {
  return (
    <motion.button
      type="button"
      aria-label="Close"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{
        opacity: 0,
        transition: reducedMotion ? REDUCED_MOTION : SCRIM_EXIT,
      }}
      transition={reducedMotion ? REDUCED_MOTION : SCRIM_ENTER}
      className="sheet-scrim fixed inset-0 z-[79]"
    />
  );
}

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
    <>
      <AnimatePresence>
        {open ? (
          <SheetScrim
            key="oremus-sheet-scrim"
            onClose={close}
            reducedMotion={!fullMotion}
          />
        ) : null}
      </AnimatePresence>
      <AnimatePresence>
        {open ? (
          <motion.div
            key="oremus-sheet-panel"
            data-testid="bottom-sheet-panel"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            drag={fullMotion ? "y" : false}
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.03, bottom: 0.46 }}
            dragSnapToOrigin
            transformTemplate={(latest) => {
              const y = Number(latest.y);
              return `translate3d(0, ${Number.isFinite(y) ? y : 0}px, 0)`;
            }}
            initial={{ y: 72 }}
            animate={{ y: 0 }}
            exit={{
              y: 96,
              transition: fullMotion ? PANEL_EXIT : REDUCED_MOTION,
            }}
            transition={fullMotion ? PANEL_ENTER : REDUCED_MOTION}
            onDragEnd={(_, info) => {
              if (info.offset.y > 96 || info.velocity.y > 560) close();
            }}
            style={{
              maxHeight:
                "min(88dvh, 720px, calc(100dvh - env(safe-area-inset-top, 0px) - 24px))",
              willChange: "transform",
            }}
            className="oremus-sheet-surface fixed inset-x-0 bottom-0 z-[80] mx-auto flex w-full flex-col overflow-hidden rounded-t-[30px] border-x-0 border-b-0 border-t border-hairline md:inset-y-0 md:my-auto md:h-fit md:max-w-lg md:rounded-[28px] md:border"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-12 top-0 z-10 h-px bg-gradient-to-r from-transparent via-gilt/60 to-transparent"
            />
            <div
              data-testid="bottom-sheet-header"
              onPointerDown={startDrag}
              style={{ touchAction: fullMotion ? "none" : undefined }}
              className="shrink-0 px-5 pb-3 pt-3"
            >
              <div
                aria-hidden="true"
                className="sheet-handle mx-auto mb-3"
              />
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-[1.45rem] font-medium leading-tight text-ink">
                  {title}
                </h2>
                <button
                  type="button"
                  aria-label="Close sheet"
                  onClick={close}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-transparent text-muted hover:border-hairline hover:bg-elevated/70 hover:text-ink"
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
        ) : null}
      </AnimatePresence>
    </>,
    document.body,
  );
}
