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
import { useReducedMotion } from "motion/react";
import { X } from "lucide-react";

type SheetPhase = "closed" | "pre" | "entering" | "open";

interface SheetTiming {
  enter: number;
  exit: number;
  scrimEnter: number;
  scrimExit: number;
  canDrag: boolean;
}

function getSheetTiming(reducedMotion: boolean): SheetTiming {
  const mode =
    typeof document !== "undefined"
      ? document.documentElement.dataset.motion ?? "full"
      : "full";
  if (reducedMotion || mode === "off") {
    return { enter: 0, exit: 0, scrimEnter: 0, scrimExit: 0, canDrag: false };
  }
  if (mode === "subtle") {
    return {
      enter: 220,
      exit: 170,
      scrimEnter: 180,
      scrimExit: 150,
      canDrag: false,
    };
  }
  return {
    enter: 360,
    exit: 260,
    scrimEnter: 280,
    scrimExit: 220,
    canDrag: true,
  };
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
  const prefersReducedMotion = useReducedMotion();
  const [showScrollFade, setShowScrollFade] = useState(false);
  const [phase, setPhase] = useState<SheetPhase>("closed");
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const scrimRef = useRef<HTMLButtonElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    lastY: number;
    lastTime: number;
    offset: number;
    velocity: number;
  } | null>(null);
  const dragCloseTimerRef = useRef<number | null>(null);
  const snapCleanupTimerRef = useRef<number | null>(null);

  const close = useCallback(() => {
    onClose();
  }, [onClose]);

  const updateScrollFade = useCallback(() => {
    const body = bodyRef.current;
    if (!body) return;
    const remaining = body.scrollHeight - body.clientHeight - body.scrollTop;
    setShowScrollFade(remaining > 8);
  }, []);

  // Keep the panel mounted through the exit glide, then release it.
  const displayedPhase: SheetPhase | "exiting" =
    open
      ? phase === "closed" || phase === "pre"
        ? "pre"
        : phase
      : phase === "closed"
        ? "closed"
        : "exiting";

  useEffect(() => {
    if (!open) return;
    document.body.classList.add("sheet-open");

    // The locked shell scrolls in <main>, not document.body. Lock that
    // scroller while a sheet is open; the sheet body remains independently
    // scrollable with overscroll containment.
    const main = document.querySelector<HTMLElement>("main");
    const lockCount = Number(document.body.dataset.sheetLockCount ?? "0") + 1;
    document.body.dataset.sheetLockCount = String(lockCount);
    if (lockCount === 1 && main) {
      document.body.dataset.sheetPrevOverflow = main.style.overflowY;
      main.style.overflowY = "hidden";
    }

    return () => {
      const nextCount = Math.max(
        0,
        Number(document.body.dataset.sheetLockCount ?? "1") - 1,
      );
      if (nextCount === 0) {
        delete document.body.dataset.sheetLockCount;
        document.body.classList.remove("sheet-open");
        if (main) {
          main.style.overflowY =
            document.body.dataset.sheetPrevOverflow ?? "";
          delete document.body.dataset.sheetPrevOverflow;
        }
      } else {
        document.body.dataset.sheetLockCount = String(nextCount);
      }
    };
  }, [open]);

  useEffect(() => {
    if (displayedPhase !== "pre") return;
    // Commit the offscreen starting frame, then release the glide on the next
    // painted frame so the sheet never snaps directly to open.
    let frameOne = 0;
    let frameTwo = 0;
    frameOne = requestAnimationFrame(() => {
      frameTwo = requestAnimationFrame(() => setPhase("entering"));
    });
    return () => {
      cancelAnimationFrame(frameOne);
      cancelAnimationFrame(frameTwo);
    };
  }, [displayedPhase]);

  useEffect(() => {
    if (displayedPhase !== "entering") return;
    const { enter } = getSheetTiming(Boolean(prefersReducedMotion));
    const timer = window.setTimeout(() => setPhase("open"), enter);
    return () => window.clearTimeout(timer);
  }, [displayedPhase, prefersReducedMotion]);

  useEffect(() => {
    if (displayedPhase !== "exiting") return;
    const { exit } = getSheetTiming(Boolean(prefersReducedMotion));
    const timer = window.setTimeout(() => setPhase("closed"), exit);
    return () => window.clearTimeout(timer);
  }, [displayedPhase, prefersReducedMotion]);

  useEffect(() => {
    return () => {
      if (dragCloseTimerRef.current !== null) {
        window.clearTimeout(dragCloseTimerRef.current);
      }
      if (snapCleanupTimerRef.current !== null) {
        window.clearTimeout(snapCleanupTimerRef.current);
      }
    };
  }, []);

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

  const timing = getSheetTiming(Boolean(prefersReducedMotion));

  const startDrag = (event: PointerEvent<HTMLElement>) => {
    if (
      !timing.canDrag ||
      displayedPhase !== "open" ||
      !panelRef.current
    ) {
      return;
    }
    if ((event.target as HTMLElement).closest("button")) return;
    const panel = panelRef.current;
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: performance.now(),
      offset: 0,
      velocity: 0,
    };
    if (typeof event.currentTarget.setPointerCapture === "function") {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    panel.style.animation = "none";
    panel.style.transition = "none";
    panel.style.transform = "translate3d(0, 0, 0)";
  };

  const moveDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || !panel || drag.pointerId !== event.pointerId) return;
    const offset = Math.max(0, event.clientY - drag.startY);
    const now = performance.now();
    const dt = Math.max(1, now - drag.lastTime);
    drag.velocity = (event.clientY - drag.lastY) / dt;
    drag.lastY = event.clientY;
    drag.lastTime = now;
    drag.offset = offset;
    panel.style.transform = `translate3d(0, ${offset}px, 0)`;
  };

  const endDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (
      typeof event.currentTarget.hasPointerCapture === "function" &&
      event.currentTarget.hasPointerCapture(event.pointerId)
    ) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const panel = panelRef.current;
    if (!panel) return;
    const dragTiming = getSheetTiming(Boolean(prefersReducedMotion));
    const dismiss = drag.offset > 96 || drag.velocity > 0.56;
    if (dismiss) {
      const height =
        panel.getBoundingClientRect().height || window.innerHeight || 1;
      const startPercent = Math.min(
        100,
        Math.max(0, (drag.offset / height) * 100),
      );
      panel.style.transition = "none";
      panel.style.transform = `translate3d(0, ${startPercent}%, 0)`;
      void panel.offsetHeight;
      panel.style.transition = `transform ${dragTiming.exit}ms cubic-bezier(0.32, 0.72, 0, 1)`;
      panel.style.transform = "translate3d(0, 100%, 0)";
      const scrim = scrimRef.current;
      if (scrim) {
        scrim.style.transition = `opacity ${dragTiming.scrimExit}ms cubic-bezier(0.4, 0, 0.2, 1)`;
        scrim.style.opacity = "0";
      }
      dragCloseTimerRef.current = window.setTimeout(() => {
        dragCloseTimerRef.current = null;
        onClose();
        setPhase("closed");
      }, dragTiming.exit);
      return;
    }
    const duration = Math.max(260, dragTiming.enter);
    panel.style.transition = `transform ${duration}ms cubic-bezier(0.22, 1, 0.36, 1)`;
    panel.style.transform = "translate3d(0, 0, 0)";
    const clear = () => {
      if (panelRef.current !== panel) return;
      if (snapCleanupTimerRef.current !== null) {
        window.clearTimeout(snapCleanupTimerRef.current);
        snapCleanupTimerRef.current = null;
      }
      panel.style.transition = "";
      panel.style.transform = "";
      panel.style.animation = "";
      if (scrimRef.current) {
        scrimRef.current.style.transition = "";
        scrimRef.current.style.opacity = "";
      }
    };
    panel.addEventListener("transitionend", clear, { once: true });
    snapCleanupTimerRef.current = window.setTimeout(clear, duration + 90);
  };

  if (typeof document === "undefined" || displayedPhase === "closed") {
    return null;
  }

  const panelPhaseClass =
    displayedPhase === "pre"
      ? "sheet-panel--pre"
      : displayedPhase === "entering"
        ? "sheet-panel--entering"
        : displayedPhase === "exiting"
          ? "sheet-panel--exiting"
          : "sheet-panel--open";
  const scrimPhaseClass =
    displayedPhase === "pre"
      ? "sheet-scrim--pre"
      : displayedPhase === "entering"
        ? "sheet-scrim--entering"
        : displayedPhase === "exiting"
          ? "sheet-scrim--exiting"
          : "sheet-scrim--open";

  return createPortal(
    <>
      <button
        ref={scrimRef}
        type="button"
        aria-label="Close"
        onClick={close}
        className={`sheet-scrim fixed inset-0 z-[79] ${scrimPhaseClass}`}
        style={{
          animationDuration: `${
            displayedPhase === "exiting"
              ? timing.scrimExit
              : displayedPhase === "entering"
                ? timing.scrimEnter
                : 0
          }ms`,
        }}
      />
      <div
        ref={panelRef}
        data-testid="bottom-sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`oremus-sheet-surface sheet-panel fixed inset-x-0 bottom-0 z-[80] mx-auto flex w-full flex-col overflow-hidden rounded-t-[30px] border-x-0 border-b-0 border-t border-hairline md:inset-y-0 md:my-auto md:h-fit md:max-w-lg md:rounded-[28px] md:border ${panelPhaseClass}`}
        style={{
          maxHeight:
            "min(88dvh, 720px, calc(100dvh - env(safe-area-inset-top, 0px) - 24px))",
          willChange: "transform",
          animationDuration: `${
            displayedPhase === "exiting" ? timing.exit : timing.enter
          }ms`,
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-12 top-0 z-10 h-px bg-gradient-to-r from-transparent via-gilt/60 to-transparent"
        />
        <div
          data-testid="bottom-sheet-header"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          style={{
            touchAction: timing.canDrag && displayedPhase === "open" ? "none" : undefined,
          }}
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
      </div>
    </>,
    document.body,
  );
}
