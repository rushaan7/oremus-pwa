"use client";

import { Play } from "lucide-react";
import { useSettingsStore } from "@/lib/store/settings";
import { normalizeSpeakableText } from "@/lib/tts/occurrence-cues";
import type { BilingualLines } from "@/lib/liturgy/office-schema";
import { cn } from "@/lib/utils/cn";

export function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function ChantText({ text }: { text: string }) {
  const normalized = text.replace(/\+/g, "†");
  const parts = normalized.split(/(V\/\.|R\/\.|V\.|R\.|Ant\.|[*†‡])/g);
  const cues = new Set(["V/.", "R/.", "V.", "R.", "Ant.", "*", "†", "‡"]);
  return (
    <>
      {parts.map((part, i) =>
        cues.has(part) ? (
          <span key={i} className="chant-cue">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

interface BilingualBlockProps {
  lines: BilingualLines;
  activeLine?: number;
  onPlayLine?: (lineIndex: number) => void;
  /**
   * Row indices resolved from the current playback queue. A Set gates play
   * affordances to resolved rows; null means the queue is still resolving;
   * undefined preserves the legacy "every speakable line" behavior.
   */
  playableLines?: ReadonlySet<number> | null;
  playLabel?: string;
}

export function BilingualBlock({
  lines,
  activeLine = -1,
  onPlayLine,
  playableLines,
  playLabel = "Play from this line",
}: BilingualBlockProps) {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const showLatinAccents = useSettingsStore((s) => s.showLatinAccents);
  const showChantMarkers = useSettingsStore((s) => s.showChantMarkers);
  const la = (t: string) => (showLatinAccents ? t : stripAccents(t));
  const clean = (t: string) =>
    showChantMarkers ? t.replace(/~/g, "") : t.replace(/[*†‡~]/g, "");
  const isSpeakableLine = (t: string) =>
    normalizeSpeakableText(clean(t)).length > 0;
  const canPlay = (index: number) =>
    Boolean(onPlayLine) &&
    (playableLines === undefined
      ? true
      : Boolean(playableLines?.has(index)));

  const renderPlay = (index: number, playable: boolean) => {
    if (!onPlayLine || !playable) return null;
    const active = index === activeLine;
    return (
      <button
        type="button"
        aria-label={`${playLabel} ${index + 1}`}
        onClick={() => onPlayLine(index)}
        className="line-play absolute left-0 top-0 inline-flex min-h-[44px] w-8 items-center justify-center text-muted hover:text-ink"
      >
        <span className="line-play__chip">
          {active ? (
            <span className="audio-bars text-current" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          ) : (
            <Play className="ml-[1px] h-[11px] w-[11px]" strokeWidth={2.1} fill="currentColor" aria-hidden="true" />
          )}
        </span>
      </button>
    );
  };

  const rowClass = (index: number, extra?: string) =>
    cn(
      "reading-line group/line relative -mx-2 px-2 py-1",
      onPlayLine && "pl-8 sm:pl-9",
      activeLine === index && "bg-liturgical-soft/60",
      extra,
    );

  if (languageMode === "en") {
    return (
      <div className="space-y-1.5">
        {(lines.en.length ? lines.en : lines.la).map((line, i) => {
          if (!isSpeakableLine(line)) return null;
          const playable = canPlay(i);
          return (
            <div
              key={i}
              data-active-line={i === activeLine || undefined}
              data-line-index={i}
              className={rowClass(i)}
            >
              {renderPlay(i, playable)}
              <p lang="en" className="prayer-prose">
                <ChantText text={clean(line)} />
              </p>
            </div>
          );
        })}
      </div>
    );
  }

  if (languageMode === "la") {
    return (
      <div className="space-y-1.5">
        {lines.la.map((line, i) => {
          if (!isSpeakableLine(line)) return null;
          const playable = canPlay(i);
          return (
            <div
              key={i}
              data-active-line={i === activeLine || undefined}
              data-line-index={i}
              className={rowClass(i)}
            >
              {renderPlay(i, playable)}
              <p lang="la" className="prayer-prose">
                <ChantText text={clean(la(line))} />
              </p>
            </div>
          );
        })}
      </div>
    );
  }

  const enLines = lines.en;
  const laLines = lines.la;
  const count = Math.max(enLines.length, laLines.length);
  return (
    <div className="space-y-1.5">
      {Array.from({ length: count }, (_, i) => {
        const enLine = enLines[i] ?? "";
        const laLine = laLines[i] ?? "";
        if (!isSpeakableLine(enLine) && !isSpeakableLine(laLine)) return null;
        const playable = canPlay(i);
        return (
          <div
            key={i}
            data-active-line={i === activeLine || undefined}
            data-line-index={i}
            className={rowClass(i, "grid gap-1.5 md:grid-cols-2 md:gap-7")}
          >
            {renderPlay(i, playable)}
            <p lang="en" className="prayer-prose">
              <ChantText text={clean(enLine)} />
            </p>
            <p lang="la" className="prayer-prose text-ink/90">
              <ChantText text={clean(la(laLine))} />
            </p>
          </div>
        );
      })}
    </div>
  );
}
