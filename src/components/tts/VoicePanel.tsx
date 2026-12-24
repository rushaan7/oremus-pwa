"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSettingsStore } from "@/lib/store/settings";
import type { PackStatus } from "@/lib/tts/packs";
import {
  getCachedPackStatus,
  packIdForLanguage,
  setTtsPlaybackRate,
  TTS_PACKS,
  type TtsLanguage,
  type TtsRate,
} from "@/lib/tts/controller";

const RATES: TtsRate[] = [0.85, 1, 1.25];
const LANGUAGES: TtsLanguage[] = ["en", "la"];

/**
 * Slim Aa-sheet playback settings only. Pack install/remove lives on the
 * dedicated Offline Audio screen (/settings/audio).
 */
export default function VoicePanel({ onNavigate }: { onNavigate?: () => void }) {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const setLanguageMode = useSettingsStore((s) => s.setLanguageMode);
  const ttsParallelLanguage = useSettingsStore((s) => s.ttsParallelLanguage ?? "en");
  const setTtsParallelLanguage = useSettingsStore((s) => s.setTtsParallelLanguage);
  const setTtsVoiceId = useSettingsStore((s) => s.setTtsVoiceId);
  const ttsSpeed = useSettingsStore((s) => s.ttsSpeed ?? 1);
  const setTtsSpeed = useSettingsStore((s) => s.setTtsSpeed);
  const audioLanguage: TtsLanguage =
    languageMode === "parallel" ? ttsParallelLanguage : languageMode;
  const [status, setStatus] = useState<PackStatus | null>(null);

  useEffect(() => {
    let active = true;
    void getCachedPackStatus(audioLanguage).then((next) => {
      if (active) setStatus(next);
    });
    const onPackStatus = (event: Event) => {
      const detail = (event as CustomEvent<{ language: TtsLanguage; status: PackStatus }>).detail;
      if (detail?.language === audioLanguage) setStatus(detail.status);
    };
    window.addEventListener("oremus:tts-pack-status", onPackStatus);
    return () => {
      active = false;
      window.removeEventListener("oremus:tts-pack-status", onPackStatus);
    };
  }, [audioLanguage]);

  const selectLanguage = (language: TtsLanguage) => {
    setTtsParallelLanguage(language);
    setTtsVoiceId(packIdForLanguage(language));
    if (languageMode !== "parallel") setLanguageMode(language);
  };
  const selectRate = (rate: TtsRate) => {
    setTtsSpeed(rate);
    setTtsPlaybackRate(rate);
  };
  const ready = status?.state === "installed";

  return (
    <div className="space-y-3 border-t border-hairline pt-4" data-testid="voice-panel">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Audio</p>
          <p className="mt-0.5 text-xs text-muted">
            {TTS_PACKS[audioLanguage].label} · {TTS_PACKS[audioLanguage].voice}
          </p>
        </div>
        <span role="status" className="rounded-full border border-hairline px-2.5 py-1 text-[11px] text-muted">
          {!status ? "Checking…" : ready ? "Offline ready" : "Not downloaded"}
        </span>
      </div>
      <div>
        <p className="mb-1.5 text-xs text-muted">Spoken language / voice</p>
        <div className="flex gap-2">
          {LANGUAGES.map((language) => (
            <button
              key={language}
              type="button"
              aria-pressed={audioLanguage === language}
              onClick={() => selectLanguage(language)}
              className={`min-h-[44px] flex-1 rounded-md border px-2 text-sm ${
                audioLanguage === language
                  ? "border-liturgical bg-elevated font-semibold text-ink shadow-[inset_0_0_0_1px_var(--liturgical-active)]"
                  : "border-hairline bg-page/40 text-muted"
              }`}
            >
              {TTS_PACKS[language].label}
              <span className="block text-[11px] font-normal text-muted">
                {TTS_PACKS[language].voice}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-xs text-muted">Playback speed</p>
        <div className="flex gap-2">
          {RATES.map((rate) => (
            <button
              key={rate}
              type="button"
              aria-pressed={ttsSpeed === rate}
              onClick={() => selectRate(rate)}
              className={`min-h-[44px] flex-1 rounded-md border text-sm ${
                ttsSpeed === rate
                  ? "border-liturgical bg-elevated font-semibold text-ink shadow-[inset_0_0_0_1px_var(--liturgical-active)]"
                  : "border-hairline bg-page/40 text-muted"
              }`}
            >
              {rate}×
            </button>
          ))}
        </div>
      </div>
      <Link
        href="/settings/audio"
        onClick={onNavigate}
        className="flex min-h-[44px] items-center justify-between rounded-md border border-hairline px-3 text-sm font-medium text-ink"
      >
        <span>Offline Audio</span>
        <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
