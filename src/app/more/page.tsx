import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BookMarked,
  BookOpenText,
  CalendarDays,
  ChevronDown,
  CircleDot,
  Flame,
  Headphones,
  Landmark,
  ScrollText,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { PaperCard } from "@/components/ui/PaperCard";
import { SearchLauncher } from "@/components/search/SearchLauncher";

export const metadata: Metadata = {
  title: "More & Library",
  description: "Every Oremus module: prayers, rites, missal, calendar, progress and settings.",
};

interface LibraryModule {
  title: string;
  href: string;
  description: string;
  icon: typeof CircleDot;
  cta?: string;
}

interface LibraryGroup {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  items: LibraryModule[];
}

const LIBRARY_GROUPS: LibraryGroup[] = [
  {
    id: "pray",
    eyebrow: "Prayer & Liturgy",
    title: "Enter the rhythm",
    description: "The daily offices, the Rosary, and the Rituale Romanum.",
    items: [
      {
        title: "Rosary & Chaplets",
        href: "/rosary",
        description:
          "Interactive bead ring, Scriptural Rosary, Pocket mode, intentions and history.",
        icon: CircleDot,
      },
      {
        title: "Liturgy of the Hours",
        href: "/office",
        description:
          "All canonical hours with the liturgical calendar, Commons, Propers and Ordo.",
        icon: BookOpenText,
      },
      {
        title: "Treasury of Prayers & Litanies",
        href: "/prayers",
        description:
          "Essential bilingual prayers, Angelus and Regina Caeli, litanies, Stations, and a wipeable Examination.",
        icon: Landmark,
      },
      {
        title: "Blessings & Rites",
        href: "/rites",
        description:
          "Rituale Romanum blessings, prayers for the sick, dying and dead, and the Rite of Major Exorcism.",
        icon: Bell,
      },
      {
        title: "Missal Companion",
        href: "/missal",
        description: "Order of Mass Ordinary and Daily Mass Readings index.",
        icon: ScrollText,
      },
    ],
  },
  {
    id: "read",
    eyebrow: "Sacred Reading & Audio",
    title: "Read, listen, return",
    description: "Scripture, the calendar, and voices that work without a signal.",
    items: [
      {
        title: "Bible Reader",
        href: "/bible",
        description:
          "Douay-Rheims, Clementine Vulgate, WEBC, highlights, notes and the offline pack manager.",
        icon: BookMarked,
      },
      {
        title: "Liturgical Calendar",
        href: "/calendar",
        description: "Feasts, seasons, ranks and Psalter weeks for the year.",
        icon: CalendarDays,
      },
      {
        title: "Offline Audio",
        href: "/settings/audio",
        description:
          "Nine bilingual voice packs — eighteen voices, 2,269 verified MP3s — for offline playback.",
        icon: Headphones,
      },
    ],
  },
  {
    id: "keep",
    eyebrow: "Your Practice",
    title: "Keep a quiet record",
    description: "Private progress and the reading preferences that follow you.",
    items: [
      {
        title: "Progress & Prayer Log",
        href: "/progress",
        description:
          "Private streaks, completed chaplets, hours and reading plans.",
        icon: Flame,
      },
      {
        title: "Settings",
        href: "/settings",
        description:
          "Appearance, typography, language, backup, install and local storage.",
        icon: Settings,
        cta: "Open Settings",
      },
    ],
  },
];

const BEGIN_STEPS = [
  {
    number: "01",
    title: "Set your pace",
    href: "/settings",
    linkLabel: "Open Settings",
    body: "Choose a theme, type size, line height and reading language in Settings or the Aa sheet.",
  },
  {
    number: "02",
    title: "Take voices offline",
    href: "/settings/audio",
    linkLabel: "Browse voice packs",
    body: "Download a bilingual pack once, then pray with spoken audio without a signal.",
  },
  {
    number: "03",
    title: "Begin with today",
    href: "/",
    linkLabel: "Return to Today",
    body: "Today suggests the next liturgical hour, today’s mysteries, and the next place in Scripture.",
  },
] as const;

