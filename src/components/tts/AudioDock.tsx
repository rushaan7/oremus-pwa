"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
} from "lucide-react";
import { useAudioDockStore, type DockSession } from "@/lib/tts/dock";
import { DOCK_AUTO_COLLAPSE_MS, DockIdleTimer } from "@/lib/tts/dock-idle";
import type { TtsLanguage, TtsRate } from "@/lib/tts/controller";
import { useSettingsStore } from "@/lib/store/settings";
import { cn } from "@/lib/utils/cn";

const RATES: TtsRate[] = [0.85, 1, 1.25];
const SPRING_EXPAND = {
  type: "spring" as const,
  stiffness: 380,
  damping: 34,
  mass: 0.86,
};
const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const EASE_COLLAPSE = [0.4, 0, 0.2, 1] as const;
const RING_CIRCUMFERENCE = 2 * Math.PI * 23.5;
const ORB_ANCHOR = "calc(100% - 42px) calc(100% - 42px)";

function progressRatio(session: DockSession): number | null {
  if (typeof session.progress === "number" && Number.isFinite(session.progress)) {
    return Math.max(0, Math.min(1, session.progress));
  }
  if (
    typeof session.stepIndex === "number" &&
    typeof session.stepCount === "number" &&
    session.stepCount > 0
  ) {
    return Math.max(0, Math.min(1, (session.stepIndex + 1) / session.stepCount));
  }
  return null;
}

function ProgressRing({ ratio }: { ratio: number | null }) {
  if (ratio === null) return null;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className="audio-dock__play-ring pointer-events-none absolute -inset-[3px] h-[calc(100%+6px)] w-[calc(100%+6px)]"
    >
      <circle
        cx="24"
        cy="24"
        r="23.5"
        fill="none"
        stroke="var(--gilt)"
        strokeOpacity="0.24"
        strokeWidth="1.2"
      />
      <circle
        cx="24"
        cy="24"
        r="23.5"
        fill="none"
        stroke="var(--liturgical-active)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeDasharray={RING_CIRCUMFERENCE}
        strokeDashoffset={RING_CIRCUMFERENCE * (1 - ratio)}
        className="audio-dock__play-ring-value"
      />
    </svg>
  );
}

function PlayGlyph({ playing, preparing }: { playing: boolean; preparing: boolean }) {
  if (preparing) {
    return (
      <span
        aria-hidden="true"
        className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
      />
    );
  }
  return playing ? (
    <Pause className="h-4 w-4" strokeWidth={2} fill="currentColor" aria-hidden="true" />
  ) : (
    <Play className="ml-0.5 h-4 w-4" strokeWidth={2} fill="currentColor" aria-hidden="true" />
  );
}

