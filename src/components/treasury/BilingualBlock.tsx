"use client";

import { useSettingsStore } from "@/lib/store/settings";
import type { BilingualLines } from "@/lib/liturgy/office-schema";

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

export function BilingualBlock({ lines, activeLine = -1 }: { lines: BilingualLines; activeLine?: number }) {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const showLatinAccents = useSettingsStore((s) => s.showLatinAccents);
  const showChantMarkers = useSettingsStore((s) => s.showChantMarkers);
  const la = (t: string) => (showLatinAccents ? t : stripAccents(t));
  const clean = (t: string) =>
    showChantMarkers ? t.replace(/~/g, "") : t.replace(/[*†‡~]/g, "");

  const isPlaceholderOnly = (t: string) => !/[^\s~*†‡]/u.test(t);
  if (languageMode === "en") {
    return (
      <div className="space-y-2.5">
        {(lines.en.length ? lines.en : lines.la).map((line, i) => line && !isPlaceholderOnly(line) ? (
          <p key={i} lang="en" data-active-line={i === activeLine || undefined} className={`prayer-prose ${i === activeLine ? "rounded bg-elevated px-1 -mx-1" : ""}`}>
            <ChantText text={clean(line)} />
          </p>
        ) : null)}
      </div>
    );
  }
  if (languageMode === "la") {
    return (
      <div className="space-y-2.5">
        {lines.la.map((line, i) => line && !isPlaceholderOnly(line) ? (
          <p key={i} lang="la" data-active-line={i === activeLine || undefined} className={`prayer-prose ${i === activeLine ? "rounded bg-elevated px-1 -mx-1" : ""}`}>
            <ChantText text={clean(la(line))} />
          </p>
        ) : null)}
      </div>
    );
  }
  const enLines = lines.en;
  const laLines = lines.la;
  const count = Math.max(enLines.length, laLines.length);
  return (
    <div className="space-y-3">
      {Array.from({ length: count }, (_, i) =>
        isPlaceholderOnly(enLines[i] ?? "") && isPlaceholderOnly(laLines[i] ?? "") ? null : (
        <div key={i} data-active-line={i === activeLine || undefined} className={`grid gap-1.5 md:grid-cols-2 md:gap-6 ${i === activeLine ? "rounded bg-elevated px-1 -mx-1" : ""}`}>
          <p lang="en" className="prayer-prose">
            <ChantText text={clean(enLines[i] ?? "")} />
          </p>
          <p lang="la" className="prayer-prose text-ink/90">
            <ChantText text={clean(la(laLines[i] ?? ""))} />
          </p>
        </div>
      ))}
    </div>
  );
}
