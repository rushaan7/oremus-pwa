"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { APP_CONFIG } from "@/config/app";
import {
  resolveStoredTheme,
  resolveThemePreference,
  systemPrefersDark,
} from "@/lib/theme/system";
import { clampFontSize } from "@/lib/theme/tokens";
import type {
  AppSettingsPreferences,
  FontFamilyPreset,
  LanguageMode,
  LineHeightPreset,
  ThemeMode,
  ThemePreference,
} from "@/types";

export type BooleanSettingKey = "showLatinAccents"|"showRubrics"|"showChantMarkers"|"showVerseNumbers"|"showDualPsalmNumbers"|"keepScreenAwake"|"hapticsEnabled"|"audioChimeEnabled"|"readingFocusMode"|"highContrast";

export interface SettingsStoreState extends AppSettingsPreferences {
  hasHydrated: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  setThemePreference: (preference: ThemePreference) => void;
  syncSystemTheme: (prefersDark?: boolean) => void;
  setLanguageMode: (languageMode: LanguageMode) => void;
  setFontSize: (fontSize: number) => void;
  setLineHeight: (lineHeight: LineHeightPreset) => void;
  setFontFamily: (fontFamily: FontFamilyPreset) => void;
  setPrimaryBibleVersion: (code: string) => void;
  setMotionPreference: (m: "full" | "subtle" | "off") => void;
  setTtsSpeed: (speed: 0.85 | 1 | 1.25) => void;
  setTtsParallelLanguage: (language: "en" | "la") => void;
  setTtsVoiceId: (voiceId: string) => void;
  setBooleanPreference: (key: BooleanSettingKey, value: boolean) => void;
  toggleBooleanPreference: (key: BooleanSettingKey) => void;
  resetPreferences: () => void;
}

export const DEFAULT_SETTINGS: AppSettingsPreferences = {
  theme: APP_CONFIG.defaults.theme,
  themePreference: APP_CONFIG.defaults.themePreference,
  languageMode: APP_CONFIG.defaults.languageMode,
  fontSize: APP_CONFIG.defaults.fontSize,
  lineHeight: APP_CONFIG.defaults.lineHeight,
  fontFamily: APP_CONFIG.defaults.fontFamily,
  showLatinAccents: true,
  showRubrics: true,
  showChantMarkers: true,
  showVerseNumbers: true,
  showDualPsalmNumbers: true,
  keepScreenAwake: true,
  hapticsEnabled: true,
  motionPreference: "full", ttsVoiceId: "", ttsSpeed: 1, ttsParallelLanguage: "en",
  audioChimeEnabled: true,
  readingFocusMode: false,
  highContrast: false,
  primaryBibleVersion: "DRC",
};

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

const safeLocalStorage = createJSONStorage(() =>
  typeof window !== "undefined" ? window.localStorage : noopStorage,
);

export const useSettingsStore = create<SettingsStoreState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      hasHydrated: false,
      setHasHydrated: (hydrated) => set({ hasHydrated: hydrated }),
      setTheme: (theme) => set({ theme, themePreference: theme }),
      setThemePreference: (themePreference) =>
        set({
          themePreference,
          theme: resolveThemePreference(themePreference, systemPrefersDark()),
        }),
      syncSystemTheme: (prefersDark) =>
        set((state) => {
          if (state.themePreference !== "system") return {};
          const nextTheme = resolveThemePreference(
            "system",
            prefersDark ?? systemPrefersDark(),
          );
          return state.theme === nextTheme ? {} : { theme: nextTheme };
        }),
      setLanguageMode: (languageMode) => set({ languageMode }),
      setFontSize: (fontSize) => set({ fontSize: clampFontSize(fontSize) }),
      setLineHeight: (lineHeight) => set({ lineHeight }),
      setFontFamily: (fontFamily) => set({ fontFamily }),
      setPrimaryBibleVersion: (primaryBibleVersion) => set({ primaryBibleVersion }),
      setMotionPreference: (motionPreference) => set({ motionPreference }),
      setTtsSpeed: (ttsSpeed) => set({ ttsSpeed }),
      setTtsParallelLanguage: (ttsParallelLanguage) => set({ ttsParallelLanguage }),
      setTtsVoiceId: (ttsVoiceId) => set({ ttsVoiceId }),
      setBooleanPreference: (key, value) => set({ [key]: value }),
      toggleBooleanPreference: (key) =>
        set((state) => ({ [key]: !state[key] })),
      resetPreferences: () => {
        const themePreference: ThemePreference = "system";
        set({
          ...DEFAULT_SETTINGS,
          themePreference,
          theme: resolveThemePreference(themePreference, systemPrefersDark()),
        });
      },
    }),
    {
      name: APP_CONFIG.settingsStorageKey,
      storage: safeLocalStorage,
      partialize: (state): AppSettingsPreferences => ({
        theme: state.theme,
        themePreference: state.themePreference,
        languageMode: state.languageMode,
        fontSize: state.fontSize,
        lineHeight: state.lineHeight,
        fontFamily: state.fontFamily,
        showLatinAccents: state.showLatinAccents,
        showRubrics: state.showRubrics,
        showChantMarkers: state.showChantMarkers,
        showVerseNumbers: state.showVerseNumbers,
        showDualPsalmNumbers: state.showDualPsalmNumbers,
        keepScreenAwake: state.keepScreenAwake,
        hapticsEnabled: state.hapticsEnabled,
        motionPreference: state.motionPreference,
        ttsVoiceId: state.ttsVoiceId,
        ttsSpeed: state.ttsSpeed,
        ttsParallelLanguage: state.ttsParallelLanguage,
        audioChimeEnabled: state.audioChimeEnabled,
        readingFocusMode: state.readingFocusMode,
        highContrast: state.highContrast,
        primaryBibleVersion: state.primaryBibleVersion,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Record<string, unknown>;
        const ok = <T,>(v: unknown, allowed: readonly T[], d: T): T => allowed.includes(v as T) ? (v as T) : d;
        const resolvedTheme = resolveStoredTheme(
          { theme: p.theme, themePreference: p.themePreference },
          systemPrefersDark(),
        );
        return { ...current, ...(p as object),
          theme: resolvedTheme.theme,
          themePreference: resolvedTheme.themePreference,
          languageMode: ok(p.languageMode, ["en","la","parallel"] as const, current.languageMode),
          motionPreference: ok(p.motionPreference, ["full","subtle","off"] as const, current.motionPreference),
          ttsSpeed: ok(p.ttsSpeed, [0.85,1,1.25] as const, current.ttsSpeed ?? 1),
          ttsParallelLanguage: ok(p.ttsParallelLanguage, ["en","la"] as const, current.ttsParallelLanguage ?? "en"),
          ttsVoiceId: typeof p.ttsVoiceId === "string" ? p.ttsVoiceId : current.ttsVoiceId,
        };
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
