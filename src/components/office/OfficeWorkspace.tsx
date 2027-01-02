"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { HapticTrigger } from "@/components/ui/HapticTrigger";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Upload,
} from "lucide-react";
import type { CanonicalHour } from "@/types";
import { useSettingsStore } from "@/lib/store/settings";
import {
  getLiturgicalDay,
  toISODate,
  type LiturgicalDayInfo,
} from "@/lib/liturgy/calendar";
import {
  HOURS,
  buildHour,
  suggestedHour,
  type OfficeSection,
} from "@/lib/liturgy/office-engine";
import {
  OfficePackSchema,
  type BilingualLines,
  type OfficePack,
} from "@/lib/liturgy/office-schema";
import {
  getByoOfficePack,
  getOfficeCompletions,
  getOfficeScroll,
  importByoOfficePack,
  saveOfficeScroll,
  setOfficePrayed,
} from "@/lib/db/office";
import { PaperCard } from "@/components/ui/PaperCard";
import { RubricText } from "@/components/ui/RubricText";
import { PrayerProvenance } from "@/components/provenance/PrayerProvenance";
import { officeProvenanceFromMetadata } from "@/lib/provenance/display";
import { cn } from "@/lib/utils/cn";
import { bibleHref, parseCitation } from "@/lib/bible/catalog";

function scriptureHref(ref: string): string {
  const psalm = ref.match(/^Ps\s+(\d+)$/);
  if (psalm) return bibleHref("DRC", "PSA", Number(psalm[1]));
  const parsed = parseCitation(ref);
  return parsed
    ? bibleHref("DRC", parsed.bookId, parsed.chapter, parsed.verse)
    : "/bible";
}

