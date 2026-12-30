import type { ThemeMode } from "@/types";

export interface ThemeIconSet {
  faviconSvg: string;
  faviconIco: string;
  favicon16: string;
  favicon32: string;
  icon192: string;
  icon512: string;
  appleTouchIcon: string;
}

export const LIGHT_ICON_SET: ThemeIconSet = {
  faviconSvg: "/favicon.svg",
  faviconIco: "/favicon.ico",
  favicon16: "/icons/favicon-16x16.png",
  favicon32: "/icons/favicon-32x32.png",
  icon192: "/icons/icon-192x192.png",
  icon512: "/icons/icon-512x512.png",
  appleTouchIcon: "/icons/apple-touch-icon.png",
};

export const DARK_ICON_SET: ThemeIconSet = {
  faviconSvg: "/icons/favicon-dark.svg",
  faviconIco: "/icons/favicon-dark.ico",
  favicon16: "/icons/favicon-dark-16x16.png",
  favicon32: "/icons/favicon-dark-32x32.png",
  icon192: "/icons/icon-dark-192x192.png",
  icon512: "/icons/icon-dark-512x512.png",
  appleTouchIcon: "/icons/apple-touch-icon-dark.png",
};

export function resolveThemeIconSet(theme: ThemeMode): ThemeIconSet {
  return theme === "nocturne" ? DARK_ICON_SET : LIGHT_ICON_SET;
}

export function resolveIconHref(
  currentHref: string,
  type: string | null,
  set: ThemeIconSet,
): string | null {
  const href = (currentHref.split("?")[0] ?? "").toLowerCase();
  if (href.endsWith(".ico")) return set.faviconIco;
  if (type === "image/svg+xml" || href.endsWith(".svg")) return set.faviconSvg;
  if (href.includes("16x16")) return set.favicon16;
  if (href.includes("32x32")) return set.favicon32;
  if (href.includes("192x192")) return set.icon192;
  if (href.includes("512x512")) return set.icon512;
  return null;
}

/**
 * Rewrite icon links to the resolved in-app theme. This runs alongside
 * `<link media="(prefers-color-scheme: …)">` hints so a manual theme override
 * (or the System preference) always matches the tab and iOS shortcut artwork.
 */
export function syncThemeIconLinks(doc: Document, theme: ThemeMode): void {
  const set = resolveThemeIconSet(theme);
  const links = doc.querySelectorAll<HTMLLinkElement>(
    'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]',
  );
  links.forEach((link) => {
    const rel = (link.getAttribute("rel") ?? "").toLowerCase();
    if (rel.includes("apple-touch-icon")) {
      link.setAttribute("href", set.appleTouchIcon);
      return;
    }
    const nextHref = resolveIconHref(
      link.getAttribute("href") ?? "",
      link.getAttribute("type"),
      set,
    );
    if (nextHref) link.setAttribute("href", nextHref);
  });
}
