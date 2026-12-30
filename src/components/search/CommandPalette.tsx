"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useReducedMotion } from "motion/react";
import MiniSearch from "minisearch";
import { Search, X } from "lucide-react";
import { loadTreasury } from "@/lib/treasury/load";
import { CATEGORY_LABELS } from "@/components/treasury/TreasuryViews";
import { getLiturgicalMonth } from "@/lib/liturgy/calendar";
import { cn } from "@/lib/utils/cn";
import { bibleHref, parseCitation } from "@/lib/bible/catalog";
import { useSettingsStore } from "@/lib/store/settings";

type SearchCategory =
  | "Home"
  | "Office"
  | "Missal"
  | "Rosary"
  | "Prayers"
  | "Rites"
  | "Bible"
  | "Calendar"
  | "Library";

interface SearchDoc {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  body: string;
  category: SearchCategory;
}

interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  category: SearchCategory;
}

interface SearchIndex {
  search: (q: string) => Array<Record<string, unknown>>;
}

type PalettePhase = "closed" | "pre" | "entering" | "open" | "exiting";

/** Normalize Latin stress accents and æ/œ ligatures for matching. */
export function normalizeTerm(term: string): string {
  return term
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/œ/g, "oe")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const BIBLE_REF =
  /^(?:\d\s*)?[a-z]{2,}\.?\s+\d+(?::\d+(?:-\d+)?)?$/i;

const QUICK_JUMPS: SearchResult[] = [
  {
    id: "quick-rosary",
    title: "Pray the Rosary",
    subtitle: "Chaplet tracker · mysteries · Pocket mode",
    href: "/rosary",
    category: "Rosary",
  },
  {
    id: "quick-exorcism",
    title: "Rite of Major Exorcism",
    subtitle: "Rituale Romanum · twelve steps, Latin & English",
    href: "/rites/rite-major-exorcism",
    category: "Rites",
  },
  {
    id: "quick-table-blessings",
    title: "Table Blessings",
    subtitle: "Grace before and after meals",
    href: "/rites/table-blessings",
    category: "Rites",
  },
  {
    id: "quick-psalms",
    title: "Psalms",
    subtitle: "Douay-Rheims & Clementine Vulgate · Psalm 50",
    href: "/bible/DRC/PSA/50",
    category: "Bible",
  },
];

const EMPTY_SUGGESTIONS = ["Exorcism", "Psalm 50", "Rosary", "Vespers"];

const BASE_SEARCH_DOCS: SearchDoc[] = [
  {
    id: "nav-today",
    title: "Today",
    subtitle: "Daily sanctuary",
    href: "/",
    body: "today home dashboard",
    category: "Home",
  },
  {
    id: "nav-rosary",
    title: "Rosary",
    subtitle: "Chaplet tracker",
    href: "/rosary",
    body: "rosary chaplet mysteries divine mercy seven sorrows",
    category: "Rosary",
  },
  {
    id: "nav-office",
    title: "Divine Office",
    subtitle: "Liturgy of the Hours",
    href: "/office",
    body: "office hours lauds vespers compline terce sext none matins invitatory breviary",
    category: "Office",
  },
  {
    id: "nav-missal",
    title: "Missal Companion",
    subtitle: "Order of Mass & readings",
    href: "/missal",
    body: "mass missal ordinary readings lectionary gloria sanctus agnus",
    category: "Missal",
  },
  {
    id: "nav-examination",
    title: "Examination of Conscience",
    subtitle: "Private, wipeable",
    href: "/prayers/examination",
    body: "examination conscience confession commandments beatitudes",
    category: "Prayers",
  },
];

