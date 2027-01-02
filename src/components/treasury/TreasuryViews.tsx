"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, Eraser, Pin, PinOff, Volume2 } from "lucide-react";
import { loadTreasury } from "@/lib/treasury/load";
import type { TreasuryItem, TreasuryPack, TreasurySection } from "@/lib/treasury/schema";
import { getLiturgicalDay } from "@/lib/liturgy/calendar";
import { HapticTrigger } from "@/components/ui/HapticTrigger";
import { PaperCard } from "@/components/ui/PaperCard";
import { RubricText } from "@/components/ui/RubricText";
import { SegmentedToggle } from "@/components/ui/SegmentedToggle";
import { resolveSectionLines, type RiteGender } from "@/lib/treasury/gender";
import { BilingualBlock } from "./BilingualBlock";
import { PrayerProvenance } from "@/components/provenance/PrayerProvenance";
import CueListenBar, {
  type CueAudioController,
} from "@/components/tts/CueListenBar";
import { JumpToCurrent } from "@/components/ui/JumpToCurrent";

export const TREASURY_AUDIO_PACKS: Record<string, string> = {
  confession: "confession",
  eucharistic: "eucharistic",
  stations: "stations",
  litany: "litanies",
  rite: "rites",
  "rite-major-exorcism": "exorcism",
};

const EMPTY_PLAYABLE_LINES: ReadonlySet<number> = new Set();

const CORE_PRAYER_SLUGS = new Set([
  "sign-of-cross",
  "apostles-creed",
  "our-father",
  "hail-mary",
  "glory-be",
  "fatima-prayer",
  "hail-holy-queen",
  "rosary-collect",
  "sub-tuum-praesidium",
  "st-michael",
  "eternal-father",
  "sorrowful-passion",
  "holy-god-trisagion",
  "divine-mercy-closing",
  "act-of-contrition",
  "seven-sorrows-versicle",
  "seven-sorrows-collect",
]);

import { bibleHref, parseCitation } from "@/lib/bible/catalog";
import { hebrewToVulgate } from "@/lib/bible/psalm-bridge";
import {
  type MissalIndex,
  type MissalProperCitations,
  type MissalProperTexts,
  type ResolvedMissalReading,
} from "@/lib/treasury/missal-index";
import { cn } from "@/lib/utils/cn";

export function readingHref(
  ref: string,
  psalmNumbering: "hebrew" | "vulgate" = "hebrew",
): string {
  const psalm = ref.match(/^Psalm\s+(\d+)(?::.*)?$/);
  // Lectionary psalms use Hebrew numbering unless the index says Vulgate.
  if (psalm) {
    const number = Number(psalm[1]);
    return bibleHref(
      "DRC",
      "PSA",
      psalmNumbering === "vulgate"
        ? number
        : (hebrewToVulgate(number)[0] ?? number),
    );
  }
  const first = ref.split(";")[0] ?? ref;
  const parsed = parseCitation(first.replace(/,.*$/, ""));
  return parsed
    ? bibleHref("DRC", parsed.bookId, parsed.chapter, parsed.verse)
    : "/bible";
}

const OFFLINE_BIBLE_BOOKS = new Set(["MAT", "MRK", "LUK", "JHN", "PSA"]);

/** True when the verse is bundled for offline reading in the starter Bible. */
export function isBundledScriptureRef(ref: string): boolean {
  const first = ref.split(";")[0] ?? ref;
  if (/^Psalm\s+\d+/i.test(first)) return true;
  const parsed = parseCitation(first.replace(/,.*$/, ""));
  return parsed ? OFFLINE_BIBLE_BOOKS.has(parsed.bookId) : false;
}

export const CATEGORY_LABELS: Record<TreasuryItem["category"], string> = {
  essential: "Essential & Daily",
  litany: "Litanies",
  eucharistic: "Eucharistic Devotions",
  confession: "Confession",
  stations: "Stations of the Cross",
  rite: "Blessings & Rites",
  missal: "Missal Companion",
};

function useTreasury() {
  const [pack, setPack] = useState<TreasuryPack | null>(null);
  useEffect(() => {
    let active = true;
    loadTreasury().then((p) => {
      if (active) setPack(p);
    });
    return () => {
      active = false;
    };
  }, []);
  return pack;
}

