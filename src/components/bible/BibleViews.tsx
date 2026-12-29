"use client";

import Link from "next/link";
import catalogData from "../../../public/data/bible/catalog.json";
const EXPECTED_CHAPTERS = (catalogData.books ?? []).reduce((n,b)=>n+(b.chapters||0),0) || Number.POSITIVE_INFINITY;
import { BottomSheet } from "@/components/ui/BottomSheet";
import { HapticTrigger } from "@/components/ui/HapticTrigger";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  HardDrive,
  Link2,
  RotateCcw,
  StickyNote,
  Trash2,
} from "lucide-react";
import {
  BIBLE_BOOKS,
  BIBLE_VERSIONS,
  BOOK_BY_ID,
  VERSION_BY_CODE,
  bibleHref,
  parseCitation,
} from "@/lib/bible/catalog";
import {
  deletePack,
  downloadPack,
  loadChapter,
  loadChapterCounts,
  packStats,
  type ChapterData,
} from "@/lib/bible/load";
import {
  DEUTEROCANONICAL_ADDITIONS,
  psalmBridgeLabel,
} from "@/lib/bible/psalm-bridge";
import { CROSS_REFS, READING_PLANS } from "@/lib/bible/study";
import {
  EMPTY_BIBLE_PROGRESS,
  isChapterRead,
  markChapterRead,
  readBibleProgress,
  rememberBiblePosition,
  resetBibleProgress,
  subscribeBibleProgress,
} from "@/lib/bible/progress";
import { getDb } from "@/lib/db/schema";
import { useSettingsStore } from "@/lib/store/settings";
import { PaperCard } from "@/components/ui/PaperCard";
import { RubricText } from "@/components/ui/RubricText";
import { cn } from "@/lib/utils/cn";
import type { HighlightTone } from "@/types";

const GROUPS = [
  "Pentateuch",
  "Historical",
  "Wisdom",
  "Prophets",
  "Gospels",
  "Acts",
  "Epistles",
  "Apocalypse",
] as const;

export function VersionBadges({ code }: { code: string }) {
  const version = VERSION_BY_CODE.get(code);
  if (!version) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {[version.canonBadge, version.license, version.source].map((badge) => (
        <span
          key={badge}
          className="inline-flex items-center rounded-full border border-hairline bg-page px-2 py-0.5 text-[11px] text-muted"
        >
          {badge}
        </span>
      ))}
    </span>
  );
}

