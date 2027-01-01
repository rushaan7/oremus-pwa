import { easterSunday } from "@/lib/liturgy/calendar-runtime";
import type { LiturgicalDayInfo } from "@/lib/liturgy/calendar";
import { resolveMissalProper } from "./readings";

export interface MissalCitationEntry {
  titleEn: string;
  introit: string;
  gradual: string;
  epistle: string;
  gospel: string;
  source: string;
}

export interface MissalIndex {
  schemaVersion: number;
  edition: string;
  source: Record<string, unknown>;
  temporal: Record<string, MissalCitationEntry>;
  sanctoral: Record<string, MissalCitationEntry>;
}

export interface ResolvedMissalReading extends MissalCitationEntry {
  key: string;
  kind: "temporal" | "sanctoral";
  weekdayFallback: boolean;
  properId: string;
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
    if (ms < add(ash, 4)) return "quad1";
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

function temporalKeyForDate(ms: number): { key: string; weekdayFallback: boolean } | null {
  const year = new Date(ms).getUTCFullYear();
  const easter = easterSunday(year).getTime();
  const ash = add(easter, -46);
  const epiphany = Date.UTC(year, 0, 6);
  const epiphanySunday = firstEpiphanySunday(year);
  if (ms === ash) return { key: "ash-wednesday", weekdayFallback: false };
  if (!isSunday(ms) && ms > epiphany && ms < epiphanySunday) {
    return { key: "epi1", weekdayFallback: true };
  }
  if (isSunday(ms)) {
    const key = sundayTemporalKey(ms);
    return key ? { key, weekdayFallback: false } : null;
  }
  const key = sundayTemporalKey(previousSunday(ms));
  return key ? { key, weekdayFallback: true } : null;
}

export function resolveMissalEntry(
  day: LiturgicalDayInfo,
  index: MissalIndex,
): ResolvedMissalReading | null {
  const ms = utc(day.date);
  const md = monthDay(day.date);
  const fixed = index.sanctoral[md];
  const fixedOverridesSunday =
    md === "12-25" || md === "01-01" || md === "01-06" || md === "08-15" || md === "11-01";
  if (fixed && (!isSunday(ms) || fixedOverridesSunday || day.rank === "SOLEMNITY")) {
    return {
      ...fixed,
      key: `sanctoral:${md}`,
      kind: "sanctoral",
      weekdayFallback: false,
      properId: day.id || md,
    };
  }
  const temporal = temporalKeyForDate(ms);
  const entry = temporal ? index.temporal[temporal.key] : undefined;
  if (!entry || !temporal) return null;
  const proper = resolveMissalProper(day);
  return {
    ...entry,
    key: `temporal:${temporal.key}`,
    kind: "temporal",
    weekdayFallback: temporal.weekdayFallback,
    properId: proper.properId,
  };
}

let indexPromise: Promise<MissalIndex | null> | null = null;

/** Loaded on demand by the Missal route, never imported into the home bundle. */
export async function loadMissalIndex(): Promise<MissalIndex | null> {
  if (!indexPromise) {
    indexPromise = fetch("/data/missal/1962-index.json")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: MissalIndex | null) => {
        if (!data || data.schemaVersion !== 1 || !data.temporal || !data.sanctoral) {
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