const PIN_KEY = "oremus_pinned_prayers";
function usePins() {
  const [pins, setPins] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem(PIN_KEY) ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  const toggle = (slug: string) => {
    setPins((prev) => {
      const next = prev.includes(slug)
        ? prev.filter((s) => s !== slug)
        : [...prev, slug];
      try {
        localStorage.setItem(PIN_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };
  return { pins, toggle };
}

export function TreasuryIndex({
  categories,
  titleEn,
  titleLa,
  basePath,
  filterGroups,
  eyebrow,
  description,
}: {
  categories: TreasuryItem["category"][];
  titleEn: string;
  titleLa: string;
  basePath: string;
  filterGroups?: { label: string; slugs: string[] }[];
  eyebrow?: string;
  description?: string;
}) {
  const pack = useTreasury();
  const { pins, toggle } = usePins();
  const [filter, setFilter] = useState<string>("all");
  const items = useMemo(
    () =>
      (pack?.items ?? []).filter((i) => {
        if (!categories.includes(i.category)) return false;
        if (filter === "all") return true;
        const group = filterGroups?.find((g) => g.label === filter);
        return group ? group.slugs.includes(i.slug) : i.category === filter;
      }),
    [pack, categories, filter, filterGroups],
  );
  const pinned = items.filter((i) => pins.includes(i.slug));
  const filters = filterGroups
    ? ["all", ...filterGroups.map((g) => g.label)]
    : ["all", ...categories];

  const renderItem = (item: TreasuryItem, position: number) => (
    <PaperCard
      key={item.slug}
      padding="md"
      className="group flex items-start gap-3 transition-transform duration-300 hover:-translate-y-0.5"
    >
      <Link href={`${basePath}/${item.slug}`} className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="tabular font-serif text-[13px] italic text-gilt">
            {String(position + 1).padStart(2, "0")}
          </span>
          <span className="h-px w-4 bg-hairline" aria-hidden="true" />
          <p className="eyebrow text-rubric">{CATEGORY_LABELS[item.category]}</p>
        </div>
        <h3 className="mt-2 font-serif text-[1.35rem] font-medium leading-tight text-ink transition-colors group-hover:text-rubric">
          {item.titleEn}
        </h3>
        <p lang="la" className="mt-0.5 font-serif text-sm italic text-muted">
          {item.titleLa}
        </p>
        {item.descriptionEn ? (
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            {item.descriptionEn}
          </p>
        ) : null}
      </Link>
      <div className="flex shrink-0 flex-col gap-1.5">
        <HapticTrigger
          onAction={() => toggle(item.slug)}
          ariaLabel={pins.includes(item.slug) ? "Unpin" : "Pin"}
          className={cn(
            "oremus-pop inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border bg-page/70 transition-colors",
            pins.includes(item.slug)
              ? "border-liturgical text-liturgical"
              : "border-hairline text-muted hover:text-ink",
          )}
        >
          {pins.includes(item.slug) ? (
            <PinOff className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Pin className="h-4 w-4" strokeWidth={1.5} />
          )}
        </HapticTrigger>
        <Link
          href={`${basePath}/${item.slug}`}
          aria-label={`Open ${item.titleEn}`}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-hairline bg-page text-ink hover:border-liturgical hover:bg-elevated"
        >
          <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" strokeWidth={1.5} />
        </Link>
      </div>
    </PaperCard>
  );

  return (
    <div className="space-y-7">
      <header className="folio-hero relative px-5 pb-7 pt-7 sm:px-8 sm:pb-10 sm:pt-10">
        <svg
          aria-hidden="true"
          viewBox="0 0 200 200"
          className="pointer-events-none absolute -right-8 -top-10 h-56 w-56 text-liturgical opacity-[0.07]"
        >
          <circle cx="100" cy="100" r="76" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="100" cy="100" r="58" fill="none" stroke="currentColor" strokeWidth="1" />
          <path d="M100 38v124M68 72h64" stroke="currentColor" strokeWidth="2" fill="none" />
        </svg>
        <div className="relative max-w-2xl space-y-2.5">
          <p className="eyebrow text-rubric">
            {eyebrow ?? "Treasury · Traditional texts"}
          </p>
          <h1 className="display-title font-serif text-[clamp(2.4rem,10.5vw,3.6rem)] font-medium text-ink">
            {titleEn}
          </h1>
          <p lang="la" className="font-serif text-lg italic text-muted">
            {titleLa}
          </p>
          {description ? (
            <p className="max-w-xl pt-1 text-sm leading-relaxed text-muted">
              {description}
            </p>
          ) : null}
        </div>
        <div className="gilt-hairline mt-6" aria-hidden="true" />
        <p className="mt-3 flex items-center gap-2 text-[10.5px] uppercase tracking-[0.16em] text-faint">
          <span
            aria-hidden="true"
            className="inline-block h-1.5 w-1.5 rounded-full bg-liturgical shadow-[0_0_0_3px_var(--liturgical-soft)]"
          />
          {pack ? `${items.length} entries` : "Opening the codex…"} · English &amp; Ecclesiastical Latin · Offline
        </p>
      </header>

      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter entries">
        {filters.map((cat) => {
          const active = filter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              aria-pressed={active}
              className={cn(
                "inline-flex min-h-[44px] shrink-0 items-center rounded-full border px-4 text-[13px] transition-all duration-300",
                active
                  ? "border-liturgical bg-card font-medium text-ink shadow-[inset_0_1px_0_var(--codex-edge),0_10px_22px_-18px_var(--liturgical-active)]"
                  : "border-hairline bg-page/60 text-muted hover:bg-card hover:text-ink",
              )}
            >
              {cat === "all"
                ? "All"
                : (CATEGORY_LABELS[cat as TreasuryItem["category"]] ?? cat)}
            </button>
          );
        })}
      </div>

      {!pack ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <PaperCard key={i} padding="md">
              <span className="oremus-shimmer block h-3 w-24 rounded" />
              <span className="oremus-shimmer mt-3 block h-6 w-2/3 rounded" />
              <span className="oremus-shimmer mt-2 block h-4 w-1/2 rounded" />
            </PaperCard>
          ))}
        </div>
      ) : (
        <>
          {pinned.length ? (
            <section className="space-y-3">
              <div className="flex items-center gap-3">
                <h2 className="font-serif text-2xl font-medium text-ink">Pinned</h2>
                <span className="section-rule flex-1 text-[10px] uppercase tracking-[0.16em]">
                  <span>{pinned.length}</span>
                </span>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                {pinned.map((item, idx) => renderItem(item, idx))}
              </div>
            </section>
          ) : null}
          <section className="grid gap-3 lg:grid-cols-2">
            {items.map((item, idx) => renderItem(item, idx))}
          </section>
          {items.length === 0 ? (
            <PaperCard padding="lg">
              <p className="text-sm text-muted">No entries in this group yet.</p>
            </PaperCard>
          ) : null}
        </>
      )}
    </div>
  );
}

