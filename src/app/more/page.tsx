import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Settings, ShieldCheck } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { PaperCard } from "@/components/ui/PaperCard";

export const metadata: Metadata = {
  title: "More & Library",
  description: "Every Oremus module: prayers, rites, missal, calendar, progress and settings.",
};

const MODULES = [
  { title: "Treasury of Prayers & Litanies", href: "/prayers", description: "Essential bilingual prayers, Angelus/Regina Caeli, litanies, Stations, wipeable Examination." },
  { title: "Blessings & Rites", href: "/rites", description: "Rituale Romanum blessings, prayers for the sick, dying and dead, and the Rite of Major Exorcism." },
  { title: "Missal Companion", href: "/missal", description: "Order of Mass Ordinary and Daily Mass Readings index." },
  { title: "Rosary & Chaplets", href: "/rosary", description: "Interactive bead ring, Scriptural Rosary, Pocket mode, intentions and history." },
  { title: "Liturgy of the Hours", href: "/office", description: "All canonical hours with full liturgical calendar, Commons, Propers and Ordo." },
  { title: "Liturgical Calendar", href: "/calendar", description: "Feasts, seasons, ranks and Psalter weeks for the year." },
  { title: "Bible Reader", href: "/bible", description: "Douay-Rheims, Clementine Vulgate, WEBC, highlights, notes and pack manager." },
  { title: "Progress & Prayer Log", href: "/progress", description: "Private streaks, completed chaplets, hours and reading plans." },
  { title: "Offline Audio", href: "/settings/audio", description: "Nine bilingual voice packs — eighteen voices, 2,198 verified MP3s — for offline playback." },
] as const;

export default function MorePage() {
  return (
    <div className="space-y-8">
      <header className="relative overflow-hidden rounded-[26px] border border-hairline bg-card/70 px-5 py-7 shadow-[var(--shadow-card)] sm:px-8 sm:py-9">
        <div className="space-y-2">
          <p className="eyebrow text-rubric">Library · Index</p>
          <h1 className="display-title font-serif text-[2.25rem] font-medium leading-[1.04] text-ink sm:text-5xl">
            More &amp; Library
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted">
            Every Oremus module, offline-first and public domain — from the
            Divine Office to the Rituale Romanum.
          </p>
        </div>
      </header>

      <PaperCard liturgicalRibbon padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="eyebrow text-rubric">Settings</p>
            <h2 className="font-serif text-2xl font-medium text-ink">
              Appearance, Language, Backup &amp; Privacy
            </h2>
            <p className="text-sm text-muted">
              Themes, typography, install, export/import and local storage.
            </p>
          </div>
          <Link
            href="/settings"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-hairline bg-page px-5 py-2 text-sm font-medium text-ink hover:bg-elevated"
          >
            <Settings className="h-4 w-4 text-liturgical" strokeWidth={1.5} />
            <span>Open Settings</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>
      </PaperCard>

      <section className="grid gap-3 sm:grid-cols-2" aria-label="Modules">
        {MODULES.map((item, idx) => (
          <Link
            key={item.href}
            href={item.href}
            className="group codex-card relative overflow-hidden rounded-[18px] p-5 transition-transform duration-300 hover:-translate-y-0.5"
          >
            <span className="tabular text-[10px] font-semibold tracking-[0.16em] text-faint">
              {String(idx + 1).padStart(2, "0")}
            </span>
            <div className="mt-2 flex items-center justify-between gap-3">
              <h3 className="font-serif text-xl font-medium text-ink transition-colors group-hover:text-rubric">
                {item.title}
              </h3>
              <ArrowRight
                className="h-4 w-4 shrink-0 text-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-ink"
                strokeWidth={1.5}
              />
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-muted">
              {item.description}
            </p>
          </Link>
        ))}
      </section>

      <PaperCard padding="md" className="space-y-2">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          <ShieldCheck className="h-4 w-4 text-liturgical" strokeWidth={1.5} />
          <span>Public-Domain Compliance</span>
        </div>
        <p className="text-sm font-medium text-ink">
          {APP_CONFIG.attribution.licenseBadge}
        </p>
        <p className="text-xs leading-relaxed text-muted">
          {APP_CONFIG.attribution.complianceNote}
        </p>
      </PaperCard>
    </div>
  );
}
