import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { LiturgicalBadge } from "./LiturgicalBadge";
import { PaperCard } from "./PaperCard";

interface PhaseNoticeProps {
  title: string;
  latinTitle: string;
  phaseNumber: 2 | 3 | 4 | 5 | 6;
  summary: string;
  plannedDeliverables: readonly string[];
}

/**
 * Honest, editorial placeholder view for routes belonging to Phases 2–6.
 * Never simulates fake features or displays placeholder prayer stubs.
 */
export function PhaseNotice({
  title,
  latinTitle,
  phaseNumber,
  summary,
  plannedDeliverables,
}: PhaseNoticeProps) {
  return (
    <div className="space-y-6">
      <header className="space-y-3 border-b border-hairline pb-5">
        <LiturgicalBadge
          label={`Phase ${phaseNumber} Module`}
          detail="Foundation Ready"
        />
        <div className="space-y-1">
          <p
            lang="la"
            className="font-serif text-sm italic text-muted"
          >
            {latinTitle}
          </p>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-ink">
            {title}
          </h1>
        </div>
      </header>

      <PaperCard liturgicalRibbon padding="lg" className="space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-rubric">
            Phase 1 Shell · Scheduled for Phase {phaseNumber}
          </p>
          <p className="prayer-prose text-ink">{summary}</p>
        </div>

        <div className="space-y-2 border-t border-hairline pt-4">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            Planned Scope in SPEC.md
          </h2>
          <ul className="space-y-1.5 text-sm text-muted">
            {plannedDeliverables.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span
                  aria-hidden="true"
                  className="mt-2 h-1 w-1 shrink-0 rounded-full bg-liturgical"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-wrap gap-3 border-t border-hairline pt-4">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-elevated"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            <span>Back to Today</span>
          </Link>
          <Link
            href="/settings"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-elevated"
          >
            <Settings className="h-4 w-4" strokeWidth={1.5} />
            <span>Configure Reading & Theme</span>
          </Link>
        </div>
      </PaperCard>

      <footer className="text-xs text-muted">
        {APP_CONFIG.attribution.licenseBadge}
      </footer>
    </div>
  );
}