async function collectSearchDocs(): Promise<SearchDoc[]> {
  const collected = [...BASE_SEARCH_DOCS];
  const treasury = await loadTreasury();
  for (const item of treasury?.items ?? []) {
    const category: SearchCategory =
      item.category === "rite"
        ? "Rites"
        : item.category === "missal"
          ? "Missal"
          : "Prayers";
    collected.push({
      id: `treasury-${item.slug}`,
      title: item.titleEn,
      subtitle: `${CATEGORY_LABELS[item.category]} · ${item.titleLa}`,
      href:
        item.category === "rite"
          ? `/rites/${item.slug}`
          : item.category === "missal"
            ? "/missal"
            : `/prayers/${item.slug}`,
      body: [
        item.titleEn,
        item.titleLa,
        item.tags.join(" "),
        ...item.sections.flatMap((s) => [
          s.titleEn,
          ...s.lines.en.slice(0, 4),
          ...s.lines.la.slice(0, 4),
        ]),
      ].join(" "),
      category,
    });
  }
  try {
    const res = await fetch("/data/starter/rosary.json");
    const rosary = (await res.json()) as {
      sets: Record<
        string,
        {
          title: { en: string; la: string };
          mysteries: {
            title: { en: string; la: string };
            fruit: { en: string; la: string };
          }[];
        }
      >;
    };
    for (const set of Object.values(rosary.sets)) {
      for (const mystery of set.mysteries) {
        collected.push({
          id: `mystery-${mystery.title.en}`,
          title: mystery.title.en,
          subtitle: `Rosary · ${set.title.en} · Fruit: ${mystery.fruit.en}`,
          href: "/rosary",
          body: `${mystery.title.en} ${mystery.title.la} ${mystery.fruit.en} ${mystery.fruit.la} rosary mystery`,
          category: "Rosary",
        });
      }
    }
  } catch {
    /* rosary index optional */
  }
  try {
    const now = new Date();
    const months = await Promise.all(
      Array.from({ length: 12 }, (_, m) =>
        getLiturgicalMonth(now.getFullYear(), m),
      ),
    );
    const seen = new Set<string>();
    for (const day of months.flat()) {
      if (day.rank === "WEEKDAY" || seen.has(day.id)) continue;
      seen.add(day.id);
      collected.push({
        id: `feast-${day.id}`,
        title: day.nameEn,
        subtitle: `Calendar · ${day.rankNameEn} · ${day.date}`,
        href: "/office",
        body: `${day.nameEn} ${day.nameLa} feast calendar ${day.seasonNameEn}`,
        category: "Calendar",
      });
    }
  } catch {
    /* calendar index optional */
  }
  return collected;
}

let searchIndexPromise: Promise<SearchIndex> | null = null;

function loadSearchIndex(): Promise<SearchIndex> {
  if (!searchIndexPromise) {
    searchIndexPromise = collectSearchDocs().then((docs) => {
      const mini = new MiniSearch<SearchDoc>({
        fields: ["title", "subtitle", "body"],
        storeFields: ["title", "subtitle", "href", "category"],
        processTerm: (term) => normalizeTerm(term) || null,
        searchOptions: {
          boost: { title: 3, subtitle: 2 },
          prefix: true,
          fuzzy: 0.2,
          processTerm: (term: string) => normalizeTerm(term) || null,
        },
      });
      mini.addAll(docs);
      return mini as unknown as SearchIndex;
    });
  }
  return searchIndexPromise;
}

function getSearchTiming(
  reducedMotion: boolean,
  motionPreference: string,
): {
  enter: number;
  exit: number;
} {
  const mode =
    motionPreference === "off" || motionPreference === "subtle"
      ? motionPreference
      : typeof document !== "undefined"
        ? document.documentElement.dataset.motion ?? "full"
        : "full";
  if (reducedMotion || mode === "off") return { enter: 0, exit: 0 };
  if (mode === "subtle") return { enter: 180, exit: 130 };
  return { enter: 280, exit: 220 };
}

