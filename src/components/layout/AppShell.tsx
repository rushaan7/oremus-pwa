"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { motion } from "motion/react";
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
import { AudioDock } from "@/components/tts/AudioDock";
import { BackToTop } from "@/components/layout/BackToTop";
import { RouteAudioGuard } from "@/components/tts/RouteAudioGuard";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  index: string;
  icon: typeof Sun;
}

const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Today", shortLabel: "Today", index: "01", icon: Sun },
  { href: "/rosary", label: "Rosary", shortLabel: "Rosary", index: "02", icon: CircleDot },
  { href: "/office", label: "Office", shortLabel: "Office", index: "03", icon: BookOpenText },
  { href: "/bible", label: "Bible", shortLabel: "Bible", index: "04", icon: BookMarked },
  { href: "/more", label: "More", shortLabel: "More", index: "05", icon: MoreHorizontal },
];

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

const SPRING_NAV = { type: "spring" as const, stiffness: 460, damping: 42, mass: 0.68 };

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const stage = useRef<HTMLDivElement>(null);
  const previousPath = useRef(pathname);
  useLayoutEffect(() => {
    const rank = (path: string) => PRIMARY_NAV_ITEMS.findIndex(({ href }) =>
      isRouteActive(path, href) || (href === "/more" && isRouteActive(path, "/settings")),
    );
    const from = rank(previousPath.current);
    const to = rank(pathname);
    const direction = from >= 0 && to >= 0 && from !== to
      ? Math.sign(to - from)
      : Math.sign(pathname.split("/").length - previousPath.current.split("/").length);
    stage.current?.style.setProperty("--folio-shift", `${direction * 12}px`);
    previousPath.current = pathname;
  }, [pathname]);
  const router = useRouter();
  const [condensed, setCondensed] = useState(false);
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const noVibrate = mounted && typeof navigator.vibrate !== "function";
  const iosHaptics = hapticsEnabled && noVibrate;
  const theme = useSettingsStore((s) => s.theme);
  const languageMode = useSettingsStore((s) => s.languageMode);

  const activeThemeLabel = APP_CONFIG.themes[theme].label;
  const activeLanguageLabel =
    languageMode === "en" ? "English" : languageMode === "la" ? "Latine" : "Parallel";

  // Scroll memory + scroll-linked header response (main is the locked scroller)
  useEffect(() => {
    const m = document.querySelector("main");
    if (!m) return;
    const w = window as unknown as {
      __oremusScroll?: Map<string, number>;
      __oremusPop?: boolean;
    };
    w.__oremusScroll ??= new Map();
    const onPop = () => {
      w.__oremusPop = true;
    };
    window.addEventListener("popstate", onPop);
    const saved = w.__oremusScroll.get(pathname);
    m.scrollTop = w.__oremusPop && saved ? saved : 0;
    w.__oremusPop = false;
    const onScroll = () => w.__oremusScroll!.set(pathname, m.scrollTop);
    m.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("popstate", onPop);
      m.removeEventListener("scroll", onScroll);
    };
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      const p = Math.min(1, Math.max(0, (document.querySelector("main")?.scrollTop ?? 0) / 96));
      document.documentElement.style.setProperty("--hdr", String(p));
      setCondensed(p > 0.75);
    };
    onScroll();
    const m = document.querySelector("main");
    m?.addEventListener("scroll", onScroll, { passive: true });
    return () => m?.removeEventListener("scroll", onScroll);
  }, []);

  // Measured bottom-nav dash: glides between sections instead of projecting
  // across routes with shared layout ids.
  const bottomNavRef = useRef<HTMLUListElement | null>(null);
  const bottomItemRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const [bottomDash, setBottomDash] = useState<number | null>(null);

  const activeBottomHref =
    PRIMARY_NAV_ITEMS.find(
      (item) =>
        isRouteActive(pathname, item.href) ||
        (item.href === "/more" && isRouteActive(pathname, "/settings")),
    )?.href ?? "/";

  const measureBottomDash = useCallback(() => {
    const list = bottomNavRef.current;
    const item = bottomItemRefs.current[activeBottomHref];
    if (!list || !item) return;
    const listRect = list.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    setBottomDash(itemRect.left - listRect.left + itemRect.width / 2);
  }, [activeBottomHref]);

  useLayoutEffect(() => {
    measureBottomDash();
    const raf = requestAnimationFrame(measureBottomDash);
    const timer = setTimeout(measureBottomDash, 220);
    window.addEventListener("resize", measureBottomDash);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      window.removeEventListener("resize", measureBottomDash);
    };
  }, [measureBottomDash, pathname]);

  // Measured desktop rail marker
  const desktopNavRef = useRef<HTMLDivElement | null>(null);
  const desktopItemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [desktopMark, setDesktopMark] = useState<{ y: number; height: number } | null>(null);
  const desktopActiveHref = isRouteActive(pathname, "/settings")
    ? null
    : PRIMARY_NAV_ITEMS.find((item) => isRouteActive(pathname, item.href))?.href ?? "/";

  const measureDesktopMark = useCallback(() => {
    const nav = desktopNavRef.current;
    const item = desktopActiveHref
      ? desktopItemRefs.current[desktopActiveHref]
      : null;
    if (!nav || !item) {
      setDesktopMark(null);
      return;
    }
    const navRect = nav.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    setDesktopMark({ y: itemRect.top - navRect.top, height: itemRect.height });
  }, [desktopActiveHref]);

  useLayoutEffect(() => {
    measureDesktopMark();
    const raf = requestAnimationFrame(measureDesktopMark);
    window.addEventListener("resize", measureDesktopMark);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measureDesktopMark);
    };
  }, [measureDesktopMark, pathname]);

  const headerTitle = documentTitle(pathname);

  return (
    <div className="min-h-dvh bg-page text-ink">
      <ThemeSync />
      <RegisterPWA />

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:border focus:border-hairline focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ink"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar Rail (>=1024px) */}
      <aside
        aria-label="Primary navigation"
        className="oremus-rail hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[17rem] lg:flex-col lg:border-r lg:border-hairline"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 160 160"
          className="rail-seal-watermark"
          fill="none"
        >
          <circle cx="80" cy="80" r="66" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="80" cy="80" r="50" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 6" />
          <path d="M80 36v88M52 64h56" stroke="currentColor" strokeWidth="2" />
          <circle cx="80" cy="64" r="4" fill="currentColor" />
        </svg>
        <div className="relative px-6 pb-5 pt-7">
          <Link href="/" className="inline-block rounded-sm focus-visible:outline-offset-4">
            <OremusWordmark size="md" showWhisper />
          </Link>
          <div className="gilt-hairline mt-5" aria-hidden="true" />
        </div>

        <div ref={desktopNavRef} className="relative flex flex-1 flex-col px-4 py-2">
          {desktopMark ? (
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ y: desktopMark.y, height: desktopMark.height, opacity: 1 }}
              transition={SPRING_NAV}
              className="pointer-events-none absolute left-0 top-0 w-[3px] rounded-r-full bg-liturgical shadow-[0_0_16px_var(--liturgical-active)]"
            />
          ) : null}
          <nav className="space-y-1.5" aria-label="Sections">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  ref={(node) => {
                    desktopItemRefs.current[item.href] = node;
                  }}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex min-h-[52px] items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm",
                    active
                      ? "border-hairline bg-page/80 font-medium text-ink shadow-[0_10px_28px_-24px_rgba(50,35,15,0.6)]"
                      : "border-transparent text-muted hover:bg-elevated/50 hover:text-ink",
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0 transition-colors",
                        active ? "text-liturgical" : "text-muted group-hover:text-ink",
                      )}
                      strokeWidth={1.6}
                    />
                    <span>{item.label}</span>
                  </span>
                  <span className="tabular text-[10px] tracking-[0.12em] text-faint">
                    {item.index}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-8 px-2">
            <div className="section-rule text-[10px] uppercase tracking-[0.18em]">
              <span className="px-1">Library</span>
            </div>
            <div className="mt-3 space-y-1 text-sm">
              {([
                ["/rites", "Blessings & Rites"],
                ["/missal", "Missal Companion"],
                ["/calendar", "Calendar"],
                ["/progress", "Progress & Prayer Log"],
              ] as const).map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "flex min-h-[40px] items-center rounded-lg px-3 text-[13px] transition-colors",
                    isRouteActive(pathname, href)
                      ? "bg-page/80 font-medium text-ink"
                      : "text-muted hover:bg-elevated/40 hover:text-ink",
                  )}
                >
                  {label}
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-auto px-3 pb-4 pt-8">
            <div className="gilt-hairline mb-3" aria-hidden="true" />
            <p lang="la" className="font-serif text-[12.5px] italic leading-relaxed text-muted">
              In silentio et spe erit fortitudo vestra.
            </p>
            <p className="mt-1.5 text-[9.5px] uppercase tracking-[0.18em] text-faint">
              Isaias 30:15 · Vulgata
            </p>
          </div>
        </div>

        <div className="space-y-3 border-t border-hairline px-4 py-4">
          <Link
            ref={(node) => {
              desktopItemRefs.current["/settings"] = node;
            }}
            href="/settings"
            aria-current={isRouteActive(pathname, "/settings") ? "page" : undefined}
            className={cn(
              "flex min-h-[48px] items-center justify-between rounded-xl border px-3.5 py-2 text-sm",
              isRouteActive(pathname, "/settings")
                ? "border-hairline bg-page/80 font-medium text-ink"
                : "border-transparent text-muted hover:bg-elevated/50 hover:text-ink",
            )}
          >
            <span className="flex items-center gap-3">
              <Settings className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
              <span>Settings</span>
            </span>
            <span className="text-[11px] text-faint">{activeThemeLabel}</span>
          </Link>

          <div className="flex items-center justify-between px-2 text-[11px] leading-relaxed text-muted">
            <p>
              {activeLanguageLabel} · Traditional texts
            </p>
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rounded-full bg-liturgical shadow-[0_0_0_3px_var(--liturgical-soft)]"
            />
          </div>
        </div>
      </aside>

      {/* Mobile Top Header (<1024px) */}
      <header
        className={cn(
          "oremus-mobile-header fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-2 border-b border-hairline/80 px-3.5 pt-[env(safe-area-inset-top)] transition-[background-color,box-shadow,min-height] duration-300 motion-reduce:transition-none lg:hidden",
          condensed
            ? "min-h-[calc(3.5rem_+_env(safe-area-inset-top))] shadow-[0_10px_30px_-26px_rgba(40,28,12,0.55)]"
            : "min-h-[calc(4rem_+_env(safe-area-inset-top))]",
        )}
      >
        <Link href="/" className="inline-flex min-h-[44px] items-center rounded-lg">
          <OremusWordmark size="sm" showWhisper={false} />
        </Link>
        <span className="flex min-w-0 flex-1 flex-col items-center justify-center px-1">
          <span className="oremus-header-title flex max-w-full flex-col items-center">
            <span className="truncate font-serif text-[15px] font-medium leading-tight text-ink">
              {headerTitle}
            </span>
            <span
              aria-hidden="true"
              className="mt-1 h-[1.5px] w-5 rounded-full bg-liturgical/80"
            />
          </span>
        </span>
        <div className="flex shrink-0 items-center gap-0.5">
          <AaButton />
          <button
            type="button"
            aria-label="Search"
            aria-haspopup="dialog"
            onPointerDown={() => window.dispatchEvent(new Event("oremus:warm-search"))}
            onClick={() => window.dispatchEvent(new Event("oremus:search"))}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-transparent text-muted hover:bg-elevated/60 hover:text-ink"
          >
            <Search className="h-[19px] w-[19px]" strokeWidth={1.5} />
          </button>
          <Link
            href={
              isRouteActive(pathname, "/settings")
                ? typeof window !== "undefined"
                  ? sessionStorage.getItem("oremus_prev_route") || "/"
                  : "/"
                : "/settings"
            }
            onClick={() => {
              if (!isRouteActive(pathname, "/settings")) {
                sessionStorage.setItem("oremus_prev_route", pathname);
              }
            }}
            aria-label={isRouteActive(pathname, "/settings") ? "Close settings" : "Open settings"}
            className={cn(
              "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border transition-colors",
              isRouteActive(pathname, "/settings")
                ? "border-hairline bg-card text-ink"
                : "border-transparent text-muted hover:bg-elevated/60 hover:text-ink",
            )}
          >
            <Settings className="h-[19px] w-[19px]" strokeWidth={1.5} />
          </Link>
        </div>
      </header>

      {/* Main Editorial Workspace */}
      <div className="relative z-10 lg:pl-[17rem]">
        <main id="main-content" tabIndex={-1} className="focus:outline-none">
          <div
            key={pathname}
            ref={stage}
            className="route-stage mx-auto w-full max-w-5xl px-4 pb-6 pt-3 sm:px-7 lg:px-10 lg:py-10"
          >
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Floating Bottom Navigation (<1024px) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.7rem,env(safe-area-inset-bottom))] lg:hidden"
      >
        <ul
          ref={bottomNavRef}
          className="oremus-bottom-dock pointer-events-auto relative grid w-full max-w-md grid-cols-5 rounded-[30px] p-1.5"
        >
          {bottomDash !== null ? (
            <motion.span
              aria-hidden="true"
              initial={false}
              animate={{ x: bottomDash - 13, opacity: 1 }}
              transition={SPRING_NAV}
              className="oremus-dash pointer-events-none absolute left-0 top-[5px] h-[2.5px] w-6 rounded-full"
            />
          ) : null}
          {PRIMARY_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              isRouteActive(pathname, item.href) ||
              (item.href === "/more" && isRouteActive(pathname, "/settings"));
            return (
              <li
                key={item.href}
                ref={(node) => {
                  bottomItemRefs.current[item.href] = node;
                }}
                className="relative"
              >
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-[50px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-[19px] px-1 pt-1.5 text-[10.5px] tracking-[0.01em] transition-colors",
                    active ? "font-semibold text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-10 items-center justify-center rounded-full transition-all duration-300",
                      active ? "bg-liturgical-soft text-liturgical" : "text-inherit",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-[19px] w-[19px] transition-transform duration-300",
                        active ? "-translate-y-[1px]" : "",
                      )}
                      strokeWidth={active ? 1.9 : 1.55}
                    />
                  </span>
                  <span className="truncate leading-none">{item.shortLabel}</span>
                  {iosHaptics ? (
                    <input
                      type="checkbox"
                      aria-label={item.shortLabel}
                      {...({ switch: "" } as Record<string, string>)}
                      onChange={() => router.push(item.href)}
                      style={{
                        position: "absolute",
                        inset: 0,
                        width: "100%",
                        height: "100%",
                        opacity: 0.001,
                        margin: 0,
                        cursor: "pointer",
                      }}
                    />
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <AudioDock />
      <RouteAudioGuard />
      <BackToTop />
    </div>
  );
}

function documentTitle(pathname: string): string {
  if (pathname.startsWith("/bible/")) {
    const parts = pathname.split("/");
    return `${parts[3] ?? ""} ${parts[4] ?? ""}`.trim();
  }
  if (pathname.startsWith("/bible")) return "Sacred Scripture";
  if (pathname.startsWith("/office")) return "Divine Office";
  if (pathname.startsWith("/missal")) return "Missal";
  if (pathname.startsWith("/rites")) return "Rituale";
  if (pathname.startsWith("/prayers")) return "Treasury";
  if (pathname.startsWith("/rosary")) return "Rosary";
  if (pathname.startsWith("/settings/audio")) return "Offline Audio";
  if (pathname.startsWith("/settings")) return "Settings";
  if (pathname.startsWith("/calendar")) return "Calendar";
  if (pathname.startsWith("/progress")) return "Progress";
  if (pathname.startsWith("/more")) return "Library";
  return "Today";
}
