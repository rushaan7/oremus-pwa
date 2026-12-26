"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  Bell,
  BookMarked,
  BookOpenText,
  CircleDot,
  Flame,
  Landmark,
  ScrollText,
} from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { getLatestActiveRosarySession } from "@/lib/db/rosary";
import { getDb } from "@/lib/db/schema";
import { getRecommendedMysterySet, loadStarterPacks } from "@/lib/rosary/packs";
import { getLiturgicalDay, type LiturgicalDayInfo } from "@/lib/liturgy/calendar";
import { HOURS, suggestedHour } from "@/lib/liturgy/office-engine";
import { useSettingsStore } from "@/lib/store/settings";
import { THEME_OPTIONS } from "@/lib/theme/tokens";
import { cn } from "@/lib/utils/cn";
import { formatCivilDate } from "@/lib/utils/date";
import type { LanguageMode, RosarySession, ThemeMode } from "@/types";
import { LiturgicalBadge } from "@/components/ui/LiturgicalBadge";
import { CardOrnament } from "@/components/ui/CardOrnament";
import { PaperCard } from "@/components/ui/PaperCard";
import { SegmentedToggle, type SegmentedOption } from "@/components/ui/SegmentedToggle";

const LANGUAGE_OPTIONS: readonly SegmentedOption<LanguageMode>[] = [
  { value: "en", label: "English" },
  { value: "la", label: "Latine" },
  { value: "parallel", label: "Parallel" },
];

function subscribeMinuteTick(callback: () => void): () => void {
  const intervalId = window.setInterval(callback, 60_000);
  return () => window.clearInterval(intervalId);
}

function getClientDateBucket(): string {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
}

