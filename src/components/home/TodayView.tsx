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
  Headphones,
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
import { BOOK_BY_ID, VERSION_BY_CODE, bibleHref } from "@/lib/bible/catalog";
import {
  EMPTY_BIBLE_PROGRESS,
  readBibleProgress,
  subscribeBibleProgress,
} from "@/lib/bible/progress";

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
  const today = clientDateBucket === "ssr" ? null : formatCivilDate(new Date());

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

  const bibleProgress = useSyncExternalStore(
    subscribeBibleProgress,
    readBibleProgress,
    () => EMPTY_BIBLE_PROGRESS,
  );
  const lastRead = bibleProgress.last;
  const lastReadBook = lastRead ? BOOK_BY_ID.get(lastRead.bookId) : null;

  useEffect(() => {
    let active = true;
    getLiturgicalDay(new Date())
      .then((d) => {
        if (active) setLiturgicalDay(d);
      })
      .catch(() => {});
    getLatestActiveRosarySession()
      .then((session) => {
        if (active) setActiveSession(session);
      })
      .catch(() => {
        if (active) setActiveSession(null);
      });
    try {
      getDb()
        .rosaryLogs.count()
        .then((count) => {
          if (active) setPrayerLogCount(count);
        })
        .catch(() => {});
    } catch {
      /* IndexedDB unavailable */
    }
    return () => {
      active = false;
    };
  }, []);

  const isEastertide = liturgicalDay?.season.toLowerCase().includes("easter");
  const nextHour = HOURS.find((h) => h.id === suggestedHour()) ?? HOURS[0];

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
      href: "/rites",
      icon: Landmark,
      title: "Rituale Romanum",
      detail: "Blessings, the sick & dying, and the Rite of Major Exorcism",
    },
    {
      href: "/settings/audio",
      icon: Headphones,
      title: "Offline Audio",
      detail: "9 bilingual voice packs · 2,198 verified MP3s",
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
    <div className="oremus-stagger space-y-7">
      <header className="relative overflow-hidden rounded-[28px] border border-hairline bg-card/70 px-5 py-7 shadow-[var(--shadow-card)] sm:px-8 sm:py-10">
        <svg
          aria-hidden="true"
          viewBox="0 0 220 220"
          className="pointer-events-none absolute -right-10 -top-12 h-64 w-64 text-gilt opacity-[0.13]"
        >
          <circle cx="110" cy="110" r="88" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="110" cy="110" r="68" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 6" />
          <path d="M110 44v132M70 84h80" stroke="currentColor" strokeWidth="1.6" fill="none" />
          <circle cx="110" cy="84" r="5" fill="var(--rubric)" opacity="0.8" />
        </svg>
        <div className="relative space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <LiturgicalBadge
              color={liturgicalDay?.color ?? "green"}
              label={liturgicalDay?.seasonNameEn ?? "Today"}
              detail={
                liturgicalDay
                  ? `Psalter Week ${["I", "II", "III", "IV"][liturgicalDay.psalterWeek - 1]}`
                  : "Offline"
              }
            />
            <span className="gilt-text text-[11px] uppercase tracking-[0.2em]">
              {APP_CONFIG.whisper.accented}
            </span>
          </div>
          <div className="space-y-2">
            <p className="eyebrow text-muted">
              {today ? today.weekday : "Daily Sanctuary"}
            </p>
            <h1 className="display-title font-serif text-[2.5rem] font-medium leading-[0.98] text-ink sm:text-6xl">
              {today ? today.monthDayYear : "Today"}
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-muted">
              {liturgicalDay
                ? `${liturgicalDay.nameEn} · ${liturgicalDay.rankNameEn}`
                : "Sacred Editorial Minimalism · English & Ecclesiastical Latin"}
            </p>
          </div>
          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="radiogroup"
              aria-label="Theme surface"
              className="inline-flex flex-wrap items-center gap-2"
            >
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
                      "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-[13px] transition-all",
                      active
                        ? "border-liturgical bg-card font-medium text-ink shadow-[0_8px_20px_-16px_var(--liturgical-active)]"
                        : "border-hairline bg-page/60 text-muted hover:bg-card hover:text-ink",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="theme-swatch h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: option.background }}
                    />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
            <SegmentedToggle
              label="Language display mode"
              value={languageMode}
              options={LANGUAGE_OPTIONS}
              onChange={setLanguageMode}
            />
          </div>
        </div>
      </header>

      <PaperCard liturgicalRibbon padding="lg" className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="oremus-halo pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-liturgical/10 blur-2xl"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="space-y-2">
            <CardOrnament />
            <p className="eyebrow text-rubric">Pray Right Now</p>
            <h2 className="font-serif text-[2rem] font-medium leading-tight text-ink sm:text-4xl">
              {nextHour?.titleEn ?? "Liturgy of the Hours"}
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              {liturgicalDay
                ? `${liturgicalDay.seasonNameEn} · ${liturgicalDay.colorNameEn.charAt(0).toUpperCase() + liturgicDayColorRest(liturgicalDay.colorNameEn)}`
                : "All canonical hours, English & Ecclesiastical Latin."}
            </p>
          </div>
          <Link
            href="/office"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-liturgical bg-page px-5 py-2 text-sm font-medium text-ink hover:bg-elevated"
          >
            <BookOpenText className="h-4 w-4 text-liturgical" strokeWidth={1.5} />
            <span>Pray the Office</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>
      </PaperCard>

      {lastRead && lastReadBook ? (
        <PaperCard padding="lg" className="relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <p className="eyebrow text-rubric">Continue reading</p>
              <h2 className="font-serif text-2xl font-medium text-ink">
                {lastRead.bookId === "PSA" ? "Psalm" : lastReadBook.nameEn} {lastRead.chapter}
              </h2>
              <p className="text-sm text-muted">
                {VERSION_BY_CODE.get(lastRead.version)?.name ?? lastRead.version}
                {lastReadBook.nameLa ? (
                  <span lang="la" className="ml-2 font-serif italic">
                    {lastReadBook.nameLa}
                  </span>
                ) : null}
              </p>
            </div>
            <Link
              href={bibleHref(lastRead.version, lastRead.bookId, lastRead.chapter)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-hairline bg-page px-5 py-2 text-sm font-medium text-ink hover:bg-elevated"
            >
              <BookMarked className="h-4 w-4 text-liturgical" strokeWidth={1.5} />
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
          </div>
        </PaperCard>
      ) : null}

      <PaperCard padding="lg" className="relative overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="eyebrow text-rubric">
              {activeSession ? "Resume Your Prayer" : "Today's Rosary"}
            </p>
            <h2 className="font-serif text-2xl font-medium text-ink">
              {activeSession
                ? activeSession.stepSummary ?? "Unfinished chaplet"
                : recommendedSetLabel ?? "The Holy Rosary"}
            </h2>
            <p className="tabular text-sm text-muted">
              {activeSession
                ? `Step ${activeSession.beadIndex + 1}${activeSession.totalSteps ? ` of ${activeSession.totalSteps}` : ""} · saved on this device`
                : "Mysteries for today, with Divine Mercy and Seven Sorrows chaplets."}
            </p>
          </div>
          <Link
            href="/rosary"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-hairline bg-page px-5 py-2 text-sm font-medium text-ink hover:bg-elevated"
          >
            <CircleDot className="h-4 w-4 text-liturgical" strokeWidth={1.5} />
            <span>{activeSession ? "Resume" : "Pray the Rosary"}</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>
      </PaperCard>

      <section aria-label="Quick tiles" className="space-y-3">
        <div className="flex items-center gap-3">
          <h2 className="font-serif text-2xl font-medium text-ink">Contents</h2>
          <span className="section-rule flex-1" aria-hidden="true" />
        </div>
        <div className="divide-y divide-hairline overflow-hidden rounded-[18px] border border-hairline bg-card/50">
          {tiles.map((tile, idx) => (
            <Link key={tile.title} href={tile.href} className="group block">
              <div className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-elevated/50 sm:px-5">
                <span className="tabular w-5 shrink-0 text-[10px] font-semibold tracking-[0.12em] text-faint">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-page/70 text-rubric">
                  <tile.icon className="h-4 w-4" strokeWidth={1.5} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-lg font-medium leading-snug text-ink transition-colors group-hover:text-rubric">
                    {tile.title}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-muted">
                    {tile.detail}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-ink" strokeWidth={1.5} />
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

function liturgicDayColorRest(name: string): string {
  return name.slice(1);
}
