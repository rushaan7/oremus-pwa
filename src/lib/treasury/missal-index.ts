import { easterSunday } from "@/lib/liturgy/calendar-runtime";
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

const DAY = 86_400_000;
const monthDay = (iso: string) => iso.slice(5);

function utc(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y!, m! - 1, d!);
}
function iso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}
function add(ms: number, days: number): number {
  return ms + days * DAY;
}
function isSunday(ms: number): boolean {
  return new Date(ms).getUTCDay() === 0;
}
function previousSunday(ms: number): number {
  const dow = new Date(ms).getUTCDay();
  return add(ms, -dow);
}
function advent1(year: number): number {
  const christmas = Date.UTC(year, 11, 25);
  const dow = new Date(christmas).getUTCDay();
  return add(christmas, -(dow === 0 ? 28 : dow + 21));
}
function firstEpiphanySunday(year: number): number {
  const epiphany = Date.UTC(year, 0, 6);
  const dow = new Date(epiphany).getUTCDay();
  return add(epiphany, dow === 0 ? 7 : 7 - dow);
}

function sundayTemporalKey(ms: number): string | null {
  const year = new Date(ms).getUTCFullYear();
  const easter = easterSunday(year).getTime();
  const christmas = Date.UTC(year, 11, 25);
  const advent = advent1(year);
  const ash = add(easter, -46);
  const septuagesima = add(easter, -63);
  const palm = add(easter, -7);
  const pentecost = add(easter, 49);
  const trinity = add(easter, 56);
  const epiphanySunday = firstEpiphanySunday(year);

  if (ms >= advent && ms < christmas) {
    return `adv${Math.max(1, Math.min(4, Math.floor((ms - advent) / (7 * DAY)) + 1))}`;
  }
  if (ms >= christmas && ms < christmas + 7 * DAY) return "nat1";
  if (ms >= Date.UTC(year, 0, 1) && ms < epiphanySunday) return "nat2";
  if (ms >= epiphanySunday && ms < septuagesima) {
    const n = Math.floor((ms - epiphanySunday) / (7 * DAY)) + 1;
    return `epi${Math.max(1, Math.min(6, n))}`;
  }
  if (ms >= septuagesima && ms < ash) {
    const n = Math.floor((ms - septuagesima) / (7 * DAY)) + 1;
    if (n <= 3) return `quadp${n}`;
  }
  if (ms >= ash && ms < palm) {
    if (ms < add(ash, 4)) return "ash-wednesday";
    const n = Math.floor((ms - add(ash, 4)) / (7 * DAY)) + 1;
    return `quad${Math.max(1, Math.min(5, n))}`;
  }
  if (ms >= palm && ms < easter) return "quad6";
  if (ms >= easter && ms <= pentecost) {
    const week = Math.floor((ms - easter) / (7 * DAY));
    if (week === 0) return "pasc0";
    if (week >= 1 && week <= 7) return `pasc${week}`;
  }
  if (ms >= trinity) {
    const n = Math.floor((ms - trinity) / (7 * DAY)) + 1;
    return `pent${String(Math.max(1, Math.min(24, n))).padStart(2, "0")}`;
  }
  return null;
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
  return iso(utc(day.date));
}

// Legacy helper references kept for callers that import the old temporal math.
export {
  monthDay,
  isSunday,
  previousSunday,
  sundayTemporalKey,
};
