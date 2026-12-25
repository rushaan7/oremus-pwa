"use client";

import Link from "next/link";
import type { TtsLanguage, TtsRate } from "@/lib/tts/controller";

export interface ListenBarSession {
  /** Main toggle label, e.g. Play / Pause / Resume / Download … to play. */
  toggleLabel: string;
  isPlaying: boolean;
  isPreparing: boolean;
  installed: boolean;
  statusText: string | null;
  error: string | null;
  language: TtsLanguage;
  rate: TtsRate;
  onToggle: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  prevNextDisabled?: boolean;
  onLanguageChange: (language: TtsLanguage) => void;
  onRateChange: (rate: TtsRate) => void;
}

const RATES: TtsRate[] = [0.85, 1, 1.25];

export default function ListenBar({
  session,
  toggleTestId = "listen-bar-button",
  offlineAudioHref = "/settings/audio",
}: {
  session: ListenBarSession;
  toggleTestId?: string;
  offlineAudioHref?: string;
}) {
  const {
    toggleLabel,
    isPlaying,
    isPreparing,
    installed,
    statusText,
    error,
    language,
    rate,
    onToggle,
    onPrevious,
    onNext,
    prevNextDisabled,
    onLanguageChange,
    onRateChange,
  } = session;

  return (
    <div
      data-testid="listen-bar"
      className="space-y-2 rounded-md border border-hairline bg-page/60 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-center gap-2">
        {onPrevious ? (
          <button
            type="button"
            aria-label="Previous cue"
            aria-disabled={prevNextDisabled || undefined}
            disabled={prevNextDisabled}
            onClick={onPrevious}
            className="min-h-[44px] shrink-0 rounded-md border border-hairline px-3 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            Previous
          </button>
        ) : null}
        <button
          type="button"
          data-testid={toggleTestId}
          aria-pressed={isPlaying}
          disabled={isPreparing}
          onClick={onToggle}
          className="min-h-[44px] min-w-0 flex-1 rounded-md border border-hairline px-3 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-55"
        >
          {toggleLabel}
        </button>
        {onNext ? (
          <button
            type="button"
            aria-label="Next cue"
            aria-disabled={prevNextDisabled || undefined}
            disabled={prevNextDisabled}
            onClick={onNext}
            className="min-h-[44px] shrink-0 rounded-md border border-hairline px-3 text-sm text-ink disabled:cursor-not-allowed disabled:opacity-45"
          >
            Next
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1" aria-label="Playback speed">
          {RATES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={rate === value}
              onClick={() => onRateChange(value)}
              className={`min-h-[44px] rounded-md border px-2.5 text-xs ${
                rate === value
                  ? "border-liturgical bg-elevated font-semibold text-ink"
                  : "border-hairline text-muted"
              }`}
            >
              {value}×
            </button>
          ))}
        </div>
        <div className="flex gap-1" aria-label="Spoken language">
          {(["en", "la"] as TtsLanguage[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={language === value}
              onClick={() => onLanguageChange(value)}
              className={`min-h-[44px] rounded-md border px-3 text-xs uppercase ${
                language === value
                  ? "border-liturgical bg-elevated font-semibold text-ink"
                  : "border-hairline text-muted"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      {!installed ? (
        <p className="text-center text-[11px] text-muted" role="status">
          Audio isn’t downloaded yet.{" "}
          <Link href={offlineAudioHref} className="font-medium text-ink underline">
            Open Offline Audio
          </Link>{" "}
          to install it for offline playback.
        </p>
      ) : statusText ? (
        <p className="text-center text-[11px] text-muted" role="status">
          {statusText}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-md border border-rubric/50 p-3 text-sm text-rubric">
          {error}
        </p>
      ) : null}
    </div>
  );
}
