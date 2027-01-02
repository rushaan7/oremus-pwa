import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { BIBLE_VERSIONS } from "@/lib/bible/catalog";
import {
  SOURCES_CREDITS_GROUPS,
  type CreditEntry,
  type CreditGroup,
} from "@/components/settings/SourcesCreditsView";
import { PaperCard } from "@/components/ui/PaperCard";

const PROVENANCE_STATUS_NOTES: readonly {
  id: string;
  title: string;
  body: string;
}[] = [
  {
    id: "verified",
    title: "Verified (scoped)",
    body: "Wording matches the cited public-domain witness in the recorded comparison only. Punctuation, capitalization and line-break normalization may be applied.",
  },
  {
    id: "partial",
    title: "Partial / mixed provenance",
    body: "One language or one witness is checked, or sources with different rights statuses are combined. Review the per-item caveats and recorded editions.",
  },
  {
    id: "unverified",
    title: "Unverified / traditional form",
    body: "No authoritative witness was reached, or the text is presented as a traditional form without a recorded edition. Missing metadata falls back to Traditional form rather than overstating verification.",
  },
  {
    id: "rights",
    title: "Permission, editorial translation and replacement",
    body: "Permission entries are reproduced under a documented licence or permission; editorial-translation entries pair a cited public-domain witness with a project-owned rendering; replaced entries mark a fresh project translation (MIT) or a cited public-domain text.",
  },
];

function entriesForGroup(
  groups: readonly CreditGroup[],
  groupId: string,
): readonly CreditEntry[] {
  return groups.find((group) => group.id === groupId)?.entries ?? [];
}

function valueOrFallback(value: string | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : "Not recorded";
}

function DetailRow({
  id,
  title,
  summary,
  children,
}: {
  id: string;
  title: string;
  summary?: string;
  children: ReactNode;
}) {
  return (
    <details
      data-testid={`legal-row-${id}`}
      className="group border-b border-hairline/70 last:border-b-0"
    >
      <summary className="flex min-h-[44px] cursor-pointer list-none items-start justify-between gap-3 py-3.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-liturgical [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 space-y-1">
          <span className="block text-base font-medium text-ink">{title}</span>
          {summary ? (
            <span className="block text-sm leading-relaxed text-muted">{summary}</span>
          ) : null}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
          strokeWidth={1.6}
        />
      </summary>
      <div className="pb-4 pt-1 text-sm leading-relaxed text-muted">{children}</div>
    </details>
  );
}

function LegalSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`legal-section-${id}`}
      data-testid={`legal-section-${id}`}
      className="scroll-mt-24 space-y-2.5"
    >
      <h2
        id={`legal-section-${id}`}
        className="font-serif text-2xl font-medium text-ink"
      >
        {title}
      </h2>
      <PaperCard padding="md" as="div" className="space-y-3">
        {children}
      </PaperCard>
    </section>
  );
}

