import Link from "next/link";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { BIBLE_VERSIONS } from "@/lib/bible/catalog";
import { PaperCard } from "@/components/ui/PaperCard";
import { cn } from "@/lib/utils/cn";

export type CreditStatus = "verified" | "partial" | "unverified" | "permission";

export const CREDIT_STATUS_LABELS: Record<CreditStatus, string> = {
  verified: "Verified",
  partial: "Partial",
  unverified: "Unverified",
  permission: "Permission-based",
};

const STATUS_CLASSES: Record<CreditStatus, string> = {
  verified: "border-liturgical/50 bg-liturgical-soft text-ink",
  partial: "border-rubric/50 bg-page text-rubric",
  unverified: "border-rubric/70 bg-page text-rubric",
  permission: "border-gilt/60 bg-page text-ink",
};

export interface CreditEntry {
  id: string;
  name: string;
  status?: CreditStatus;
  sourceLine?: string;
  edition?: string;
  license?: string;
  rights?: string;
  lastUpdated?: string;
}

export interface CreditGroup {
  id: string;
  title: string;
  entries: readonly CreditEntry[];
}

const STARTER_BIBLE_CODES = new Set(["DRC", "VulgClementine"]);

const BIBLE_ENTRIES: CreditEntry[] = BIBLE_VERSIONS.map((version) => ({
  id: `bible-${version.code.toLowerCase()}`,
  name: `${version.name} (${version.code})`,
  status: "verified",
  sourceLine: `${version.source} · ${version.language === "la" ? "Latin" : "English"} · ${version.canonBadge}`,
  edition: `${version.name} (${version.code}) · ${version.canonBadge}`,
  license: version.license,
  rights:
    version.note ??
    "Public-domain text. Provenance status is a source and licence record only — not ecclesiastical approval or rights clearance.",
  lastUpdated: STARTER_BIBLE_CODES.has(version.code)
    ? "Bible starter pack v1 · scripture audit 21 Dec 2026"
    : version.helloaoId
      ? "Catalog reviewed 21 Dec 2026 · full pack fetched on demand"
      : "Catalog reviewed 21 Dec 2026 · import-only pack",
}));

