"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from "lucide-react";
import { useAudioDockStore, type DockSession } from "@/lib/tts/dock";
import type { TtsLanguage, TtsRate } from "@/lib/tts/controller";
import { cn } from "@/lib/utils/cn";

const RATES: TtsRate[] = [0.85, 1, 1.25];
const SPRING = { type: "spring" as const, stiffness: 430, damping: 38, mass: 0.8 };
const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const RING_CIRCUMFERENCE = 2 * Math.PI * 23.5;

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
  const dismissSession = useAudioDockStore((s) => s.dismissSession);

  useEffect(() => {
    document.body.classList.toggle("has-audio-dock", Boolean(session));
    return () => document.body.classList.remove("has-audio-dock");
  }, [session]);

  if (!session) return null;

  const ratio = progressRatio(session);
  const dismiss = () => {
    dismissSession(session.id);
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-3 bottom-[calc(5.1rem_+_env(safe-area-inset-bottom))] z-[46] mx-auto flex max-w-lg justify-center lg:inset-x-auto lg:bottom-6 lg:right-6 lg:mx-0 lg:w-[390px] lg:max-w-none lg:justify-end"
    >
      <motion.div
        layout
        data-testid="listen-bar"
        data-expanded={expanded ? "true" : "false"}
        data-playing={session.isPlaying ? "true" : "false"}
        transition={SPRING}
        style={{ willChange: "transform" }}
        className="audio-dock pointer-events-auto relative w-full overflow-hidden rounded-[26px]"
      >
        <div className="audio-dock__halo" aria-hidden="true" />

        {/* Collapsed mini-player */}
        <div className="relative flex items-center gap-2.5 px-2.5 py-2">
          <button
            type="button"
            data-testid={session.toggleTestId ?? "dock-toggle"}
            aria-label={session.toggleLabel}
            aria-pressed={session.isPlaying}
            disabled={session.isPreparing}
            onClick={session.onToggle}
            className={cn(
              "audio-dock__orb inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-55",
              session.isPlaying
                ? "audio-orb-button"
                : "border border-hairline bg-card text-ink shadow-[inset_0_1px_0_var(--codex-edge)] hover:bg-elevated",
            )}
          >
            <ProgressRing ratio={ratio} />
            <PlayGlyph playing={session.isPlaying} preparing={session.isPreparing} />
            <span className="sr-only">{session.toggleLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse audio player" : "Expand audio player"}
            className="flex min-h-[48px] min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-1 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate font-serif text-[15.5px] font-medium leading-tight text-ink">
                  {session.title}
                </span>
                {session.isPlaying ? (
                  <span className="audio-bars audio-bars--soft shrink-0 text-liturgical" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                ) : null}
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-muted">
                {session.isPreparing
                  ? "Preparing audio…"
                  : session.isPlaying
                    ? session.statusText ?? "Now playing"
                    : session.installed
                      ? session.toggleLabel
                      : "Audio not downloaded"}
              </span>
            </span>
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline/70 bg-page/40 text-muted"
            >
              {expanded ? (
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.9} />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.9} />
              )}
            </span>
          </button>
        </div>

        {/* Thin progress hairline on the collapsed dock */}
        {ratio !== null ? (
          <div
            className="absolute inset-x-4 bottom-0 h-[2px] overflow-hidden rounded-full bg-ink/10"
            aria-hidden="true"
          >
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-liturgical to-gilt"
              initial={false}
              animate={{ scaleX: ratio }}
              style={{ transformOrigin: "left" }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
            />
          </div>
        ) : null}

        {/* Expanded controls */}
        <AnimatePresence initial={false}>
          {expanded ? (
            <motion.div
              key="dock-expanded"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.38, ease: EASE_OUT }}
              className="overflow-hidden"
            >
              <div className="audio-expanded-panel px-4 pb-4 pt-3.5">
                <div className="flex items-start justify-between gap-3">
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
                    <p className="truncate font-serif text-[19px] font-medium leading-snug text-ink">
                      {session.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {session.subtitle ??
                        (session.installed ? "Offline audio · verified" : "Download the voice pack to listen offline")}
                    </p>
                  </div>
                  {session.dismissible !== false ? (
                    <button
                      type="button"
                      aria-label="Close audio player"
                      onClick={dismiss}
                      className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full border border-transparent text-muted hover:border-hairline hover:bg-elevated/70 hover:text-ink"
                    >
                      <X className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  ) : null}
                </div>

                {ratio !== null ? (
                  <div className="mt-3 space-y-1.5">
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
                      <p className="tabular text-right text-[10px] text-faint">
                        {Math.min(session.stepIndex + 1, session.stepCount)} / {session.stepCount}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <div className="relative mt-4 flex items-center justify-center gap-5">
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
                    aria-label={session.toggleLabel}
                    aria-pressed={session.isPlaying}
                    disabled={session.isPreparing}
                    onClick={session.onToggle}
                    className={cn(
                      "audio-dock__orb inline-flex min-h-[58px] min-w-[58px] items-center justify-center rounded-full transition-colors disabled:opacity-55",
                      session.isPlaying
                        ? "audio-orb-button"
                        : "border border-hairline bg-card text-ink shadow-[inset_0_1px_0_var(--codex-edge)]",
                    )}
                  >
                    <ProgressRing ratio={ratio} />
                    <PlayGlyph playing={session.isPlaying} preparing={session.isPreparing} />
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

                <div className="mt-4 grid grid-cols-2 gap-3">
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
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] leading-snug text-muted" role="status">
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
                  <p className="mt-3 text-center text-[11px] text-muted" role="status">
                    {session.statusText}
                  </p>
                ) : null}

                {session.error ? (
                  <p
                    role="alert"
                    className="mt-3 rounded-xl border border-rubric/40 bg-rubric/5 px-3 py-2 text-xs leading-relaxed text-rubric"
                  >
                    {session.error}
                  </p>
                ) : null}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