export function TreasurySectionCard({
  section,
  index,
  heading,
  body,
  open,
}: {
  section: TreasurySection;
  index: number;
  heading: ReactNode;
  body: ReactNode;
  open?: boolean;
}) {
  const repeatedOptionalRubric =
    section.optional && section.rubricEn?.trim().toLowerCase() === "optional";
  return (
    <PaperCard padding="lg" className="reading-folio space-y-5">
      {section.collapsible ? (
        <details data-optional-section="true" open={open} className="group/section">
          <summary className="font-serif text-xl font-medium text-ink">
            <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="tabular font-serif text-[13px] italic text-gilt">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{section.titleEn}</span>
              {section.optional ? (
                <span className="font-sans text-xs font-normal italic text-muted">
                  (optional)
                </span>
              ) : null}
            </span>
          </summary>
          <div className="mt-4 space-y-4">
            {section.rubricEn && !repeatedOptionalRubric ? (
              <RubricText className="block">{section.rubricEn}</RubricText>
            ) : null}
            {body}
          </div>
        </details>
      ) : (
        <>
          {heading}
          {body}
        </>
      )}
    </PaperCard>
  );
}

export function TreasuryDetail({ slug }: { slug: string }) {
  const [activeLine, setActiveLine] = useState(-1);
  // Ephemeral only: never persisted, put in the URL, or sent anywhere.
  const [gender, setGender] = useState<RiteGender>("male");
  const [personName, setPersonName] = useState("");
  const controllerRef = useRef<CueAudioController | null>(null);
  const pack = useTreasury();
  const item = pack?.items.find((i) => i.slug === slug);
  const provenance = item ? pack?.provenance?.[item.slug] : undefined;
  const showProvenance = Boolean(
    item &&
      (CORE_PRAYER_SLUGS.has(item.slug) ||
        item.category === "essential" ||
        item.category === "eucharistic" ||
        provenance),
  );
  const audioPack = item
    ? TREASURY_AUDIO_PACKS[item.slug] ?? TREASURY_AUDIO_PACKS[item.category]
    : undefined;
  const isEssential = item?.category === "essential";
  const hasAudio = Boolean(item && (isEssential || audioPack));

  const hasGenderVariants = Boolean(item?.sections.some((section) => section.variants));
  const isExorcism = item?.slug === "rite-major-exorcism";
  const displayRows = useMemo(() => {
    const build = (lang: "en" | "la") =>
      item?.sections.flatMap((section, sectionIndex) => {
        const sourceLines = section.variants?.[gender] ?? section.lines;
        return resolveSectionLines(section, gender, personName)[lang].map(
          (text, line) => ({
            section: sectionIndex,
            line,
            text,
            cueText: sourceLines[lang][line],
            ...(section.variants ? { variant: gender } : {}),
          }),
        );
      }) ?? [];
    return { en: build("en"), la: build("la") };
  }, [gender, item, personName]);

  const activeRow = displayRows.en[activeLine] ?? displayRows.la[activeLine];
  const occurrence = useMemo(
    () =>
      audioPack && item
        ? { pack: audioPack, slug: item.slug, rows: displayRows }
        : undefined,
    [audioPack, displayRows, item],
  );
  const isOccurrenceAudio = hasAudio && Boolean(audioPack);
  const playableKey = item
    ? `${item.slug}:${gender}:${audioPack ?? ""}`
    : "";
  const [playableState, setPlayableState] = useState<{
    key: string;
    keys: ReadonlySet<string>;
  } | null>(null);
  const handlePlayableKeysChange = useCallback(
    (keys: ReadonlySet<string> | null) => {
      setPlayableState(keys ? { key: playableKey, keys } : null);
    },
    [playableKey],
  );
  const playableBySection = useMemo(() => {
    if (!playableState || playableState.key !== playableKey) return null;
    const bySection = new Map<number, Set<number>>();
    for (const key of playableState.keys) {
      const separator = key.indexOf(":");
      if (separator <= 0) continue;
      const section = Number(key.slice(0, separator));
      const line = Number(key.slice(separator + 1));
      if (!Number.isInteger(section) || !Number.isInteger(line)) continue;
      const lineSet = bySection.get(section) ?? new Set<number>();
      lineSet.add(line);
      bySection.set(section, lineSet);
    }
    return bySection;
  }, [playableKey, playableState]);
  const handleController = useCallback((controller: CueAudioController | null) => {
    controllerRef.current = controller;
  }, []);
  const playLine = useCallback((lineIndex: number) => {
    void controllerRef.current?.playRow(lineIndex);
  }, []);

  const backHref = item?.category === "rite" ? "/rites" : "/prayers";
  const backLabel = item?.category === "rite" ? "Rituale Romanum" : "Treasury of Prayers";

  return (
    <div className="space-y-6">
      <header className="folio-hero relative px-5 pb-6 pt-6 sm:px-8 sm:pb-9 sm:pt-9">
        <div className="max-w-2xl space-y-2">
          <Link
            href={backHref}
            className="editorial-link inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted hover:text-ink"
          >
            ← {backLabel}
          </Link>
          <p className="eyebrow text-rubric">
            {item ? CATEGORY_LABELS[item.category] : "Treasury"}
          </p>
          <h1 className="display-title font-serif text-[clamp(2.25rem,10vw,3rem)] font-medium text-ink">
            {item?.titleEn ?? "Loading…"}
          </h1>
          {item ? (
            <p lang="la" className="font-serif text-lg italic text-muted">
              {item.titleLa}
            </p>
          ) : null}
          {item?.descriptionEn ? (
            <p className="max-w-2xl pt-1 text-sm leading-relaxed text-muted">
              {item.descriptionEn}
            </p>
          ) : null}
          {item ? (
            <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-page/60 px-2.5 py-1">
                <Volume2 className="h-3 w-3 text-liturgical" strokeWidth={1.75} />
                {hasAudio ? "Audio available offline" : "Text only"}
              </span>
              <span className="rounded-full border border-hairline bg-page/60 px-2.5 py-1">
                {item.sections.length} sections
              </span>
            </div>
          ) : null}
          {item && showProvenance ? (
            <PrayerProvenance entry={provenance} className="pt-3" />
          ) : null}
        </div>
      </header>

      {!pack ? (
        <PaperCard padding="lg">
          <p className="text-sm text-muted">Loading…</p>
        </PaperCard>
      ) : !item ? (
        <PaperCard padding="lg">
          <p className="text-sm text-muted">This prayer was not found.</p>
        </PaperCard>
      ) : (
        <div className="space-y-4">
          {hasGenderVariants ? (
            <PaperCard padding="md" className="space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="eyebrow text-faint">
                  {isExorcism ? "Person exorcised" : "Person"}
                </p>
                <span className="text-[11px] text-muted">Private · never stored</span>
              </div>
              <p className="text-[11px] leading-relaxed text-muted">
                {isExorcism
                  ? "Adjusts Latin and English pronouns and fills N. (kept on this device)."
                  : "Adjusts Latin and English pronouns for this prayer (kept on this device)."}
              </p>
              <div
                className="flex flex-wrap items-center gap-2"
                aria-label={isExorcism ? "Person exorcised: gender and name" : "Person: gender"}
              >
                <SegmentedToggle
                  label="Gender"
                  value={gender}
                  options={[
                    { value: "male", label: "Male" },
                    { value: "female", label: "Female" },
                  ]}
                  onChange={(nextGender) => {
                    setGender(nextGender);
                    setActiveLine(-1);
                  }}
                  compact
                />
                {isExorcism ? (
                  <input
                    type="text"
                    value={personName}
                    onChange={(event) => setPersonName(event.target.value)}
                    placeholder="Name (optional — replaces N.)"
                    aria-label="Name (optional — replaces N.)"
                    autoComplete="off"
                    autoCapitalize="words"
                    className="min-h-11 min-w-[190px] flex-1 rounded-full border border-hairline bg-page/60 px-4 text-sm text-ink placeholder:text-muted focus:border-liturgical focus:outline-none"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setGender("male");
                    setPersonName("");
                  }}
                  className="min-h-11 rounded-full border border-hairline bg-page/60 px-4 text-sm text-muted hover:text-ink"
                >
                  Clear
                </button>
              </div>
              {isExorcism ? (
                <p className="text-[11px] leading-relaxed text-muted">
                  The name replaces every <span className="font-medium text-ink">N.</span> on this
                  page only — it is never saved, synced, or sent anywhere.
                </p>
              ) : null}
            </PaperCard>
          ) : null}

          {hasAudio && item.category === "essential" ? (
            CORE_PRAYER_SLUGS.has(item.slug) ? (
              <CueListenBar
                packIds={{ en: "rosary-core-en", la: "rosary-core-la" }}
                cuePrefix={(language) => `cue:prayer:${item.slug}:${language}:`}
                mode="lines"
                title={item.titleEn}
                onActiveStep={setActiveLine}
                onControllerChange={handleController}
              />
            ) : (
              <CueListenBar
                packIds={{ en: "prayers-essential-en", la: "prayers-essential-la" }}
                cuePrefix={(language) => `cue:essential:${item.slug}:${language}:`}
                mode="lines"
                title={item.titleEn}
                onActiveStep={setActiveLine}
                onControllerChange={handleController}
              />
            )
          ) : hasAudio && audioPack ? (
            <CueListenBar
              key={hasGenderVariants ? `${gender}` : "treasury"}
              packIds={{ en: `${audioPack}-en`, la: `${audioPack}-la` }}
              cuePrefix={() => `cue:${audioPack}:${item.slug}-`}
              mode="occurrence"
              occurrence={occurrence}
              title={item.titleEn}
              onActiveStep={setActiveLine}
              onControllerChange={handleController}
              onPlayableKeysChange={handlePlayableKeysChange}
            />
          ) : null}

          {hasAudio ? (
            <p className="flex items-center gap-2.5 px-1 text-[11.5px] leading-relaxed text-muted">
              <span
                aria-hidden="true"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-hairline bg-page/60 text-liturgical"
              >
                <Volume2 className="h-3 w-3" strokeWidth={1.75} />
              </span>
              <span>
                Tap the play mark beside any line to listen from there. The player
                can be collapsed into the mini-bar while you read.
              </span>
            </p>
          ) : null}

          {item.sections.map((section, i) => {
            const sectionActiveLine =
              hasAudio && activeRow?.section === i ? activeRow.line : -1;
            const heading = (
              <div className="border-b border-hairline pb-3">
                <div className="flex items-baseline gap-2.5">
                  <span className="tabular font-serif text-[13px] italic text-gilt">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h2 className="font-serif text-xl font-medium text-ink">
                    {section.titleEn}
                  </h2>
                </div>
                {section.titleLa && section.titleLa !== section.titleEn ? (
                  <p lang="la" className="mt-0.5 font-serif text-sm italic text-muted">
                    {section.titleLa}
                  </p>
                ) : null}
                {section.rubricEn ? (
                  <RubricText className="mt-2 block">{section.rubricEn}</RubricText>
                ) : null}
              </div>
            );
            const sectionPlayable = isOccurrenceAudio
              ? playableBySection
                ? (playableBySection.get(i) ?? EMPTY_PLAYABLE_LINES)
                : null
              : undefined;
            const sectionPlayLine = hasAudio
              ? isOccurrenceAudio
                ? (lineIndex: number) => {
                    void controllerRef.current?.playKey?.(i, lineIndex);
                  }
                : playLine
              : undefined;
            const body = (
              <BilingualBlock
                lines={resolveSectionLines(section, gender, personName)}
                activeLine={sectionActiveLine}
                onPlayLine={sectionPlayLine}
                playableLines={sectionPlayable}
              />
            );
            return (
              <TreasurySectionCard
                key={i}
                section={section}
                index={i}
                heading={heading}
                body={body}
              />
            );
          })}
        </div>
      )}

      <JumpToCurrent activeKey={hasAudio ? activeLine : null} />
    </div>
  );
}