export const SOURCES_CREDITS_GROUPS: readonly CreditGroup[] = [
  {
    id: "bible",
    title: "Bible",
    entries: BIBLE_ENTRIES,
  },
  {
    id: "liturgy-office",
    title: "Liturgy & Office",
    entries: [
      {
        id: "office-corpus",
        name: "Divinum Officium Office Corpus",
        status: "partial",
        sourceLine:
          "Divinum Officium (MIT repository) · English Psalms aligned to the bundled Douay-Rheims starter Bible · Clementine Vulgate Latin · structure and canticles from Divinum Officium",
        edition:
          "Office pack v1 · web/www/horas (English and Latin Psalterium and Commune; commons, hymns, collects and canticles)",
        license:
          "MIT for the Divinum Officium repository and data packaging; English Psalms 1–150 aligned to the public-domain Douay-Rheims starter Bible",
        rights:
          "Mixed provenance: Divinum Officium credits record permission for some English Psalter, hymn and breviary sources, and the repository MIT license does not by itself clear those translations. Scoped comparison only — not ecclesiastical approval or rights clearance.",
        lastUpdated: "v2.4 Office follow-up (2026)",
      },
      {
        id: "missal-1962",
        name: "1962 Daily Missal & Lectionary",
        status: "permission",
        sourceLine:
          "Divinum Officium Missale Romanum · 2026–2032 daily lectionary table and Mass propers",
        edition:
          "1962 Missale Romanum (Divinum Officium) · lectionary index schema v2, 2026–2032",
        license:
          "MIT repository; English Missal translation documented under permission in DO web/www/missa/source.txt",
        rights:
          "English translation credits the Tridentine Latin Rite Missal Project under documented permission; Latin and English are not translations of each other. Reference-only books are marked, and psalm references use Vulgate numbering. See docs/LEGAL.md §7 — not ecclesiastical approval or rights clearance.",
        lastUpdated: "Index schema v2 · lectionary range 2026–2032",
      },
      {
        id: "order-of-mass",
        name: "Order of Mass (Ordinary)",
        status: "permission",
        sourceLine:
          "Divinum Officium Missale Romanum · English and Latin Ordinary",
        edition: "Order of Mass — treasury pack order-of-mass item",
        license:
          "MIT repository for DO data; English Missal text under documented permission; traditional Latin public domain",
        rights:
          "The English Nicene Creed and Ordinary follow Divinum Officium's documented MIT and Missal-English permission provenance; no ICEL 2011 text is bundled. Scoped source record only — not ecclesiastical approval or rights clearance.",
        lastUpdated: "v2.4 provenance pass (2026)",
      },
      {
        id: "rites",
        name: "Rituale Romanum — Blessings, Sick & Office of the Dead",
        status: "partial",
        sourceLine:
          "Traditional Roman Ritual · treasury pack rites",
        edition:
          "Blessings, prayers for the sick and dying, and Office of the Dead",
        license:
          "Varies by item · traditional texts and app-supplied translations; per-item provenance in the treasury pack",
        rights:
          "Mixed provenance: traditional formulas and editorial translations are identified in docs/LEGAL.md and the treasury pack. Scoped comparison only — not ecclesiastical approval or rights clearance.",
        lastUpdated: "v2.4 provenance pass (2026)",
      },
      {
        id: "major-exorcism",
        name: "Major Exorcism (Rituale Romanum)",
        status: "unverified",
        sourceLine:
          "Maranatha Caput II transcription and traditional Roman ritual texts",
        edition:
          "Twelve-step core plus five supplementary sections; 1916/Pius XI header conflict",
        license:
          "Traditional ritual text; English supplements app-supplied",
        rights:
          "UNVERIFIED for the supplementary sections and English adaptations: neither the 1614 nor 1916 edition is independently certified in the v2.4 audit. See docs/LEGAL.md and docs/AUDIT_WAVE3.md.",
        lastUpdated: "v2.4 provenance pass (2026) · edition uncertified",
      },
    ],
  },
  {
    id: "prayers-devotions",
    title: "Prayers & Devotions",
    entries: [
      {
        id: "core-prayers",
        name: "Core Prayers (Starter Pack)",
        status: "partial",
        sourceLine:
          "Varies by item · Traditional Roman devotional texts; per-item public-domain editions and project translations recorded in provenance (see docs/LEGAL.md §7)",
        edition:
          "core-prayers.json v1 · Core prayers and Litany of Loreto",
        license:
          "Public-domain witnesses for verified entries; replaced and editorial translations are project-owned (MIT)",
        rights:
          "Per-item provenance maps record source, edition and rights for every Core prayer. Scoped comparisons only — not ecclesiastical approval or rights clearance.",
        lastUpdated: "v2.4 provenance pass (2026)",
      },
      {
        id: "eucharistic-prayers",
        name: "Eucharistic Prayers & Benediction",
        status: "partial",
        sourceLine:
          "Treasury pack eucharistic items · 1889 Baltimore Manual, 1899/1908 prayer books, 19th-century translations, Oremus Latin",
        edition:
          "Benediction, Anima Christi, Adoro Te, Ave Verum, Spiritual Communion and related items",
        license:
          "Public-domain witnesses for verified entries; editorial Latin and English are project-owned (MIT) where recorded",
        rights:
          "Mixed provenance with per-item source and edition metadata in the treasury pack. Scoped comparison only — not ecclesiastical approval or rights clearance.",
        lastUpdated: "v2.4 provenance pass (2026)",
      },
      {
        id: "litany-of-loreto",
        name: "Litany of Loreto",
        status: "verified",
        sourceLine:
          "The Catholic's Pocket Prayer-Book (1899) · The Rosary (Forrest, 1926) · 2020 Vatican additions as short titles",
        edition:
          "Pre-2020 invocations collated with the 1899 and 1926 witnesses; current 2020 form",
        license:
          "Public domain for traditional invocations; 2020 additions are short official titles",
        rights:
          "2020 additions are recorded as short official titles; provenance status is scoped and not a rights-clearance opinion.",
        lastUpdated: "v2.4 provenance pass (2026)",
      },
      {
        id: "treasury-devotions",
        name: "Treasury Prayers, Litanies & Devotions",
        status: "partial",
        sourceLine:
          "Divinum Officium-derived treasury pack and traditional Roman devotional texts",
        edition:
          "Treasury pack v1 · prayers, litanies, Stations, Confession guide and devotional items",
        license:
          "Varies by item · traditional texts under public-domain editions or documented licences",
        rights:
          "Per-item provenance is recorded in treasury-pack.json and docs/LEGAL.md §7; each prayer page carries its own provenance note. Scoped source record only — not ecclesiastical approval or rights clearance.",
        lastUpdated: "v2.4 provenance pass (2026)",
      },
      {
        id: "rosary-chaplets",
        name: "Rosary & Chaplets",
        status: "partial",
        sourceLine:
          "Douay-Rheims and Clementine Vulgate excerpts · traditional Rosary and Servite chaplets · Oremus devotional reflections",
        edition:
          "Rosary, Seven Sorrows and Divine Mercy starter packs v1",
        license:
          "Scripture excerpts public domain; editorial reflections and replaced wording project-owned (MIT) where recorded",
        rights:
          "Reflections are editorial, not official translations; Seven Sorrows and Divine Mercy wording follows the recorded core-prayers provenance. Scoped comparison only — not ecclesiastical approval or rights clearance.",
        lastUpdated: "v2.4 provenance pass (2026)",
      },
    ],
  },
  {
    id: "calendar",
    title: "Calendar",
    entries: [
      {
        id: "romcal-engine",
        name: "romcal Calendar Engine",
        status: "verified",
        sourceLine:
          "romcal + @romcal/calendar.general-roman · General Roman Calendar",
        edition:
          "romcal 3.0.0-dev.148 (General Roman dev.148)",
        license: "MIT License",
        rights:
          "Computes feasts, seasons, ranks, liturgical colors, cycles and Psalter weeks offline. Local Sunday transfers are not modeled; comparison is scoped to the audited dates and is not ecclesiastical approval.",
        lastUpdated:
          "Verified in the v2.4 audit against romcal General Roman dev.148",
      },
      {
        id: "calendar-table",
        name: "Bundled Liturgical Calendar Table",
        status: "verified",
        sourceLine:
          "Generated from romcal General Roman Calendar · public/data/liturgical-calendar.json",
        edition:
          "Pre-generated civil-date table 2026–2028; runtime fallback for later years",
        license: "MIT (romcal-derived data)",
        rights:
          "Calendar table verified across 1,096 civil dates for principal ID, season, rank, precedence, cycles, Psalter week and colors. Years outside the bundled table are computed offline. Not ecclesiastical approval.",
        lastUpdated: "Bundled 2026–2028 table · runtime fallback",
      },
    ],
  },
  {
    id: "audio-tts",
    title: "Audio & TTS",
    entries: [
      {
        id: "kokoro-model",
        name: "Kokoro-82M Speech Model",
        status: "verified",
        sourceLine:
          "hexgrad/Kokoro-82M · revision f3ff357",
        edition:
          "kokoro-v1_0.pth · model SHA-256 496dba118d1a58f5f3db2efc88dbdc216e0483fc89fe6e47ee1f2c53f18ad1e4",
        license: "Apache-2.0",
        rights:
          "Pinned model and pipeline run locally or in CI; zero user prayer text leaves the device. Audio clips inherit the rights notes of each bundled prayer corpus.",
        lastUpdated:
          "TTS manifest schema v2 · latest regeneration with the v2.4 provenance pass (2026)",
      },
      {
        id: "voice-en",
        name: "English Voice — bm_george",
        status: "verified",
        sourceLine: "Kokoro-82M voice file voices/bm_george.pt",
        edition:
          "bm_george · voice SHA-256 f1bc812213dc59774769e5c80004b13eeb79bd78130b11b2d7f934542dab811b",
        license: "Kokoro-82M repository (Apache-2.0)",
        rights:
          "Used for the English offline audio packs; voice availability is subject to the pinned Kokoro-82M model licence.",
        lastUpdated:
          "TTS manifest schema v2 · latest regeneration with the v2.4 provenance pass (2026)",
      },
      {
        id: "voice-la",
        name: "Latin Voice — im_nicola",
        status: "verified",
        sourceLine: "Kokoro-82M voice file voices/im_nicola.pt",
        edition:
          "im_nicola · voice SHA-256 234ed06648649f9bd874b37508ea17560b9c993ef85b4ddb3e3a71e062bd2c12",
        license: "Kokoro-82M repository (Apache-2.0)",
        rights:
          "Used for the Latin offline audio packs; see docs/LEGAL.md for the recorded TTS voice attribution note.",
        lastUpdated:
          "TTS manifest schema v2 · latest regeneration with the v2.4 provenance pass (2026)",
      },
      {
        id: "audio-packs",
        name: "Offline Audio Packs",
        status: "partial",
        sourceLine:
          "Kokoro-82M synthesis of bundled prayer texts · nine bilingual packs",
        edition: "9 packs · English and Latin voices · hash-verified MP3 clips",
        license: "Generated audio from bundled texts; model Apache-2.0",
        rights:
          "Each pack inherits the source and rights notes of its underlying text corpus; clips are hash-verified before caching. Scoped source record only — not ecclesiastical approval.",
        lastUpdated:
          "Regenerated for changed Core and Eucharistic prayers · v2.4 provenance pass (2026)",
      },
    ],
  },
];

