"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RotateCcw, Smartphone, Volume2, VolumeX, X } from "lucide-react";
import { pickLatinText } from "@/lib/rosary/packs";
import type { ChapletPlan, ChapletStep } from "@/lib/rosary/engine";
import { formatTimerClock } from "@/lib/rosary/history";
import { useSettingsStore } from "@/lib/store/settings";
import { cn } from "@/lib/utils/cn";
import { getTtsPlaybackState } from "@/lib/tts/controller";

interface PocketModeProps {
  plan: ChapletPlan;
  currentStep: ChapletStep;
  currentIndex: number;
  elapsedSeconds: number;
  intentionText?: string;
  wakeLockActive: boolean;
  wakeLockSupported: boolean;
  onAdvance: () => void;
  onRewind: () => void;
  onExit: () => void;
}

/**
 * Contemplative Eyes-Free Pocket Mode:
 * Minimal full-screen tap surface advancing on tap, with explicit rewind,
 * mute, wake-lock indicator, and reduced-motion-safe contrast.
 */
export function PocketMode({
  plan,
  currentStep,
  currentIndex,
  elapsedSeconds,
  intentionText,
  wakeLockActive,
  wakeLockSupported,
  onAdvance,
  onRewind,
  onExit,
}: PocketModeProps) {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const showLatinAccents = useSettingsStore((s) => s.showLatinAccents);
  const audioChimeEnabled = useSettingsStore((s) => s.audioChimeEnabled);
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const toggleBooleanPreference = useSettingsStore(
    (s) => s.toggleBooleanPreference,
  );

  const swipedRef = useRef(false);
  useEffect(()=>{document.body.dataset.overlay="pocket";return ()=>{delete document.body.dataset.overlay;};},[]);useEffect(()=>{const h=(e:KeyboardEvent)=>{if(e.key==="Escape")onExit();if(e.key==="Tab"){const els=[...document.querySelectorAll<HTMLElement>('[role="dialog"] button,[role="dialog"] input,[role="dialog"] a[href]')].filter(el=>el.offsetParent!==null);if(els.length){const f=els[0]!,l=els[els.length-1]!;if(e.shiftKey&&document.activeElement===f){e.preventDefault();l.focus();}else if(!e.shiftKey&&document.activeElement===l){e.preventDefault();f.focus();}}}};window.addEventListener("keydown",h);return ()=>window.removeEventListener("keydown",h);},[onExit]);
  const [audioState, setAudioState] = useState<{
    status: string;
    prepared: boolean;
    packState: string;
  }>(() => {
    try {
      const s = getTtsPlaybackState();
      return { status: s.status, prepared: s.prepared, packState: s.packState };
    } catch { return { status: "idle", prepared: false, packState: "unknown" }; }
  });
  useEffect(() => {
    const onAudioState = (event: Event) => {
      const detail = (event as CustomEvent<typeof audioState>).detail;
      if (detail) setAudioState(detail);
    };
    window.addEventListener("oremus:tts-state", onAudioState);
    return () => window.removeEventListener("oremus:tts-state", onAudioState);
  }, []);
  const [rippleKey, setRippleKey] = useState(0);
  const [rewindKey, setRewindKey] = useState(0);
  const lastRippleAt = useRef(0);
  const fireRipple = () => { const now = Date.now(); if (now - lastRippleAt.current < 120) return; lastRippleAt.current = now; setRippleKey((k) => k + 1); };
  const touchStartX = useRef<number | null>(null);

  const primaryLabel =
    languageMode === "la"
      ? pickLatinText(currentStep.roleTitle, showLatinAccents)
      : currentStep.roleTitle.en;

  const groupTitle = currentStep.groupContext
    ? languageMode === "la"
      ? pickLatinText(currentStep.groupContext.title, showLatinAccents)
      : currentStep.groupContext.title.en
    : languageMode === "la"
      ? pickLatinText(plan.title, showLatinAccents)
      : plan.title.en;

  const largeCountText =
    currentStep.beadInGroup != null && currentStep.groupBeadTotal != null
      ? `${currentStep.beadInGroup} / ${currentStep.groupBeadTotal}`
      : `${currentIndex + 1} / ${plan.totalSteps}`;

  const [bloomKey, setBloomKey] = useState(0);
  const prevRef = useRef({ index: currentIndex, group: groupTitle as string | undefined });
  useEffect(() => {
    const prev = prevRef.current;
    if (currentIndex > prev.index && groupTitle !== prev.group && prev.group !== undefined) {
      setBloomKey((k) => k + 1);
    }
    prevRef.current = { index: currentIndex, group: groupTitle };
  }, [currentIndex, groupTitle]);
  const isLastStep = currentIndex >= plan.totalSteps - 1;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pocket Eyes-Free Prayer Mode"
      className="fixed inset-0 z-[90] flex flex-col justify-between bg-page text-ink after:absolute after:inset-x-0 after:top-full after:h-[120px] after:bg-page"
    >
      {/* Top Pocket Header */}
      <header
        onClick={(e) => e.stopPropagation()}
        className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-3 sm:px-6"
      >
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-[0.14em] text-rubric">
            Pocket Mode · {formatTimerClock(elapsedSeconds)}
          </p>
          <p className="truncate text-xs text-muted">
            {wakeLockSupported
              ? wakeLockActive
                ? "Screen wake lock active"
                : "Screen wake lock paused"
              : "Screen wake lock unsupported in this browser"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleBooleanPreference("audioChimeEnabled")}
            aria-label={audioChimeEnabled ? "Mute bell chime" : "Enable bell chime"}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md border border-hairline bg-card px-3 text-xs font-medium text-ink hover:bg-elevated"
          >
            {audioChimeEnabled ? (
              <Volume2 className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <VolumeX className="h-4 w-4 text-muted" strokeWidth={1.5} />
            )}
          </button>

          <button
            type="button"
            onClick={() => toggleBooleanPreference("hapticsEnabled")}
            aria-pressed={hapticsEnabled}
            className={cn(
              "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium",
              hapticsEnabled
                ? "border-liturgical bg-card text-ink"
                : "border-hairline bg-card text-muted",
            )}
          >
            <Smartphone className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Haptics</span>
          </button>

          <button
            type="button"
            onClick={onExit}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border border-hairline bg-card px-3.5 text-sm font-medium text-ink hover:bg-elevated"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
            <span>Exit</span>
          </button>
        </div>
      </header>

      {/* Giant Tap-to-Advance Sanctuary Surface */}
      <div className="relative flex flex-1">
      {bloomKey > 0 ? (<span key={bloomKey} aria-hidden="true" className="oremus-ripple pointer-events-none absolute inset-0 z-0 shadow-[inset_0_0_60px_var(--liturgical-active)] opacity-20" />) : null}
      {rewindKey > 0 ? (<span key={`rw-${rewindKey}`} aria-hidden="true" className="oremus-ripple pointer-events-none absolute left-4 top-1/2 z-10 rounded-full border border-hairline bg-card px-3 py-1 text-xs text-ink">‹ Previous bead</span>) : null}
      {rippleKey > 0 ? (<span key={rippleKey} aria-hidden="true" className="oremus-ripple pointer-events-none absolute inset-0 m-auto h-40 w-40 rounded-full bg-liturgical/20" />) : null}
      <button
        type="button"
onClick={() => { fireRipple(); onAdvance(); }}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const deltaX = endX - touchStartX.current;
          touchStartX.current = null;
          if (deltaX > 64) {
            e.preventDefault();
            onRewind();
          }
        }}
        aria-label={
          isLastStep
            ? "Tap to complete chaplet"
            : `Tap anywhere to advance from ${primaryLabel}`
        }
        className="flex flex-1 cursor-pointer flex-col items-center justify-center px-6 py-8 text-center transition focus:outline-none motion-safe:active:scale-[0.995] motion-safe:active:opacity-90"
      >
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted">
          {currentStep.section === "group" && currentStep.groupNumber
            ? `${plan.chapletId === "seven-sorrows" ? "Sorrow" : "Decade"} ${currentStep.groupNumber} of ${plan.groupCount}`
            : currentStep.section === "opening"
              ? "Opening Prayers"
              : "Closing Prayers"}
        </p>

        <p
          lang={languageMode === "la" ? "la" : "en"}
          className="mt-2 max-w-[34ch] font-serif text-xl text-ink/90 sm:text-2xl"
        >
          {groupTitle}
        </p>

        <div className="my-8 font-serif text-6xl font-normal tracking-tight text-ink tabular-nums sm:text-7xl">
          {largeCountText}
        </div>

        <p
          lang={languageMode === "la" ? "la" : "en"}
          className="max-w-[32ch] font-serif text-2xl text-rubric sm:text-3xl"
        >
          {primaryLabel}
        </p>

        {intentionText ? (
          <p className="mt-5 max-w-[40ch] border-t border-hairline pt-3 text-xs text-muted">
            Intention: {intentionText}
          </p>
        ) : null}

        <p className="mt-8 text-xs text-muted">
          {isLastStep
            ? "Tap anywhere to complete chaplet"
            : "Tap anywhere to advance · Swipe right or press Rewind to go back"}
        </p>
      </button>
      {hapticsEnabled &&
      typeof navigator !== "undefined" &&
      typeof navigator.vibrate !== "function" ? (
        <input
          type="checkbox"
          aria-label="Tap to advance with haptic feedback"
          {...({ switch: "" } as Record<string, string>)}
          onChange={() => { if (!swipedRef.current) { fireRipple(); onAdvance(); } swipedRef.current = false; }}
          onTouchStart={(e) => { touchStartX.current = e.touches[0]?.clientX ?? null; }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const deltaX = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
            touchStartX.current = null;
            if (deltaX > 64) { swipedRef.current = true; setRewindKey((k) => k + 1); onRewind(); }
          }}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.001, margin: 0, cursor: "pointer" }}
        />
      ) : null}
      </div>

      {/* Bottom Rewind & Step Footer */}
      <button
        type="button"
        data-testid="pocket-audio-button"
        disabled={!audioState.prepared}
        onClick={(event) => {
          event.stopPropagation();
          window.dispatchEvent(new Event("oremus:tts-toggle"));
        }}
        className="min-h-[44px] w-full text-xs text-muted disabled:opacity-70"
      >
        {audioState.prepared
          ? audioState.status === "playing"
            ? "Pause audio"
            : "Play audio"
          : audioState.status === "preparing"
            ? "Preparing audio…"
            : "Download audio in Offline Audio — exit Pocket Mode to install"}
      </button><footer
        onClick={(e) => e.stopPropagation()}
        className="flex items-center gap-3 border-t border-hairline px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6"
      >
        <button
          type="button"
          onClick={onRewind}
          disabled={currentIndex === 0}
          className="inline-flex min-h-[52px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border border-hairline bg-card px-4 text-sm font-medium text-ink transition-colors hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-45"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
          <span>Rewind</span>
        </button>

        <div className="tabular-nums text-xs text-muted">
          Step {currentIndex + 1} / {plan.totalSteps}
        </div>
      </footer>
    </div>
    , document.body);
}
