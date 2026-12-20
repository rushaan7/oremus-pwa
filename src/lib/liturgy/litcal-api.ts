import { z } from "zod";

/**
 * Optional LiturgicalCalendarAPI v5 adapter.
 * https://litcal.johnromanodorazio.com/api/v5/calendar
 *
 * Strictly optional cross-check: the app is fully functional offline via
 * romcal. Responses are cached in localStorage with stale-while-revalidate
 * semantics; any failure silently falls back to the offline calendar.
 */

const LitCalEventSchema = z.object({
  event_key: z.string().optional(),
  name: z.string().optional(),
  date: z.string().optional(),
  color: z.array(z.string()).optional(),
  grade: z.number().optional(),
  grade_display: z.string().optional(),
});

const LitCalResponseSchema = z.object({
  litcal: z.array(LitCalEventSchema).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export type LitCalEvent = z.infer<typeof LitCalEventSchema>;

const CACHE_PREFIX = "oremus_litcal_";
const STALE_MS = 1000 * 60 * 60 * 24 * 7;

interface CacheEntry {
  fetchedAt: number;
  events: LitCalEvent[];
}

function readCache(year: number): CacheEntry | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${year}`);
    if (!raw) return null;
    return JSON.parse(raw) as CacheEntry;
  } catch {
    return null;
  }
}

function writeCache(year: number, events: LitCalEvent[]): void {
  try {
    const entry: CacheEntry = { fetchedAt: Date.now(), events };
    localStorage.setItem(`${CACHE_PREFIX}${year}`, JSON.stringify(entry));
  } catch {
    /* storage full/unavailable: adapter stays best-effort */
  }
}

async function fetchYear(year: number): Promise<LitCalEvent[] | null> {
  try {
    const res = await fetch(
      `https://litcal.johnromanodorazio.com/api/v5/calendar/${year}?return_type=json`,
      { headers: { Accept: "application/json" } },
    );
    if (!res.ok) return null;
    const parsed = LitCalResponseSchema.safeParse(await res.json());
    if (!parsed.success) return null;
    const events = parsed.data.litcal ?? [];
    writeCache(year, events);
    return events;
  } catch {
    return null;
  }
}

/**
 * Return LiturgicalCalendarAPI events for a year, or null when offline /
 * unavailable. Fresh cache is returned immediately; stale cache is returned
 * while a background refresh runs (stale-while-revalidate).
 */
export async function getLitCalYear(
  year: number,
): Promise<LitCalEvent[] | null> {
  if (typeof window === "undefined") return null;
  const cached = readCache(year);
  if (cached) {
    if (Date.now() - cached.fetchedAt > STALE_MS) {
      void fetchYear(year);
    }
    return cached.events;
  }
  return fetchYear(year);
}
