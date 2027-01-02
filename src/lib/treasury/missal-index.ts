import type { LiturgicalDayInfo } from "@/lib/liturgy/calendar";

export interface MissalCitationEntry {
  titleEn: string;
  introit: string;
  gradual: string;
  epistle: string;
  gospel: string;
  source: string;
}

export interface MissalProperCitations {
  introit: string;
  gradual: string;
  epistle: string;
  gospel: string;
  offertory: string;
  communion: string;
  preface: string;
}

export interface MissalProperTexts {
  introit: string;
  collect: string;
  epistle: string;
  gradual: string;
  gospel: string;
  offertory: string;
  secret: string;
  preface: string;
  communion: string;
  postcommunion: string;
}

export interface MissalProper {
  id: string;
  titleEn: string;
  kind: "temporal" | "sanctoral";
  source: string;
  citations: MissalProperCitations;
  text: MissalProperTexts;
}

export interface MissalDayRow {
  properId: string;
  titleEn: string;
  kind: "temporal" | "sanctoral";
  weekdayFallback: boolean;
}

export interface MissalIndex {
  schemaVersion: number;
  edition: string;
  range?: { start: string; end: string };
  source: Record<string, unknown>;
  days: Record<string, MissalDayRow>;
  propers: Record<string, MissalProper>;
  temporal?: Record<string, MissalCitationEntry>;
  sanctoral?: Record<string, MissalCitationEntry>;
}

export interface ResolvedMissalReading extends MissalProperTexts {
  key: string;
  kind: "temporal" | "sanctoral";
  weekdayFallback: boolean;
  properId: string;
  titleEn: string;
  source: string;
  dayTitleEn: string;
  date: string;
  citations: MissalProperCitations;
}

/**
 * Resolve a civil date from the bundled complete 2026-2032 traditional 1962
 * day table. The table, not a runtime algorithm, chooses the proper for each
 * day; an unresolvable date returns null so the Missal screen can show its
 * explicit "not bundled" fallback rather than inventing a label.
 */
export function resolveMissalEntry(
  day: LiturgicalDayInfo,
  index: MissalIndex,
): ResolvedMissalReading | null {
  const row = index.days?.[day.date];
  if (!row) return null;
  const proper = index.propers?.[row.properId];
  if (!proper) return null;
  return {
    key: row.properId,
    kind: row.kind ?? proper.kind,
    weekdayFallback: row.weekdayFallback,
    properId: row.properId,
    titleEn: proper.titleEn,
    source: proper.source,
    dayTitleEn: row.titleEn || proper.titleEn,
    date: day.date,
    citations: proper.citations,
    introit: proper.text.introit,
    collect: proper.text.collect,
    epistle: proper.text.epistle,
    gradual: proper.text.gradual,
    gospel: proper.text.gospel,
    offertory: proper.text.offertory,
    secret: proper.text.secret,
    preface: proper.text.preface,
    communion: proper.text.communion,
    postcommunion: proper.text.postcommunion,
  };
}

let indexPromise: Promise<MissalIndex | null> | null = null;

/** Loaded on demand by the Missal route, never imported into the home bundle. */
export async function loadMissalIndex(): Promise<MissalIndex | null> {
  if (!indexPromise) {
    indexPromise = fetch("/data/missal/1962-index.json")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: MissalIndex | null) => {
        if (!data || data.schemaVersion !== 2 || !data.days || !data.propers) {
          indexPromise = null;
          return null;
        }
        return data;
      })
      .catch(() => {
        indexPromise = null;
        return null;
      });
  }
  return indexPromise;
}

/** For tests and diagnostics: expose the civil date used by the resolver. */
export function missalDateKey(day: LiturgicalDayInfo): string {
  return day.date;
}
