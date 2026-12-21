"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookMarked,
  BookOpenText,
  CircleDot,
  MoreHorizontal,
  Search,
  Settings,
  Sun,
} from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { useSettingsStore } from "@/lib/store/settings";
import { cn } from "@/lib/utils/cn";
import { OremusWordmark } from "@/components/ui/OremusWordmark";
import { ThemeSync } from "@/components/ui/ThemeSync";
import { RegisterPWA } from "@/components/pwa/RegisterPWA";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: typeof Sun;
  phaseTag?: string;
}

const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Today", shortLabel: "Today", icon: Sun },
  {
    href: "/rosary",
    label: "Rosary",
    shortLabel: "Rosary",
    icon: CircleDot,
  },
  {
    href: "/office",
    label: "Office",
    shortLabel: "Office",
    icon: BookOpenText,
  },
  {
    href: "/bible",
    label: "Bible",
    shortLabel: "Bible",
    icon: BookMarked,
  },
  {
    href: "/more",
    label: "More",
    shortLabel: "More",
    icon: MoreHorizontal,
  },
];

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const iosHaptics = hapticsEnabled && typeof navigator !== "undefined" && typeof navigator.vibrate !== "function";
  const theme = useSettingsStore((s) => s.theme);
  const languageMode = useSettingsStore((s) => s.languageMode);

  const activeThemeLabel = APP_CONFIG.themes[theme].label;
  const activeLanguageLabel =
    languageMode === "en"
      ? "English"
      : languageMode === "la"
        ? "Latine"
        : "Parallel";

  return (
    <div className="min-h-dvh bg-page text-ink">
      <ThemeSync />
      <RegisterPWA />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:border focus:border-hairline focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ink"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar Rail (>=1024px) */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-hairline lg:bg-card"
      >
        <div className="border-b border-hairline px-5 py-5">
          <Link href="/" className="inline-block rounded-sm focus-visible:outline-offset-4">
            <OremusWordmark size="md" showWhisper />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[44px] items-center justify-between rounded-md border px-3 py-2 text-sm transition-colors",
                  active
                    ? "border-hairline border-l-[3px] border-l-liturgical bg-page font-medium text-ink"
                    : "border-transparent text-muted hover:bg-elevated/60 hover:text-ink",
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
                  <span>{item.label}</span>
                </span>
                {item.phaseTag ? (
                  <span className="tabular-nums text-[11px] text-muted">
                    {item.phaseTag}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-hairline px-3 py-4">
          <Link
            href="/settings"
            aria-current={isRouteActive(pathname, "/settings") ? "page" : undefined}
            className={cn(
              "flex min-h-[44px] items-center justify-between rounded-md border px-3 py-2 text-sm transition-colors",
              isRouteActive(pathname, "/settings")
                ? "border-hairline border-l-[3px] border-l-liturgical bg-page font-medium text-ink"
                : "border-transparent text-muted hover:bg-elevated/60 hover:text-ink",
            )}
          >
            <span className="flex items-center gap-3">
              <Settings className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
              <span>Settings</span>
            </span>
            <span className="text-[11px] text-muted">{activeThemeLabel}</span>
          </Link>

          <div className="px-3 text-[11px] leading-relaxed text-muted">
            <p>
              {activeThemeLabel} · {activeLanguageLabel}
            </p>
            <p className="mt-1">Public Domain · Offline-First</p>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header (<1024px) */}
      <header className="sticky top-0 z-30 flex min-h-[56px] items-center justify-between border-b border-hairline bg-page/95 px-4 backdrop-blur-sm lg:hidden">
        <Link href="/" className="inline-flex min-h-[44px] items-center">
          <OremusWordmark size="sm" showWhisper={false} />
        </Link>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Search" onClick={() => window.dispatchEvent(new Event("oremus:search"))}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-transparent text-muted hover:text-ink">
            <Search className="h-5 w-5" strokeWidth={1.5} />
          </button>
          <Link
            href={isRouteActive(pathname, "/settings") ? (typeof window !== "undefined" ? sessionStorage.getItem("oremus_prev_route") || "/" : "/") : "/settings"}
            onClick={() => { if (!isRouteActive(pathname, "/settings")) sessionStorage.setItem("oremus_prev_route", pathname); }}
            aria-label={isRouteActive(pathname, "/settings") ? "Close settings" : "Open settings"}
            aria-pressed={isRouteActive(pathname, "/settings")}
            className={cn(
              "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border transition-colors",
              isRouteActive(pathname, "/settings")
                ? "border-hairline bg-card text-ink"
                : "border-transparent text-muted hover:text-ink",
            )}
          >
            <Settings className="h-5 w-5" strokeWidth={1.5} />
          </Link>
        </div>
      </header>

      {/* Main Editorial Workspace */}
      <div className="lg:pl-64">
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-4xl px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] focus:outline-none sm:px-8 lg:py-10"
        >
          {children}
        </main>
      </div>

      {/* Mobile Sticky Bottom Navigation (<1024px) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-page/95 pt-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              isRouteActive(pathname, item.href) ||
              (item.href === "/more" && isRouteActive(pathname, "/settings"));
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-[48px] min-w-[44px] flex-col items-center justify-center gap-1 px-1 text-[11px] transition-colors",
                    active ? "font-medium text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute top-0 h-[2px] w-6 rounded-full transition-opacity",
                      active ? "bg-liturgical opacity-100" : "opacity-0",
                    )}
                  />
                  <Icon className="h-5 w-5" strokeWidth={1.5} />
                  <span className="truncate">{item.shortLabel}</span>
                  {iosHaptics ? (
                    <input type="checkbox" aria-label={item.shortLabel}
                      {...({ switch: "" } as Record<string, string>)}
                      onChange={() => router.push(item.href)}
                      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.001, margin: 0, cursor: "pointer" }} />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
