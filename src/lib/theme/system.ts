import type { ThemeMode, ThemePreference } from "@/types";

export const SYSTEM_THEME_QUERY = "(prefers-color-scheme: dark)";
export const LIGHT_DEFAULT_THEME: ThemeMode = "parchment";
export const DARK_DEFAULT_THEME: ThemeMode = "nocturne";

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "parchment" || value === "vellum" || value === "nocturne";
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || isThemeMode(value);
}

/** Resolve the concrete palette for a preference and OS appearance. */
export function resolveThemePreference(
  preference: ThemePreference,
  prefersDark: boolean,
): ThemeMode {
  if (preference === "system") {
    return prefersDark ? DARK_DEFAULT_THEME : LIGHT_DEFAULT_THEME;
  }
  return preference;
}

export function systemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia(SYSTEM_THEME_QUERY).matches;
  } catch {
    return false;
  }
}

/**
 * Resolve persisted settings while keeping legacy saves compatible:
 * - explicit `themePreference` wins (including "system")
 * - a legacy explicit `theme` (no themePreference) is preserved as manual
 * - no saved preference at all defaults to System (OS dark -> Nocturne)
 */
export function resolveStoredTheme(
  stored: { theme?: unknown; themePreference?: unknown },
  prefersDark: boolean,
): { theme: ThemeMode; themePreference: ThemePreference } {
  if (isThemePreference(stored.themePreference)) {
    return {
      themePreference: stored.themePreference,
      theme: resolveThemePreference(stored.themePreference, prefersDark),
    };
  }
  if (isThemeMode(stored.theme)) {
    return { themePreference: stored.theme, theme: stored.theme };
  }
  return {
    themePreference: "system",
    theme: resolveThemePreference("system", prefersDark),
  };
}

export function systemThemeLabel(theme: ThemeMode): string {
  return theme === "nocturne" ? "Nocturne" : "Light";
}

/** Subscribe to OS dark/light changes; returns an unsubscribe function. */
export function subscribeToSystemDarkness(
  handler: (prefersDark: boolean) => void,
): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  let mq: MediaQueryList;
  try {
    mq = window.matchMedia(SYSTEM_THEME_QUERY);
  } catch {
    return () => {};
  }
  const listener = (event: MediaQueryListEvent) => handler(event.matches);
  if (typeof mq.addEventListener === "function") {
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }
  if (typeof mq.addListener === "function") {
    mq.addListener(listener);
    return () => mq.removeListener(listener);
  }
  return () => {};
}
