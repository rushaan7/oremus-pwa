"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Eraser, Pin, PinOff } from "lucide-react";
import { useSettingsStore } from "@/lib/store/settings";
import { loadTreasury } from "@/lib/treasury/load";
import type { TreasuryItem, TreasuryPack } from "@/lib/treasury/schema";
import { getLiturgicalDay } from "@/lib/liturgy/calendar";
import { HapticTrigger } from "@/components/ui/HapticTrigger";
import { PaperCard } from "@/components/ui/PaperCard";
import { RubricText } from "@/components/ui/RubricText";
import {
  SegmentedToggle,
  type SegmentedOption,
} from "@/components/ui/SegmentedToggle";
import type { LanguageMode } from "@/types";
import { resolveSectionLines, type RiteGender } from "@/lib/treasury/gender";
import { BilingualBlock } from "./BilingualBlock";
import CueListenBar from "@/components/tts/CueListenBar";

export const TREASURY_AUDIO_PACKS: Record<string, string> = {
  confession: "confession",
  eucharistic: "eucharistic",
  stations: "stations",
  litany: "litanies",
  rite: "rites",
  "rite-major-exorcism": "exorcism",
};
const CORE_PRAYER_SLUGS = new Set([
  "sign-of-cross", "apostles-creed", "our-father", "hail-mary", "glory-be",
  "fatima-prayer", "hail-holy-queen", "rosary-collect", "sub-tuum-praesidium",
  "st-michael", "eternal-father", "sorrowful-passion", "holy-god-trisagion",
  "divine-mercy-closing", "act-of-contrition", "seven-sorrows-versicle",
  "seven-sorrows-collect",
]);
import { bibleHref, parseCitation } from "@/lib/bible/catalog";
import { hebrewToVulgate } from "@/lib/bible/psalm-bridge";
import { getMissalReadingKey } from "@/lib/treasury/readings";

function readingHref(ref: string): string {
  const psalm = ref.match(/^Psalm\s+(\d+)$/);
  // Lectionary psalms use Hebrew numbering; DRC uses Vulgate numbering.
  if (psalm) return bibleHref("DRC", "PSA", hebrewToVulgate(Number(psalm[1]))[0] ?? Number(psalm[1]));
  const first = ref.split(";")[0] ?? ref;
  const parsed = parseCitation(first.replace(/,.*$/, ""));
  return parsed
    ? bibleHref("DRC", parsed.bookId, parsed.chapter, parsed.verse)
    : "/bible";
}
import { cn } from "@/lib/utils/cn";

const LANGUAGE_OPTIONS: readonly SegmentedOption<LanguageMode>[] = [
  { value: "en", label: "English" },
  { value: "la", label: "Latine" },
  { value: "parallel", label: "Parallel" },
];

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

function LanguageBar() {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const setLanguageMode = useSettingsStore((s) => s.setLanguageMode);
  return (
    <SegmentedToggle
      label="Language display mode"
      value={languageMode}
      options={LANGUAGE_OPTIONS}
      onChange={setLanguageMode}
    />
  );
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
}: {
  categories: TreasuryItem["category"][];
  titleEn: string;
  titleLa: string;
  basePath: string;
  filterGroups?: { label: string; slugs: string[] }[];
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

  const renderItem = (item: TreasuryItem) => (
    <PaperCard key={item.slug} padding="md" className="flex items-start gap-3">
      <Link href={`${basePath}/${item.slug}`} className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-rubric">
          {CATEGORY_LABELS[item.category]}
        </p>
        <h3 className="mt-1 font-serif text-xl font-normal text-ink">
          {item.titleEn}
        </h3>
        <p lang="la" className="text-sm italic text-muted">
          {item.titleLa}
        </p>
        {item.descriptionEn ? (
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            {item.descriptionEn}
          </p>
        ) : null}
      </Link>
      <HapticTrigger
        onAction={() => toggle(item.slug)}
        ariaLabel={pins.includes(item.slug) ? "Unpin" : "Pin"}
        className="oremus-pop inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-hairline bg-page text-muted hover:text-ink"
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
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-hairline bg-page text-ink hover:bg-card"
      >
        <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
      </Link>
    </PaperCard>
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted">
            Treasury · Public Domain
          </p>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            {titleEn}
          </h1>
          <p lang="la" className="italic text-muted">
            {titleLa}
          </p>
        </div>
        <LanguageBar />
      </header>

      <div className="flex flex-wrap gap-2">
        {(filterGroups
          ? ["all", ...filterGroups.map((g) => g.label)]
          : ["all", ...categories]
        ).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            aria-pressed={filter === cat}
            className={cn(
              "inline-flex min-h-[44px] items-center rounded-md border px-3 text-sm",
              filter === cat
                ? "border-liturgical bg-card font-medium text-ink"
                : "border-hairline bg-page text-muted hover:text-ink",
            )}
          >
            {cat === "all"
              ? "All"
              : (CATEGORY_LABELS[cat as TreasuryItem["category"]] ?? cat)}
          </button>
        ))}
      </div>

      {!pack ? (
        <PaperCard padding="lg">
          <p className="text-sm text-muted">Loading the Treasury…</p>
        </PaperCard>
      ) : (
        <>
          {pinned.length ? (
            <section className="space-y-3">
              <h2 className="font-serif text-2xl font-normal text-ink">Pinned</h2>
              {pinned.map(renderItem)}
            </section>
          ) : null}
          <section className="grid gap-3 lg:grid-cols-2">
            {items.map(renderItem)}
          </section>
        </>
      )}
    </div>
  );
}

