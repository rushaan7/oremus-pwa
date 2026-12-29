import { packIdForLanguage, type TtsLanguage } from "@/lib/tts/controller";
import { useSettingsStore } from "@/lib/store/settings";
import type { LanguageMode } from "@/types";

/**
 * Resolve the spoken/displayed language from the reader preference and the
 * parallel-audio side, matching Rosary's existing rule.
 */
export function resolveAudioLanguage(
  languageMode: LanguageMode,
  ttsParallelLanguage: TtsLanguage | undefined,
): TtsLanguage {
  return languageMode === "parallel"
    ? ttsParallelLanguage === "la"
      ? "la"
      : "en"
    : languageMode;
}

/**
 * Apply an audio-dock EN/LA switch everywhere, mirroring Rosary:
 * - English/Latin display mode switches to the chosen audio language;
 * - Parallel stays Parallel and only the spoken side changes.
 * Returns the resulting language settings for tests and callers.
 */
export function applyAudioLanguage(next: TtsLanguage): {
  languageMode: LanguageMode;
  ttsParallelLanguage: TtsLanguage;
} {
  const state = useSettingsStore.getState();
  state.setTtsParallelLanguage(next);
  state.setTtsVoiceId(packIdForLanguage(next));
  if (state.languageMode !== "parallel") {
    state.setLanguageMode(next);
  }
  const updated = useSettingsStore.getState();
  return {
    languageMode: updated.languageMode,
    ttsParallelLanguage: updated.ttsParallelLanguage === "la" ? "la" : "en",
  };
}