export function AudioDock() {
  const session = useAudioDockStore((s) => s.session);
  const expanded = useAudioDockStore((s) => s.expanded);
  const setExpanded = useAudioDockStore((s) => s.setExpanded);
  const prefersReducedMotion = useReducedMotion();
  const motionPreference = useSettingsStore((s) => s.motionPreference);
  const dockRef = useRef<HTMLDivElement>(null);
  const idleTimerRef = useRef<DockIdleTimer | null>(null);
  const sessionId = session?.id;
  const sessionPlaying = session?.isPlaying;
  const sessionLanguage = session?.language;
  const sessionRate = session?.rate;

  useEffect(() => {
    document.body.classList.toggle("has-audio-dock", Boolean(session));
    return () => document.body.classList.remove("has-audio-dock");
  }, [session]);

  useEffect(() => {
    if (!expanded || !sessionId) return;
    const el = dockRef.current;
    if (!el) return;
    const timer = new DockIdleTimer(DOCK_AUTO_COLLAPSE_MS, () =>
      setExpanded(false),
    );
    idleTimerRef.current = timer;
    let pointerDown = false;
    let keyboardFocus = false;
    const sync = () => {
      if (pointerDown || keyboardFocus) timer.pause();
      else timer.reset();
    };
    timer.reset();
    const onPointerDown = () => {
      keyboardFocus = false;
      pointerDown = true;
      timer.pause();
    };
    const onPointerUp = () => {
      if (!pointerDown) return;
      pointerDown = false;
      sync();
    };
    const onKeyDown = () => {
      keyboardFocus = true;
      timer.pause();
    };
    const onFocusIn = () => {
      if (keyboardFocus) timer.pause();
      else timer.reset();
    };
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget instanceof Node && el.contains(event.relatedTarget)) {
        return;
      }
      keyboardFocus = false;
      sync();
    };
    const onInteract = () => {
      if (pointerDown || keyboardFocus) timer.pause();
      else timer.reset();
    };
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("click", onInteract);
    el.addEventListener("input", onInteract);
    el.addEventListener("keydown", onKeyDown);
    el.addEventListener("focusin", onFocusIn);
    el.addEventListener("focusout", onFocusOut);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      timer.cancel();
      if (idleTimerRef.current === timer) idleTimerRef.current = null;
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("click", onInteract);
      el.removeEventListener("input", onInteract);
      el.removeEventListener("keydown", onKeyDown);
      el.removeEventListener("focusin", onFocusIn);
      el.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [expanded, sessionId, setExpanded]);

  useEffect(() => {
    if (!expanded) return;
    // A drag to scroll on touch screens starts with pointerdown. Only a
    // completed, nearly stationary tap outside the dock collapses it.
    let start: { id: number; x: number; y: number } | null = null;
    const ignored = (target: EventTarget | null) =>
      !(target instanceof Element) ||
      Boolean(target.closest("[data-audio-dock], [data-jump-to-current]")) ||
      Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || ignored(event.target)) {
        start = null;
        return;
      }
      start = { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!start || start.id !== event.pointerId) return;
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      start = null;
      if (moved > 10) return;
      idleTimerRef.current?.cancel();
      setExpanded(false);
    };
    const onPointerCancel = () => {
      start = null;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      idleTimerRef.current?.cancel();
      setExpanded(false);
      document
        .querySelector<HTMLButtonElement>('[data-testid="audio-dock-expand"]')
        ?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerCancel, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerCancel, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [expanded, setExpanded]);

  // Play/pause, voice and rate changes count as dock activity.
  useEffect(() => {
    if (!expanded) return;
    idleTimerRef.current?.reset();
  }, [expanded, sessionLanguage, sessionPlaying, sessionRate]);

  if (!session) return null;

  const ratio = progressRatio(session);
  const instant = Boolean(prefersReducedMotion) || motionPreference === "off";
  const subtle = motionPreference === "subtle";
  const expandTransition = instant
    ? { duration: 0.001 }
    : subtle
      ? { duration: 0.18, ease: EASE_OUT }
      : SPRING_EXPAND;
  const collapseTransition = instant
    ? { duration: 0.001 }
    : { duration: subtle ? 0.15 : 0.24, ease: EASE_COLLAPSE };

  return (
    <div
      data-audio-dock
      ref={dockRef}
      className="pointer-events-none fixed bottom-[calc(5.15rem_+_env(safe-area-inset-bottom))] right-3 z-[46] lg:bottom-6 lg:right-6"
    >
      <motion.div
        data-testid="listen-bar"
        data-expanded={expanded ? "true" : "false"}
        data-playing={session.isPlaying ? "true" : "false"}
        className="pointer-events-none relative w-[min(92vw,360px)]"
      >
        {/* Full play bar — scales outward from / inward into the orb corner */}
        <motion.div
          aria-hidden={!expanded}
          inert={!expanded}
          data-playing={session.isPlaying ? "true" : "false"}
          animate={
            expanded
              ? { opacity: 1, scale: 1 }
              : { opacity: 0, scale: 0.14 }
          }
          initial={false}
          transition={expanded ? expandTransition : collapseTransition}
          style={{
            transformOrigin: ORB_ANCHOR,
            pointerEvents: expanded ? "auto" : "none",
            willChange: "transform, opacity",
          }}
          className="audio-dock relative w-full overflow-hidden rounded-[26px]"
        >
          <div className="audio-dock__halo" aria-hidden="true" />

          <div className="flex items-start justify-between gap-3 px-4 pb-2 pt-3.5">
            <div className="min-w-0">
              <p className="eyebrow mb-1 flex items-center gap-2 text-[10px] text-gilt">
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-block h-1.5 w-1.5 rounded-full",
                    session.isPlaying ? "bg-liturgical" : "bg-gilt/60",
                  )}
                />
                Now listening
              </p>
              <p className="truncate font-serif text-[18px] font-medium leading-snug text-ink">
                {session.title}
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                {session.subtitle ??
                  (session.installed
                    ? "Offline audio · verified"
                    : "Download the voice pack to listen offline")}
              </p>
            </div>
          </div>

          {ratio !== null ? (
            <div className="px-4">
              <div className="h-[5px] overflow-hidden rounded-full bg-ink/10">
                <motion.div
                  className="progress-gilt h-full rounded-full"
                  initial={false}
                  animate={{ scaleX: ratio }}
                  style={{ transformOrigin: "left" }}
                  transition={{ duration: 0.5, ease: EASE_OUT }}
                />
              </div>
              {typeof session.stepIndex === "number" && session.stepCount ? (
                <p className="tabular mt-1.5 text-right text-[10px] text-faint">
                  {Math.min(session.stepIndex + 1, session.stepCount)} / {session.stepCount}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-2 grid grid-cols-2 gap-3 px-4">
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
                Speed
              </p>
              <div className="flex gap-1.5" aria-label="Playback speed">
                {RATES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={session.rate === value}
                    onClick={() => session.onRateChange(value)}
                    className={cn(
                      "min-h-[40px] flex-1 rounded-full border text-[12px] tabular-nums transition-all",
                      session.rate === value
                        ? "border-liturgical bg-card font-semibold text-ink shadow-[inset_0_0_0_1px_var(--liturgical-active)]"
                        : "border-hairline bg-page/40 text-muted",
                    )}
                  >
                    {value}×
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">
                Voice
              </p>
              <div className="flex gap-1.5" aria-label="Spoken language">
                {(["en", "la"] as TtsLanguage[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={session.language === value}
                    onClick={() => session.onLanguageChange(value)}
                    className={cn(
                      "min-h-[40px] flex-1 rounded-full border text-[12px] uppercase tracking-[0.08em] transition-all",
                      session.language === value
                        ? "border-liturgical bg-card font-semibold text-ink shadow-[inset_0_0_0_1px_var(--liturgical-active)]"
                        : "border-hairline bg-page/40 text-muted",
                    )}
                  >
                    {value === "en" ? "EN" : "LA"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!session.installed ? (
            <p className="mt-3 flex items-center gap-1.5 px-4 text-[11px] leading-snug text-muted" role="status">
              <Volume2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
              <span>
                Audio isn’t downloaded yet.{" "}
                <Link
                  href={session.offlineAudioHref ?? "/settings/audio"}
                  className="font-medium text-ink underline decoration-hairline underline-offset-2"
                >
                  Open Offline Audio
                </Link>
              </span>
            </p>
          ) : session.statusText ? (
            <p className="mt-3 px-4 text-[11px] text-muted" role="status">
              {session.statusText}
            </p>
          ) : null}

          {session.error ? (
            <p
              role="alert"
              className="mx-4 mt-3 rounded-xl border border-rubric/40 bg-rubric/5 px-3 py-2 text-xs leading-relaxed text-rubric"
            >
              {session.error}
            </p>
          ) : null}

          <div className="flex items-center gap-2 px-4 pb-4 pt-3 pr-[78px]">
            <button
              type="button"
              aria-label="Previous"
              disabled={!session.onPrevious || session.prevNextDisabled}
              onClick={session.onPrevious}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-hairline bg-page/50 text-ink shadow-[inset_0_1px_0_var(--codex-edge)] disabled:opacity-35"
            >
              <SkipBack className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              aria-label="Next"
              disabled={!session.onNext || session.prevNextDisabled}
              onClick={session.onNext}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-hairline bg-page/50 text-ink shadow-[inset_0_1px_0_var(--codex-edge)] disabled:opacity-35"
            >
              <SkipForward className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </motion.div>

        {/* Persistent floating orb + compact expand/collapse affordance */}
        <div className="pointer-events-auto absolute bottom-3 right-3 z-20 h-[60px] w-[60px]">
          <button
            type="button"
            data-testid={session.toggleTestId ?? "dock-toggle"}
            aria-label={session.toggleLabel}
            aria-pressed={session.isPlaying}
            disabled={session.isPreparing}
            onClick={session.onToggle}
            className={cn(
              "audio-dock__orb inline-flex h-[60px] w-[60px] items-center justify-center rounded-full transition-[transform,background-color,color] active:scale-95 disabled:opacity-55",
              session.isPlaying
                ? "audio-orb-button"
                : "border border-hairline bg-card text-ink shadow-[var(--shadow-float),inset_0_1px_0_var(--codex-edge)] hover:bg-elevated",
            )}
          >
            <ProgressRing ratio={ratio} />
            <PlayGlyph playing={session.isPlaying} preparing={session.isPreparing} />
            <span className="sr-only">{session.toggleLabel}</span>
          </button>
          <button
            type="button"
            data-testid="audio-dock-expand"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse audio player" : "Expand audio player"}
            className="absolute bottom-0 right-[56px] z-10 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-hairline bg-card text-ink shadow-[0_4px_12px_-6px_rgba(0,0,0,0.45),inset_0_1px_0_var(--codex-edge)]"
            >
              {expanded ? (
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" strokeWidth={2} />
              )}
            </span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
