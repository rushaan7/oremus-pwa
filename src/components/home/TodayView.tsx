"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowRight,
  Bell,
  BookMarked,
  BookOpenText,
  CircleDot,
  Eye,
  Headphones,
  History,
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
import { formatCivilDate } from "@/lib/utils/date";
import type { RosarySession } from "@/types";
import { LiturgicalBadge } from "@/components/ui/LiturgicalBadge";
import { CardOrnament } from "@/components/ui/CardOrnament";
import { PaperCard } from "@/components/ui/PaperCard";
import { LiturgicalDial } from "@/components/ui/LiturgicalDial";
import { SearchLauncher } from "@/components/search/SearchLauncher";
import { BOOK_BY_ID, VERSION_BY_CODE, bibleHref } from "@/lib/bible/catalog";
import { vulgateToHebrew } from "@/lib/bible/psalm-bridge";
import {
  EMPTY_BIBLE_PROGRESS,
  readBibleProgress,
  subscribeBibleProgress,
} from "@/lib/bible/progress";

function subscribeMinuteTick(callback: () => void): () => void {
  const intervalId = window.setInterval(callback, 60_000);
  return () => window.clearInterval(intervalId);
}

function getClientDateBucket(): string {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
}

export function TodayView() {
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
  const primaryPsalmNumbering =
    VERSION_BY_CODE.get(primaryBibleVersion)?.psalmNumbering ?? "vulgate";
  const miserereChapter =
    primaryPsalmNumbering === "hebrew" ? (vulgateToHebrew(50)[0] ?? 50) : 50;
  const nextHour =
    clientDateBucket === "ssr"
      ? null
      : HOURS.find((h) => h.id === suggestedHour()) ?? HOURS[0];
  const dateParts = today ? today.monthDayYear.split(", ") : [];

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
      title: "Treasury of Prayers",
      detail: "Essential prayers, litanies, Stations & Examination",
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
      detail: "9 bilingual voice packs · 2,269 verified MP3s",
    },
    {
      href: "/progress",
      icon: History,
      title: "Prayer History",
      detail:
        prayerLogCount === null
          ? "Private streaks & history on this device"
          : `${prayerLogCount} completed chaplet${prayerLogCount === 1 ? "" : "s"} logged privately`,
    },
  ];

  return (
    <div className="oremus-stagger space-y-8">
      <header className="folio-hero folio-hero--today relative overflow-hidden px-5 pb-6 pt-7 sm:px-9 sm:pb-8 sm:pt-9">
        <svg
          aria-hidden="true"
          viewBox="0 0 220 220"
          className="pointer-events-none absolute -right-12 -top-14 h-72 w-72 text-gilt opacity-[0.16]"
        >
          <g className="hero-astrolabe">
            <circle cx="110" cy="110" r="92" fill="none" stroke="currentColor" strokeWidth="0.8" />
            <circle cx="110" cy="110" r="72" fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="1.5 6" />
            <circle cx="110" cy="110" r="50" fill="none" stroke="currentColor" strokeWidth="0.8" />
            <path d="M110 18v18M110 184v18M18 110h18M184 110h18" stroke="currentColor" strokeWidth="1" fill="none" />
            <circle cx="110" cy="110" r="32" fill="none" stroke="currentColor" strokeWidth="0.6" opacity="0.7" />
          </g>
          <path d="M110 56v108M72 92h76" stroke="currentColor" strokeWidth="1.4" fill="none" opacity="0.75" />
          <circle cx="110" cy="92" r="4.5" fill="var(--rubric)" opacity="0.85" />
          <circle cx="110" cy="110" r="2" fill="var(--gilt)" />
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
            <span className="gilt-text text-[11px] uppercase tracking-[0.22em]">
              {APP_CONFIG.whisper.accented}
            </span>
            <span className="ml-auto hidden font-serif text-[13px] italic tracking-[0.08em] text-faint sm:inline">
              Anno Domini
            </span>
          </div>
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-px w-7 bg-gradient-to-r from-transparent to-gilt/70" />
              <p className="eyebrow text-rubric">
                {today ? today.weekday : "Daily Sanctuary"}
              </p>
            </div>
            <h1 className="display-title font-serif text-[clamp(2.5rem,11.2vw,4.85rem)] font-medium leading-[0.9] text-ink">
              {today ? (dateParts[0] ?? today.monthDayYear) : "Today"}
            </h1>
            {dateParts[1] ? (
              <p className="flex items-center gap-3 font-serif text-[1rem] italic tracking-[0.18em] text-muted sm:text-[1.15rem]">
                <span>{dateParts[1]}</span>
                <span aria-hidden="true" className="gilt-hairline w-10 sm:w-14" />
              </p>
            ) : null}
            <p className="max-w-xl pt-1 text-sm leading-relaxed text-muted">
              {liturgicalDay
                ? `${liturgicalDay.nameEn} · ${liturgicalDay.rankNameEn}`
                : "Sacred Editorial Minimalism · English & Ecclesiastical Latin"}
            </p>
          </div>
        </div>
      </header>

      <section aria-label="Quick access" data-testid="quick-access" className="space-y-3">
        <div className="flex items-center justify-between gap-3 px-1">
          <p className="eyebrow text-faint">At your fingertips</p>
          <span className="text-[10px] uppercase tracking-[0.16em] text-faint">
            One tap
          </span>
        </div>
        <div className="quick-access-grid grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <SearchLauncher
            label="Search library"
            hint="Prayers · rites · Bible"
            testId="home-quick-search"
          />
          <Link
            href="/settings/audio"
            data-testid="quick-offline-audio"
            className="quick-action group flex min-h-[68px] items-center gap-3 rounded-2xl border border-hairline bg-card/85 px-3.5 py-2.5 text-ink shadow-[inset_0_1px_0_var(--codex-edge)]"
          >
            <span
              aria-hidden="true"
              className="quick-action__icon inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-page/70 text-rubric shadow-[inset_0_1px_0_var(--codex-edge)]"
            >
              <Headphones className="h-[17px] w-[17px]" strokeWidth={1.65} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-medium leading-tight text-ink">
                Offline audio
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                9 voice packs
              </span>
            </span>
          </Link>
          <Link
            href="/rosary?pocket=1"
            data-testid="quick-pocket-rosary"
            className="quick-action group flex min-h-[68px] items-center gap-3 rounded-2xl border border-hairline bg-card/85 px-3.5 py-2.5 text-ink shadow-[inset_0_1px_0_var(--codex-edge)]"
          >
            <span
              aria-hidden="true"
              className="quick-action__icon inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-page/70 text-rubric shadow-[inset_0_1px_0_var(--codex-edge)]"
            >
              <Eye className="h-[17px] w-[17px]" strokeWidth={1.65} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-medium leading-tight text-ink">
                Pocket Rosary
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                Eyes-free beads
              </span>
            </span>
          </Link>
          <Link
            href="/progress"
            data-testid="quick-prayer-history"
            className="quick-action group flex min-h-[68px] items-center gap-3 rounded-2xl border border-hairline bg-card/85 px-3.5 py-2.5 text-ink shadow-[inset_0_1px_0_var(--codex-edge)]"
          >
            <span
              aria-hidden="true"
              className="quick-action__icon inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-page/70 text-rubric shadow-[inset_0_1px_0_var(--codex-edge)]"
            >
              <History className="h-[17px] w-[17px]" strokeWidth={1.65} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-medium leading-tight text-ink">
                Prayer history
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-muted">
                Streaks &amp; log
              </span>
            </span>
          </Link>
        </div>
      </section>

      <PaperCard liturgicalRibbon padding="lg" className="office-spotlight relative overflow-hidden">
        <div
          aria-hidden="true"
          className="oremus-halo pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-liturgical/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-gilt/10 blur-3xl"
        />
        <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:text-left">
          <LiturgicalDial
            hour={nextHour?.id ?? "lauds"}
            size={104}
            className="h-24 w-24 shrink-0 sm:h-28 sm:w-28"
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <CardOrnament className="mx-auto sm:mx-0" />
            <p className="eyebrow text-rubric">Pray Right Now</p>
            <h2 className="font-serif text-[2rem] font-medium leading-[1.02] text-ink sm:text-4xl">
              {nextHour?.titleEn ?? "Liturgy of the Hours"}
            </h2>
            {nextHour?.titleLa ? (
              <p lang="la" className="font-serif text-[15px] italic text-muted">
                {nextHour.titleLa}
              </p>
            ) : null}
            <p className="text-sm leading-relaxed text-muted">
              {liturgicalDay
                ? `${liturgicalDay.seasonNameEn} · ${liturgicalDay.colorNameEn.charAt(0).toUpperCase() + liturgicalDay.colorNameEn.slice(1)}`
                : "All canonical hours, English & Ecclesiastical Latin."}
            </p>
          </div>
          <Link href="/office" className="btn-ink w-full sm:w-auto">
            <BookOpenText className="h-4 w-4 text-gilt" strokeWidth={1.6} />
            <span>Pray the Office</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
          </Link>
        </div>
      </PaperCard>

      {lastRead && lastReadBook ? (
        <PaperCard padding="lg" className="relative overflow-hidden">
          <span
            aria-hidden="true"
            className="absolute bottom-6 left-0 top-6 w-[3px] rounded-r-full bg-gradient-to-b from-liturgical via-gilt/70 to-transparent"
          />
          <div className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full bg-gilt/10 blur-2xl" aria-hidden="true" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <p className="eyebrow flex items-center gap-2 text-rubric">
                <BookMarked className="h-3.5 w-3.5" strokeWidth={1.7} />
                Continue reading
              </p>
              <h2 className="font-serif text-[1.7rem] font-medium leading-tight text-ink sm:text-3xl">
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
              className="btn-ink w-full sm:w-auto"
            >
              <span>Continue</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
            </Link>
          </div>
        </PaperCard>
      ) : (
        <PaperCard padding="lg" className="relative overflow-hidden">
          <span
            aria-hidden="true"
            className="absolute bottom-6 left-0 top-6 w-[3px] rounded-r-full bg-gradient-to-b from-liturgical via-gilt/70 to-transparent"
          />
          <div className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full bg-gilt/10 blur-2xl" aria-hidden="true" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <p className="eyebrow flex items-center gap-2 text-rubric">
                <BookMarked className="h-3.5 w-3.5" strokeWidth={1.7} />
                Begin with Scripture
              </p>
              <h2 className="font-serif text-[1.7rem] font-medium leading-tight text-ink sm:text-3xl">
                Psalm 50 · Miserere
              </h2>
              <p className="text-sm text-muted">
                A short psalm to begin your reading habit. Progress is saved privately on this device.
              </p>
            </div>
            <Link
              href={bibleHref(primaryBibleVersion, "PSA", miserereChapter)}
              data-testid="begin-psalm-50"
              className="btn-ink w-full sm:w-auto"
            >
              <span>Open Psalm 50</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
            </Link>
          </div>
        </PaperCard>
      )}

      <PaperCard padding="lg" className="relative overflow-hidden">
        <div className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-rubric/5 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="eyebrow text-rubric">
              {activeSession ? "Resume Your Prayer" : "Today's Rosary"}
            </p>
            <h2 className="font-serif text-[1.7rem] font-medium leading-tight text-ink sm:text-3xl">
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
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-hairline bg-page px-5 py-2 text-sm font-medium text-ink shadow-[inset_0_1px_0_var(--codex-edge)] hover:border-liturgical hover:bg-elevated"
          >
            <CircleDot className="h-4 w-4 text-liturgical" strokeWidth={1.6} />
            <span>{activeSession ? "Resume" : "Pray the Rosary"}</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
          </Link>
        </div>
      </PaperCard>

      <section aria-label="Quick tiles" className="space-y-3.5">
        <div className="flex items-end gap-3">
          <div>
            <p className="eyebrow text-faint">Index</p>
            <h2 className="font-serif text-[1.9rem] font-medium leading-none text-ink">Contents</h2>
          </div>
          <span className="section-rule flex-1 pb-1 text-[9.5px] uppercase tracking-[0.18em]" aria-hidden="true">
            <span>{String(tiles.length).padStart(2, "0")} volumes</span>
          </span>
        </div>
        <div className="codex-card divide-y divide-hairline/80 overflow-hidden rounded-[22px]">
          {tiles.map((tile, idx) => (
            <Link key={tile.title} href={tile.href} className="home-index-row group relative block">
              <div className="relative flex items-center gap-3.5 px-4 py-4 sm:gap-4 sm:px-6">
                <span className="tabular w-5 shrink-0 font-serif text-[15px] italic text-gilt">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-page/70 text-rubric shadow-[inset_0_1px_0_var(--codex-edge)] transition-colors duration-300 group-hover:border-liturgical group-hover:text-liturgical">
                  <tile.icon className="h-[17px] w-[17px]" strokeWidth={1.5} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-[1.14rem] font-medium leading-snug text-ink transition-colors group-hover:text-rubric sm:text-lg">
                    {tile.title}
                  </span>
                  <span className="mt-0.5 block text-[12.5px] leading-snug text-muted sm:text-[13px]">
                    {tile.detail}
                  </span>
                </span>
                <ArrowRight
                  className="home-index-arrow h-4 w-4 shrink-0 text-muted group-hover:text-ink"
                  strokeWidth={1.5}
                />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <footer className="relative border-t border-hairline pt-6 text-xs leading-relaxed text-muted">
        <span className="section-ornament absolute -top-[7px] left-1/2 -translate-x-1/2 bg-page px-2 text-[8.5px] uppercase tracking-[0.2em]">
          Finis
        </span>
        <p className="text-center font-medium text-ink/80">{APP_CONFIG.attribution.licenseBadge}</p>
        <p className="mt-1.5 text-center">{APP_CONFIG.attribution.privacyNote}</p>
      </footer>
    </div>
  );
}