function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function ChantText({ text }: { text: string }) {
  const normalized = text.replace(/\+/g, "†");
  const parts = normalized.split(/(V\/\.|R\/\.|V\.|R\.|Ant\.|[*†‡])/g);
  const cues = new Set(["V/.", "R/.", "V.", "R.", "Ant.", "*", "†", "‡"]);
  return (
    <>
      {parts.map((part, i) =>
        cues.has(part) ? (
          <span key={i} className="chant-cue">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

export function OfficeWorkspace() {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const showLatinAccents = useSettingsStore((s) => s.showLatinAccents);
  const showRubrics = useSettingsStore((s) => s.showRubrics);
  const showChantMarkers = useSettingsStore((s) => s.showChantMarkers);
  const showVerseNumbers = useSettingsStore((s) => s.showVerseNumbers);

  const [dateKey, setDateKey] = useState(() => toISODate(new Date()));
  const [hour, setHour] = useState<CanonicalHour>(() => suggestedHour());
  const [day, setDay] = useState<LiturgicalDayInfo | null>(null);
  const [pack, setPack] = useState<OfficePack | null>(null);
  const [packError, setPackError] = useState<string | null>(null);
  const [prayed, setPrayed] = useState<Set<CanonicalHour>>(new Set());
  const [choirMode, setChoirMode] = useState(false);
  const [showPosture, setShowPosture] = useState(true);
  const [traditional, setTraditional] = useState(true);
  const [teDeum, setTeDeum] = useState(true);
  const [tab, setTab] = useState<"office" | "commons" | "ordo">("office");
  const [byoNote, setByoNote] = useState<string | null>(null);
  const scrollRestoredFor = useRef<string>("");

  // Load full office pack (CacheFirst via service worker), BYO pack wins.
  useEffect(() => {
    let active = true;
    (async () => {
      const byo = await getByoOfficePack().catch(() => null);
      if (byo && active) {
        setPack(byo);
        setByoNote(`Using your BYO pack “${byo.packId}” (${byo.license}).`);
        return;
      }
      try {
        const res = await fetch("/data/office/office-pack.json");
        const parsed = OfficePackSchema.safeParse(await res.json());
        if (!parsed.success) throw new Error("Office pack failed validation.");
        if (active) setPack(parsed.data);
      } catch {
        try {
          const res = await fetch("/data/starter/office-starter.json");
          const parsed = OfficePackSchema.safeParse(await res.json());
          if (parsed.success && active) setPack(parsed.data);
          else if (active) setPackError("Office data could not be loaded.");
        } catch {
          if (active) setPackError("Office data could not be loaded offline yet.");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getLiturgicalDay(dateKey)
      .then((d) => {
        if (active) setDay(d);
      })
      .catch(() => {
        if (active) setDay(null);
      });
    getOfficeCompletions(dateKey)
      .then((rows) => {
        if (!active) return;
        setPrayed(
          new Set(rows.filter((r) => r.completedAt).map((r) => r.hour)),
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dateKey]);

  // Scroll-position resume per date+hour.
  useEffect(() => {
    const key = `${dateKey}:${hour}`;
    if (scrollRestoredFor.current === key) return;
    scrollRestoredFor.current = key;
    getOfficeScroll(dateKey, hour)
      .then((offset) => {
        if (offset > 0) document.querySelector("main")?.scrollTo({ top: offset, behavior: "auto" });
      })
      .catch(() => {});
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void saveOfficeScroll(dateKey, hour, (document.querySelector("main")?.scrollTop ?? 0));
      }, 400);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearTimeout(timer);
    };
  }, [dateKey, hour]);

  const sections = useMemo(() => {
    if (!pack || !day) return [];
    return buildHour(pack, day, hour, {
      choirMode,
      showPostureCues: showPosture,
      traditionalConclusion: traditional,
      includeTeDeum: teDeum,
    });
  }, [pack, day, hour, choirMode, showPosture, traditional, teDeum]);

  const shiftDate = useCallback(
    (days: number) => {
      const d = new Date(`${dateKey}T12:00:00`);
      d.setDate(d.getDate() + days);
      setDateKey(toISODate(d));
    },
    [dateKey],
  );

  const togglePrayed = useCallback(
    async (h: CanonicalHour) => {
      const next = !prayed.has(h);
      setPrayed((prev) => {
        const copy = new Set(prev);
        if (next) copy.add(h);
        else copy.delete(h);
        return copy;
      });
      await setOfficePrayed(dateKey, h, next).catch(() => {});
    },
    [dateKey, prayed],
  );

  const onByoFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    const result = await importByoOfficePack(file);
    if (result.ok) {
      setPack(result.pack);
      setByoNote(
        `Imported BYO pack “${result.pack.packId}” (${result.pack.license}). Stored only on this device.`,
      );
    } else {
      setByoNote(result.error);
    }
  }, []);

  const la = useCallback(
    (text: string) => (showLatinAccents ? text : stripAccents(text)),
    [showLatinAccents],
  );

  const renderLines = (lines: BilingualLines) => {
    const clean = (t: string) =>
      showChantMarkers ? t : t.replace(/[*†‡]/g, "");
    if (languageMode === "en") {
      return lines.en.map((line, i) => (
        <p key={i} lang="en" className="prayer-prose">
          <ChantText text={clean(line)} />
        </p>
      ));
    }
    if (languageMode === "la") {
      return lines.la.map((line, i) => (
        <p key={i} lang="la" className="prayer-prose">
          <ChantText text={clean(la(line))} />
        </p>
      ));
    }
    const count = Math.max(lines.en.length, lines.la.length);
    return (
      <div className="space-y-3">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="grid gap-2 md:grid-cols-2 md:gap-6">
            <p lang="en" className="prayer-prose">
              <ChantText text={clean(lines.en[i] ?? "")} />
            </p>
            <p lang="la" className="prayer-prose text-ink/90">
              <ChantText text={clean(la(lines.la[i] ?? ""))} />
            </p>
          </div>
        ))}
      </div>
    );
  };

  const renderSection = (section: OfficeSection) => (
    <PaperCard key={section.id} padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-3">
        <h2 className="font-serif text-xl font-normal text-ink">
          {languageMode === "la" ? section.titleLa : section.titleEn}
        </h2>
        <div className="flex items-center gap-3">
          {showPosture && section.posture && showRubrics ? (
            <RubricText>{section.posture}</RubricText>
          ) : null}
          {section.scriptureRef ? (
            <Link
              href={scriptureHref(section.scriptureRef)}
              className="inline-flex min-h-[44px] items-center gap-1 text-xs font-medium text-muted hover:text-ink"
            >
              <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
              {section.scriptureRef}
            </Link>
          ) : null}
        </div>
      </div>

      {section.antiphon && (section.antiphon.en || section.antiphon.la) ? (
        <div className="border-l-2 border-liturgical pl-3">
          {languageMode !== "la" ? (
            <p lang="en" className="prayer-prose italic">
              Ant. <ChantText text={section.antiphon.en} />
            </p>
          ) : null}
          {languageMode !== "en" ? (
            <p lang="la" className="prayer-prose italic text-ink/90">
              Ant. <ChantText text={la(section.antiphon.la)} />
            </p>
          ) : null}
        </div>
      ) : null}

      {section.verses ? (
        <div className="space-y-2.5">
          {section.verses.map((verse, i) => {
            const num = verse.ref.split(":")[1] ?? "";
            const choirSide = choirMode && i % 2 === 1;
            if (languageMode === "parallel") {
              return (
                <div
                  key={verse.ref + i}
                  className={cn(
                    "grid gap-1 md:grid-cols-2 md:gap-6",
                    choirSide && "opacity-90",
                  )}
                >
                  <p lang="en" className="prayer-prose">
                    {showVerseNumbers ? (
                      <sup className="mr-1.5 text-[0.65em] text-muted">{num}</sup>
                    ) : null}
                    <ChantText text={showChantMarkers ? verse.en : verse.en.replace(/[*†‡]/g, "")} />
                  </p>
                  <p lang="la" className="prayer-prose text-ink/90">
                    <ChantText text={la(showChantMarkers ? verse.la : verse.la.replace(/[*†‡]/g, ""))} />
                  </p>
                </div>
              );
            }
            const text = languageMode === "la" ? la(verse.la) : verse.en;
            return (
              <p
                key={verse.ref + i}
                lang={languageMode}
                className={cn("prayer-prose", choirSide && "pl-4 opacity-90")}
              >
                {showVerseNumbers ? (
                  <sup className="mr-1.5 text-[0.65em] text-muted">{num}</sup>
                ) : null}
                {choirMode ? (
                  <span className="mr-2 text-xs font-medium text-rubric">
                    {i % 2 === 0 ? "I" : "II"}
                  </span>
                ) : null}
                <ChantText text={showChantMarkers ? text : text.replace(/[*†‡]/g, "")} />
              </p>
            );
          })}
          <p className="prayer-prose text-ink/80">
            {languageMode === "la" ? (
              <span lang="la">
                Glória Patri, et Fílio, et Spirítui Sancto. Sicut erat in
                princípio, et nunc, et semper, et in sǽcula sæculórum. Amen.
              </span>
            ) : (
              <span lang="en">
                Glory be to the Father, and to the Son, and to the Holy
                Ghost. As it was in the beginning, is now, and ever shall be,
                world without end. Amen.
              </span>
            )}
          </p>
        </div>
      ) : section.lines ? (
        <div className="space-y-2.5">{renderLines(section.lines)}</div>
      ) : null}

      {section.antiphon && (section.antiphon.en || section.antiphon.la) ? (
        <p className="text-xs text-muted">
          Antiphon repeated:{" "}
          <span lang={languageMode === "la" ? "la" : "en"} className="italic">
            {languageMode === "la"
              ? la(section.antiphon.la)
              : section.antiphon.en}
          </span>
        </p>
      ) : null}
    </PaperCard>
  );

  const isToday = dateKey === toISODate(new Date());
  const missedHours = isToday
    ? HOURS.filter(
        (h) =>
          h.id !== hour &&
          !prayed.has(h.id) &&
          HOURS.findIndex((x) => x.id === h.id) <
            HOURS.findIndex((x) => x.id === suggestedHour()),
      )
    : [];

  return (
    <div className="space-y-6">
      <header className="folio-hero relative space-y-5 px-5 pb-6 pt-6 sm:px-8 sm:pb-8 sm:pt-8">
        <div className="space-y-1.5">
          <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-full bg-liturgical shadow-[0_0_0_3px_var(--liturgical-soft)]"
            />
            {day
              ? `${day.seasonNameEn} · Psalter Week ${["I", "II", "III", "IV"][day.psalterWeek - 1]}`
              : "Liturgy of the Hours"}
          </p>
          <h1 className="display-title font-serif text-[clamp(2.2rem,9.8vw,3.1rem)] font-medium text-ink">
            {day ? day.nameEn : "Divine Office"}
          </h1>
          {day ? (
            <p
              data-testid="office-day-line"
              className="max-w-2xl text-sm leading-relaxed text-muted [overflow-wrap:anywhere]"
            >
              <span lang="la" className="italic">{day.nameLa}</span> ·{" "}
              {day.rankNameEn}
              {day.isHolyDayOfObligation ? " · Holy Day of Obligation" : ""}
              {day.commons.length
                ? ` · Common: ${day.commons.join(", ")}`
                : ""}
            </p>
          ) : null}
          {day?.commemorations.length ? (
            <p className="text-xs leading-relaxed text-muted">
              Commemoration:{" "}
              {day.commemorations.map((c) => c.nameEn).join("; ")}
            </p>
          ) : null}
          {pack || packError ? (
            <PrayerProvenance
              entry={officeProvenanceFromMetadata(pack)}
              className="pt-2"
            />
          ) : null}
        </div>

        <div
          data-testid="office-date-controls"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            aria-label="Previous day"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-hairline bg-page text-ink hover:bg-card"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <label className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-3 text-sm text-ink">
            <CalendarDays className="h-4 w-4 text-muted" strokeWidth={1.5} />
            <input
              type="date"
              value={dateKey}
              onChange={(e) => e.target.value && setDateKey(e.target.value)}
              className="bg-transparent tabular-nums outline-none"
              aria-label="Ordo date picker"
            />
          </label>
          <button
            type="button"
            onClick={() => shiftDate(1)}
            aria-label="Next day"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-hairline bg-page text-ink hover:bg-card"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {!isToday ? (
            <button
              type="button"
              onClick={() => setDateKey(toISODate(new Date()))}
              className="inline-flex min-h-[44px] items-center rounded-md border border-hairline bg-page px-3 text-sm font-medium text-ink hover:bg-card"
            >
              Today
            </button>
          ) : null}
          <div className="grid w-full grid-cols-3 gap-2 sm:ml-auto sm:flex sm:w-auto" role="tablist" aria-label="Office views">
            {(
              [
                ["office", "Office"],
                ["commons", "Commons & Propers"],
                ["ordo", "Ordo"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cn(
                  "relative inline-flex min-h-[44px] items-center justify-center overflow-hidden rounded-full border px-3.5 text-sm",
                  tab === id
                    ? "border-liturgical font-medium text-ink"
                    : "border-hairline bg-page text-muted hover:text-ink",
                )}
              >
                {tab === id ? (
                  <motion.span
                    layoutId="office-tab-pill"
                    initial={false}
                    transition={{ type: "spring", stiffness: 380, damping: 34, mass: 0.75 }}
                    className="absolute inset-0 rounded-full bg-liturgical-soft"
                    aria-hidden="true"
                  />
                ) : null}
                <span className="relative">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {tab === "office" ? (
        <div key="office" className="oremus-settle-in space-y-4">
          <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap" aria-label="Canonical hours">
            {HOURS.map((h) => (
              <div key={h.id} className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => setHour(h.id)}
                  aria-pressed={hour === h.id}
                  className={cn(
                    "inline-flex min-h-[44px] flex-1 flex-col items-start justify-center rounded-l-md border px-3 py-1.5 text-left",
                    hour === h.id
                      ? "border-liturgical bg-card font-medium text-ink"
                      : "border-hairline bg-page text-muted hover:text-ink",
                  )}
                >
                  <span className="text-sm">
                    {languageMode === "la" ? h.titleLa : h.shortEn} · {h.typicalTime}
                  </span>
                  <span className="text-[11px]">{h.titleEn}</span>
                </button>
                <HapticTrigger kind="complete"
                  onAction={() => void togglePrayed(h.id)}
                  ariaLabel={`Mark ${h.titleEn} as prayed`}
                  className={cn(
                    "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-r-md border border-l-0",
                    prayed.has(h.id)
                      ? "border-liturgical bg-liturgical text-white"
                      : "border-hairline bg-page text-muted hover:text-ink",
                  )}
                >
                  <Check className="oremus-check h-4 w-4" strokeWidth={2} />
                </HapticTrigger>
              </div>
            ))}
          </div>

          {missedHours.length ? (
            <PaperCard padding="md" className="flex flex-wrap items-center gap-3">
              <Clock className="h-4 w-4 text-muted" strokeWidth={1.5} />
              <p className="text-sm text-muted">
                Earlier hours are still open today — pray them together or
                whenever you are ready:
              </p>
              {missedHours.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setHour(h.id)}
                  className="inline-flex min-h-[44px] items-center rounded-md border border-hairline bg-page px-3 text-sm font-medium text-ink hover:bg-card"
                >
                  {h.titleEn}
                </button>
              ))}
            </PaperCard>
          ) : null}

          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
            {(
              [
                ["Choir mode (I / II)", choirMode, setChoirMode],
                ["Posture cues", showPosture, setShowPosture],
                ["Traditional conclusion", traditional, setTraditional],
                ["Te Deum (Sun/Feasts)", teDeum, setTeDeum],
              ] as const
            ).map(([label, value, setter]) => (
              <label key={label} className="inline-flex min-h-[44px] cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={value}
                  onChange={(e) => setter(e.target.checked)}
                  className="h-4 w-4 accent-[#2D5A3D]"
                />
                {label}
              </label>
            ))}
            <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 font-medium text-ink">
              <Upload className="h-4 w-4" strokeWidth={1.5} />
              BYO Licensed Pack
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={(e) => void onByoFile(e.target.files?.[0])}
              />
            </label>
          </div>
          {byoNote ? <p className="text-xs text-muted">{byoNote}</p> : null}

          {packError ? (
            <PaperCard padding="lg">
              <p className="text-sm text-muted">{packError}</p>
            </PaperCard>
          ) : !pack || !day ? (
            <PaperCard padding="lg">
              <p className="text-sm text-muted">Loading the Office…</p>
            </PaperCard>
          ) : (
            <div className="space-y-4">
              {sections.map(renderSection)}
              <PaperCard padding="md" className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  {prayed.has(hour)
                    ? "Marked as prayed for this day."
                    : "Finished this hour?"}
                </p>
                <HapticTrigger kind="complete" ariaLabel="Mark hour as prayed"
                  onAction={() => void togglePrayed(hour)}
                  className={cn(
                    "inline-flex min-h-[44px] items-center gap-2 rounded-md border px-4 text-sm font-medium",
                    prayed.has(hour)
                      ? "border-liturgical bg-liturgical text-white"
                      : "border-hairline bg-page text-ink hover:bg-card",
                  )}
                >
                  <Check className="oremus-check h-4 w-4" strokeWidth={2} />
                  Prayed
                </HapticTrigger>
              </PaperCard>
            </div>
          )}
        </div>
      ) : tab === "commons" ? (
        <div key="commons" className="oremus-settle-in space-y-4">
          <PaperCard padding="lg" className="space-y-2">
            <h2 className="font-serif text-2xl font-normal text-ink">
              Commons &amp; Propers
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Temporal Proper follows the romcal calendar above (season,
              rank, Psalter week). The eight bundled Office collects are
              seasonal examples from Divinum Officium Tempora, not the daily
              Proper collect. Sanctoral commons below are ingested from
              Divinum Officium; today&apos;s applicable common
              {day?.commons.length ? `: ${day.commons.join(", ")}` : " is the feria of the season"}.
            </p>
          </PaperCard>
          {(pack?.commons ?? []).map((common) => (
            <PaperCard key={common.id} padding="lg" className="space-y-3">
              <h2 className="font-serif text-xl font-normal text-ink">
                {common.titleEn}
                {common.titleLa && common.titleLa !== common.titleEn ? (
                  <span lang="la" className="ml-2 text-base italic text-muted">
                    {common.titleLa}
                  </span>
                ) : null}
              </h2>
              {common.antiphonsVespers ? (
                <div className="space-y-2">
                  <RubricText>Antiphons at Vespers</RubricText>
                  {renderLines(common.antiphonsVespers)}
                </div>
              ) : null}
              {common.hymnVespers ? (
                <div className="space-y-2">
                  <RubricText>Hymn at Vespers</RubricText>
                  {renderLines(common.hymnVespers)}
                </div>
              ) : null}
            </PaperCard>
          ))}
        </div>
      ) : (
        <div key="ordo" className="oremus-settle-in">
        <PaperCard padding="lg" className="space-y-3">
          <h2 className="font-serif text-2xl font-normal text-ink">Ordo</h2>
          {day ? (
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              {[
                ["Date", day.date],
                ["Celebration", `${day.nameEn} · ${day.nameLa}`],
                ["Rank", `${day.rankNameEn} (${day.precedence})`],
                ["Season", `${day.seasonNameEn} · Week ${day.weekOfSeason}`],
                ["Liturgical colour", day.colorNameEn],
                ["Psalter week", ["I", "II", "III", "IV"][day.psalterWeek - 1]],
                ["Sunday cycle", day.sundayCycle],
                ["Weekday cycle", day.weekdayCycle],
                ["Commons", day.commons.join(", ") || "—"],
                [
                  "Commemorations",
                  day.commemorations.map((c) => c.nameEn).join("; ") || "—",
                ],
              ].map(([k, v]) => (
                <div key={k} className="border-b border-hairline pb-2">
                  <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted">{k}</dt>
                  <dd className="mt-0.5 text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-muted">Loading calendar…</p>
          )}
          <p className="text-xs leading-relaxed text-muted">
            Calendar computed offline with romcal (General Roman Calendar).
            Psalmody follows the Divinum Officium weekly Psalter (MIT); the
            bundled pack ships a one-week weekday cycle, so psalterWeek is
            honored only when week-specific data is present, with a documented
            weekday fallback. Bundled collects are seasonal examples, not daily
            Proper collects. English Psalms are aligned to the bundled
            public-domain Douay-Rheims starter Bible; Divinum Officium (MIT)
            remains the source for psalm structure, Clementine Vulgate Latin,
            commons, hymns, and canticles. The Nicene Creed uses the traditional
            public-domain English form shared with the Order of Mass. No Revised
            Grail or Nova Vulgata text is bundled; see Legal &amp; Sources for
            corpus provenance notes.
          </p>
        </PaperCard>
        </div>
      )}
    </div>
  );
}
