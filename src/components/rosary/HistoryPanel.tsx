"use client";

import { Trash2 } from "lucide-react";
import { deleteRosaryLog } from "@/lib/db";
import {
  buildCalendarHeatmap,
  computeStreakStats,
  formatDuration,
} from "@/lib/rosary/history";
import { cn } from "@/lib/utils/cn";
import type { RosaryLogEntry } from "@/types";
import { PaperCard } from "@/components/ui/PaperCard";

interface HistoryPanelProps {
  logs: RosaryLogEntry[];
  onChanged: () => Promise<void> | void;
}

function formatChapletLabel(entry: RosaryLogEntry): string {
  if (entry.chapletId === "divine-mercy") return "Divine Mercy Chaplet";
  if (entry.chapletId === "seven-sorrows") return "Seven Sorrows Chaplet";
  const setNames: Record<string, string> = {
    joyful: "Joyful Mysteries",
    sorrowful: "Sorrowful Mysteries",
    glorious: "Glorious Mysteries",
    luminous: "Luminous Mysteries",
  };
  return `Holy Rosary · ${setNames[entry.mysterySet] ?? entry.mysterySet}`;
}

export function HistoryPanel({ logs, onChanged }: HistoryPanelProps) {
  const stats = computeStreakStats(logs);
  const weeks = buildCalendarHeatmap(logs, 12);

  const handleDeleteLog = async (id: string) => {
    await deleteRosaryLog(id);
    await onChanged();
  };

  return (
    <div className="space-y-6">
      {/* Real Computed Streak Summary */}
      <div className="grid grid-cols-3 gap-3">
        <PaperCard padding="sm" className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
            Current Streak
          </p>
          <p className="font-serif text-2xl text-ink tabular-nums sm:text-3xl">
            {stats.currentStreak}
            <span className="ml-1 font-sans text-xs text-muted">
              {stats.currentStreak === 1 ? "day" : "days"}
            </span>
          </p>
        </PaperCard>

        <PaperCard padding="sm" className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
            Longest Streak
          </p>
          <p className="font-serif text-2xl text-ink tabular-nums sm:text-3xl">
            {stats.longestStreak}
            <span className="ml-1 font-sans text-xs text-muted">
              {stats.longestStreak === 1 ? "day" : "days"}
            </span>
          </p>
        </PaperCard>

        <PaperCard padding="sm" className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
            Completed
          </p>
          <p className="font-serif text-2xl text-ink tabular-nums sm:text-3xl">
            {stats.totalCompleted}
            <span className="ml-1 font-sans text-xs text-muted">
              ({stats.thisWeekCount} wk)
            </span>
          </p>
        </PaperCard>
      </div>

      {/* Calm 12-Week Calendar Heatmap */}
      <PaperCard padding="md" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-normal text-ink">
              Prayer Calendar
            </h2>
            <p className="text-xs text-muted">
              Past 12 weeks recorded locally in IndexedDB.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-muted">
            <span>Less</span>
            <span className="h-3 w-3 rounded-[2px] border border-hairline bg-page" />
            <span className="h-3 w-3 rounded-[2px] border border-hairline bg-liturgical/30" />
            <span className="h-3 w-3 rounded-[2px] border border-hairline bg-liturgical/65" />
            <span className="h-3 w-3 rounded-[2px] border border-hairline bg-liturgical" />
            <span>More</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div
            role="grid"
            aria-label="12-week Rosary completion heatmap"
            className="inline-flex items-start gap-1.5"
          >
            <div className="grid grid-rows-7 gap-1.5 pr-1 text-[10px] leading-[14px] text-muted">
              <span>S</span>
              <span>M</span>
              <span>T</span>
              <span>W</span>
              <span>T</span>
              <span>F</span>
              <span>S</span>
            </div>

            {weeks.map((week) => (
              <div
                key={week.weekIndex}
                className="grid grid-rows-7 gap-1.5"
              >
                {week.days.map((day) => (
                  <div
                    key={day.dateKey}
                    title={day.label}
                    aria-label={day.label}
                    className={cn(
                      "h-3.5 w-3.5 rounded-[2px] border",
                      day.isFuture
                        ? "border-hairline/40 bg-transparent"
                        : day.level === 0
                          ? "border-hairline bg-page"
                          : day.level === 1
                            ? "border-liturgical/40 bg-liturgical/30"
                            : day.level === 2
                              ? "border-liturgical/70 bg-liturgical/65"
                              : "border-liturgical bg-liturgical",
                      day.isToday && "ring-1 ring-ink/40 ring-offset-1 ring-offset-card",
                    )}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </PaperCard>

      {/* Real Log Entries or Honest Empty State */}
      <div className="space-y-3">
        <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
          Completed Chaplets
        </h3>

        {logs.length === 0 ? (
          <PaperCard padding="lg" className="text-center">
            <p lang="la" className="font-serif text-lg italic text-muted">
              Orémus
            </p>
            <p className="mt-2 text-sm text-muted">
              No completed chaplets recorded yet. Complete a Rosary, Divine Mercy,
              or Seven Sorrows chaplet to begin your local log.
            </p>
          </PaperCard>
        ) : (
          <div className="space-y-2.5">
            {logs.map((entry) => (
              <PaperCard
                key={entry.id}
                padding="sm"
                className="flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-serif text-lg text-ink">
                    {formatChapletLabel(entry)}
                  </p>
                  <p className="tabular-nums text-xs text-muted">
                    {new Date(entry.completedAt).toLocaleString([], {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}{" "}
                    · {formatDuration(entry.durationSeconds)} ·{" "}
                    <span className="capitalize">{entry.mode}</span>
                  </p>
                  {entry.intentionText ? (
                    <p className="text-xs italic text-muted">
                      Intention: {entry.intentionText}
                    </p>
                  ) : null}
                </div>

                <button
                  type="button"
                  aria-label={`Delete log from ${new Date(entry.completedAt).toLocaleDateString()}`}
                  onClick={() => void handleDeleteLog(entry.id)}
                  className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md border border-hairline bg-page text-muted hover:text-rubric"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </PaperCard>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
