import type { RosaryLogEntry } from "@/types";

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  totalCompleted: number;
  thisWeekCount: number;
  lastCompletedAt: string | null;
}

export interface HeatmapDayCell {
  dateKey: string;
  count: number;
  level: 0 | 1 | 2 | 3;
  isToday: boolean;
  isFuture: boolean;
  label: string;
}

export interface HeatmapWeekColumn {
  weekIndex: number;
  days: HeatmapDayCell[];
}

/** Format a Date or ISO timestamp into a local civil date key (`YYYY-MM-DD`). */
export function toLocalDateKey(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKeyUtcNoon(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return NaN;
  return Date.UTC(y, m - 1, d, 12, 0, 0);
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const ms = parseDateKeyUtcNoon(dateKey);
  if (Number.isNaN(ms)) return "";
  const shifted = new Date(ms + deltaDays * 86_400_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatReadableDate(dateKey: string): string {
  const ms = parseDateKeyUtcNoon(dateKey);
  if (Number.isNaN(ms)) return dateKey;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

/**
 * Compute real prayer streaks and summary totals from persisted `RosaryLogEntry` rows.
 * Returns zeros cleanly when there are no logs.
 */
export function computeStreakStats(
  logs: readonly RosaryLogEntry[],
  referenceDate: Date = new Date(),
): StreakStats {
  if (logs.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      totalCompleted: 0,
      thisWeekCount: 0,
      lastCompletedAt: null,
    };
  }

  const uniqueDates = new Set<string>();
  let lastCompletedAt: string | null = null;

  for (const entry of logs) {
    const key = toLocalDateKey(entry.completedAt);
    if (key) uniqueDates.add(key);
    if (!lastCompletedAt || entry.completedAt > lastCompletedAt) {
      lastCompletedAt = entry.completedAt;
    }
  }

  const todayKey = toLocalDateKey(referenceDate);
  const yesterdayKey = shiftDateKey(todayKey, -1);

  // Current streak: consecutive days ending today, or ending yesterday if today is not yet logged.
  let currentStreak = 0;
  let cursor = uniqueDates.has(todayKey)
    ? todayKey
    : uniqueDates.has(yesterdayKey)
      ? yesterdayKey
      : "";

  while (cursor && uniqueDates.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  // Longest streak across all recorded dates.
  const sortedDates = Array.from(uniqueDates).sort();
  let longestStreak = 0;
  let run = 0;
  let prevKey = "";

  for (const key of sortedDates) {
    if (prevKey && shiftDateKey(prevKey, 1) === key) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) {
      longestStreak = run;
    }
    prevKey = key;
  }

  // Count entries within the rolling 7-day window ending today.
  const weekStartKey = shiftDateKey(todayKey, -6);
  let thisWeekCount = 0;
  for (const entry of logs) {
    const key = toLocalDateKey(entry.completedAt);
    if (key && key >= weekStartKey && key <= todayKey) {
      thisWeekCount += 1;
    }
  }

  return {
    currentStreak,
    longestStreak,
    totalCompleted: logs.length,
    thisWeekCount,
    lastCompletedAt,
  };
}

/**
 * Build a calm Sunday-to-Saturday calendar heatmap for the past `weeks` weeks.
 */
export function buildCalendarHeatmap(
  logs: readonly RosaryLogEntry[],
  weeks: number = 12,
  referenceDate: Date = new Date(),
): HeatmapWeekColumn[] {
  const countsByDate = new Map<string, number>();
  for (const entry of logs) {
    const key = toLocalDateKey(entry.completedAt);
    if (key) {
      countsByDate.set(key, (countsByDate.get(key) ?? 0) + 1);
    }
  }

  const todayKey = toLocalDateKey(referenceDate);
  const todayDow = referenceDate.getDay(); // 0 = Sun .. 6 = Sat
  const endOfGridKey = shiftDateKey(todayKey, 6 - todayDow);
  const totalDays = weeks * 7;
  const startOfGridKey = shiftDateKey(endOfGridKey, -(totalDays - 1));

  const columns: HeatmapWeekColumn[] = [];
  for (let w = 0; w < weeks; w += 1) {
    const days: HeatmapDayCell[] = [];
    for (let d = 0; d < 7; d += 1) {
      const offset = w * 7 + d;
      const dateKey = shiftDateKey(startOfGridKey, offset);
      const isFuture = dateKey > todayKey;
      const count = isFuture ? 0 : (countsByDate.get(dateKey) ?? 0);
      const level: 0 | 1 | 2 | 3 =
        count <= 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : 3;

      days.push({
        dateKey,
        count,
        level,
        isToday: dateKey === todayKey,
        isFuture,
        label: isFuture
          ? `${formatReadableDate(dateKey)} (upcoming)`
          : `${formatReadableDate(dateKey)}: ${count} ${count === 1 ? "chaplet" : "chaplets"}`,
      });
    }
    columns.push({ weekIndex: w, days });
  }

  return columns;
}

/** Format elapsed seconds cleanly for timers and completion logs. */
export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) {
    return `${secs}s`;
  }
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

/** Format `MM:SS` timer display with leading zero for tabular numerals. */
export function formatTimerClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
