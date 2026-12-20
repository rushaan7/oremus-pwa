import { APP_CONFIG } from "@/config/app";
import type {
  FontFamilyPreset,
  LineHeightPreset,
  LiturgicalColor,
  ThemeMode,
} from "@/types";

export const THEME_OPTIONS = Object.values(APP_CONFIG.themes);

export const LITURGICAL_COLOR_OPTIONS = Object.values(
  APP_CONFIG.liturgicalColors,
);

export function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === "parchment" || value === "vellum" || value === "nocturne";
}

export function isValidLineHeightPreset(
  value: unknown,
): value is LineHeightPreset {
  return value === "compact" || value === "book" || value === "airy";
}

export function isValidFontFamilyPreset(
  value: unknown,
): value is FontFamilyPreset {
  return value === "serif" || value === "sans" || value === "accessible";
}

export function isValidLiturgicalColor(
  value: unknown,
): value is LiturgicalColor {
  return (
    value === "green" ||
    value === "violet" ||
    value === "white" ||
    value === "red" ||
    value === "rose" ||
    value === "black"
  );
}

export function clampFontSize(size: number): number {
  const { fontSizeMin, fontSizeMax } = APP_CONFIG.typography;
  if (!Number.isFinite(size)) return APP_CONFIG.defaults.fontSize;
  return Math.min(fontSizeMax, Math.max(fontSizeMin, Math.round(size)));
}

export function getLineHeightValue(preset: LineHeightPreset): number {
  return APP_CONFIG.typography.lineHeights[preset].value;
}