export function CommandPalette() {
  const router = useRouter();
  const primaryBibleVersion = useSettingsStore((s) => s.primaryBibleVersion);
  const motionPreference = useSettingsStore((s) => s.motionPreference);
  const prefersReducedMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<PalettePhase>("closed");
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [corpusReady, setCorpusReady] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<SearchCategory | "All">("All");
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const timing = useMemo(
    () => getSearchTiming(Boolean(prefersReducedMotion), motionPreference),
    [motionPreference, prefersReducedMotion],
  );

  const displayedPhase: PalettePhase | "closed" = open
    ? phase === "closed" || phase === "pre"
      ? "pre"
      : phase
    : phase === "closed"
      ? "closed"
      : "exiting";
  const lockActive =
    displayedPhase === "entering" || displayedPhase === "open";

  const closePalette = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    setCategoryFilter("All");
    const previous = (
      window as unknown as { __oremusPrevFocus?: HTMLElement }
    ).__oremusPrevFocus;
    previous?.focus?.({ preventScroll: true });
  }, []);

  const openPalette = useCallback(() => {
    if (open) return;
    (
      window as unknown as { __oremusPrevFocus?: HTMLElement }
    ).__oremusPrevFocus = document.activeElement as HTMLElement;
    setPhase("pre");
    setCategoryFilter("All");
    setOpen(true);
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      const isPocket = document.body.dataset.overlay === "pocket";
      if (
        !isPocket &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        if (open) closePalette();
        else openPalette();
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        if (!open) openPalette();
      } else if (e.key === "Tab" && open) {
        const elements = [
          ...(panelRef.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input, a[href]',
          ) ?? []),
        ].filter((el) => el.offsetParent !== null);
        if (!elements.length) return;
        const first = elements[0]!;
        const last = elements[elements.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        closePalette();
      }
    };
    window.addEventListener("keydown", onKey);
    const onSearch = () => {
      if (open) closePalette();
      else openPalette();
    };
    window.addEventListener("oremus:search", onSearch);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("oremus:search", onSearch);
    };
  }, [closePalette, open, openPalette]);

  // Commit the offscreen starting frame, then glide in on the next paint.
  useEffect(() => {
    if (displayedPhase !== "pre") return;
    let frameOne = 0;
    let frameTwo = 0;
    frameOne = requestAnimationFrame(() => {
      frameTwo = requestAnimationFrame(() => setPhase("entering"));
    });
    return () => {
      cancelAnimationFrame(frameOne);
      cancelAnimationFrame(frameTwo);
    };
  }, [displayedPhase]);

  useEffect(() => {
    if (displayedPhase !== "entering") return;
    const timer = window.setTimeout(() => setPhase("open"), timing.enter);
    return () => window.clearTimeout(timer);
  }, [displayedPhase, timing.enter]);

  useEffect(() => {
    if (displayedPhase !== "exiting") return;
    const timer = window.setTimeout(() => setPhase("closed"), timing.exit);
    return () => window.clearTimeout(timer);
  }, [displayedPhase, timing.exit]);

  // Lock the page scroller once the opening frame is committed (leveraging
  // the same counter as BottomSheet; deferred so it never stalls the slide).
  useEffect(() => {
    if (!lockActive) return;
    document.body.classList.add("sheet-open");
    const main = document.querySelector<HTMLElement>("main");
    const lockCount = Number(document.body.dataset.sheetLockCount ?? "0") + 1;
    document.body.dataset.sheetLockCount = String(lockCount);
    if (lockCount === 1 && main) {
      document.body.dataset.sheetPrevOverflow = main.style.overflowY;
      main.style.overflowY = "hidden";
    }
    return () => {
      const nextCount = Math.max(
        0,
        Number(document.body.dataset.sheetLockCount ?? "1") - 1,
      );
      if (nextCount === 0) {
        delete document.body.dataset.sheetLockCount;
        document.body.classList.remove("sheet-open");
        if (main) {
          main.style.overflowY =
            document.body.dataset.sheetPrevOverflow ?? "";
          delete document.body.dataset.sheetPrevOverflow;
        }
      } else {
        document.body.dataset.sheetLockCount = String(nextCount);
      }
    };
  }, [lockActive]);

  // Focus only after the glide lands so iOS Safari's keyboard reflow never
  // interrupts the 60fps opening animation.
  useEffect(() => {
    if (displayedPhase !== "open") return;
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [displayedPhase]);

  // Pre-warm corpus + static MiniSearch off the tap path (idle, or as soon as
  // a search trigger receives pointerdown) and memoize the promise module-wide.
  useEffect(() => {
    let active = true;
    let idleId: number | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const warm = () => {
      void loadSearchIndex()
        .then((mini) => {
          if (!active) return;
          setIndex(mini);
          setCorpusReady(true);
        })
        .catch(() => {
          if (active) setCorpusReady(true);
        });
    };
    const idleWindow = window as unknown as {
      requestIdleCallback?: (
        cb: () => void,
        options?: { timeout: number },
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof idleWindow.requestIdleCallback === "function") {
      idleId = idleWindow.requestIdleCallback(warm, { timeout: 800 });
    } else {
      timeoutId = setTimeout(warm, 180);
    }
    window.addEventListener("oremus:warm-search", warm);
    return () => {
      active = false;
      if (idleId !== null) idleWindow.cancelIdleCallback?.(idleId);
      if (timeoutId !== null) clearTimeout(timeoutId);
      window.removeEventListener("oremus:warm-search", warm);
    };
  }, []);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim();
    if (!q) return QUICK_JUMPS;
    const found = (index?.search(q) ?? [])
      .slice(0, 12)
      .map((r) => ({
        id: String(r.id),
        title: String(r.title),
        subtitle: String(r.subtitle),
        href: String(r.href),
        category: (r.category as SearchCategory | undefined) ?? "Library",
      }));
    const citation = parseCitation(q);
    if (citation || BIBLE_REF.test(q)) {
      found.unshift({
        id: "bible-ref",
        title: q,
        subtitle: `Bible reference · open in Bible reader (${primaryBibleVersion})`,
        href: citation
          ? bibleHref(primaryBibleVersion, citation.bookId, citation.chapter, citation.verse)
          : "/bible",
        category: "Bible",
      });
    }
    return found;
  }, [index, query, primaryBibleVersion]);

  const availableCategories = useMemo(
    () => Array.from(new Set(results.map((result) => result.category))),
    [results],
  );

  const activeCategory =
    categoryFilter === "All" || availableCategories.includes(categoryFilter)
      ? categoryFilter
      : "All";

  const filteredResults = useMemo(
    () =>
      activeCategory === "All"
        ? results
        : results.filter((result) => result.category === activeCategory),
    [activeCategory, results],
  );

  const clampedActiveIndex = Math.min(
    activeIndex,
    Math.max(0, filteredResults.length - 1),
  );

  useEffect(() => {
    if (!open) return;
    const active = listRef.current?.querySelector<HTMLElement>(
      '[role="option"][aria-selected="true"]',
    );
    active?.scrollIntoView({ block: "nearest" });
  }, [clampedActiveIndex, open, query, filteredResults.length]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      setQuery("");
      setActiveIndex(0);
      setCategoryFilter("All");
      router.push(href);
    },
    [router],
  );

  if (displayedPhase === "closed") return null;

  const panelPhaseClass =
    displayedPhase === "pre"
      ? "search-panel--pre"
      : displayedPhase === "entering"
        ? "search-panel--entering"
        : displayedPhase === "exiting"
          ? "search-panel--exiting"
          : "search-panel--open";
  const scrimPhaseClass =
    displayedPhase === "pre"
      ? "sheet-scrim--pre"
      : displayedPhase === "entering"
        ? "sheet-scrim--entering"
        : displayedPhase === "exiting"
          ? "sheet-scrim--exiting"
          : "sheet-scrim--open";
  const trimmedQuery = query.trim();

  return (
    <>
      <button
        type="button"
        aria-label="Dismiss search"
        tabIndex={-1}
        onClick={closePalette}
        className={`sheet-scrim fixed inset-0 z-[84] ${scrimPhaseClass}`}
      />
      <div className="pointer-events-none fixed inset-0 z-[85] flex justify-center px-3 pb-4 pt-[max(0.9rem,calc(env(safe-area-inset-top)_+_0.75rem))] sm:pt-[10vh]">
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Search Oremus"
          className={`search-panel pointer-events-auto flex max-h-[min(78dvh,680px)] w-full max-w-xl flex-col overflow-hidden rounded-[24px] border border-hairline bg-card text-ink shadow-[var(--shadow-float)] ${panelPhaseClass}`}
        >
          <div className="flex items-center gap-2 border-b border-hairline px-3 py-2 sm:px-4">
            <div className="search-field flex min-h-[48px] min-w-0 flex-1 items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-page/60 text-rubric"
              >
                <Search className="h-4 w-4" strokeWidth={1.7} />
              </span>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                  setCategoryFilter("All");
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActiveIndex((i) =>
                      Math.min(
                        Math.min(i, Math.max(0, filteredResults.length - 1)) + 1,
                        Math.max(0, filteredResults.length - 1),
                      ),
                    );
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActiveIndex((i) =>
                      Math.max(
                        Math.min(i, Math.max(0, filteredResults.length - 1)) - 1,
                        0,
                      ),
                    );
                  } else if (
                    e.key === "Enter" &&
                    filteredResults[clampedActiveIndex]
                  ) {
                    e.preventDefault();
                    go(filteredResults[clampedActiveIndex].href);
                  }
                }}
                placeholder="Search prayers, rites, Bible…"
                className="search-input min-h-[48px] min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted"
                aria-label="Search"
                role="combobox"
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls="oremus-search-listbox"
                aria-activedescendant={
                  filteredResults[clampedActiveIndex]
                    ? `oremus-opt-${filteredResults[clampedActiveIndex].id}`
                    : undefined
                }
                enterKeyHint="search"
                inputMode="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
              />
            </div>
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("");
                  setActiveIndex(0);
                  setCategoryFilter("All");
                  inputRef.current?.focus({ preventScroll: true });
                }}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-muted hover:bg-elevated/60 hover:text-ink"
              >
                <X className="h-4 w-4" strokeWidth={1.8} />
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Close search"
              onClick={closePalette}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-hairline bg-page/60 px-2 text-muted hover:bg-elevated hover:text-ink"
            >
              <X className="h-4 w-4 sm:hidden" strokeWidth={1.8} />
              <span className="hidden text-[11px] font-semibold uppercase tracking-[0.14em] sm:inline">
                Esc
              </span>
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2.5 sm:px-3">
            {filteredResults.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                <span
                  aria-hidden="true"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-page/60 text-gilt"
                >
                  <Search className="h-4 w-4" strokeWidth={1.6} />
                </span>
                <p className="font-serif text-lg text-ink">
                  {corpusReady
                    ? `No matches for “${trimmedQuery}”`
                    : "Indexing offline library…"}
                </p>
                {corpusReady ? (
                  <>
                    <p className="max-w-sm text-xs leading-relaxed text-muted">
                      Try a prayer, a rite such as “Exorcism”, a feast, or a
                      Bible reference like “John 3:16”.
                    </p>
                    <div
                      role="group"
                      aria-label="Search suggestions"
                      className="flex flex-wrap items-center justify-center gap-2 pt-2"
                    >
                      {EMPTY_SUGGESTIONS.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => {
                            setQuery(term);
                            setCategoryFilter("All");
                            setActiveIndex(0);
                            inputRef.current?.focus({ preventScroll: true });
                          }}
                          className="inline-flex min-h-[44px] items-center rounded-full border border-hairline bg-page/60 px-3.5 text-xs font-medium text-ink transition-colors hover:border-liturgical hover:bg-elevated"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3 px-2 pb-1.5 pt-1">
                  <p className="eyebrow text-[10px] text-muted">
                    {trimmedQuery ? "Matches" : "Quick jumps"}
                  </p>
                  {trimmedQuery ? (
                    <span className="tabular rounded-full border border-hairline bg-page/50 px-2 py-0.5 text-[10px] text-muted">
                      {filteredResults.length}
                    </span>
                  ) : null}
                </div>
                {trimmedQuery && availableCategories.length > 0 ? (
                  <div
                    role="group"
                    aria-label="Filter results by category"
                    className="flex flex-wrap gap-1.5 px-2 pb-2.5"
                  >
                    {(["All", ...availableCategories] as const).map((category) => {
                      const selected = activeCategory === category;
                      return (
                        <button
                          key={category}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setCategoryFilter(category);
                            setActiveIndex(0);
                            inputRef.current?.focus({ preventScroll: true });
                          }}
                          className={cn(
                            "inline-flex min-h-[44px] items-center rounded-full border px-3.5 text-[11px] font-medium transition-colors",
                            selected
                              ? "border-liturgical bg-liturgical-soft text-ink"
                              : "border-hairline bg-page/50 text-muted hover:bg-elevated hover:text-ink",
                          )}
                        >
                          {category}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                <ul
                  ref={listRef}
                  id="oremus-search-listbox"
                  role="listbox"
                  aria-label="Search results"
                  className="oremus-results space-y-1"
                >
                  {filteredResults.map((result, i) => {
                    const active = i === clampedActiveIndex;
                    return (
                      <li key={result.id} role="presentation">
                        <button
                          id={`oremus-opt-${result.id}`}
                          type="button"
                          role="option"
                          aria-selected={active}
                          data-option-index={i}
                          onMouseEnter={() => setActiveIndex(i)}
                          onClick={() => go(result.href)}
                          className={cn(
                            "flex min-h-[54px] w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors",
                            active
                              ? "bg-elevated text-ink shadow-[inset_1px_0_0_var(--gilt),inset_0_1px_0_var(--codex-edge)]"
                              : "text-ink hover:bg-card/70",
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-serif text-[17px] font-medium leading-snug">
                              {result.title}
                            </span>
                            <span className="mt-0.5 block truncate text-xs leading-snug text-muted">
                              {result.subtitle}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.12em]",
                              active
                                ? "border-hairline bg-card text-ink"
                                : "border-hairline bg-page/50 text-muted",
                            )}
                          >
                            {result.category}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-hairline px-4 py-2.5 text-[10.5px] text-muted">
            <span className="hidden items-center gap-1.5 sm:flex">
              <kbd className="rounded border border-hairline bg-page px-1.5 py-0.5 font-sans text-[9px]">
                ↑
              </kbd>
              <kbd className="rounded border border-hairline bg-page px-1.5 py-0.5 font-sans text-[9px]">
                ↓
              </kbd>
              browse
              <kbd className="rounded border border-hairline bg-page px-1.5 py-0.5 font-sans text-[9px]">
                ↵
              </kbd>
              open
              <kbd className="rounded border border-hairline bg-page px-1.5 py-0.5 font-sans text-[9px]">
                esc
              </kbd>
              close
            </span>
            <span className="truncate">
              Offline index · accents &amp; æ/œ normalized
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
