import Link from "next/link";
import {
  PROVENANCE_STATUS_LABELS,
  resolveProvenance,
  sourceLabel,
  type ProvenanceDisplayInput,
} from "@/lib/provenance/display";
import type { ProvenanceEntry } from "@/lib/provenance/schema";
import { cn } from "@/lib/utils/cn";

const BADGE_CLASSES: Record<string, string> = {
  verified: "border-liturgical/50 bg-liturgical-soft text-ink",
  partial: "border-rubric/50 bg-page text-rubric",
  unverified: "border-rubric/70 bg-page text-rubric",
  traditional: "border-hairline bg-page/60 text-muted",
};

export function PrayerProvenance({
  entry,
  className,
}: {
  entry?: ProvenanceDisplayInput | ProvenanceEntry | null;
  className?: string;
}) {
  const resolved = resolveProvenance(entry);
  return (
    <section
      aria-label="Text provenance"
      data-testid="prayer-provenance"
      data-provenance-status={resolved.status}
      className={cn("space-y-1.5", className)}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-relaxed text-muted">
        <span
          data-testid="provenance-badge"
          className={cn(
            "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em]",
            BADGE_CLASSES[resolved.status],
          )}
        >
          {resolved.label}
        </span>
        <span data-testid="provenance-source" className="min-w-0 [overflow-wrap:anywhere]">
          {resolved.sourceLine}
        </span>
      </div>
      <details className="group">
        <summary className="inline-flex min-h-[44px] cursor-pointer list-none items-center gap-1.5 text-[11px] font-medium text-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-liturgical">
          <span>Provenance note</span>
          <span aria-hidden="true" className="transition-transform duration-200 group-open:rotate-90">
            ›
          </span>
        </summary>
        <div className="mt-1 space-y-2 rounded-xl border border-hairline bg-page/60 p-3 text-[11px] leading-relaxed text-muted">
          <p className="text-ink">{resolved.rights}</p>
          {resolved.sources.length ? (
            <ul className="space-y-1.5">
              {resolved.sources.map((source, index) => (
                <li key={index} className="border-t border-hairline pt-1.5 first:border-0 first:pt-0">
                  {sourceLabel(source) ? (
                    <span className="mr-1 font-medium uppercase tracking-[0.08em] text-faint">
                      {sourceLabel(source)}
                    </span>
                  ) : null}
                  <span className="font-medium text-ink">{source.work}</span>
                  {" — "}
                  {source.edition}
                  {source.year && !source.edition.includes(String(source.year))
                    ? ` (${source.year})`
                    : ""}
                  {" · "}
                  {source.license}
                  {source.locator ? ` · ${source.locator}` : ""}
                  {source.note ? (
                    <span className="mt-0.5 block text-muted">{source.note}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p>No source or edition metadata is recorded for this entry.</p>
          )}
          {resolved.note && resolved.sources.length ? (
            <p className="border-t border-hairline pt-1.5">{resolved.note}</p>
          ) : null}
          <p className="border-t border-hairline pt-1.5">
            {PROVENANCE_STATUS_LABELS[resolved.status]} status records the scoped comparison in the
            source metadata only — not ecclesiastical approval or rights clearance.
          </p>
          <Link
            href="/settings#corpus-license-attribution"
            className="editorial-link inline-flex min-h-[44px] items-center text-[11px] font-medium text-liturgical"
          >
            Legal provenance guidance
          </Link>
        </div>
      </details>
    </section>
  );
}
