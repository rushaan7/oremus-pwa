"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSettingsStore } from "@/lib/store/settings";
import { uniqueCachedClipBytes, type PackStatus } from "@/lib/tts/packs";
import { loadTtsManifest } from "@/lib/tts/manifests";
import {
  downloadPackById,
  downloadTtsPack,
  getPackStatusById,
  removePackById,
  getCachedPackStatus,
  removeTtsPack,
  setTtsPlaybackRate,
  TTS_MANIFEST,
  TTS_PACKS,
  type TtsLanguage,
  type TtsRate,
} from "@/lib/tts/controller";
import { applyAudioLanguage, resolveAudioLanguage } from "@/lib/tts/language-sync";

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

export default function OfflineAudioPanel() {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const ttsParallelLanguage = useSettingsStore((s) => s.ttsParallelLanguage ?? "en");
  const ttsSpeed = useSettingsStore((s) => s.ttsSpeed ?? 1);
  const setTtsSpeed = useSettingsStore((s) => s.setTtsSpeed);

  const audioLanguage: TtsLanguage = resolveAudioLanguage(
    languageMode,
    ttsParallelLanguage,
  );
  const audioLanguageRef = useRef(audioLanguage);
  useEffect(() => {
    audioLanguageRef.current = audioLanguage;
  }, [audioLanguage]);

  const [statuses, setStatuses] = useState<Partial<Record<TtsLanguage, PackStatus>>>({});
  const [busy, setBusy] = useState<Partial<Record<TtsLanguage, boolean>>>({});
  const busyRef = useRef<Partial<Record<TtsLanguage, boolean>>>({});
  const [progress, setProgress] = useState<
    Partial<Record<TtsLanguage, { done: number; total: number }>>
  >({});
  const [errors, setErrors] = useState<Partial<Record<TtsLanguage, string>>>(
    () => {
      if (typeof window === "undefined") return {};
      const initialError = sessionStorage.getItem("oremus:tts-download-error");
      return initialError ? { [audioLanguage]: initialError } : {};
    },
  );
  const [messages, setMessages] = useState<Partial<Record<TtsLanguage, string>>>({});
  const [showIosTip, setShowIosTip] = useState(false);
  const [storageEstimate, setStorageEstimate] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void navigator.storage
      ?.estimate?.()
      .then((estimate) => {
        if (active && typeof estimate.usage === "number") {
          setStorageEstimate(formatMiB(estimate.usage));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem("oremus:ios-audio-tip-dismissed")) return;
      const ua = navigator.userAgent;
      const isIos = /iPhone|iPad|iPod/.test(ua);
      const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        Boolean((navigator as { standalone?: boolean }).standalone);
      setShowIosTip(isIos && isSafari && !standalone);
    } catch {
      setShowIosTip(false);
    }
  }, []);

  const dismissIosTip = () => {
    setShowIosTip(false);
    try {
      localStorage.setItem("oremus:ios-audio-tip-dismissed", "1");
    } catch {
      // Dismissal persistence is best-effort.
    }
  };

  const refreshLanguage = useCallback(
    async (language: TtsLanguage, force = false) => {
      const status = await getCachedPackStatus(language, force);
      setStatuses((prev) => ({ ...prev, [language]: status }));
      return status;
    },
    [],
  );

  useEffect(() => {
    sessionStorage.removeItem("oremus:tts-download-error");
    let active = true;
    void Promise.all(
      LANGUAGES.map(async (language) => [
        language,
        await getCachedPackStatus(language),
      ] as const),
    ).then((entries) => {
      if (active) {
        setStatuses((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
      }
    });
    const onPackStatus = (event: Event) => {
      const detail = (event as CustomEvent<{ language: TtsLanguage; status: PackStatus }>).detail;
      if (detail?.language && detail?.status) {
        setStatuses((prev) => ({ ...prev, [detail.language]: detail.status }));
      }
    };
    const onDownloadError = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (detail) {
        const language = audioLanguageRef.current;
        setErrors((prev) => ({ ...prev, [language]: detail }));
      }
    };
    window.addEventListener("oremus:tts-pack-status", onPackStatus);
    window.addEventListener("oremus:tts-download-error", onDownloadError);
    return () => {
      active = false;
      window.removeEventListener("oremus:tts-pack-status", onPackStatus);
      window.removeEventListener("oremus:tts-download-error", onDownloadError);
    };
  }, []);

  const desiredOrder = useMemo<TtsLanguage[]>(
    () => [audioLanguage, audioLanguage === "en" ? "la" : "en"],
    [audioLanguage],
  );
  const [orderedLanguages, setOrderedLanguages] =
    useState<TtsLanguage[]>(desiredOrder);
  const anyBusy = LANGUAGES.some((language) => busy[language]);
  useEffect(() => {
    // Do not move/remount a pack row while either download is active. The
    // selected pack can move first again after both operations settle.
    if (!anyBusy) setOrderedLanguages(desiredOrder);
  }, [anyBusy, desiredOrder]);

  const [totalInstalledBytes, setTotalInstalledBytes] = useState(0);
  const refreshTotal = useCallback(async () => {
    const manifest = await loadTtsManifest();
    const { bytes } = await uniqueCachedClipBytes(manifest);
    setTotalInstalledBytes(bytes);
  }, []);
  useEffect(() => {
    void refreshTotal();
    const onStatus = () => void refreshTotal();
    window.addEventListener("oremus:tts-pack-status", onStatus);
    window.addEventListener("oremus:tts-total-refresh", onStatus);
    return () => {
      window.removeEventListener("oremus:tts-pack-status", onStatus);
      window.removeEventListener("oremus:tts-total-refresh", onStatus);
    };
  }, [refreshTotal]);

  const selectLanguage = (language: TtsLanguage) => {
    applyAudioLanguage(language);
    setErrors((prev) => ({ ...prev, [language]: undefined }));
    setMessages((prev) => ({
      ...prev,
      [language]: `${TTS_PACKS[language].label} audio selected (${TTS_PACKS[language].voice}).`,
    }));
  };

  const selectRate = (rate: TtsRate) => {
    setTtsSpeed(rate);
    setTtsPlaybackRate(rate);
  };

  const download = async (language: TtsLanguage) => {
    if (busyRef.current[language]) return;
    setErrors((prev) => ({ ...prev, [language]: undefined }));
    setMessages((prev) => ({ ...prev, [language]: undefined }));
    if (!navigator.onLine) {
      setErrors((prev) => ({
        ...prev,
        [language]:
          "You’re offline. Connect to the internet to download this audio pack.",
      }));
      return;
    }

    busyRef.current[language] = true;
    setBusy((prev) => ({ ...prev, [language]: true }));
    const initialDone = statuses[language]?.verified ?? 0;
    const initialTotal = statuses[language]?.total ?? 46;
    setProgress((prev) => ({
      ...prev,
      [language]: {
        done: Math.max(prev[language]?.done ?? 0, initialDone),
        total: initialTotal,
      },
    }));

    try {
      const status = await downloadTtsPack(language, (done, total) => {
        setProgress((prev) => {
          const previous = prev[language];
          return {
            ...prev,
            [language]: {
              // Resume callbacks recount already-verified clips from 1.
              // Keep this pack's bar monotonic and never let the other
              // pack's callback or a lagging status read move it backward.
              done: Math.max(previous?.done ?? initialDone, done),
              total: previous?.total ?? total,
            },
          };
        });
      });
      setStatuses((prev) => ({ ...prev, [language]: status }));
      setMessages((prev) => ({
        ...prev,
        [language]: `${TTS_PACKS[language].label} audio installed and verified (${status.verified}/${status.total} clips, ${formatMiB(status.bytes)}).`,
      }));
      // Let the 100% bar paint before the finally block clears progress.
      if (typeof requestAnimationFrame === "function") {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
      void refreshTotal();
    } catch (downloadError) {
      setErrors((prev) => ({
        ...prev,
        [language]: friendlyDownloadError(downloadError),
      }));
      // Sync only the failed pack. Refreshing both here could overwrite the
      // other pack's live state with a lagging Cache API status read.
      await refreshLanguage(language, true);
      // Let the completed bar paint before busy/progress clears on fast cache hits.
      if (typeof requestAnimationFrame === "function") {
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
      void refreshTotal();
    } finally {
      busyRef.current[language] = false;
      setBusy((prev) => ({ ...prev, [language]: false }));
      setProgress((prev) => ({ ...prev, [language]: undefined }));
    }
  };

  const remove = async (language: TtsLanguage) => {
    if (busyRef.current[language]) return;
    busyRef.current[language] = true;
    setErrors((prev) => ({ ...prev, [language]: undefined }));
    setMessages((prev) => ({ ...prev, [language]: undefined }));
    setBusy((prev) => ({ ...prev, [language]: true }));
    try {
      const status = await removeTtsPack(language);
      setStatuses((prev) => ({ ...prev, [language]: status }));
      setMessages((prev) => ({
        ...prev,
        [language]: `${TTS_PACKS[language].label} audio removed from this device.`,
      }));
      void refreshTotal();
    } catch (removeError) {
      setErrors((prev) => ({
        ...prev,
        [language]:
          removeError instanceof Error
            ? `Could not remove audio pack: ${removeError.message}`
            : "Could not remove audio pack.",
      }));
    } finally {
      busyRef.current[language] = false;
      setBusy((prev) => ({ ...prev, [language]: false }));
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
      className="space-y-6"
      data-testid="offline-audio-panel"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="codex-card rounded-[18px] p-5">
          <p className="eyebrow text-faint">Installed on this device</p>
          <p className="mt-2 font-serif text-[2.3rem] font-medium leading-none text-ink">
            {formatMiB(totalInstalledBytes)}
          </p>
          <p className="mt-1 text-xs text-muted" role="status">
            Total installed audio: {formatMiB(totalInstalledBytes)}
            {storageEstimate ? ` · Device storage used: ${storageEstimate}` : ""}
          </p>
        </div>
        <div className="codex-card rounded-[18px] p-5">
          <p className="eyebrow text-faint">How it works</p>
          <p className="mt-2 text-sm leading-relaxed text-ink">
            Download a voice pack once for offline playback. Verified clips are
            kept across interruptions and shared across packs.
          </p>
          {totalInstalledBytes > 0 ? (
            <p className="mt-2 text-xs text-muted">
              Installed: {formatMiB(totalInstalledBytes)}.
            </p>
          ) : null}
        </div>
      </div>

      {showIosTip ? (
        <p className="flex items-start gap-2 rounded-2xl border border-hairline bg-card/60 p-3.5 text-xs leading-relaxed text-muted">
          <span className="flex-1">
            Tip: adding Oremus to your Home Screen helps keep downloaded audio
            offline past Safari’s 7-day cap.
          </span>
          <button
            type="button"
            aria-label="Dismiss tip"
            onClick={dismissIosTip}
            className="min-h-[44px] shrink-0 rounded-full px-3 text-muted hover:text-ink"
          >
            Dismiss
          </button>
        </p>
      ) : null}

      <section className="codex-card space-y-5 rounded-[20px] p-5 sm:p-6">
        <div>
          <h2 className="font-serif text-xl font-medium text-ink">
            Spoken language &amp; voice
          </h2>
          <p className="mt-1 text-xs text-muted">
            Choose the voice used for playback on this device.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {LANGUAGES.map((language) => {
            const active = audioLanguage === language;
            return (
              <button
                key={language}
                type="button"
                aria-pressed={active}
                onClick={() => selectLanguage(language)}
                className={`relative flex min-h-[76px] flex-col items-start justify-between rounded-2xl border p-3.5 text-left transition-all ${
                  active
                    ? "border-liturgical bg-page shadow-[inset_0_0_0_1px_var(--liturgical-active),0_10px_24px_-20px_var(--liturgical-active)]"
                    : "border-hairline bg-page/40 hover:bg-card"
                }`}
              >
                <span className="text-sm font-medium text-ink">
                  {TTS_PACKS[language].label}
                </span>
                <span className="text-[11px] leading-snug text-muted">
                  {TTS_PACKS[language].voice}
                </span>
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute right-3 top-3 h-2 w-2 rounded-full bg-liturgical"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
        {languageMode === "parallel" ? (
          <p className="text-[11px] text-muted">
            Parallel reading stays bilingual; this chooses the spoken language.
          </p>
        ) : null}

        <div>
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.14em] text-faint">
            Playback speed
          </p>
          <div className="flex gap-2">
            {RATES.map((rate) => (
              <button
                key={rate}
                type="button"
                aria-pressed={ttsSpeed === rate}
                onClick={() => selectRate(rate)}
                className={`min-h-[44px] flex-1 rounded-full border text-sm tabular-nums transition-colors ${
                  ttsSpeed === rate
                    ? "border-liturgical bg-liturgical-soft font-semibold text-ink"
                    : "border-hairline bg-page/40 text-muted"
                }`}
              >
                {rate}×
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-3 px-1">
          <div>
            <h2 className="flex items-baseline gap-2.5 font-serif text-xl font-medium text-ink">
              <span className="font-serif text-[13px] italic text-gilt">01</span>
              <span>Rosary Core</span>
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Download a voice pack once for offline playback.
            </p>
          </div>
          <span className="text-[11px] text-faint">2 voices</span>
        </div>

      <div className="space-y-2.5">
        {orderedLanguages.map((language) => {
          const status = statuses[language];
          const pack = TTS_PACKS[language];
          const isBusy = Boolean(busy[language]);
          const packProgress = progress[language];
          const isDownloading = isBusy && Boolean(packProgress);
          const percent =
            isDownloading && packProgress && packProgress.total > 0
              ? Math.round((packProgress.done / packProgress.total) * 100)
              : status && status.total > 0
                ? Math.round((status.verified / status.total) * 100)
                : 0;
          const error = errors[language];
          const message = messages[language];

          return (
            <section
              key={language}
              data-testid={`voice-pack-${language}`}
              className="voice-pack-shell codex-card rounded-[18px] p-4 sm:p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <span className="voice-seal" aria-hidden="true">
                    {language.toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-ink">
                        {pack.label} · {pack.voice}
                      </p>
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${
                          status?.state === "installed"
                            ? "bg-liturgical shadow-[0_0_0_3px_var(--liturgical-soft)]"
                            : status?.state === "partial"
                              ? "bg-gilt"
                              : "bg-hairline"
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-xs leading-snug text-muted" role="status">
                      {isDownloading && packProgress
                        ? `Downloading and verifying · ${packProgress.done}/${packProgress.total} clips`
                        : !status
                          ? "Checking installed audio…"
                          : status.state === "installed"
                            ? `Installed and verified · ${status.verified}/${status.total} clips · ${formatMiB(status.bytes)}`
                            : status.state === "partial"
                              ? `Shared core clips installed · ${status.verified}/${status.total} verified clips · ${formatMiB(status.bytes)} of ${formatMiB(status.totalBytes)}`
                              : `Not downloaded · ${status.total} clips · ${formatMiB(status.totalBytes)}`}
                    </p>
                  </div>
                </div>
                {status?.state === "installed" ? (
                  <button
                    type="button"
                    data-testid={`remove-pack-${language}`}
                    disabled={isBusy}
                    onClick={() => void remove(language)}
                    className="min-h-[44px] min-w-[104px] shrink-0 rounded-full border border-hairline bg-page/60 px-4 text-sm text-muted hover:text-ink disabled:opacity-45"
                  >
                    {isBusy ? "Removing…" : "Remove"}
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid={`download-pack-${language}`}
                    disabled={!status || isBusy}
                    onClick={() => void download(language)}
                    className="min-h-[44px] min-w-[104px] shrink-0 rounded-full border border-liturgical bg-liturgical-soft px-4 text-sm font-medium text-ink hover:bg-elevated disabled:opacity-45"
                  >
                    {isDownloading
                      ? "Downloading…"
                      : status?.state === "partial"
                        ? "Resume"
                        : "Download"}
                  </button>
                )}
              </div>

              {isDownloading && packProgress ? (
                <div className="mt-3">
                  <progress
                    data-testid={`download-progress-${language}`}
                    aria-label={`${pack.label} audio download progress`}
                    value={packProgress.done}
                    max={packProgress.total}
                    className="voice-progress mt-3"
                  />
                  <p className="mt-1 text-xs text-muted" role="status">
                    Downloading and verifying {packProgress.done}/{packProgress.total} clips ({percent}%)
                  </p>
                </div>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="mt-3 rounded-md border border-rubric/50 p-3 text-sm text-rubric"
                >
                  {error}
                </p>
              ) : null}
              {message ? (
                <p role="status" className="mt-3 text-sm text-muted">
                  {message}
                </p>
              ) : null}
            </section>
          );
        })}
      </div>

      <PackGroup
        index="02"
        label="Rosary Extras (Litany of Loreto)"
        packIds={{ en: "rosary-extras-en", la: "rosary-extras-la" }}
      />
      <PackGroup index="03" label="Essential Prayers" packIds={{ en: "prayers-essential-en", la: "prayers-essential-la" }} />
      <PackGroup index="04" label="Confession" packIds={{ en: "confession-en", la: "confession-la" }} />
      <PackGroup index="05" label="Eucharistic Adoration" packIds={{ en: "eucharistic-en", la: "eucharistic-la" }} />
      <PackGroup index="06" label="Stations of the Cross" packIds={{ en: "stations-en", la: "stations-la" }} />
      <PackGroup index="07" label="Litanies" packIds={{ en: "litanies-en", la: "litanies-la" }} />
      <PackGroup index="08" label="Blessings & Rites" packIds={{ en: "rites-en", la: "rites-la" }} />
      <PackGroup index="09" label="Rite of Major Exorcism" packIds={{ en: "exorcism-en", la: "exorcism-la" }} />
      </div>
    </div>
  );
}

function PackGroup({
  index,
  label,
  packIds,
}: {
  index: string;
  label: string;
  packIds: Record<TtsLanguage, string>;
}) {
  const [statuses, setStatuses] = useState<Partial<Record<TtsLanguage, PackStatus>>>({});
  const [busy, setBusy] = useState<Partial<Record<TtsLanguage, boolean>>>({});
  const [progress, setProgress] = useState<
    Partial<Record<TtsLanguage, { done: number; total: number }>>
  >({});
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const entries = await Promise.all(
      LANGUAGES.map(async (language) => [
        language,
        await getPackStatusById(packIds[language]),
      ] as const),
    );
    setStatuses(Object.fromEntries(entries));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packIds.en, packIds.la]);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  const download = async (language: TtsLanguage) => {
    setBusy((prev) => ({ ...prev, [language]: true }));
    setError(null);
    try {
      const status = await downloadPackById(packIds[language], (done, total) =>
        setProgress((prev) => ({
          ...prev,
          [language]: {
            done: Math.max(prev[language]?.done ?? 0, done),
            total,
          },
        })),
      );
      setStatuses((prev) => ({ ...prev, [language]: status }));
    } catch (err) {
      setError(friendlyDownloadError(err));
      await refresh();
    } finally {
      setBusy((prev) => ({ ...prev, [language]: false }));
      setProgress((prev) => ({ ...prev, [language]: undefined }));
      window.dispatchEvent(new Event("oremus:tts-total-refresh"));
    }
  };

  const remove = async (language: TtsLanguage) => {
    setBusy((prev) => ({ ...prev, [language]: true }));
    try {
      const status = await removePackById(packIds[language]);
      setStatuses((prev) => ({ ...prev, [language]: status }));
    } finally {
      setBusy((prev) => ({ ...prev, [language]: false }));
      window.dispatchEvent(new Event("oremus:tts-total-refresh"));
    }
  };

  return (
    <div className="codex-card space-y-3 rounded-[18px] p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="flex items-baseline gap-2.5 font-serif text-lg font-medium text-ink">
          <span className="font-serif text-[13px] italic text-gilt">{index}</span>
          <span>{label}</span>
        </p>
        <span className="text-[11px] text-faint">2 voices</span>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2">
      {LANGUAGES.map((language) => {
        const status = statuses[language];
        const packProgress = progress[language];
        const isBusy = Boolean(busy[language]);
        return (
          <section
            key={language}
            data-testid={`voice-pack-${packIds[language]}`}
            className="voice-pack-shell rounded-2xl border border-hairline bg-page/45 p-3.5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="voice-seal" aria-hidden="true">
                  {language.toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">
                    {TTS_PACKS[language].label} · {TTS_PACKS[language].voice}
                  </p>
                  <p className="text-xs leading-snug text-muted" role="status">
                    {packProgress
                      ? `Downloading and verifying · ${packProgress.done}/${packProgress.total} clips`
                      : !status
                        ? "Checking installed audio…"
                        : status.state === "installed"
                          ? `Installed and verified · ${status.verified}/${status.total} clips · ${formatMiB(status.bytes)}`
                          : status.state === "partial"
                            ? `Shared core clips installed · ${status.verified}/${status.total} verified clips · ${formatMiB(status.bytes)} of ${formatMiB(status.totalBytes)}`
                            : `Not downloaded · ${status.total} clips · ${formatMiB(status.totalBytes)}`}
                  </p>
                </div>
              </div>
              {status?.state === "installed" ? (
                <button
                  type="button"
                  data-testid={`remove-pack-${packIds[language]}`}
                  disabled={isBusy}
                  onClick={() => void remove(language)}
                  className="min-h-[44px] min-w-[104px] shrink-0 rounded-full border border-hairline bg-page/60 px-4 text-sm text-muted hover:text-ink disabled:opacity-45"
                >
                  {isBusy ? "Removing…" : "Remove"}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid={`download-pack-${packIds[language]}`}
                  disabled={!status || isBusy}
                  onClick={() => void download(language)}
                  className="min-h-[44px] min-w-[104px] shrink-0 rounded-full border border-liturgical bg-liturgical-soft px-4 text-sm font-medium text-ink hover:bg-elevated disabled:opacity-45"
                >
                  {packProgress
                    ? "Downloading…"
                    : status?.state === "partial"
                      ? "Resume"
                      : "Download"}
                </button>
              )}
            </div>
            {packProgress ? (
              <progress
                data-testid={`download-progress-${packIds[language]}`}
                aria-label={`${label} ${language} download progress`}
                value={packProgress.done}
                max={packProgress.total}
                className="voice-progress mt-3"
              />
            ) : null}
          </section>
        );
      })}
      </div>
      {error ? (
        <p role="alert" className="rounded-xl border border-rubric/40 bg-rubric/5 p-3 text-sm text-rubric">
          {error}
        </p>
      ) : null}
    </div>
  );
}