const EXAMINATION: { heading: string; items: string[] }[] = [
  {
    heading: "I. You shall have no other gods before me",
    items: [
      "Have I put God first, or have money, pleasure, work or reputation become idols?",
      "Have I neglected prayer, or prayed carelessly and without attention?",
      "Have I despaired of God's mercy, or presumed upon it?",
    ],
  },
  {
    heading: "II. You shall not take the name of the Lord in vain",
    items: [
      "Have I used God's name, or sacred things, irreverently or in anger?",
      "Have I broken a vow or a serious promise made to God?",
    ],
  },
  {
    heading: "III. Remember to keep holy the Lord's Day",
    items: [
      "Have I deliberately missed Mass on Sundays or holy days without serious reason?",
      "Have I done unnecessary servile work, or kept others from rest and worship?",
    ],
  },
  {
    heading: "IV. Honour your father and your mother",
    items: [
      "Have I disobeyed, neglected or spoken harshly to my parents or lawful superiors?",
      "Have I cared for my family's spiritual and material needs?",
    ],
  },
  {
    heading: "V. You shall not kill",
    items: [
      "Have I harmed anyone in body, or wished them harm in anger or hatred?",
      "Have I been reckless with my own health or safety, or that of others?",
      "Have I refused forgiveness or held a grudge?",
    ],
  },
  {
    heading: "VI & IX. You shall not commit adultery / covet your neighbour's spouse",
    items: [
      "Have I been unfaithful in thought, word or deed to purity and to my state of life?",
      "Have I deliberately entertained impure thoughts, images or entertainment?",
    ],
  },
  {
    heading: "VII & X. You shall not steal / covet your neighbour's goods",
    items: [
      "Have I taken or kept what is not mine, or cheated anyone?",
      "Have I been envious of others' goods, or wasteful with what God has given me?",
      "Have I failed to help the poor when I could?",
    ],
  },
  {
    heading: "VIII. You shall not bear false witness",
    items: [
      "Have I lied, gossiped, or damaged another's reputation?",
      "Have I judged others rashly or refused to hear their side?",
    ],
  },
  {
    heading: "The Beatitudes",
    items: [
      "Am I poor in spirit, meek, and merciful, or proud, harsh and unforgiving?",
      "Do I hunger for righteousness, and seek purity of heart?",
      "Am I a peacemaker in my home, work and friendships?",
    ],
  },
];

