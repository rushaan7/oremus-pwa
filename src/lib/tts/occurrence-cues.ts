import type { TtsClip } from "./packs";

export interface DisplayRow {
  section: number;
  line: number;
  text: string;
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
    .replace(/[\u211f\u2123]/g, " ").replace(/[^\p{L}\p{N} ]/gu, " ").trim().replace(/^(v|r|V|R) /, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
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
  clips: Record<string, TtsClip>;  cues?: Record<string, string[]>; texts?: Record<string, string>;
}): OccurrenceStep[] {
  const byText = new Map<string, [string, TtsClip]>();
  for (const entry of Object.entries(args.clips)) {
    const text = args.texts?.[entry[0]];
    if (text) {
      const key = normalizeSpeakableText(text);
      if (!byText.has(key)) byText.set(key, entry);
    }
  }
  const steps: OccurrenceStep[] = [];
  args.rows.forEach((row, rowIndex) => {
    const cuePrefix = `cue:${args.pack}:${args.slug}-s${row.section}-l${row.line}:${args.lang}`; const cueClipId = Object.entries(args.cues ?? {}).find(([k]) => k === cuePrefix || k.startsWith(cuePrefix + ":"))?.[1][0]; const match = (cueClipId && args.clips[cueClipId] ? ([cueClipId, args.clips[cueClipId]] as [string, TtsClip]) : undefined) ?? (byText.get(normalizeSpeakableText(row.text)) ?? [...byText.entries()].find(([key]) => (key.startsWith(normalizeSpeakableText(row.text)) || (normalizeSpeakableText(row.text).startsWith("our father hail mary") && key.startsWith("our father who art")) || (normalizeSpeakableText(row.text).startsWith("pater noster ave maria") && key.startsWith("pater noster qui es"))))?.[1]);
    if (!match) return;
    const [clipId, clip] = match;
    steps.push({
      ...row,
      rowIndex,
      cue: `cue:${args.pack}:${args.slug}-s${row.section}-l${row.line}:${args.lang}`,
      clipId,
      file: clip.file,
    });
  });
  return steps;
}