export default function MorePage() {
  return (
    <div className="space-y-8">
      <header className="folio-hero relative px-5 pb-7 pt-7 sm:px-8 sm:pb-9 sm:pt-9">
        <div className="space-y-2">
          <p className="eyebrow text-rubric">Library · Index</p>
          <h1 className="display-title font-serif text-[clamp(2.4rem,10.5vw,3.6rem)] font-medium text-ink">
            More &amp; Library
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted">
            Every Oremus module, offline-first. Public-domain and licensed status
            varies by corpus; pending audit items are tracked in Legal &amp; Sources.
          </p>
        </div>
      </header>

      <PaperCard liturgicalRibbon padding="lg" className="relative overflow-hidden">
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="eyebrow text-rubric">Find anything</p>
            <h2 className="font-serif text-[1.8rem] font-medium leading-tight text-ink sm:text-3xl">
              Search the whole library
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-muted">
              Prayers, rites, feasts and Bible references — indexed offline,
              with Latin accents and æ/œ normalized.
            </p>
          </div>
          <SearchLauncher
            label="Search Oremus"
            hint="Tap or press ⌘K"
            testId="library-search"
            className="min-h-[76px] shrink-0 bg-page/80 sm:w-[19rem]"
          />
        </div>
      </PaperCard>

      {LIBRARY_GROUPS.map((group) => (
        <section
          key={group.id}
          aria-labelledby={`library-${group.id}`}
          data-testid={`library-group-${group.id}`}
          className="space-y-3.5"
        >
          <div className="flex items-end gap-3">
            <div className="min-w-0">
              <p className="eyebrow text-faint">{group.eyebrow}</p>
              <h2
                id={`library-${group.id}`}
                className="font-serif text-[1.9rem] font-medium leading-none text-ink"
              >
                {group.title}
              </h2>
              <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted">
                {group.description}
              </p>
            </div>
            <span
              className="section-rule flex-1 pb-1 text-[9.5px] uppercase tracking-[0.18em]"
              aria-hidden="true"
            >
              <span>
                {String(group.items.length).padStart(2, "0")}{" "}
                {group.items.length === 1 ? "volume" : "volumes"}
              </span>
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {group.items.map((item, idx) => (
              <Link
                key={item.href}
                href={item.href}
                className="group codex-card relative overflow-hidden rounded-[18px] p-5 transition-transform duration-300 hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-hairline bg-page/70 text-rubric shadow-[inset_0_1px_0_var(--codex-edge)] transition-colors duration-300 group-hover:border-liturgical group-hover:text-liturgical"
                  >
                    <item.icon className="h-[17px] w-[17px]" strokeWidth={1.6} />
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="tabular font-serif text-[12px] italic text-gilt">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-ink"
                      strokeWidth={1.5}
                    />
                  </span>
                </div>
                <h3 className="mt-3 font-serif text-xl font-medium text-ink transition-colors group-hover:text-rubric">
                  {item.title}
                </h3>
                <p className="mt-2 text-[13px] leading-relaxed text-muted">
                  {item.description}
                </p>
                {item.cta ? (
                  <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-liturgical">
                    {item.cta}
                  </span>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ))}

      <PaperCard padding="md" className="relative overflow-hidden">
        <details className="group">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 rounded-xl text-left">
            <span>
              <span className="eyebrow text-faint">First time here?</span>
              <span className="mt-0.5 block font-serif text-xl font-medium text-ink">
                Three gentle ways to begin
              </span>
            </span>
            <ChevronDown
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180"
              strokeWidth={1.6}
            />
          </summary>
          <div className="mt-4 grid gap-3 border-t border-hairline pt-4 sm:grid-cols-3">
            {BEGIN_STEPS.map((step) => (
              <div
                key={step.number}
                className="rounded-2xl border border-hairline bg-page/60 p-4"
              >
                <span className="tabular font-serif text-[12px] italic text-gilt">
                  {step.number}
                </span>
                <h3 className="mt-1.5 font-serif text-lg font-medium text-ink">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  {step.body}
                </p>
                <Link
                  href={step.href}
                  className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-liturgical"
                >
                  {step.linkLabel}
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                </Link>
              </div>
            ))}
          </div>
        </details>
      </PaperCard>

      <PaperCard padding="md" className="space-y-2">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          <ShieldCheck className="h-4 w-4 text-liturgical" strokeWidth={1.5} />
          <span>Source &amp; License Status</span>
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