export function BibleHome() {
  const router = useRouter();
  const version = useSettingsStore((s) => s.primaryBibleVersion);
  const setVersion = useSettingsStore((s) => s.setPrimaryBibleVersion);
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  const [translationsOpen, setTranslationsOpen] = useState(false);
  const [stats, setStats] = useState<
    Map<string, { verses: number; chapters: number; sizeBytes: number; installedAt: string }>
  >(new Map());
  const [downloading, setDownloading] = useState<string | null>(null);
  const [progress, setProgress] = useState("");
  const [planProgress, setPlanProgress] = useState<Map<string, number[]>>(
    new Map(),
  );
  const bibleProgress = useSyncExternalStore(
    subscribeBibleProgress,
    readBibleProgress,
    () => EMPTY_BIBLE_PROGRESS,
  );
  const lastRead = bibleProgress.last;
  const lastReadBook = lastRead ? BOOK_BY_ID.get(lastRead.bookId) : null;
  const lastReadTotalChapters = lastRead
    ? ((catalogData.books ?? []).find((b) => b.id === lastRead.bookId)?.chapters ?? 0)
    : 0;
  const lastReadBookRead = lastRead
    ? Object.values(bibleProgress.chapters).filter(
        (entry) =>
          entry.version === lastRead.version && entry.bookId === lastRead.bookId,
      ).length
    : 0;
  const totalChaptersRead = Object.keys(bibleProgress.chapters).length;
  const lastReadVersionName = lastRead
    ? VERSION_BY_CODE.get(lastRead.version)?.name ?? lastRead.version
    : "";
  const activeVersion = VERSION_BY_CODE.get(version);
  const activeVersionCode =
    activeVersion?.code === "VulgClementine"
      ? "VULG"
      : activeVersion?.code ?? version;

  const refresh = () => {
    packStats().then(setStats).catch(() => {});
  };
  useEffect(() => {
    loadChapterCounts().then(setCounts).catch(() => {});
    refresh();
    try {
      const db = getDb();
      db.readingPlans
        .toArray()
        .then((rows) =>
          setPlanProgress(
            new Map(rows.map((r) => [r.planId, r.completedDays])),
          ),
        )
        .catch(() => {});
    } catch {
      /* ignore */
    }
  }, []);

  const totalMb = [...stats.values()].reduce((a, s) => a + s.sizeBytes, 0);

  return (
    <div className="space-y-7">
      <header className="folio-hero relative px-5 pb-7 pt-7 sm:px-8 sm:pb-9 sm:pt-9">
        <svg
          aria-hidden="true"
          viewBox="0 0 200 200"
          className="pointer-events-none absolute -right-8 -top-10 h-56 w-56 text-liturgical opacity-[0.07]"
        >
          <path d="M40 48h56v104H40zM104 48h56v104h-56zM96 48v104" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <path d="M100 28v20M90 38h20" stroke="currentColor" strokeWidth="1.2" />
        </svg>
        <div className="relative space-y-2.5">
          <p className="eyebrow text-rubric">Sacred Scripture · Public Domain</p>
          <h1 className="display-title font-serif text-[clamp(2.4rem,10.5vw,3.6rem)] font-medium text-ink">
            Bible Reader
          </h1>
          <p lang="la" className="font-serif text-lg italic text-muted">
            Biblia Sacra · Vulgata Clementina &amp; Douay-Rheims
          </p>
        </div>
        <form
          className="relative mt-5 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const input = new FormData(e.currentTarget).get("ref");
            const parsed = parseCitation(String(input ?? ""));
            if (parsed) {
              router.push(
                bibleHref(version, parsed.bookId, parsed.chapter, parsed.verse),
              );
            }
          }}
        >
          <input
            name="ref"
            placeholder="Jump to reference — John 3:16, Ps 50, Sir 2:1-5"
            className="min-h-[48px] min-w-64 flex-1 rounded-full border border-hairline bg-page/70 px-5 text-sm text-ink shadow-[inset_0_1px_2px_rgba(60,40,20,0.05)] placeholder:text-muted focus:border-liturgical focus:outline-none"
            aria-label="Bible reference"
          />
          <button
            type="submit"
            className="btn-ink min-w-[88px]"
          >
            Open
          </button>
        </form>
      </header>

      {lastRead && lastReadBook ? (
        <PaperCard liturgicalRibbon padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="eyebrow text-rubric">Continue reading</p>
              <h2 className="font-serif text-2xl font-medium text-ink sm:text-3xl">
                {lastRead.bookId === "PSA" ? "Psalm" : lastReadBook.nameEn} {lastRead.chapter}
              </h2>
              <p className="text-sm text-muted">
                {lastReadVersionName}
                {lastReadTotalChapters > 0
                  ? ` · ${lastReadBookRead} of ${lastReadTotalChapters} chapters marked read`
                  : ""}
              </p>
            </div>
            <Link
              href={bibleHref(lastRead.version, lastRead.bookId, lastRead.chapter)}
              className="btn-ink w-full sm:w-auto"
            >
              <BookOpen className="h-4 w-4 text-gilt" strokeWidth={1.6} />
              <span>Open chapter</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
          {lastReadTotalChapters > 0 ? (
            <div>
              <div className="h-1.5 overflow-hidden rounded-full bg-ink/10">
                <div
                  className="progress-gilt h-full rounded-full transition-[width] duration-500"
                  style={{
                    width: `${Math.min(100, Math.round((lastReadBookRead / lastReadTotalChapters) * 100))}%`,
                  }}
                />
              </div>
            </div>
          ) : null}
        </PaperCard>
      ) : null}

      <PaperCard padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow text-faint">Reading progress</p>
            <p className="mt-1 text-sm text-ink">
              {totalChaptersRead === 0
                ? "No chapters marked read yet — open any chapter and tap Mark read."
                : `${totalChaptersRead} chapter${totalChaptersRead === 1 ? "" : "s"} marked read on this device`}
            </p>
          </div>
          {totalChaptersRead > 0 ? (
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Reset Bible reading progress on this device?")) {
                  resetBibleProgress();
                }
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-hairline bg-page/60 px-4 text-xs font-medium text-muted hover:border-rubric hover:text-rubric"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              Reset progress
            </button>
          ) : null}
        </div>
      </PaperCard>

      <section
        className="codex-card reading-folio overflow-hidden rounded-[22px]"
        aria-label="Translations"
      >
        <button
          type="button"
          aria-expanded={translationsOpen}
          aria-controls="bible-translations-panel"
          onClick={() => setTranslationsOpen((open) => !open)}
          className="flex min-h-[68px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5"
        >
          <span className="min-w-0">
            <span className="eyebrow block text-faint">Translations</span>
            <span className="mt-1 flex flex-wrap items-center gap-2 font-serif text-lg font-medium leading-tight text-ink sm:text-xl">
              <span className="truncate">
                {activeVersion?.name ?? version}
              </span>
              <span className="inline-flex shrink-0 items-center rounded-full border border-liturgical bg-liturgical-soft px-2 py-0.5 font-sans text-[10px] font-semibold tracking-[0.12em] text-ink">
                {activeVersionCode}
              </span>
            </span>
          </span>
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-page/60 text-muted transition-transform duration-300 [transition-timing-function:var(--ease-calm)]",
              translationsOpen && "rotate-180 text-ink",
            )}
          >
            <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
          </span>
        </button>
        <div
          id="bible-translations-panel"
          aria-hidden={!translationsOpen}
          inert={!translationsOpen}
          className="grid transition-[grid-template-rows,opacity] duration-300 [transition-timing-function:var(--ease-calm)] motion-reduce:transition-none"
          style={{
            gridTemplateRows: translationsOpen ? "1fr" : "0fr",
            opacity: translationsOpen ? 1 : 0,
            willChange: "grid-template-rows, opacity",
          }}
        >
          <div className="overflow-hidden">
            <div className="space-y-3 px-4 pb-5 sm:px-5">
              <div className="gilt-hairline" aria-hidden="true" />
              <div className="grid gap-3 lg:grid-cols-2">
                {BIBLE_VERSIONS.map((v) => {
                  const selected = version === v.code;
                  const code =
                    v.code === "VulgClementine" ? "VULG" : v.code;
                  return (
                    <PaperCard
                      key={code}
                      padding="md"
                      className={cn(
                        "relative space-y-2 transition-colors duration-300",
                        selected &&
                          "border-liturgical bg-liturgical-soft/60 shadow-[0_14px_30px_-24px_var(--liturgical-active),inset_0_1px_0_var(--codex-edge)]",
                      )}
                    >
                      {selected ? (
                        <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full border border-liturgical bg-card px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-liturgical shadow-[inset_0_1px_0_var(--codex-edge)]">
                          <Check className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
                          Active
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setVersion(v.code)}
                        className="w-full pr-20 text-left"
                        aria-pressed={selected}
                        aria-current={selected ? "true" : undefined}
                      >
                        <span className="font-serif text-lg text-ink">
                          {v.name}
                        </span>
                        <span className="ml-2 text-xs font-medium uppercase tracking-[0.14em] text-rubric">
                          {code}
                        </span>
                      </button>
                      <VersionBadges code={v.code} />
                      {v.note ? (
                        <p className="text-xs leading-relaxed text-muted">
                          {v.note}
                        </p>
                      ) : null}
                    </PaperCard>
                  );
                })}
              </div>
              <p className="text-xs leading-relaxed text-muted">
                No copyrighted translations are bundled or offered (no NABRE,
                RSV-2CE, NRSV, NIV, ESV or Nova Vulgata). Gospels + Psalms in DRC
                and Clementine Vulgate ship offline in the starter subset; other
                chapters load on demand or as full downloaded packs below.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-3" aria-label="Book drawer">
        <h2 className="font-serif text-2xl font-normal text-ink">
          Books · {version}
        </h2>
        {GROUPS.map((group) => (
          <div key={group} className="space-y-2">
            <h3 className="text-xs font-medium uppercase tracking-[0.16em] text-muted">
              {group}
            </h3>
            <div className="flex flex-wrap gap-2">
              {BIBLE_BOOKS.filter((b) => b.group === group).map((book) => (
                <Link
                  key={book.id}
                  href={bibleHref(version, book.id, 1)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-hairline bg-page px-3 text-sm text-ink hover:bg-card"
                >
                  {book.nameEn}
                  {book.deuterocanonical ? (
                    <span className="rounded-full border border-rubric px-1.5 text-[10px] font-medium text-rubric">
                      Deuterocanonical
                    </span>
                  ) : null}
                  {counts.get(book.id) ? (
                    <span className="text-[11px] text-muted">
                      {counts.get(book.id)} ch
                    </span>
                  ) : null}
                  {Object.values(bibleProgress.chapters).some(
                    (entry) => entry.version === version && entry.bookId === book.id,
                  ) ? (
                    <span
                      aria-label="Chapters marked read"
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-liturgical-soft text-liturgical"
                    >
                      <Check className="h-2.5 w-2.5" strokeWidth={2.5} />
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section className="oremus-sheet space-y-3" aria-label="Storage manager">
        <h2 className="flex items-center gap-2 font-serif text-2xl font-normal text-ink">
          <HardDrive className="h-5 w-5" strokeWidth={1.5} /> Pack &amp; Storage
          Manager
        </h2>
        <p className="text-sm text-muted">
          Downloaded packs live in IndexedDB on this device (
          {(totalMb / 1024 / 1024).toFixed(2)} MB used). Downloads write
          book-by-book with progress so the app never freezes.
        </p>
        {progress ? <p className="text-sm text-ink">{progress}</p> : null}
        <div className="grid gap-3 lg:grid-cols-2">
          {BIBLE_VERSIONS.map((v) => {
            const stat = stats.get(v.code);
            return (
              <PaperCard key={v.code} padding="md" className="space-y-2">
                <p className="font-serif text-lg text-ink">
                  {v.name}{" "}
                  <span className="text-xs tracking-[0.08em] text-rubric">
                    {v.code === "VulgClementine" ? "VULG" : v.code}
                  </span>
                </p>
                <p className="text-xs text-muted">
                  {stat
                    ? `Installed · ${stat.verses.toLocaleString()} verses · ${(stat.sizeBytes / 1024 / 1024).toFixed(2)} MB · ${new Date(stat.installedAt).toLocaleDateString()}`
                    : !v.helloaoId
                      ? "Requires local Scrollmapper import — not fetched from HelloAO."
                      : v.code === "DRC" || v.code === "VulgClementine"
                        ? "Starter included offline: Gospels & Psalms · Full 73-book pack not yet downloaded."
                        : "Not downloaded — chapters load on demand when online."}
                </p>
                {v.note ? (
                  <p className="text-xs leading-relaxed text-muted">{v.note}</p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={downloading !== null || !v.helloaoId}
                    onClick={async () => {
                      setDownloading(v.code);
                      try {
                        const result = await downloadPack(
                          v.code,
                          (done, total, bookId) =>
                            setProgress(
                              `Downloading ${v.code}: book ${done}/${total} (${bookId})…`,
                            ),
                        );
                        setProgress(
                          `${v.code} installed: ${result.books} books, ${result.verses.toLocaleString()} verses, ${(result.sizeBytes / 1024 / 1024).toFixed(2)} MB.`,
                        );
                        refresh();
                      } catch (err) {
                        setProgress(
                          `Download failed: ${err instanceof Error ? err.message : "unknown error"}`,
                        );
                      } finally {
                        setDownloading(null);
                      }
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-3 text-sm font-medium text-ink hover:bg-card disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" strokeWidth={1.5} />
                    {!v.helloaoId ? "Import-only" : stat ? (stat.chapters < EXPECTED_CHAPTERS ? "Resume download" : "Verify / Update") : "Download pack"}
                  </button>
                  {stat ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await deletePack(v.code);
                        setProgress(`${v.code} deleted from this device.`);
                        refresh();
                      }}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-rubric bg-page px-3 text-sm font-medium text-rubric hover:bg-card"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} /> Delete
                    </button>
                  ) : null}
                </div>
              </PaperCard>
            );
          })}
        </div>
      </section>

      <section className="space-y-3" aria-label="Reading plans">
        <h2 className="font-serif text-2xl font-normal text-ink">Reading Plans</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {READING_PLANS.map((plan) => {
            const done = planProgress.get(plan.id) ?? [];
            const nextDay =
              plan.schedule.findIndex((_, i) => !done.includes(i + 1)) + 1;
            return (
              <PaperCard key={plan.id} padding="md" className="space-y-2">
                <p className="font-serif text-lg text-ink">{plan.titleEn}</p>
                <p className="text-sm text-muted">{plan.description}</p>
                <p className="text-xs text-muted">
                  {done.length}/{plan.schedule.length} days complete
                </p>
                {nextDay > 0 ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-ink">
                      Day {nextDay}: {plan.schedule[nextDay - 1]?.join(", ")}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const next = [...done, nextDay];
                        try {
                          await getDb().readingPlans.put({
                            planId: plan.id,
                            completedDays: next,
                            currentDay: nextDay + 1,
                            startedAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                          });
                        } catch {
                          /* ignore */
                        }
                        setPlanProgress(
                          new Map(planProgress).set(plan.id, next),
                        );
                      }}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-3 text-sm font-medium text-ink hover:bg-card"
                    >
                      <Check className="h-4 w-4" strokeWidth={1.5} /> Mark day
                      done
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-rubric">Plan complete. Deo gratias.</p>
                )}
              </PaperCard>
            );
          })}
        </div>
      </section>
    </div>
  );
}

const TONES: { tone: HighlightTone; label: string; className: string }[] = [
  { tone: "ochre", label: "Ochre", className: "bg-[#E8D9A8]/70" },
  { tone: "sage", label: "Sage", className: "bg-[#C9D6BE]/70" },
  { tone: "slate", label: "Slate", className: "bg-[#C3CEDA]/70" },
  { tone: "rose", label: "Rose", className: "bg-[#E3C4C4]/70" },
];

/**
 * The Bible reader's own Aa sheet lives in its own component so opening it
 * only re-renders this small control surface, never the chapter's verse list.
 */
function BibleOptionsSheet({
  version,
  bookId,
  chapter,
  totalChapters,
  compareMode,
  onModeChange,
  parallelVersion,
  onParallelVersionChange,
  onParallelReset,
  onPreferredChange,
}: {
  version: string;
  bookId: string;
  chapter: number;
  totalChapters: number;
  compareMode: "single" | "compare";
  onModeChange: (mode: "single" | "compare") => void;
  parallelVersion: string;
  onParallelVersionChange: (version: string) => void;
  onParallelReset: () => void;
  onPreferredChange: (code: string) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Reading options"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-hairline bg-page font-serif text-sm text-ink hover:bg-elevated"
      >
        Aa
      </button>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Reading options"
      >
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-[44px] w-full min-w-0 max-w-full items-center gap-2 text-sm text-muted sm:w-auto">
            Version
            <select
              value={version}
              aria-label="Primary Bible version"
              className="min-h-[44px] w-full min-w-0 max-w-full flex-1 overflow-hidden text-ellipsis rounded-md border border-hairline bg-page px-3 text-sm text-ink"
              onChange={(e) => {
                onPreferredChange(e.target.value);
                router.push(bibleHref(e.target.value, bookId, chapter));
              }}
            >
              {BIBLE_VERSIONS.map((v) => (
                <option key={v.code} value={v.code} disabled={!v.helloaoId}>
                  {v.name}
                  {!v.helloaoId ? " — Import required" : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="flex w-full justify-center">
            <div
              className="grid w-full max-w-[260px] grid-cols-2 gap-1 rounded-full border border-hairline bg-page/60 p-1 shadow-[inset_0_1px_2px_rgba(60,40,20,0.06)]"
              role="group"
              aria-label="Bible reading mode"
            >
              {(["single", "compare"] as const).map((m) => (
                <HapticTrigger
                  key={m}
                  ariaLabel={m}
                  onAction={() => onModeChange(m)}
                  className={cn(
                    "flex min-h-[40px] w-full items-center justify-center rounded-full px-4 text-center text-sm capitalize transition-all",
                    compareMode === m
                      ? "bg-card font-medium text-ink shadow-[inset_0_1px_0_var(--codex-edge)]"
                      : "text-muted hover:text-ink",
                  )}
                >
                  {m}
                </HapticTrigger>
              ))}
            </div>
          </div>
          {compareMode === "compare" ? (
            <label className="flex min-h-[44px] w-full min-w-0 max-w-full items-center gap-2 text-sm text-muted sm:w-auto">
              Compare
              <select
                value={parallelVersion}
                onChange={(e) => {
                  if (e.target.value === "none") {
                    onModeChange("single");
                    return;
                  }
                  onModeChange("compare");
                  onParallelReset();
                  onParallelVersionChange(e.target.value);
                }}
                className="min-h-[44px] w-full min-w-0 flex-1 rounded-md border border-hairline bg-page px-3 text-sm text-ink sm:w-auto"
                aria-label="Parallel version"
              >
                <option value="none">None (Single version)</option>
                {BIBLE_VERSIONS.map((v) => (
                  <option key={v.code} value={v.code} disabled={v.code === version}>
                    {v.name}
                    {v.code === version ? " — current" : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {chapter > 1 ? (
            <HapticTrigger
              kind="transition"
              ariaLabel={`Previous chapter ${chapter - 1}`}
              onAction={() => {
                sessionStorage.setItem("oremus_ch_dir", "prev");
                router.push(bibleHref(version, bookId, chapter - 1));
              }}
              className="min-h-[44px] items-center rounded-md border border-hairline bg-page px-3 text-sm text-ink hover:bg-card"
            >
              ← Ch. {chapter - 1}
            </HapticTrigger>
          ) : null}
          {chapter < totalChapters ? (
            <HapticTrigger
              kind="transition"
              ariaLabel={`Next chapter ${chapter + 1}`}
              onAction={() => {
                sessionStorage.setItem("oremus_ch_dir", "next");
                router.push(bibleHref(version, bookId, chapter + 1));
              }}
              className="min-h-[44px] items-center rounded-md border border-hairline bg-page px-3 text-sm text-ink hover:bg-card"
            >
              Ch. {chapter + 1} →
            </HapticTrigger>
          ) : null}
          <Link
            href="/bible"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-3 text-sm text-ink hover:bg-card"
          >
            <BookOpen className="h-4 w-4" strokeWidth={1.5} /> All books
          </Link>
        </div>
      </BottomSheet>
    </>
  );
}

export function BibleReader({
  version,
  bookId,
  chapter,
}: {
  version: string;
  bookId: string;
  chapter: number;
}) {
  const router = useRouter();
  useEffect(()=>{let x=0,y=0;const ts=(e:TouchEvent)=>{x=e.touches[0]?.clientX??0;y=e.touches[0]?.clientY??0;};const te=(e:TouchEvent)=>{const dx=(e.changedTouches[0]?.clientX??0)-x;const dy=(e.changedTouches[0]?.clientY??0)-y;if(x<=24||Math.abs(dx)<70||Math.abs(dy)>Math.abs(dx)*0.6||document.documentElement.dataset.motion==="off")return;if(dx<0&&chapter<totalChaptersRef.current)router.push(bibleHref(version,bookId,chapter+1));if(dx>0&&chapter>1)router.push(bibleHref(version,bookId,chapter-1));};window.addEventListener("touchstart",ts,{passive:true});window.addEventListener("touchend",te,{passive:true});return ()=>{window.removeEventListener("touchstart",ts);window.removeEventListener("touchend",te);};},[router,version,bookId,chapter]);
  const [slideClass] = useState(() => {
    if (typeof window === "undefined") return "";
    const dir = window.sessionStorage.getItem("oremus_ch_dir");
    window.sessionStorage.removeItem("oremus_ch_dir");
    return dir === "next" ? "oremus-slide-r" : dir === "prev" ? "oremus-slide-l" : "";
  });
  const setPreferred = useSettingsStore((s) => s.setPrimaryBibleVersion);
  const totalChaptersRef=useRef((catalogData.books??[]).find((b)=>b.id===bookId)?.chapters ?? chapter); const [primary, setPrimary] = useState<ChapterData | null>(null);
  const [sheet, setSheet] = useState<null | "chapters">(null);
  const [parallelVersion, setParallelVersion] = useState(
    version === "VulgClementine" ? "DRC" : "VulgClementine",
  );
  const [parallel, setParallel] = useState<ChapterData | null>(null);
  // Bible reading mode is decoupled from the global prayer language toggle.
  const [compareMode, setCompareMode] = useState<"single" | "compare">(() =>
    typeof window !== "undefined" &&
    window.localStorage.getItem("oremus_bible_mode") === "compare"
      ? "compare"
      : "single",
  );
  const setMode = (m: "single" | "compare") => {
    setCompareMode(m);
    try { window.localStorage.setItem("oremus_bible_mode", m); } catch {}
  };
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  const [selected, setSelected] = useState<number | null>(null);
  const [highlights, setHighlights] = useState<Map<number, HighlightTone>>(
    new Map(),
  );
  const [bookmarked, setBookmarked] = useState<Set<number>>(new Set());
  const [notes, setNotes] = useState<Map<number, string>>(new Map());
  const [noteDraft, setNoteDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  const chapterKey = `${version}:${bookId}:${chapter}`;
  const [prevChapterKey, setPrevChapterKey] = useState(chapterKey);
  if (prevChapterKey !== chapterKey) {
    setPrevChapterKey(chapterKey);
    setPrimary(null); setParallel(null); setSelected(null); setNoteDraft("");
  }
  useEffect(() => { const t=setTimeout(()=>setLoadTimedOut(true),9000); return ()=>clearTimeout(t); }, [version, bookId, chapter]);
  const book = BOOK_BY_ID.get(bookId);
  const versionMeta = VERSION_BY_CODE.get(version);
  const progress = useSyncExternalStore(
    subscribeBibleProgress,
    readBibleProgress,
    () => EMPTY_BIBLE_PROGRESS,
  );
  const chapterRead = isChapterRead(progress, version, bookId, chapter);

  useEffect(() => {
    rememberBiblePosition(version, bookId, chapter);
  }, [version, bookId, chapter]);

  useEffect(() => {
    const main = document.querySelector("main");
    if (main && !window.location.hash) main.scrollTop = 0;
  }, [version, bookId, chapter]);

  useEffect(() => {
    let active = true;
    loadChapter(version, bookId, chapter).then((d) => {
      if (active) setPrimary(d);
    });
    loadChapterCounts().then(setCounts).catch(() => {});
    try {
      const db = getDb();
      db.highlights
        .where("[packId+bookId+chapter]")
        .equals([version, bookId, chapter])
        .toArray()
        .then((rows) => {
          if (active)
            setHighlights(new Map(rows.map((r) => [r.verse, r.tone])));
        })
        .catch(() => {});
      db.bookmarks.toArray().then((rows)=>{ if(active) setBookmarked(new Set(rows.filter(r=>r.id.startsWith(`bible:${version}:${bookId}:${chapter}:`)).map(r=>Number(r.id.split(":").pop())))); }).catch(()=>{});
      db.notes
        .where("[packId+bookId+chapter]")
        .equals([version, bookId, chapter])
        .toArray()
        .then((rows) => {
          if (active)
            setNotes(new Map(rows.map((r) => [r.verse, r.content])));
        })
        .catch(() => {});
    } catch {
      /* ignore */
    }
    return () => {
      active = false;
    };
  }, [version, bookId, chapter]);

  useEffect(() => {
    let active = true;
    loadChapter(parallelVersion, bookId, chapter).then((d) => {
      if (active) setParallel(d);
    });
    return () => {
      active = false;
    };
  }, [parallelVersion, bookId, chapter]);

  const crossRefs = useMemo(
    () =>
      selected
        ? (CROSS_REFS[`${bookId}.${chapter}.${selected}`] ?? [])
        : [],
    [bookId, chapter, selected],
  );
  const catalogChapters =
    (catalogData.books ?? []).find((b) => b.id === bookId)?.chapters ?? 0;
  const totalChapters =
    counts.get(bookId) ?? (catalogChapters > 0 ? catalogChapters : chapter);
  const bookTotalChapters =
    catalogChapters > 0 ? catalogChapters : totalChapters;
  const bookReadCount = Object.values(progress.chapters).filter(
    (entry) => entry.version === version && entry.bookId === bookId,
  ).length;
  const additionNote = DEUTEROCANONICAL_ADDITIONS[`${bookId}.${chapter}`];

  const saveHighlight = async (verse: number, tone: HighlightTone) => {
    if (highlights.get(verse) === tone) {
      const next = new Map(highlights); next.delete(verse); setHighlights(next);
      try { await getDb().highlights.delete(`${version}:${bookId}:${chapter}:${verse}`); } catch {}
      return;
    }
    setHighlights(new Map(highlights).set(verse, tone));
    try {
      await getDb().highlights.put({
        id: `${version}:${bookId}:${chapter}:${verse}`,
        packId: version,
        bookId,
        chapter,
        verse,
        tone,
        createdAt: new Date().toISOString(),
      });
    } catch {
      /* ignore */
    }
  };

  return (
    <div className={`space-y-6 ${slideClass}`}>
      <header className="folio-hero relative space-y-4 px-5 pb-6 pt-6 sm:px-8 sm:pb-8 sm:pt-8">
        <svg
          aria-hidden="true"
          viewBox="0 0 180 180"
          className="pointer-events-none absolute -right-10 -top-12 h-52 w-52 text-gilt opacity-[0.12]"
        >
          <circle cx="90" cy="90" r="68" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <circle cx="90" cy="90" r="48" fill="none" stroke="currentColor" strokeWidth="0.7" strokeDasharray="1.5 6" />
          <path d="M90 10v22M90 148v22M10 90h22M148 90h22" stroke="currentColor" strokeWidth="0.9" />
          <path d="M60 72h60v36H60zM90 72v36" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>
        <div className="space-y-2">
          <p className="eyebrow text-rubric">
            {book?.group}
            {book?.deuterocanonical ? " · Deuterocanonical" : ""}
          </p>
          <h1 className="display-title font-serif text-[clamp(2.25rem,10vw,3.1rem)] font-medium text-ink">
            {bookId === "PSA" ? "Psalm" : (book?.nameEn ?? bookId)} {chapter}
          </h1>
          <p lang="la" className="font-serif text-lg italic text-muted">
            {book?.nameLa} · {versionMeta?.name}
          </p>
          <VersionBadges code={version} />
          {bookId === "PSA" && versionMeta ? (
            <p className="inline-flex rounded-full border border-liturgical bg-liturgical-soft px-3 py-1 text-xs font-medium text-ink">
              {psalmBridgeLabel(chapter, versionMeta.psalmNumbering)}
            </p>
          ) : null}
          {additionNote ? <RubricText className="block">{additionNote}</RubricText> : null}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 text-[11px] text-muted">
            <span>
              {book?.nameEn ?? bookId} progress · {bookReadCount}/{bookTotalChapters} chapters read
            </span>
            <span className="tabular">{Math.round(bookTotalChapters > 0 ? (bookReadCount / bookTotalChapters) * 100 : 0)}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-ink/10">
            <div
              className="progress-gilt h-full rounded-full transition-[width] duration-500"
              style={{
                width: `${bookTotalChapters > 0 ? Math.min(100, Math.round((bookReadCount / bookTotalChapters) * 100)) : 0}%`,
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSheet("chapters")}
            className="inline-flex min-h-[44px] items-center rounded-full border border-hairline bg-page px-4 text-sm font-medium text-ink hover:bg-elevated"
          >
            Ch. {chapter} ▾
          </button>
          <button
            type="button"
            aria-pressed={chapterRead}
            onClick={() => markChapterRead(version, bookId, chapter, !chapterRead)}
            className={cn(
              "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
              chapterRead
                ? "completed-state"
                : "border-hairline bg-page text-ink hover:bg-elevated",
            )}
          >
            <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} />
            {chapterRead ? "Read" : "Mark read"}
          </button>
          <span className="flex-1" />
          <BibleOptionsSheet
            version={version}
            bookId={bookId}
            chapter={chapter}
            totalChapters={totalChapters}
            compareMode={compareMode}
            onModeChange={setMode}
            parallelVersion={parallelVersion}
            onParallelVersionChange={setParallelVersion}
            onParallelReset={() => setParallel(null)}
            onPreferredChange={setPreferred}
          />
        </div>
        <BottomSheet open={sheet === "chapters"} onClose={() => setSheet(null)} title={`${book?.nameEn ?? bookId} — chapters`}>
        <nav aria-label="Chapters" className="mt-2 flex flex-wrap gap-1.5">
          {Array.from({ length: totalChapters }, (_, i) => i + 1).map((ch) => {
            const chRead = isChapterRead(progress, version, bookId, ch);
            return (
            <Link
              key={ch}
              href={bibleHref(version, bookId, ch)}
              aria-current={ch === chapter ? "page" : undefined}
              className={cn(
                "relative inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border px-2 text-sm tabular-nums transition-colors",
                ch === chapter
                  ? "border-liturgical bg-liturgical-soft font-semibold text-ink"
                  : chRead
                    ? "border-liturgical/50 bg-page font-medium text-ink"
                    : "border-hairline bg-page text-muted hover:text-ink",
              )}
            >
              {ch}
              {chRead && ch !== chapter ? (
                <span
                  aria-hidden="true"
                  className="absolute right-1 top-1 h-1 w-1 rounded-full bg-liturgical"
                />
              ) : null}
            </Link>
            );
          })}
        </nav>
        {Object.keys(progress.chapters).length > 0 ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-page/50 p-3">
            <p className="text-xs text-muted">
              {Object.keys(progress.chapters).length} chapter
              {Object.keys(progress.chapters).length === 1 ? "" : "s"} marked read on this device.
            </p>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Reset Bible reading progress on this device?")) {
                  resetBibleProgress();
                }
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-hairline px-3 text-xs font-medium text-muted hover:border-rubric hover:text-rubric"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              Reset
            </button>
          </div>
        ) : null}
        </BottomSheet>
      </header>

      {!primary ? (
        <PaperCard padding="lg">
          <p className="text-sm text-muted">
            {loadTimedOut ? <>This chapter could not be loaded — it may not be cached offline. <button type="button" onClick={()=>window.location.reload()} className="underline text-rubric">Retry</button> · Cached: <a className="underline" href={`/bible/${version}/MAT/1`}>Matthew</a> <a className="underline" href={`/bible/${version}/PSA/1`}>Psalms</a></> : <>Loading {book?.nameEn} {chapter} ({version})…</>}
            <span className="oremus-shimmer mt-3 block h-4 rounded" />
            <span className="oremus-shimmer mt-2 block h-4 w-5/6 rounded" />
            <span className="oremus-shimmer mt-2 block h-4 w-4/6 rounded" />
          </p>
        </PaperCard>
      ) : (
        <div className="scripture-reader space-y-1.5" data-chapter={chapter}>
          <div className="flex items-center gap-3 px-2 pb-1">
            <p className="text-[11.5px] leading-relaxed text-muted">
              {VERSION_BY_CODE.get(version)?.name ?? version}
              {compareMode === "compare"
                ? ` · ${VERSION_BY_CODE.get(parallelVersion)?.name ?? parallelVersion}`
                : ""}{" "}
              — tap a verse for highlights, notes, bookmarks and cross-references.
            </p>
            <span className="gilt-hairline hidden flex-1 sm:block" aria-hidden="true" />
          </div>
          {compareMode === "compare" && bookId === "PSA" &&
          [50, 51, 53, 59, 141].includes(chapter) ? (
            <p className="pb-2 text-xs italic text-muted">
              Versification note: Vulgate Psalm titles count as verse 1, so
              lines may shift by one against Hebrew-numbered translations.
            </p>
          ) : null}
          {primary.verses.map((text, idx) => {
            const verse = idx + 1;
            const tone = highlights.get(verse);
            return (
              <div key={verse} id={`v${verse}`}>
                <button
                  type="button"
                  data-selected={selected === verse ? "true" : undefined}
                  onClick={() => {
                    setSelected(selected === verse ? null : verse);
                    setNoteDraft(notes.get(verse) ?? "");
                  }}
                  className={cn(
                    "scripture-verse reading-line grid w-full gap-1 rounded-2xl px-3 py-2.5 text-left",
                    compareMode === "compare" && "md:grid-cols-2 md:gap-6",
                    tone
                      ? TONES.find((t) => t.tone === tone)?.className
                      : "hover:bg-card/70",
                    selected === verse && "bg-elevated/70 ring-1 ring-liturgical/40",
                  )}
                >
                  <span className="prayer-prose">
                    <sup className="mr-1.5 text-[11px] font-medium text-rubric">
                      {verse}
                    </sup>
                    {compareMode === "compare" ? (
                      <span className="mr-1.5 text-[10px] font-medium uppercase tracking-wide text-muted">
                        {version === "VulgClementine" ? "VULG" : version}
                      </span>
                    ) : null}
                    {text}
                  </span>
                  {compareMode === "compare" ? (
                  <span
                    lang={VERSION_BY_CODE.get(parallelVersion)?.language === "la" ? "la" : "en"}
                    className="prayer-prose border-l border-hairline pl-3 text-ink/80 md:border-l-0 md:pl-0"
                  >
                    <sup className="mr-1.5 text-[11px] font-medium text-rubric">
                      {verse}
                    </sup>
                    <span className="mr-1.5 text-[10px] font-medium uppercase tracking-wide text-muted">
                      {parallelVersion === "VulgClementine" ? "VULG" : parallelVersion}
                    </span>
                    {parallelVersion === version ? "" : parallel ? (parallel.verses[idx] ?? "") : idx === 0 ? "Compare text loading or unavailable offline — download the pack in the Storage Manager." : ""}
                  </span>
                  ) : null}
                </button>
                {notes.get(verse) ? (
                  <p className="px-2 pb-1 text-xs italic text-muted">
                    Note: {notes.get(verse)}
                  </p>
                ) : null}
                {selected === verse ? (
                  <BottomSheet open onClose={() => setSelected(null)} title="Verse actions"><div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-ink">{book?.nameEn} {chapter}:{verse} ({version})</p>
                      <button type="button" aria-label="Close verse actions" onClick={() => setSelected(null)} className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md text-muted hover:text-ink">×</button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {TONES.map(({ tone: t, label, className }) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => saveHighlight(verse, t)}
                          className={cn(
                            "inline-flex min-h-[44px] items-center rounded-md border border-hairline px-3 text-sm text-ink",
                            className,
                          )}
                        >
                          {label}
                        </button>
                      ))}
                      {tone ? (
                        <button type="button" onClick={() => saveHighlight(verse, tone)} className="inline-flex min-h-[44px] items-center rounded-md border border-rubric px-3 text-sm text-rubric">Clear mark</button>
                      ) : null}
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(
                              `${text} — ${book?.nameEn} ${chapter}:${verse} (${version})`,
                            );
                            setCopied(true);
                          } catch {
                            setCopied(false);
                          }
                        }}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-3 text-sm text-ink hover:bg-card"
                      >
                        <Copy className="h-4 w-4" strokeWidth={1.5} />
                        {copied ? "Copied ✓" : "Copy with citation"}
                      </button>
                      <HapticTrigger
                        ariaLabel={bookmarked.has(verse) ? "Remove bookmark" : "Bookmark verse"}
                        onAction={async () => {
                          try {
                            if (bookmarked.has(verse)) { await getDb().bookmarks.delete(`bible:${version}:${bookId}:${chapter}:${verse}`); const n=new Set(bookmarked); n.delete(verse); setBookmarked(n); return; }
                            setBookmarked(new Set(bookmarked).add(verse));
                            await getDb().bookmarks.put({
                              id: `bible:${version}:${bookId}:${chapter}:${verse}`,
                              type: "bible",
                              ref: `${version}/${bookId}/${chapter}#v${verse}`,
                              label: `${book?.nameEn} ${chapter}:${verse} (${version})`,
                              createdAt: new Date().toISOString(),
                            });
                          } catch {
                            /* ignore */
                          }
                        }}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-3 text-sm text-ink hover:bg-card"
                      >
                        <Bookmark className="h-4 w-4" strokeWidth={1.5} fill={bookmarked.has(verse) ? "currentColor" : "none"} /> {bookmarked.has(verse) ? "Remove bookmark" : "Bookmark"}
                      </HapticTrigger>
                    </div>
                    <label className="block space-y-1.5">
                      <span className="flex items-center gap-2 text-sm text-muted">
                        <StickyNote className="h-4 w-4" strokeWidth={1.5} /> Verse
                        note (stored on this device)
                      </span>
                      <textarea
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        rows={3}
                        className="w-full rounded-md border border-hairline bg-page px-3 py-2 text-sm text-ink"
                      />
                    </label>
                    {notes.get(verse) ? (
                      <button type="button" onClick={async () => { const n=new Map(notes); n.delete(verse); setNotes(n); setNoteDraft(""); try { await getDb().notes.delete(`${version}:${bookId}:${chapter}:${verse}`); } catch {} }} className="inline-flex min-h-[44px] items-center rounded-md border border-rubric px-3 text-sm text-rubric">Clear note</button>
                    ) : null}
                    <button
                      type="button"
                      onClick={async () => {
                        setNotes(new Map(notes).set(verse, noteDraft));
                        try {
                          await getDb().notes.put({
                            id: `${version}:${bookId}:${chapter}:${verse}`,
                            packId: version,
                            bookId,
                            chapter,
                            verse,
                            content: noteDraft,
                            createdAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                          });
                        } catch {
                          /* ignore */
                        }
                      }}
                      className="inline-flex min-h-[44px] items-center rounded-md border border-hairline bg-page px-4 text-sm font-medium text-ink hover:bg-card"
                    >
                      Save note
                    </button>
                    {crossRefs.length ? (
                      <div className="space-y-1.5">
                        <p className="flex items-center gap-2 text-sm font-medium text-ink">
                          <Link2 className="h-4 w-4" strokeWidth={1.5} />{" "}
                          Cross-references
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {crossRefs.map((ref) => {
                            const parsed = parseCitation(ref.ref);
                            return parsed ? (
                              <Link
                                key={ref.ref}
                                href={bibleHref(
                                  version,
                                  parsed.bookId,
                                  parsed.chapter,
                                  parsed.verse,
                                )}
                                className="inline-flex min-h-[44px] items-center rounded-md border border-hairline bg-page px-3 text-sm text-ink hover:bg-card"
                              >
                                {ref.ref}
                                <span className="ml-1.5 text-[11px] text-muted">
                                  {ref.votes}
                                </span>
                              </Link>
                            ) : null;
                          })}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted">
                        No starter cross-references for this verse; the full
                        scrollmapper dataset loads with downloaded packs.
                      </p>
                    )}
                  </div></BottomSheet>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      <nav aria-label="Chapter navigation" className="grid grid-cols-2 gap-3 pb-24 pt-3">
        {chapter > 1 ? (
          <HapticTrigger
            kind="transition"
            ariaLabel={`Previous chapter ${chapter - 1}`}
            onAction={() => {
              sessionStorage.setItem("oremus_ch_dir", "prev");
              router.push(bibleHref(version, bookId, chapter - 1));
            }}
            className="chapter-turn flex w-full min-h-[64px] flex-col items-start justify-center gap-0.5 rounded-2xl border border-hairline bg-card px-4 py-3 text-left text-ink shadow-[inset_0_1px_0_var(--codex-edge)] sm:px-5"
          >
            <span className="eyebrow text-[9.5px] text-faint">← Previous</span>
            <span className="font-serif text-[1.05rem] font-medium leading-tight">
              Chapter {chapter - 1}
            </span>
          </HapticTrigger>
        ) : (
          <span aria-hidden="true" />
        )}
        {chapter < totalChapters ? (
          <HapticTrigger
            kind="transition"
            ariaLabel={`Next chapter ${chapter + 1}`}
            onAction={() => {
              sessionStorage.setItem("oremus_ch_dir", "next");
              router.push(bibleHref(version, bookId, chapter + 1));
            }}
            className="chapter-turn flex w-full min-h-[64px] flex-col items-end justify-center gap-0.5 rounded-2xl border border-hairline bg-card px-4 py-3 text-right text-ink shadow-[inset_0_1px_0_var(--codex-edge)] sm:px-5"
          >
            <span className="eyebrow text-[9.5px] text-faint">Next →</span>
            <span className="font-serif text-[1.05rem] font-medium leading-tight">
              Chapter {chapter + 1}
            </span>
          </HapticTrigger>
        ) : null}
      </nav>
    </div>
  );
}
