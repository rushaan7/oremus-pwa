"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { getDb } from "@/lib/db/schema";
import { READING_PLANS } from "@/lib/bible/study";
import {
  EMPTY_BIBLE_PROGRESS,
  readBibleProgress,
  resetBibleProgress,
  subscribeBibleProgress,
} from "@/lib/bible/progress";
import { PaperCard } from "@/components/ui/PaperCard";

export function ProgressView() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [plans, setPlans] = useState<Map<string, number>>(new Map());
  const bibleProgress = useSyncExternalStore(
    subscribeBibleProgress,
    readBibleProgress,
    () => EMPTY_BIBLE_PROGRESS,
  );
  const bibleChapters = Object.keys(bibleProgress.chapters).length;

  useEffect(() => {
    try {
      const db = getDb();
      Promise.all([
        db.rosaryLogs.count(),
        db.officeCompletions.count(),
        db.intentions.count(),
        db.highlights.count(),
        db.notes.count(),
        db.bookmarks.count(),
        db.readingPlans.toArray(),
      ])
        .then(([rosary, office, intentions, highlights, notes, bookmarks, planRows]) => {
          setCounts({ rosary, office, intentions, highlights, notes, bookmarks });
          setPlans(new Map(planRows.map((r) => [r.planId, r.completedDays.length])));
        })
        .catch(() => {});
    } catch {
      /* ignore */
    }
  }, []);
  const rows: [string, number | undefined][] = [
    ["Completed chaplets", counts.rosary],
    ["Hours prayed", counts.office],
    ["Intentions kept", counts.intentions],
    ["Verse highlights", counts.highlights],
    ["Verse notes", counts.notes],
    ["Bookmarks", counts.bookmarks],
    ["Bible chapters read", bibleChapters],
  ];
  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-[26px] border border-hairline bg-card/70 px-5 py-7 shadow-[var(--shadow-card)] sm:px-8 sm:py-9">
        <div className="space-y-2">
          <p className="eyebrow text-rubric">Private · On this device</p>
          <h1 className="display-title font-serif text-[2.25rem] font-medium leading-[1.04] text-ink sm:text-5xl">
            Progress &amp; Prayer Log
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted">
            Your prayer history never leaves this device unless you export or
            sync it.
          </p>
        </div>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([label, value]) => (
          <PaperCard key={label} padding="md" className="space-y-1">
            <p className="eyebrow text-muted">{label}</p>
            <p className="font-serif text-4xl font-medium text-ink">{value ?? "—"}</p>
          </PaperCard>
        ))}
      </div>
      {bibleChapters > 0 ? (
        <PaperCard padding="md" className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">
            {bibleChapters} chapter{bibleChapters === 1 ? "" : "s"} marked read in the Bible reader.
          </p>
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Reset Bible reading progress on this device?")) {
                resetBibleProgress();
              }
            }}
            className="inline-flex min-h-[44px] items-center rounded-full border border-hairline bg-page px-4 text-xs font-medium text-muted hover:border-rubric hover:text-rubric"
          >
            Reset reading progress
          </button>
        </PaperCard>
      ) : null}
      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-medium text-ink">Reading Plans</h2>
        {READING_PLANS.map((plan) => (
          <PaperCard key={plan.id} padding="md" className="flex flex-wrap justify-between gap-2">
            <span className="font-serif text-lg text-ink">{plan.titleEn}</span>
            <span className="tabular text-sm text-muted">
              {plans.get(plan.id) ?? 0}/{plan.schedule.length} days
            </span>
          </PaperCard>
        ))}
      </section>
    </div>
  );
}