export function TodayView() {
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const languageMode = useSettingsStore((s) => s.languageMode);
  const setLanguageMode = useSettingsStore((s) => s.setLanguageMode);
  const primaryBibleVersion = useSettingsStore((s) => s.primaryBibleVersion);

  const clientDateBucket = useSyncExternalStore(
    subscribeMinuteTick,
    getClientDateBucket,
    () => "ssr",
  );
  const today =
    clientDateBucket === "ssr" ? null : formatCivilDate(new Date());

  const [activeSession, setActiveSession] = useState<RosarySession | null>(null);
  const [liturgicalDay, setLiturgicalDay] = useState<LiturgicalDayInfo | null>(null);
  const [prayerLogCount, setPrayerLogCount] = useState<number | null>(null);
  const recommendedSetLabel = useMemo(() => {
    if (clientDateBucket === "ssr") return null;
    const loaded = loadStarterPacks();
    if (!loaded.ok) return null;
    const setId = getRecommendedMysterySet(loaded.packs.rosary);
    return loaded.packs.rosary.sets[setId].title.en;
  }, [clientDateBucket]);

  useEffect(() => {
    let active = true;
    getLiturgicalDay(new Date())
      .then((d) => { if (active) setLiturgicalDay(d); })
      .catch(() => {});
    getLatestActiveRosarySession()
      .then((session) => { if (active) setActiveSession(session); })
      .catch(() => { if (active) setActiveSession(null); });
    try {
      getDb()
        .rosaryLogs.count()
        .then((count) => { if (active) setPrayerLogCount(count); })
        .catch(() => {});
    } catch {
      /* IndexedDB unavailable */
    }
    return () => { active = false; };
  }, []);

  const isEastertide = liturgicalDay?.season.toLowerCase().includes("easter");
  const tiles = [
    {
      href: "/missal",
      icon: ScrollText,
      title: "Daily Mass Readings",
      detail: "Missal Companion & lectionary index",
    },
    {
      href: isEastertide ? "/prayers/regina-caeli" : "/prayers/angelus",
      icon: Bell,
      title: isEastertide ? "Regina Caeli" : "The Angelus",
      detail: isEastertide
        ? "Eastertide Marian antiphon"
        : "Morning, noon & evening incarnation prayer",
    },
    {
      href: "/bible",
      icon: BookMarked,
      title: "Bible",
      detail: `Sacred Scripture · ${primaryBibleVersion} & Vulgate parallel`,
    },
    {
      href: "/prayers",
      icon: Landmark,
      title: "Prayers & Rites",
      detail: "Treasury, litanies, blessings & Stations",
    },
    {
      href: "/rosary",
      icon: Flame,
      title: "History",
      detail:
        prayerLogCount === null
          ? "Private streaks & history on this device"
          : `${prayerLogCount} completed chaplet${prayerLogCount === 1 ? "" : "s"} logged privately`,
    },
  ];

  return (
    <div className="oremus-stagger space-y-8">
      <header className="space-y-5 border-b border-hairline pb-6">
        <div className="flex flex-wrap items-start gap-4">
          <LiturgicalBadge
            color={liturgicalDay?.color ?? "green"}
            label={liturgicalDay?.seasonNameEn ?? "Today"}
            detail={liturgicalDay ? `Psalter Week ${["I","II","III","IV"][liturgicalDay.psalterWeek-1]}` : "Offline"}
          />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted">
            {today ? today.weekday : "Daily Sanctuary"}
          </p>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            {today ? today.monthDayYear : "Today"}
          </h1>
          <p className="text-sm text-muted">
            {liturgicalDay
              ? `${liturgicalDay.nameEn} · ${liturgicalDay.rankNameEn}`
              : "Sacred Editorial Minimalism · English & Ecclesiastical Latin"}
          </p>
        </div>
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div role="radiogroup" aria-label="Theme surface" className="inline-flex flex-wrap items-center gap-2">
            {THEME_OPTIONS.map((option) => {
              const active = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setTheme(option.id as ThemeMode)}
                  className={cn(
                    "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors",
                    active
                      ? "border-liturgical bg-card font-medium text-ink"
                      : "border-hairline bg-page text-muted hover:bg-card hover:text-ink",
                  )}
                >
                  <span aria-hidden="true" className="theme-swatch h-3.5 w-3.5 rounded-full" style={{ backgroundColor: option.background }} />
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
          <SegmentedToggle label="Language display mode" value={languageMode} options={LANGUAGE_OPTIONS} onChange={setLanguageMode} />
        </div>
      </header>

      <PaperCard liturgicalRibbon padding="md" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <CardOrnament /><p className="eyebrow text-rubric">Pray Right Now</p>
            <h2 className="font-serif text-2xl font-normal text-ink">
              {HOURS.find((h) => h.id === suggestedHour())?.titleEn ?? "Liturgy of the Hours"}
            </h2>
            <p className="text-sm text-muted">
              {liturgicalDay
                ? `${liturgicalDay.seasonNameEn} · Violet vestments` .replace("Violet", liturgicalDay.color === "violet" ? "Violet" : liturgicalDay.colorNameEn.charAt(0).toUpperCase() + liturgicalDay.colorNameEn.slice(1))
                : "All canonical hours, English & Ecclesiastical Latin."}
            </p>
          </div>
          <Link href="/office" className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-elevated">
            <BookOpenText className="h-4 w-4" strokeWidth={1.5} />
            <span>Pray the Office</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>
      </PaperCard>

      <PaperCard padding="md" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-rubric">
              {activeSession ? "Resume Your Prayer" : "Today's Rosary"}
            </p>
            <h2 className="font-serif text-2xl font-normal text-ink">
              {activeSession
                ? activeSession.stepSummary ?? "Unfinished chaplet"
                : recommendedSetLabel ?? "The Holy Rosary"}
            </h2>
            <p className="tabular-nums text-sm text-muted">
              {activeSession
                ? `Step ${activeSession.beadIndex + 1}${activeSession.totalSteps ? ` of ${activeSession.totalSteps}` : ""} · saved on this device`
                : "Mysteries for today, with Divine Mercy and Seven Sorrows chaplets."}
            </p>
          </div>
          <Link href="/rosary" className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-elevated">
            <CircleDot className="h-4 w-4" strokeWidth={1.5} />
            <span>{activeSession ? "Resume" : "Pray the Rosary"}</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>
      </PaperCard>

      <section aria-label="Quick tiles" className="space-y-3">
        <h2 className="font-serif text-2xl font-normal text-ink">Contents</h2>
        <div className="divide-y divide-hairline border-t border-hairline">
          {tiles.map((tile) => (
            <Link key={tile.title} href={tile.href} className="block">
              <div className="flex items-baseline gap-4 py-4 transition-colors hover:bg-elevated">
                <tile.icon className="h-5 w-5 text-rubric" strokeWidth={1.5} />
                <h3 className="font-serif text-lg text-ink">{tile.title}</h3>
                <p className="text-sm text-muted">{tile.detail}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <footer className="border-t border-hairline pt-5 text-xs leading-relaxed text-muted">
        <p className="font-medium text-ink/80">{APP_CONFIG.attribution.licenseBadge}</p>
        <p className="mt-1">{APP_CONFIG.attribution.privacyNote}</p>
      </footer>
    </div>
  );
}