export function TreasuryDetail({ slug }: { slug: string }) {
  const [activeLine, setActiveLine] = useState(-1);
  // Ephemeral only: never persisted, put in the URL, or sent anywhere.
  const [gender, setGender] = useState<RiteGender>("male");
  const [personName, setPersonName] = useState("");
  const pack = useTreasury();
  const item = pack?.items.find((i) => i.slug === slug);
  const audioPack = item
    ? TREASURY_AUDIO_PACKS[item.slug] ?? TREASURY_AUDIO_PACKS[item.category]
    : undefined;
  const displayRows = useMemo(() => {
    const build = (lang: "en" | "la") =>
      item?.sections.flatMap((section, sectionIndex) => {
        const sourceLines = section.variants?.[gender] ?? section.lines;
        return resolveSectionLines(section, gender, personName)[lang].map((text, line) => ({
            section: sectionIndex,
            line,
            text,
            cueText: sourceLines[lang][line],
            ...(section.variants ? { variant: gender } : {}),
          }));
      }) ?? [];
    return { en: build("en"), la: build("la") };
  }, [gender, item, personName]);
  const activeRow = displayRows.en[activeLine] ?? displayRows.la[activeLine];
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-rubric">
            {item ? CATEGORY_LABELS[item.category] : "Treasury"}
          </p>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            {item?.titleEn ?? "Loading…"}
          </h1>
          {item ? (
            <p lang="la" className="italic text-muted">
              {item.titleLa}
            </p>
          ) : null}
          {item?.descriptionEn ? (
            <p className="max-w-2xl text-sm leading-relaxed text-muted">
              {item.descriptionEn}
            </p>
          ) : null}
        </div>
        <LanguageBar />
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
          {item.slug === "rite-major-exorcism" ? (
            <div className="flex flex-wrap items-center gap-2" aria-label="Gender and name">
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
              <input
                type="text"
                value={personName}
                onChange={(event) => setPersonName(event.target.value)}
                placeholder="Name (optional — replaces N.)"
                aria-label="Name (optional — replaces N.)"
                autoComplete="off"
                autoCapitalize="words"
                className="min-h-11 min-w-[190px] flex-1 rounded-full border border-hairline bg-transparent px-4 text-sm text-ink placeholder:text-muted"
              />
              <button
                type="button"
                onClick={() => {
                  setGender("male");
                  setPersonName("");
                }}
                className="min-h-11 rounded-full border border-hairline px-4 text-sm text-muted"
              >
                Clear
              </button>
            </div>
          ) : null}
          {item.category === "essential" ? (
            CORE_PRAYER_SLUGS.has(item.slug) ? (
              <CueListenBar
                packIds={{ en: "rosary-core-en", la: "rosary-core-la" }}
                cuePrefix={(language) => `cue:prayer:${item.slug}:${language}:`}
                mode="lines"
                title={item.titleEn}
                onActiveStep={setActiveLine}
              />
            ) : (
              <CueListenBar
                packIds={{ en: "prayers-essential-en", la: "prayers-essential-la" }}
                cuePrefix={(language) => `cue:essential:${item.slug}:${language}:`} mode="lines" title={item.titleEn} onActiveStep={setActiveLine} /> )                 ) : audioPack ? (
                  <CueListenBar
                    key={item.slug === "rite-major-exorcism" ? gender : "treasury"}
                    packIds={{ en: `${audioPack}-en`, la: `${audioPack}-la` }}
                    cuePrefix={() => `cue:${audioPack}:${item.slug}-`}
                    mode="occurrence"
                    occurrence={{ pack: audioPack, slug: item.slug, rows: displayRows }}
                    title={item.titleEn}
                    onActiveStep={setActiveLine}
                  />
                ) : null}
          {item.sections.map((section, i) => {
            const heading = (
              <div className="border-b border-hairline pb-3">
                <h2 className="font-serif text-xl font-normal text-ink">{section.titleEn}</h2>
                {section.titleLa && section.titleLa !== section.titleEn ? (
                  <p lang="la" className="text-sm italic text-muted">{section.titleLa}</p>
                ) : null}
                {section.rubricEn ? <RubricText className="mt-2 block">{section.rubricEn}</RubricText> : null}
              </div>
            );
            const body = (
              <BilingualBlock lines={resolveSectionLines(section, gender, personName)} activeLine={audioPack ? (activeRow?.section === i ? activeRow.line : -1) : i === 0 ? activeLine : -1} />
            );
            return (
              <PaperCard key={i} padding="lg" className="space-y-4">
                {section.collapsible ? (
                  <details data-optional-section="true">
                    <summary className="cursor-pointer font-serif text-xl font-normal text-ink">
                      {section.titleEn}
                      {section.optional ? <span className="ml-2 align-middle text-sm italic text-muted">(optional)</span> : null}
                    </summary>
                    <div className="mt-3 space-y-4">{heading}{body}</div>
                  </details>
                ) : (
                  <>{heading}{body}</>
                )}
              </PaperCard>
            );
          })}
        </div>
      )}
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
      <header className="space-y-2 border-b border-hairline pb-5">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-rubric">
          Confession · Private
        </p>
        <h1 className="font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl">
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
          className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-rubric bg-page px-4 text-sm font-medium text-rubric hover:bg-card"
        >
          <Eraser className="h-4 w-4" strokeWidth={1.5} />
          Wipe Checklist
        </button>
      </header>
      {EXAMINATION.map((group) => (
        <PaperCard key={group.heading} padding="lg" className="space-y-3">
          <h2 className="font-serif text-xl font-normal text-ink">
            {group.heading}
          </h2>
          {group.items.map((text) => {
            const key = `${group.heading}:${text}`;
            return (
              <HapticTrigger key={key} ariaLabel={text} onAction={() => toggle(key)} className="flex min-h-[44px] w-full cursor-pointer items-start gap-3 text-left text-sm leading-relaxed text-ink">
                <span aria-hidden className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${checked.has(key) ? "border-rubric bg-rubric text-white" : "border-hairline"}`}>{checked.has(key) ? "✓" : ""}</span>
                <span>{text}</span>
              </HapticTrigger>
            );
          })}
        </PaperCard>
      ))}
      <PaperCard padding="md" className="flex flex-wrap gap-3">
        <Link
          href="/prayers/acts-of-contrition"
          className="inline-flex min-h-[44px] items-center rounded-md border border-hairline bg-page px-4 text-sm font-medium text-ink hover:bg-card"
        >
          Acts of Contrition
        </Link>
        <Link
          href="/prayers/confession-guide"
          className="inline-flex min-h-[44px] items-center rounded-md border border-hairline bg-page px-4 text-sm font-medium text-ink hover:bg-card"
        >
          Guide to Confession
        </Link>
      </PaperCard>
    </div>
  );
}

export function MissalView() {
  const pack = useTreasury();
  const [todayLabel, setTodayLabel] = useState<string | null>(null);
  const [isSunday, setIsSunday] = useState(true);
  const [readingKey, setReadingKey] = useState<string>("advent-4-sunday");
  useEffect(() => {
    getLiturgicalDay(new Date())
      .then((day) => {
        if (!day) return;
        setTodayLabel(`${day.nameEn} · ${day.seasonNameEn}`);
        const now = new Date();
        setIsSunday(now.getDay() === 0);
        setReadingKey(getMissalReadingKey(now, day.season, day.weekOfSeason));
      })
      .catch(() => {});
  }, []);
  const reading = pack?.readingsIndex.find((r) => r.key === readingKey);
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted">
            Missal Companion · Public Domain
          </p>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            Order of Mass &amp; Readings
          </h1>
          <p lang="la" className="italic text-muted">
            Ordo Missae · Lectionarium
          </p>
        </div>
        <LanguageBar />
      </header>

      <PaperCard liturgicalRibbon padding="lg" className="space-y-3">
        <h2 className="font-serif text-2xl font-normal text-ink">
          Daily Mass Readings
        </h2>
        <p className="text-sm text-muted">
          {todayLabel ?? "Today"} — lectionary reference index. Texts resolve
          against your chosen public-domain Bible translation in the Bible
          reader.
          {!isSunday && readingKey.endsWith("-sunday")
            ? ` ${reading?.labelEn ?? "Sunday"} readings shown — the weekday table for today is not yet indexed.`
            : ""}
        </p>
        <label className="flex min-h-[44px] flex-wrap items-center gap-2 text-sm text-ink">
          <span className="text-muted">Index entry</span>
          <select
            value={readingKey}
            onChange={(e) => setReadingKey(e.target.value)}
            className="min-h-[44px] rounded-md border border-hairline bg-page px-3 text-sm text-ink"
          >
            {(pack?.readingsIndex ?? []).map((r) => (
              <option key={r.key} value={r.key}>
                {r.labelEn}
              </option>
            ))}
          </select>
        </label>
        {reading ? (
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            {[
              ["First Reading", reading.firstReading],
              ["Responsorial Psalm", reading.psalm],
              ...(reading.secondReading
                ? [["Second Reading", reading.secondReading] as const]
                : []),
              ["Gospel", reading.gospel],
            ].map(([k, v]) => (
              <div key={k} className="border-b border-hairline pb-2">
                <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
                  {k}
                </dt>
                <dd className="mt-0.5">
                  <Link href={readingHref(v)} className="font-medium text-ink underline decoration-hairline underline-offset-4 hover:decoration-liturgical">
                    {v}
                  </Link>
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-sm text-muted">Loading readings index…</p>
        )}
      </PaperCard>

      <TreasuryDetail slug="order-of-mass" />
    </div>
  );
}
