import type { TtsClip } from "./packs";

export interface DisplayRow {
  section: number;
  line: number;
  text: string;
  cueText?: string;
  variant?: "male" | "female";
}

export interface OccurrenceStep extends DisplayRow {
  rowIndex: number;
  cue: string;
  clipId: string;
  file: string;
}

/** Match display text to the canonical spoken text stored on a clip. */
export function normalizeSpeakableText(text: string): string {
  return text
    .replace(/\bN\./gi, "")
    .replace(/^\s*(?:Meditatio|Meditation)\s*:\s*/i, "")
    .replace(/^\s*\d+[a-z]?\s+(?=[A-Z\u00c0-\u00de])/, "")
    .replace(/^\s*(?:V\.|R\.|\u211f\.?|\u2123\.?|Ant\.)\s*/u, "")
    .replace(
      /^\s*(?:Priest|People|All|Leader|Cantor|Choir|Server|Deacon|Bishop|Celebrant|Reader|Meditatio|Meditation)\s*:\s*/i,
      "",
    )
    .replace(/^\s*(?:Psalm|Verse|Antiphon)\s+\d+\s*[:.]\s*/i, "")
    .replace(/[\u211f\u2123]/g, " ")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .trim()
    .replace(/^(v|r|V|R) /, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/æ/g, "ae")
    .replace(/œ/g, "oe");
}

/**
 * Build one playback step per display row, in display order. Repeated lines
 * deliberately produce distinct occurrence cues (slug-s<section>-l<line>)
 * that resolve to the same shared clip, so highlighting and playback never
 * collapse repeats into a single step.
 */
export function buildOccurrenceQueue(args: {
  pack: string;
  slug: string;
  lang: "en" | "la";
  rows: readonly DisplayRow[];
  clips: Record<string, TtsClip>;
  cues?: Record<string, string[]>;
  texts?: Record<string, string>;
}): OccurrenceStep[] {
  const byText = new Map<string, [string, TtsClip]>();
  for (const entry of Object.entries(args.clips)) {
    const text = args.texts?.[entry[0]];
    if (text) {
      const key = normalizeSpeakableText(text);
      if (!byText.has(key)) byText.set(key, entry);
    }
  }
  const cueEntries = Object.entries(args.cues ?? {});
  const steps: OccurrenceStep[] = [];
  args.rows.forEach((row, rowIndex) => {
    const unitId = `${args.slug}-s${row.section}-l${row.line}${row.variant ? `-${row.variant}` : ""}`;
    const cuePrefix = `cue:${args.pack}:${unitId}:${args.lang}`;
    const cueClipId = cueEntries.find(
      ([k]) => k === cuePrefix || k.startsWith(cuePrefix + ":"),
    )?.[1][0];
    const norm = normalizeSpeakableText(row.cueText ?? row.text);
    const fallbackClipId = cueEntries.find(
      ([k]) => k.includes(`:${unitId}:${args.lang}:`),
    )?.[1][0];
    const match =
      (cueClipId && args.clips[cueClipId]
        ? ([cueClipId, args.clips[cueClipId]] as [string, TtsClip])
        : undefined) ??
      byText.get(norm) ??
      [...byText.entries()].find(
        ([key]) =>
          key.startsWith(norm) ||
          (norm.startsWith("our father hail mary") &&
            key.startsWith("our father who art")) ||
          (norm.startsWith("pater noster ave maria") &&
            key.startsWith("pater noster qui es")),
      )?.[1] ??
      (fallbackClipId && args.clips[fallbackClipId]
        ? ([fallbackClipId, args.clips[fallbackClipId]] as [string, TtsClip])
        : undefined);
    if (!match) return;
    const [clipId, clip] = match;
    steps.push({
      ...row,
      rowIndex,
      cue: cuePrefix,
      clipId,
      file: clip.file,
    });
  });
  return steps;
}
