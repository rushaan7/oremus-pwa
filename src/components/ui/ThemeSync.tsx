"use client";

import { useEffect } from "react";
import { APP_CONFIG } from "@/config/app";
import { useSettingsStore } from "@/lib/store/settings";
import { getLineHeightValue } from "@/lib/theme/tokens";
import { getLiturgicalDay } from "@/lib/liturgy/calendar";

/**
 * Synchronizes Zustand settings state to `<html>` data attributes, CSS custom
 * properties, and `<meta name="theme-color">` immediately on every change.
 */
export function ThemeSync() {
  const theme = useSettingsStore((s) => s.theme);
  const fontSize = useSettingsStore((s) => s.fontSize);
  const lineHeight = useSettingsStore((s) => s.lineHeight);
  const fontFamily = useSettingsStore((s) => s.fontFamily);
  const highContrast = useSettingsStore((s) => s.highContrast);
  const motionPreference = useSettingsStore((s) => s.motionPreference);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.motion = motionPreference;
    const palette = APP_CONFIG.themes[theme];

    root.dataset.theme = theme;
    root.dataset.font = fontFamily;
    root.dataset.contrast = highContrast ? "high" : "normal";
    root.style.colorScheme = palette.colorScheme;
    root.style.setProperty("--oremus-font-size", `${fontSize}px`);
    root.style.setProperty(
      "--oremus-line-height",
      String(getLineHeightValue(lineHeight)),
    );

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", palette.background);
    }
  }, [theme, fontSize, lineHeight, fontFamily, highContrast, motionPreference]);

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
