"use client";

import { useEffect, useState } from "react";
import { getLiturgicalMonth, type LiturgicalDayInfo } from "@/lib/liturgy/calendar";
import { PaperCard } from "@/components/ui/PaperCard";

export function CalendarView() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [days, setDays] = useState<LiturgicalDayInfo[]>([]);
  useEffect(() => {
    let active = true;
    getLiturgicalMonth(year, month)
      .then((d) => { if (active) setDays(d); })
      .catch(() => {});
    return () => { active = false; };
  }, [year, month]);
  const label = new Date(year, month, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
  const move = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
  };
  return (
    <div className="space-y-6">
      <header className="space-y-2 border-b border-hairline pb-5">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted">Ordo · General Roman Calendar</p>
        <h1 className="font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl">Liturgical Calendar</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => move(-1)} className="inline-flex min-h-[44px] items-center rounded-md border border-hairline bg-page px-3 text-sm text-ink hover:bg-card">← Prev</button>
          <span className="font-serif text-xl text-ink">{label}</span>
          <button type="button" onClick={() => move(1)} className="inline-flex min-h-[44px] items-center rounded-md border border-hairline bg-page px-3 text-sm text-ink hover:bg-card">Next →</button>
        </div>
      </header>
      <div className="space-y-2">
        {days.map((day) => (
          <PaperCard key={day.date} padding="md" className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="font-serif text-lg text-ink">{day.date.slice(8)} · {day.nameEn}</p>
              <p lang="la" className="text-sm italic text-muted">{day.nameLa}</p>
            </div>
            <p className="text-xs text-muted">
              {day.seasonNameEn} · {day.rankNameEn} · {day.colorNameEn} · Psalter Week {["I", "II", "III", "IV"][day.psalterWeek - 1]}
            </p>
          </PaperCard>
        ))}
        {!days.length ? <p className="text-sm text-muted">Loading calendar…</p> : null}
      </div>
    </div>
  );
}