const DETAIL_FIELDS = [
  ["edition", "Edition"],
  ["license", "License / permission"],
  ["rights", "Rights & caveats"],
  ["lastUpdated", "Last updated"],
] as const;

function statusLabel(status: CreditStatus): string {
  return CREDIT_STATUS_LABELS[status] ?? CREDIT_STATUS_LABELS.unverified;
}

function CreditRow({ entry }: { entry: CreditEntry }) {
  const status = entry.status ?? "unverified";
  const label = statusLabel(status);
  const fields = DETAIL_FIELDS.map(([key, title]) => ({
    key,
    title,
    value: entry[key]?.trim() || "Not recorded",
  }));
  const missingMetadata = fields.every((field) => field.value === "Not recorded");

  return (
    <details
      key={entry.id}
      data-testid={`credit-row-${entry.id}`}
      className="group border-b border-hairline/70 last:border-b-0"
    >
      <summary className="flex min-h-[44px] cursor-pointer list-none items-start justify-between gap-3 py-3.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-liturgical [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 space-y-1.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-base font-medium text-ink">{entry.name}</span>
            <span
              data-testid={`credit-status-${entry.id}`}
              data-credit-status={status}
              className={cn(
                "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em]",
                STATUS_CLASSES[status],
              )}
            >
              <span className="sr-only">Status: </span>
              {label}
            </span>
          </span>
          <span className="block text-sm leading-relaxed text-muted">
            <span className="sr-only">Source: </span>
            {entry.sourceLine?.trim() || "Source metadata not recorded"}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
          strokeWidth={1.6}
        />
      </summary>
      <div className="pb-4 pt-1">
        <dl className="space-y-2.5 rounded-xl border border-hairline bg-page/60 p-3.5 text-sm leading-relaxed">
          {fields.map((field) => (
            <div
              key={field.key}
              className="border-b border-hairline/70 pb-2.5 last:border-b-0 last:pb-0"
            >
              <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                {field.title}
              </dt>
              <dd className="mt-0.5 text-ink">{field.value}</dd>
            </div>
          ))}
        </dl>
        {missingMetadata ? (
          <p
            role="status"
            data-testid={`credit-missing-${entry.id}`}
            className="mt-2 text-sm leading-relaxed text-muted"
          >
            Source metadata is missing for this entry. Check the in-app legal notes for recorded provenance.
          </p>
        ) : null}
      </div>
    </details>
  );
}

