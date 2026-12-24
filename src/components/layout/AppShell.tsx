"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { SPRING_PILL } from "@/lib/motion/presets";
import { AnimatePresence, motion } from "motion/react";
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
import { AaButton } from "@/components/ui/AaSheet";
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
  const [condensed, setCondensed] = useState(false);
  useEffect(()=>{ const m=document.querySelector("main"); if(!m) return; const w=window as unknown as {__oremusScroll?:Map<string,number>,__oremusPop?:boolean}; w.__oremusScroll??=new Map(); const onPop=()=>{w.__oremusPop=true;}; window.addEventListener("popstate",onPop); const saved=w.__oremusScroll.get(pathname); m.scrollTop=w.__oremusPop&&saved?saved:0; w.__oremusPop=false; const onScroll=()=>w.__oremusScroll!.set(pathname,m.scrollTop); m.addEventListener("scroll",onScroll,{passive:true}); return ()=>{window.removeEventListener("popstate",onPop); m.removeEventListener("scroll",onScroll);}; },[pathname]);
  useEffect(() => { const onScroll = () => { const p = Math.min(1, Math.max(0, (document.querySelector("main")?.scrollTop ?? 0) / 96)); document.documentElement.style.setProperty("--hdr", String(p)); setCondensed(p > 0.75); }; onScroll(); const m=document.querySelector("main"); m?.addEventListener("scroll", onScroll, { passive: true }); return () => m?.removeEventListener("scroll", onScroll); }, []);
  const router = useRouter();
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  // Mounted-only: navigator.vibrate differs server vs iOS/WebKit client and
  // would hydration-mismatch (React #418) if read during first render.
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const noVibrate = mounted && typeof navigator.vibrate !== "function";
  const iosHaptics = hapticsEnabled && noVibrate;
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
      <header className={`fixed inset-x-0 -top-[120px] z-40 flex bg-page pt-[calc(120px+env(safe-area-inset-top))] items-center justify-between border-b border-hairline px-4 transition-all duration-300 motion-reduce:transition-none lg:hidden ${condensed ? "min-h-[48px] bg-page" : "min-h-[56px] bg-page"}`}>
        <Link href="/" className="inline-flex min-h-[44px] items-center">
          <OremusWordmark size="sm" showWhisper={false} />
        </Link>
        <span className="oremus-header-title min-w-0 flex-1 truncate px-2 text-center font-serif text-sm text-ink">{documentTitle(pathname)}</span>
        <div className="flex items-center gap-1">
          <AaButton /><button type="button" aria-label="Search" onClick={() => window.dispatchEvent(new Event("oremus:search"))}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-transparent text-muted hover:text-ink">
            <Search className="h-5 w-5" strokeWidth={1.5} />
          </button>
          <Link
            href={isRouteActive(pathname, "/settings") ? (typeof window !== "undefined" ? sessionStorage.getItem("oremus_prev_route") || "/" : "/") : "/settings"}
            onClick={() => { if (!isRouteActive(pathname, "/settings")) sessionStorage.setItem("oremus_prev_route", pathname); }}
            aria-label={isRouteActive(pathname, "/settings") ? "Close settings" : "Open settings"}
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
          className="focus:outline-none"
        >
          <div key={pathname} className="mx-auto w-full max-w-4xl px-4 pt-[calc(5rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-8 lg:py-10">{children}</div>
        </main>
      </div>

      {/* Mobile Sticky Bottom Navigation (<1024px) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 -bottom-[120px] z-40 border-t border-hairline bg-page pt-1 pb-[calc(120px+max(0.5rem,env(safe-area-inset-bottom)))] lg:hidden"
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
                  {active ? <motion.span layoutId="bottom-nav-indicator" transition={SPRING_PILL} aria-hidden="true" className="absolute top-0 h-[2px] w-6 rounded-full bg-liturgical" /> : null}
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

function documentTitle(pathname: string): string {
  if (pathname.startsWith("/bible/")) { const parts = pathname.split("/"); return `${parts[3] ?? ""} ${parts[4] ?? ""}`.trim(); }
  if (pathname.startsWith("/office")) return "Divine Office";
  if (pathname.startsWith("/missal")) return "Missal";
  if (pathname.startsWith("/prayers")) return "Prayers";
  if (pathname.startsWith("/rosary")) return "Rosary";
  return "Oremus";
}
