/**
 * Deterministic speakability sanitizer for TTS build units.
 * Display text is never mutated; this only derives the spoken form.
 * Returns null for lines that must not be spoken at all.
 */
const EXCLUDED_PATTERNS: RegExp[] = [
  /^\s*$/,
  /~/, // placeholder lines (e.g. name of the deceased)
  /^\s*(rubric|note)\s*:/i,
  /^\s*\[.*\]\s*$/, // bracketed rubric-only line
];

export interface SanitizeOptions {
  /** Examination checklist / confession instruction lines are never spoken. */
  exclude?: boolean;
}

export function sanitizeSpeakable(
  text: string,
  options: SanitizeOptions = {},
): string | null {
  if (options.exclude) return null;
  if (EXCLUDED_PATTERNS.some((pattern) => pattern.test(text))) return null;
  const spoken = text
    .replace(/ë/g, "e")
    .replace(/Ë/g, "E")
    .replace(/^\s*(?:Meditatio|Meditation)\s*:\s*/i, "")
    .replace(/^\s*\d+[a-z]?\s+(?=[A-ZÀ-Þ])/, "")
    .replace(/^\s*(?:V\.|R\.|V\/\.|R\/\.|Ant\.|℣\.?|℟\.?)\s*/u, "")
    .replace(
      /^\s*(?:Priest|People|All|Leader|Cantor|Choir|Server|Deacon|Bishop|Celebrant|Reader|Meditation)\s*:\s*/i,
      "",
    )
    .replace(/^\s*(?:Psalm|Verse|Antiphon)\s+\d+\s*[:.]\s*/i, "")
    .replace(/[*†‡+]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!spoken || !/[A-Za-zÀ-ÿæœÆŒ]/.test(spoken)) return null;
  return spoken;
}
