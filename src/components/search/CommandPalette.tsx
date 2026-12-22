"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Search, X } from "lucide-react";
import { loadTreasury } from "@/lib/treasury/load";
import { CATEGORY_LABELS } from "@/components/treasury/TreasuryViews";
import { getLiturgicalMonth } from "@/lib/liturgy/calendar";
import { cn } from "@/lib/utils/cn";
import { bibleHref, parseCitation } from "@/lib/bible/catalog";
import { useSettingsStore } from "@/lib/store/settings";

interface SearchDoc {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  body: string;
}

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

export function CommandPalette() {
  const router = useRouter();
  const primaryBibleVersion = useSettingsStore((s) => s.primaryBibleVersion);
  const [open, setOpen] = useState(false);
  
  const [query, setQuery] = useState("");
  const closePalette = () => { (window as unknown as {__oremusPrevFocus?:HTMLElement}).__oremusPrevFocus?.focus?.(); setOpen(false); setQuery(""); };
  const [docs, setDocs] = useState<SearchDoc[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (document.body.dataset.overlay==="pocket" ? false : (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) closePalette(); else {(window as unknown as {__oremusPrevFocus?:HTMLElement}).__oremusPrevFocus=document.activeElement as HTMLElement; setOpen(true);}
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === "Tab" && open) { if(e.key==="Tab"){const els=[...document.querySelectorAll<HTMLElement>('[role="dialog"] button,[role="dialog"] input,[role="dialog"] a[href]')].filter(el=>el.offsetParent!==null);if(els.length){const f=els[0]!,l=els[els.length-1]!;if(e.shiftKey&&document.activeElement===f){e.preventDefault();l.focus();}else if(!e.shiftKey&&document.activeElement===l){e.preventDefault();f.focus();}}} } else if (e.key === "Escape") {
        closePalette();
      }
    };
    window.addEventListener("keydown", onKey);
    const onSearch = () => { if (open) closePalette(); else setOpen(true); };
    window.addEventListener("oremus:search", onSearch);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("oremus:search", onSearch); };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    if (docs.length) return;
    let active = true;
    (async () => {
      const collected: SearchDoc[] = [
        { id: "nav-today", title: "Today", subtitle: "Daily sanctuary", href: "/", body: "today home dashboard" },
        { id: "nav-rosary", title: "Rosary", subtitle: "Chaplet tracker", href: "/rosary", body: "rosary chaplet mysteries divine mercy seven sorrows" },
        { id: "nav-office", title: "Divine Office", subtitle: "Liturgy of the Hours", href: "/office", body: "office hours lauds vespers compline terce sext none matins invitatory breviary" },
        { id: "nav-missal", title: "Missal Companion", subtitle: "Order of Mass & readings", href: "/missal", body: "mass missal ordinary readings lectionary gloria sanctus agnus" },
        { id: "nav-examination", title: "Examination of Conscience", subtitle: "Private, wipeable", href: "/prayers/examination", body: "examination conscience confession commandments beatitudes" },
      ];
      const treasury = await loadTreasury();
      for (const item of treasury?.items ?? []) {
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
          });
        }
      } catch {
        /* calendar index optional */
      }
      if (active) setDocs(collected);
    })();
    return () => {
      active = false;
    };
  }, [open, docs.length]);

  const [index, setIndex] = useState<{search:(q:string)=>Array<Record<string,unknown>>}|null>(null);
  useEffect(() => { if (!docs.length) return; let on=true; void import("minisearch").then(({default:MiniSearch})=>{ if(!on) return;
    const mini = new MiniSearch<SearchDoc>({
      fields: ["title", "subtitle", "body"],
      storeFields: ["title", "subtitle", "href"],
      processTerm: (term) => normalizeTerm(term) || null,
      searchOptions: {
        boost: { title: 3, subtitle: 2 },
        prefix: true,
        fuzzy: 0.2,
        processTerm: (term: string) => normalizeTerm(term) || null,
      },
    });
    mini.addAll(docs);
    setIndex(mini as never);
  }); return ()=>{on=false;}; }, [docs]);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return docs.slice(0, 8);
    const found = (index?.search(q) ?? [])
      .slice(0, 12)
      .map((r) => ({
        id: String(r.id),
        title: String(r.title),
        subtitle: String(r.subtitle),
        href: String(r.href),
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
      });
    }
    return found;
  }, [index, query, docs, primaryBibleVersion]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      setQuery("");
      router.push(href);
    },
    [router],
  );

  return (
    <AnimatePresence>
    {open && (
    <motion.div
      key="palette"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, pointerEvents: "auto" }}
      exit={{ opacity: 0, pointerEvents: "none" }}
      transition={{ duration: 0.24 }}
      className="fixed inset-0 z-[85] flex items-start justify-center bg-black/40 px-4 pt-[10vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Search Oremus"
      onClick={closePalette}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-lg border border-hairline bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-hairline px-4">
          <Search className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((i) => Math.min(i + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter" && results[activeIndex]) {
                go(results[activeIndex].href);
              }
            }}
            placeholder="Search prayers, litanies, rites, feasts, mysteries…"
            className="min-h-[52px] w-full bg-transparent text-base text-ink outline-none placeholder:text-muted"
            aria-label="Search" role="combobox" aria-expanded="true" aria-controls="oremus-search-listbox" aria-activedescendant={results[activeIndex]?`oremus-opt-${results[activeIndex].id}`:undefined}
          />
          <button
            type="button"
            onClick={closePalette}
            aria-label="Close search"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul id="oremus-search-listbox" className="oremus-results max-h-[50vh] overflow-y-auto py-2 pb-4" role="listbox">
          {results.length === 0 ? (
            <li className="px-4 py-3 text-sm text-muted">
              {docs.length ? "No matches." : "Indexing offline library…"}
            </li>
          ) : (
            results.map((result, i) => (
              <li key={result.id} id={`oremus-opt-${result.id}`} role="option" aria-selected={i===activeIndex}>
                <button
                  type="button"
                  role="option"
                  aria-selected={i === activeIndex}
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => go(result.href)}
                  className={cn(
                    "flex min-h-[44px] w-full flex-col items-start justify-center px-4 py-2 text-left",
                    i === activeIndex ? "bg-elevated" : "bg-transparent",
                  )}
                >
                  <span className="font-serif text-base text-ink">
                    {result.title}
                  </span>
                  <span className="text-xs text-muted">{result.subtitle}</span>
                </button>
              </li>
            ))
          )}
        </ul>
        <p className="border-t border-hairline px-4 py-2 text-[11px] text-muted">
          Offline MiniSearch · accents and æ/œ are normalized — try
          “caelis” or “Gloria”. Bible references like “John 3:16” jump to the
          reader.
        </p>
      </div>
    </motion.div>
    )}
    </AnimatePresence>
  );
}