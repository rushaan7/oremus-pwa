"use client";

import { useEffect } from "react";
import { APP_CONFIG } from "@/config/app";
import { useSettingsStore } from "@/lib/store/settings";
import { getLineHeightValue } from "@/lib/theme/tokens";
import { syncThemeIconLinks } from "@/lib/theme/icons";
import {
  resolveThemePreference,
  subscribeToSystemDarkness,
  systemPrefersDark,
} from "@/lib/theme/system";
import { getLiturgicalDay } from "@/lib/liturgy/calendar";

/**
 * Synchronizes Zustand settings state to `<html>` data attributes, CSS custom
 * properties, and `<meta name="theme-color">` immediately on every change.
 */
export function ThemeSync() {
  const theme = useSettingsStore((s) => s.theme);
  const themePreference = useSettingsStore((s) => s.themePreference);
  const syncSystemTheme = useSettingsStore((s) => s.syncSystemTheme);
  const fontSize = useSettingsStore((s) => s.fontSize);
  const lineHeight = useSettingsStore((s) => s.lineHeight);
  const fontFamily = useSettingsStore((s) => s.fontFamily);
  const highContrast = useSettingsStore((s) => s.highContrast);
  const motionPreference = useSettingsStore((s) => s.motionPreference);

  // While on System, keep the resolved palette in sync with live OS changes.
  useEffect(() => {
    if (themePreference !== "system") return;
    syncSystemTheme(systemPrefersDark());
    return subscribeToSystemDarkness((prefersDark) => {
      syncSystemTheme(prefersDark);
    });
  }, [syncSystemTheme, themePreference]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.motion = motionPreference;
    const effectiveTheme =
      themePreference === "system"
        ? resolveThemePreference("system", systemPrefersDark())
        : theme;
    const palette = APP_CONFIG.themes[effectiveTheme];

    root.dataset.theme = effectiveTheme;
    root.dataset.font = fontFamily;
    root.dataset.contrast = highContrast ? "high" : "normal";
    root.style.colorScheme = palette.colorScheme;
    root.style.setProperty("--oremus-font-size", `${fontSize}px`);
    root.style.setProperty(
      "--oremus-line-height",
      String(getLineHeightValue(lineHeight)),
    );

    const metaTheme = document.querySelectorAll('meta[name="theme-color"]');
    metaTheme.forEach((m) => m.setAttribute("content", palette.background));
    syncThemeIconLinks(document, effectiveTheme);
  }, [
    fontFamily,
    fontSize,
    highContrast,
    lineHeight,
    motionPreference,
    theme,
    themePreference,
  ]);

  // Seasonal liturgical color from the offline romcal calendar
  // (e.g. Advent Violet, Ordinary Time Green, Easter White).
  useEffect(() => {
    let active = true;
    getLiturgicalDay(new Date())
      .then((day) => {
        if (active && day) {
          document.documentElement.dataset.liturgical = day.color;
        }
      })
      .catch(() => {
        /* keep default green accent offline */
      });
    return () => {
      active = false;
    };
  }, []);

  return null;
}