export function LegalNotesView({
  creditsGroups = SOURCES_CREDITS_GROUPS,
  appVersion,
}: {
  creditsGroups?: readonly CreditGroup[] | null;
  appVersion?: string;
}) {
  const groups = creditsGroups ?? [];
  const liturgyEntries = entriesForGroup(groups, "liturgy-office");
  const prayerEntries = entriesForGroup(groups, "prayers-devotions");
  const thirdPartyEntries = [
    ...entriesForGroup(groups, "calendar"),
    ...entriesForGroup(groups, "audio-tts"),
  ];

  return (
    <div className="space-y-8" data-testid="legal-notes-view">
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
            Transparency · Licences &amp; Rights
          </p>
          <h1 className="display-title font-serif text-[clamp(2.4rem,10.5vw,3.7rem)] font-medium text-ink">
            Legal Notes
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted">
            Corpus licensing, prayer provenance, privacy and third-party
            component notes for the bundled Oremus library. Provenance status is
            a scoped source record only — not ecclesiastical approval or rights
            clearance.
          </p>
        </div>
      </header>

      <div className="space-y-5">
        <LegalSection id="corpus-licensing" title="Corpus Licensing">
          <p className="text-sm font-medium text-ink">
            {APP_CONFIG.attribution.licenseBadge}
          </p>
          <p className="text-sm leading-relaxed text-muted">
            {APP_CONFIG.attribution.complianceNote}
          </p>

          <DetailRow
            id="bible-licenses"
            title="Bible translations"
            summary={`${BIBLE_VERSIONS.length} public-domain / CC0 translations; starter subset covers Gospels and Psalms.`}
          >
            <ul className="space-y-2">
              {BIBLE_VERSIONS.map((version) => (
                <li
                  key={version.code}
                  className="border-b border-hairline/70 pb-2 last:border-b-0 last:pb-0"
                >
                  <span className="font-medium text-ink">
                    {version.name} ({version.code})
                  </span>{" "}
                  — {version.license} · {version.source}
                  {version.note ? (
                    <span className="mt-0.5 block text-muted">{version.note}</span>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="mt-3">
              No Revised Grail, NABRE, RSV-2CE, NRSV, NIV, ESV or Nova Vulgata
              text is bundled. Downloaded full Bible packs remain local and are
              not redistributed by Oremus.
            </p>
          </DetailRow>

          <DetailRow
            id="liturgy-licenses"
            title="Liturgy & Office corpora"
            summary="Divinum Officium Office and Missal texts, the Order of Mass and Rituale Romanum carry mixed or permission-based rights."
          >
            {liturgyEntries.length ? (
              <ul className="space-y-2.5">
                {liturgyEntries.map((entry) => (
                  <li
                    key={entry.id}
                    className="border-b border-hairline/70 pb-2.5 last:border-b-0 last:pb-0"
                  >
                    <span className="block font-medium text-ink">{entry.name}</span>
                    <span className="block">{valueOrFallback(entry.license)}</span>
                    <span className="mt-0.5 block">{valueOrFallback(entry.rights)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p role="status">Bundled liturgy metadata is missing. Review Sources &amp; Credits for recorded provenance.</p>
            )}
          </DetailRow>

          <DetailRow
            id="prayer-licenses"
            title="Prayer & devotional corpora"
            summary="Core, Eucharistic, treasury, litany and Rosary texts carry per-item source and rights records."
          >
            {prayerEntries.length ? (
              <ul className="space-y-2.5">
                {prayerEntries.map((entry) => (
                  <li
                    key={entry.id}
                    className="border-b border-hairline/70 pb-2.5 last:border-b-0 last:pb-0"
                  >
                    <span className="block font-medium text-ink">{entry.name}</span>
                    <span className="block">{valueOrFallback(entry.license)}</span>
                    <span className="mt-0.5 block">{valueOrFallback(entry.rights)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p role="status">Bundled prayer metadata is missing. Review Sources &amp; Credits for recorded provenance.</p>
            )}
          </DetailRow>
        </LegalSection>

        <LegalSection id="prayer-provenance" title="Prayer Provenance">
          <p className="text-sm leading-relaxed text-muted">
            Every Core, Essential, Eucharistic and Office prayer page displays a
            provenance badge and an expandable note built from the recorded
            source metadata. Per-prayer records live in the data packs and{" "}
            <code>docs/LEGAL.md</code> §7; missing metadata falls back to a safe
            Traditional form label.
          </p>
          {PROVENANCE_STATUS_NOTES.map((note) => (
            <DetailRow key={note.id} id={note.id} title={note.title}>
              <p>{note.body}</p>
            </DetailRow>
          ))}
          <DetailRow
            id="provenance-location"
            title="Where the records live"
            summary="Source maps, pack-level labels and the full evidence table."
          >
            <p>
              Per-item maps are stored in{" "}
              <code>public/data/starter/core-prayers.json</code> and{" "}
              <code>public/data/treasury/treasury-pack.json</code>; Office
              provenance derives from the recorded Office pack metadata. The
              full evidence and unresolved rights questions are recorded in{" "}
              <code>docs/LEGAL.md</code> §7, <code>docs/PRELAUNCH_AUDIT.md</code>{" "}
              and <code>docs/AUDIT_WAVE3.md</code>.
            </p>
            <Link
              href="/settings/sources"
              className="editorial-link inline-flex min-h-[44px] items-center text-sm font-medium text-liturgical"
            >
              Review Sources &amp; Credits
            </Link>
          </DetailRow>
        </LegalSection>

        <LegalSection id="privacy-storage" title="Privacy & Storage">
          <p className="text-sm leading-relaxed text-muted">
            {APP_CONFIG.attribution.privacyNote}
          </p>
          <DetailRow
            id="local-storage"
            title="Local-only data"
            summary="Preferences, prayer progress, notes and BYO packs stay on this device."
          >
            <p>
              Settings persist in <code>{APP_CONFIG.settingsStorageKey}</code> and
              app data in the local IndexedDB database{" "}
              <code>{APP_CONFIG.dbName}</code>. Backups export as{" "}
              <code>.oremus.json</code> and import locally; no account or sync
              backend is required.
            </p>
          </DetailRow>
          <DetailRow
            id="network-notes"
            title="Optional network requests"
            summary="Only on-demand Bible and optional calendar lookups leave the device; bundled content is offline."
          >
            <p>
              Requesting a non-bundled Bible chapter or using the optional
              LiturgicalCalendarAPI cross-check contacts those third-party hosts
              and exposes your IP and request. The bundled starter Bible, Office,
              Missal, prayers, calendar table, Sources &amp; Credits and these
              Legal Notes remain readable offline.
            </p>
          </DetailRow>
          <DetailRow
            id="byo-packs"
            title="Bring-your-own licensed packs"
            summary="User-supplied Office or licensed packs are validated locally and never redistributed."
          >
            <p>
              BYO packs are supplied by you, validated in the browser and stored
              only in local IndexedDB. They are not uploaded to Oremus servers
              and are excluded from the bundled corpus records unless recorded
              in the pack itself.
            </p>
            <nav aria-label="Settings attribution details" className="flex flex-wrap gap-x-4">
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
          </DetailRow>
        </LegalSection>

        <LegalSection id="third-party-components" title="Third-Party Components">
          <p className="text-sm leading-relaxed text-muted">
            Runtime engines and speech assets keep their own licences and
            recorded revision notes. The calendar engine and TTS components
            below are listed from the shared credits catalog.
          </p>
          {thirdPartyEntries.length ? (
            <div>
              {thirdPartyEntries.map((entry) => (
                <DetailRow
                  key={entry.id}
                  id={`component-${entry.id}`}
                  title={entry.name}
                  summary={valueOrFallback(entry.sourceLine)}
                >
                  <dl className="space-y-2">
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                        Edition
                      </dt>
                      <dd className="text-ink">{valueOrFallback(entry.edition)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                        License / permission
                      </dt>
                      <dd className="text-ink">{valueOrFallback(entry.license)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                        Rights &amp; caveats
                      </dt>
                      <dd className="text-ink">{valueOrFallback(entry.rights)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
                        Last updated
                      </dt>
                      <dd className="text-ink">{valueOrFallback(entry.lastUpdated)}</dd>
                    </div>
                  </dl>
                </DetailRow>
              ))}
            </div>
          ) : (
            <p
              role="status"
              data-testid="legal-missing-metadata"
              className="text-sm leading-relaxed text-muted"
            >
              Third-party component metadata is missing. Review Sources &amp;
              Credits or the in-app attribution notes for recorded provenance.
            </p>
          )}
        </LegalSection>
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
          This screen is an offline summary; it does not replace the full
          corpus records or provide legal advice.
        </p>
        <nav aria-label="Related legal screens" className="flex flex-wrap gap-x-4 gap-y-1">
          <Link
            href="/settings/sources"
            className="editorial-link inline-flex min-h-[44px] items-center text-sm font-medium text-liturgical"
          >
            Sources &amp; Credits
          </Link>
          <Link
            href="/settings#corpus-license-attribution"
            className="editorial-link inline-flex min-h-[44px] items-center text-sm font-medium text-liturgical"
          >
            Corpus &amp; license attribution
          </Link>
        </nav>
      </footer>
    </div>
  );
}
