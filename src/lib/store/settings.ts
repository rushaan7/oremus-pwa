"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { APP_CONFIG } from "@/config/app";
import { clampFontSize } from "@/lib/theme/tokens";
import type {
  AppSettingsPreferences,
  FontFamilyPreset,
  LanguageMode,
  LineHeightPreset,
  ThemeMode,
} from "@/types";

export type BooleanSettingKey = {
  [K in keyof AppSettingsPreferences]: AppSettingsPreferences[K] extends boolean
    ? K
    : never;
}[keyof AppSettingsPreferences];

export interface SettingsStoreState extends AppSettingsPreferences {
  hasHydrated: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  setLanguageMode: (languageMode: LanguageMode) => void;
  setFontSize: (fontSize: number) => void;
  setLineHeight: (lineHeight: LineHeightPreset) => void;
  setFontFamily: (fontFamily: FontFamilyPreset) => void;
  setPrimaryBibleVersion: (code: string) => void;
  setMotionPreference: (m: "full" | "subtle" | "off") => void;
  setBooleanPreference: (key: BooleanSettingKey, value: boolean) => void;
  toggleBooleanPreference: (key: BooleanSettingKey) => void;
  resetPreferences: () => void;
}

export const DEFAULT_SETTINGS: AppSettingsPreferences = {
  theme: APP_CONFIG.defaults.theme,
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
  motionPreference: "full",
  audioChimeEnabled: false,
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
      setTheme: (theme) => set({ theme }),
      setLanguageMode: (languageMode) => set({ languageMode }),
      setFontSize: (fontSize) => set({ fontSize: clampFontSize(fontSize) }),
      setLineHeight: (lineHeight) => set({ lineHeight }),
      setFontFamily: (fontFamily) => set({ fontFamily }),
      setPrimaryBibleVersion: (primaryBibleVersion) => set({ primaryBibleVersion }),
      setMotionPreference: (motionPreference) => set({ motionPreference }),
      setBooleanPreference: (key, value) => set({ [key]: value }),
      toggleBooleanPreference: (key) =>
        set((state) => ({ [key]: !state[key] })),
      resetPreferences: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: APP_CONFIG.settingsStorageKey,
      storage: safeLocalStorage,
      partialize: (state): AppSettingsPreferences => ({
        theme: state.theme,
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
        audioChimeEnabled: state.audioChimeEnabled,
        readingFocusMode: state.readingFocusMode,
        highContrast: state.highContrast,
        primaryBibleVersion: state.primaryBibleVersion,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
