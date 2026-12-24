"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSettingsStore } from "@/lib/store/settings";
import type { PackStatus } from "@/lib/tts/packs";
import {
  downloadTtsPack,
  getCachedPackStatus,
  packIdForLanguage,
  removeTtsPack,
  setTtsPlaybackRate,
  TTS_MANIFEST,
  TTS_PACKS,
  type TtsLanguage,
  type TtsRate,
} from "@/lib/tts/controller";

const RATES: TtsRate[] = [0.85, 1, 1.25];
const LANGUAGES: TtsLanguage[] = ["en", "la"];

function formatMiB(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(2)} MiB`;
}

function friendlyDownloadError(error: unknown): string {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return "You’re offline. Connect to the internet to download this audio pack.";
  }
  const message = error instanceof Error ? error.message : String(error);
  if (/hash mismatch/i.test(message)) {
    return "Download failed verification. Nothing unverified was installed; try again.";
  }
  if (/failed to fetch|network/i.test(message)) {
    return "Download failed. Check your connection and try again; verified clips already downloaded will be kept.";
  }
  return `Download failed: ${message}`;
}

export default function VoicePanel() {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const setLanguageMode = useSettingsStore((s) => s.setLanguageMode);
  const ttsParallelLanguage = useSettingsStore((s) => s.ttsParallelLanguage ?? "en");
  const setTtsParallelLanguage = useSettingsStore((s) => s.setTtsParallelLanguage);
  const setTtsVoiceId = useSettingsStore((s) => s.setTtsVoiceId);
  const ttsSpeed = useSettingsStore((s) => s.ttsSpeed ?? 1);
  const setTtsSpeed = useSettingsStore((s) => s.setTtsSpeed);

  const audioLanguage: TtsLanguage =
    languageMode === "parallel" ? ttsParallelLanguage : languageMode;

  const [statuses, setStatuses] = useState<Partial<Record<TtsLanguage, PackStatus>>>({});
  const [busy, setBusy] = useState<TtsLanguage | null>(null);
  const [progress, setProgress] = useState<{ language: TtsLanguage; done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(() =>
    typeof window === "undefined"
      ? null
      : sessionStorage.getItem("oremus:tts-download-error"),
  );
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async (force = false) => {
    const entries = await Promise.all(
      LANGUAGES.map(async (language) => [
        language,
        await getCachedPackStatus(language, force),
      ] as const),
    );
    setStatuses(Object.fromEntries(entries));
  }, []);

  useEffect(() => {
    sessionStorage.removeItem("oremus:tts-download-error");
    let active = true;
    void Promise.all(
      LANGUAGES.map(async (language) => [
        language,
        await getCachedPackStatus(language),
      ] as const),
    ).then((entries) => {
      if (active) setStatuses(Object.fromEntries(entries));
    });
    const onPackStatus = (event: Event) => {
      const detail = (event as CustomEvent<{ language: TtsLanguage; status: PackStatus }>).detail;
      if (detail?.language && detail?.status) {
        setStatuses((prev) => ({ ...prev, [detail.language]: detail.status }));
      }
    };
    const onDownloadError = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail) setError(detail);
    };
    window.addEventListener("oremus:tts-pack-status", onPackStatus);
    window.addEventListener("oremus:tts-download-error", onDownloadError);
    return () => {
      active = false;
      window.removeEventListener("oremus:tts-pack-status", onPackStatus);
      window.removeEventListener("oremus:tts-download-error", onDownloadError);
    };
  }, []);

  const orderedLanguages = useMemo<TtsLanguage[]>(
    () => [audioLanguage, audioLanguage === "en" ? "la" : "en"],
    [audioLanguage],
  );

  const totalInstalledBytes = useMemo(
    () => LANGUAGES.reduce((sum, language) => sum + (statuses[language]?.bytes ?? 0), 0),
    [statuses],
  );

  const selectLanguage = (language: TtsLanguage) => {
    setTtsParallelLanguage(language);
    setTtsVoiceId(packIdForLanguage(language));
    if (languageMode !== "parallel") setLanguageMode(language);
    setError(null);
    setMessage(`${TTS_PACKS[language].label} audio selected (${TTS_PACKS[language].voice}).`);
  };

  const selectRate = (rate: TtsRate) => {
    setTtsSpeed(rate);
    setTtsPlaybackRate(rate);
  };

  const download = async (language: TtsLanguage) => {
    setError(null);
    setMessage(null);
    if (!navigator.onLine) {
      setError("You’re offline. Connect to the internet to download this audio pack.");
      return;
    }
    setBusy(language);
    setProgress({ language, done: 0, total: statuses[language]?.total ?? 46 });
    try {
      const status = await downloadTtsPack(language, (done, total) =>
        setProgress({ language, done, total }),
      );
      setStatuses((prev) => ({ ...prev, [language]: status }));
      setMessage(
        `${TTS_PACKS[language].label} audio installed and verified (${status.verified}/${status.total} clips, ${formatMiB(status.bytes)}).`,
      );
    } catch (downloadError) {
      setError(friendlyDownloadError(downloadError));
      await refresh(true);
    } finally {
      setBusy(null);
      setProgress(null);
    }
  };

  const remove = async (language: TtsLanguage) => {
    setError(null);
    setMessage(null);
    setBusy(language);
    try {
      const status = await removeTtsPack(language);
      setStatuses((prev) => ({ ...prev, [language]: status }));
      setMessage(`${TTS_PACKS[language].label} audio removed from this device.`);
    } catch (removeError) {
      setError(
        removeError instanceof Error
          ? `Could not remove audio pack: ${removeError.message}`
          : "Could not remove audio pack.",
      );
    } finally {
      setBusy(null);
    }
  };

  if (TTS_MANIFEST.status !== "approved") {
    return (
      <div className="space-y-2 border-t border-hairline pt-4">
        <p className="text-sm text-muted">Audio</p>
        <p className="text-sm">Voice packs pending review</p>
      </div>
    );
  }

  return (
    <div
      className="space-y-3 border-t border-hairline pt-4"
      data-testid="voice-panel"
    >
      <div>
        <p className="text-sm text-muted">Audio</p>
        <p className="mt-0.5 text-xs text-muted">
          Download a voice pack once for offline playback.
          {totalInstalledBytes > 0
            ? ` Installed: ${formatMiB(totalInstalledBytes)}.`
            : ""}
        </p>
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
        {languageMode === "parallel" ? (
          <p className="mt-1 text-[11px] text-muted">
            Parallel reading stays bilingual; this chooses the spoken language.
          </p>
        ) : null}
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

      <div className="space-y-2.5">
        {orderedLanguages.map((language) => {
          const status = statuses[language];
          const pack = TTS_PACKS[language];
          const isBusy = busy === language;
          const isDownloading = isBusy && progress?.language === language;
          const percent =
            isDownloading && progress.total > 0
              ? Math.round((progress.done / progress.total) * 100)
              : status && status.total > 0
                ? Math.round((status.verified / status.total) * 100)
                : 0;

          return (
            <section
              key={language}
              data-testid={`voice-pack-${language}`}
              className="rounded-md border border-hairline p-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">
                    {pack.label} · {pack.voice}
                  </p>
                  <p className="text-xs leading-snug text-muted" role="status">
                    {!status
                      ? "Checking installed audio…"
                      : status.state === "installed"
                        ? `Installed and verified · ${status.verified}/${status.total} clips · ${formatMiB(status.bytes)}`
                        : status.state === "partial"
                          ? `Partially downloaded · ${status.verified}/${status.total} verified clips · ${formatMiB(status.bytes)} of ${formatMiB(status.totalBytes)}`
                          : `Not downloaded · ${formatMiB(status.totalBytes)}`}
                  </p>
                </div>
                {status?.state === "installed" ? (
                  <button
                    type="button"
                    data-testid={`remove-pack-${language}`}
                    disabled={isBusy}
                    onClick={() => void remove(language)}
                    className="min-h-[44px] min-w-[104px] shrink-0 rounded-md border border-hairline px-4 text-sm text-muted disabled:opacity-45"
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid={`download-pack-${language}`}
                    disabled={!status || isBusy}
                    onClick={() => void download(language)}
                    className="min-h-[44px] min-w-[104px] shrink-0 rounded-md border border-liturgical px-4 text-sm font-medium text-ink disabled:opacity-45"
                  >
                    {isDownloading
                      ? "Downloading…"
                      : status?.state === "partial"
                        ? "Resume"
                        : "Download"}
                  </button>
                )}
              </div>

              {isDownloading ? (
                <div className="mt-3">
                  <progress
                    aria-label={`${pack.label} audio download progress`}
                    value={progress.done}
                    max={progress.total}
                    className="w-full"
                  />
                  <p className="mt-1 text-xs text-muted" role="status">
                    Downloading and verifying {progress.done}/{progress.total} clips ({percent}%)
                  </p>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>

      {error ? (
        <p role="alert" className="rounded-md border border-rubric/50 p-3 text-sm text-rubric">
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="text-sm text-muted">
          {message}
        </p>
      ) : null}
    </div>
  );
}
