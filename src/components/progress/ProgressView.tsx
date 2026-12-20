"use client";

import { useEffect, useState } from "react";
import { getDb } from "@/lib/db/schema";
import { READING_PLANS } from "@/lib/bible/study";
import { PaperCard } from "@/components/ui/PaperCard";

export function ProgressView() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [plans, setPlans] = useState<Map<string, number>>(new Map());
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
  ];
  return (
    <div className="space-y-6">
      <header className="space-y-2 border-b border-hairline pb-5">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted">Private · On this device</p>
        <h1 className="font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl">Progress &amp; Prayer Log</h1>
        <p className="text-sm text-muted">Your prayer history never leaves this device unless you export or sync it.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([label, value]) => (
          <PaperCard key={label} padding="md" className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">{label}</p>
            <p className="font-serif text-3xl text-ink">{value ?? "—"}</p>
          </PaperCard>
        ))}
      </div>
      <section className="space-y-3">
        <h2 className="font-serif text-2xl font-normal text-ink">Reading Plans</h2>
        {READING_PLANS.map((plan) => (
          <PaperCard key={plan.id} padding="md" className="flex flex-wrap justify-between gap-2">
            <span className="font-serif text-lg text-ink">{plan.titleEn}</span>
            <span className="text-sm text-muted">{plans.get(plan.id) ?? 0}/{plan.schedule.length} days</span>
          </PaperCard>
        ))}
      </section>
    </div>
  );
}