export function SourcesCreditsView({
  groups = SOURCES_CREDITS_GROUPS,
  appVersion,
}: {
  groups?: readonly CreditGroup[] | null;
  appVersion?: string;
}) {
  const safeGroups: readonly CreditGroup[] = groups ?? [];

  return (
    <div className="space-y-8" data-testid="sources-credits-view">
      <header className="folio-hero relative px-5 pb-7 pt-7 sm:px-8 sm:pb-9 sm:pt-9">
        <div className="space-y-2.5">
          <Link
            href="/settings"
            className="editorial-link inline-flex min-h-[44px] items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted hover:text-ink"
          >
            <span aria-hidden="true">←</span>
            Settings
          </Link>
          <p className="eyebrow flex items-center gap-2 text-rubric">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-liturgical shadow-[0_0_0_3px_var(--liturgical-soft)]"
            />
            Transparency · Provenance
          </p>
          <h1 className="display-title font-serif text-[clamp(2.4rem,10.5vw,3.7rem)] font-medium text-ink">
            Sources &amp; Credits
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted">
            Every bundled corpus and third-party component, with its recorded
             source, license or permission status, provenance caveats and
             last-updated note. Provenance statuses record scoped source checks
             only — not ecclesiastical approval or rights clearance.
          </p>
        </div>
      </header>

      <div className="space-y-5">
        {safeGroups.length === 0 ? (
          <PaperCard padding="lg" as="div">
            <div className="flex items-start gap-3">
              <ShieldCheck
                aria-hidden="true"
                className="mt-0.5 h-5 w-5 shrink-0 text-liturgical"
                strokeWidth={1.5}
              />
              <div className="space-y-1">
                <h2 className="font-serif text-xl font-normal text-ink">
                  Source metadata unavailable
                </h2>
                <p
                  role="status"
                  data-testid="sources-credits-empty"
                  className="text-sm leading-relaxed text-muted"
                >
                  The bundled credits list could not be loaded. Review the
                  in-app legal notes below for the recorded corpus attribution.
                </p>
              </div>
            </div>
          </PaperCard>
        ) : (
          safeGroups.map((group) => (
            <section
              key={group.id}
              aria-labelledby={`sources-group-${group.id}`}
              data-testid={`credits-group-${group.id}`}
              className="space-y-2.5"
            >
              <div className="flex items-end justify-between gap-3">
                <h2
                  id={`sources-group-${group.id}`}
                  className="font-serif text-2xl font-medium text-ink"
                >
                  {group.title}
                </h2>
                <span className="rounded-full border border-hairline bg-page/70 px-2.5 py-1 text-[11px] tabular-nums text-muted">
                  {group.entries.length}{" "}
                  {group.entries.length === 1 ? "entry" : "entries"}
                </span>
              </div>
              <PaperCard padding="md" as="div">
                {group.entries.length > 0 ? (
                  group.entries.map((entry) => (
                    <CreditRow key={entry.id} entry={entry} />
                  ))
                ) : (
                  <p role="status" className="text-sm leading-relaxed text-muted">
                    No source records are listed for this group.
                  </p>
                )}
              </PaperCard>
            </section>
          ))
        )}
      </div>

      <footer className="space-y-3 border-t border-hairline pt-5 text-sm text-muted">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
          <ShieldCheck
            aria-hidden="true"
            className="h-4 w-4 text-liturgical"
            strokeWidth={1.5}
          />
          <span>Legal notes &amp; app version</span>
        </div>
        <p className="font-medium text-ink">
          {appVersion ? `Oremus v${appVersion}` : "Oremus · version not recorded"}
        </p>
        <p className="text-xs leading-relaxed text-muted">
          Provenance status is not a warranty of rights clearance or
          ecclesiastical approval. Full evidence and unresolved questions are
          recorded in the in-app legal notes.
        </p>
        <nav aria-label="In-app legal notes" className="flex flex-wrap gap-x-4 gap-y-1">
          <Link
            href="/settings#corpus-license-attribution"
            className="editorial-link inline-flex min-h-[44px] items-center text-sm font-medium text-liturgical"
          >
            Corpus &amp; license attribution
          </Link>
          <Link
            href="/settings#data-privacy"
            className="editorial-link inline-flex min-h-[44px] items-center text-sm font-medium text-liturgical"
          >
            Data &amp; privacy notes
          </Link>
        </nav>
      </footer>
    </div>
  );
}
