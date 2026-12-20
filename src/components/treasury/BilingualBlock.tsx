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

export function BilingualBlock({ lines }: { lines: BilingualLines }) {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const showLatinAccents = useSettingsStore((s) => s.showLatinAccents);
  const showChantMarkers = useSettingsStore((s) => s.showChantMarkers);
  const la = (t: string) => (showLatinAccents ? t : stripAccents(t));
  const clean = (t: string) =>
    showChantMarkers ? t : t.replace(/[*†‡]/g, "");

  if (languageMode === "en") {
    return (
      <div className="space-y-2.5">
        {lines.en.map((line, i) => (
          <p key={i} lang="en" className="prayer-prose">
            <ChantText text={clean(line)} />
          </p>
        ))}
      </div>
    );
  }
  if (languageMode === "la") {
    return (
      <div className="space-y-2.5">
        {lines.la.map((line, i) => (
          <p key={i} lang="la" className="prayer-prose">
            <ChantText text={clean(la(line))} />
          </p>
        ))}
      </div>
    );
  }
  // Sentence-pair long prose so mobile Parallel interleaves EN/LA
  const splitSentences = (text: string): string[] =>
    text.length > 240
      ? (text.match(/[^.;:]+[.;:]+\s*/g) ?? [text]).map((t) => t.trim())
      : [text];
  const enLines = lines.en.flatMap(splitSentences);
  const laLines = lines.la.flatMap(splitSentences);
  const count = Math.max(enLines.length, laLines.length);
  return (
    <div className="space-y-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="grid gap-1.5 md:grid-cols-2 md:gap-6">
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