export function Examination() {
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const toggle = (key: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  return (
    <div className="space-y-6">
      <header className="folio-hero relative space-y-2 px-5 pb-7 pt-7 sm:px-8">
        <p className="eyebrow text-rubric">Confession · Private</p>
        <h1 className="display-title font-serif text-[clamp(2.2rem,9.5vw,2.9rem)] font-medium text-ink">
          Examination of Conscience
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted">
          This checklist lives only in this page&apos;s memory. Nothing is
          saved, synced or sent anywhere. Wipe it with one tap whenever you
          wish.
        </p>
        <button
          type="button"
          onClick={() => setChecked(new Set())}
          className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-rubric/70 bg-page px-4 text-sm font-medium text-rubric hover:bg-card"
        >
          <Eraser className="h-4 w-4" strokeWidth={1.5} />
          Wipe Checklist
        </button>
      </header>
      {EXAMINATION.map((group) => (
        <PaperCard key={group.heading} padding="lg" className="space-y-3">
          <h2 className="font-serif text-xl font-medium text-ink">
            {group.heading}
          </h2>
          {group.items.map((text) => {
            const key = `${group.heading}:${text}`;
            return (
              <HapticTrigger
                key={key}
                ariaLabel={text}
                onAction={() => toggle(key)}
                className="flex min-h-[44px] w-full cursor-pointer items-start gap-3 rounded-xl px-1 text-left text-sm leading-relaxed text-ink hover:bg-page/60"
              >
                <span
                  aria-hidden
                  className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                    checked.has(key)
                      ? "border-rubric bg-rubric text-white"
                      : "border-hairline bg-page"
                  }`}
                >
                  {checked.has(key) ? (
                    <Check className="h-3 w-3" strokeWidth={2.5} />
                  ) : null}
                </span>
                <span>{text}</span>
              </HapticTrigger>
            );
          })}
        </PaperCard>
      ))}
      <PaperCard padding="md" className="flex flex-wrap gap-3">
        <Link
          href="/prayers/acts-of-contrition"
          className="inline-flex min-h-[44px] items-center rounded-full border border-hairline bg-page px-4 text-sm font-medium text-ink hover:bg-card"
        >
          Acts of Contrition
        </Link>
        <Link
          href="/prayers/confession-guide"
          className="inline-flex min-h-[44px] items-center rounded-full border border-hairline bg-page px-4 text-sm font-medium text-ink hover:bg-card"
        >
          Guide to Confession
        </Link>
      </PaperCard>
    </div>
  );
}

export function MissalView() {
  const [todayLabel, setTodayLabel] = useState<string | null>(null);
  const [missalIndex, setMissalIndex] = useState<MissalIndex | null>(null);
  const [resolved, setResolved] = useState<ResolvedMissalReading | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.all([getLiturgicalDay(new Date()), import("@/lib/treasury/missal-index")])
      .then(async ([day, missal]) => {
        const index = await missal.loadMissalIndex();
        if (!active) return;
        if (day) setTodayLabel(`${day.nameEn} · ${day.seasonNameEn}`);
        setMissalIndex(index);
        if (day && index) setResolved(missal.resolveMissalEntry(day, index));
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const reading = resolved;
  const properRows: {
    field: keyof MissalProperTexts;
    label: string;
    citationKey?: keyof MissalProperCitations;
  }[] = [
    { field: "introit", label: "Introit", citationKey: "introit" },
    { field: "collect", label: "Collect" },
    { field: "epistle", label: "Epistle / Lesson", citationKey: "epistle" },
    { field: "gradual", label: "Gradual / Psalm", citationKey: "gradual" },
    { field: "gospel", label: "Gospel", citationKey: "gospel" },
    { field: "offertory", label: "Offertory", citationKey: "offertory" },
    { field: "secret", label: "Secret" },
    { field: "preface", label: "Preface", citationKey: "preface" },
    { field: "communion", label: "Communion", citationKey: "communion" },
    { field: "postcommunion", label: "Postcommunion" },
  ];
  return (
    <div className="space-y-6">
      <header className="folio-hero relative px-5 pb-7 pt-7 sm:px-8">
        <div className="space-y-1.5">
          <p className="eyebrow text-muted">
            Missal Companion · 1962 Roman Missal
          </p>
          <h1 className="display-title font-serif text-[clamp(2.2rem,9.5vw,3rem)] font-medium text-ink">
            Order of Mass &amp; Readings
          </h1>
          <p lang="la" className="font-serif italic text-muted">
            Ordo Missae · Lectionarium
          </p>
        </div>
      </header>

      <PaperCard liturgicalRibbon padding="lg" className="space-y-3">
        <h2 className="font-serif text-2xl font-medium text-ink">
          Daily Mass Readings
        </h2>
        <p className="text-sm leading-relaxed text-muted">
          {todayLabel ?? "Today"} — {reading?.dayTitleEn ?? reading?.titleEn ?? "traditional 1962 Missal propers"}.
          Complete 1962 Mass propers from the bundled daily table. Citations
          use the Vulgate psalm numbering of the 1962 Missale Romanum.
          Matthew, Mark, Luke, John and Psalms link to the bundled
          Douay-Rheims text; other books are reference-only.
        </p>
        {reading?.weekdayFallback ? (
          <p className="text-xs leading-relaxed text-muted" role="status">
            Fallback proper: no complete proper for this day is present in the
            source, so the Sunday or seasonal proper is shown.
          </p>
        ) : null}
        {reading ? (
          <dl className="space-y-3">
            {properRows.map(({ field, label, citationKey }) => {
              const text = reading[field];
              const citation = citationKey ? reading.citations[citationKey] : "";
              const isScriptureOrAntiphon =
                Boolean(citationKey) && citationKey !== "preface" && Boolean(citation);
              return (
                <div key={field} className="border-b border-hairline pb-3 last:border-0 last:pb-0">
                  <dt className="eyebrow text-muted">{label}</dt>
                  {citation ? (
                    isScriptureOrAntiphon ? (
                      <dd className="mt-1 flex flex-wrap items-baseline gap-2">
                        <Link
                          href={readingHref(citation, "vulgate")}
                          className="editorial-link font-medium text-ink hover:text-rubric"
                        >
                          {citation}
                        </Link>
                        <span className="text-[10px] uppercase tracking-[0.12em] text-faint">
                          {isBundledScriptureRef(citation) ? "Bundled offline" : "Reference"}
                        </span>
                      </dd>
                    ) : (
                      <dd className="mt-1 text-xs font-medium uppercase tracking-[0.08em] text-muted">
                        {citation}
                      </dd>
                    )
                  ) : null}
                  <dd className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink">
                    {text || "Proper text unavailable for this day."}
                  </dd>
                </div>
              );
            })}
          </dl>
        ) : (
          <p className="text-sm text-muted" role="status">
            {loaded
              ? missalIndex
                ? `No 1962 Missal proper is bundled for ${todayLabel ?? "this date"}. The daily table covers ${missalIndex.range?.start ?? "2026-01-01"} through ${missalIndex.range?.end ?? "2032-12-31"}.`
                : "The 1962 daily lectionary table could not be loaded. Check your connection and try again."
              : "Loading the 1962 daily lectionary and propers…"}
          </p>
        )}
        {missalIndex ? (
          <p className="text-[11px] leading-relaxed text-faint">
            Source: {missalIndex.edition}. Daily table{" "}
            {missalIndex.range?.start ?? "2026-01-01"}–{missalIndex.range?.end ?? "2032-12-31"} extracted with the reproducible{" "}
            <code>scripts/extract-missal-index.mjs</code> script. English Missal
            translation provenance is documented in <code>docs/LEGAL.md</code>.
          </p>
        ) : null}
      </PaperCard>

      <TreasuryDetail slug="order-of-mass" />
    </div>
  );
}
