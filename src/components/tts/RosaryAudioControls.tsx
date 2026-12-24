"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ChapletPlan } from "@/lib/rosary/engine";
import { useSettingsStore } from "@/lib/store/settings";
import type { PackStatus } from "@/lib/tts/packs";
import {
  ensureTtsPrepared,
  getCachedPackStatus,
  getTtsPlaybackState,
  pauseTtsPlayback,
  playTtsFromStep,
  seekTtsToStep,
  setTtsPlaybackRate,
  setTtsStepChangeHandler,
  subscribeTtsPlayback,
  TTS_PACKS,
  type TtsLanguage,
  type TtsRate,
} from "@/lib/tts/controller";

interface RosaryAudioControlsProps {
  plan: ChapletPlan;
  currentIndex: number;
  onStepChange: (step: number) => void;
}

export default function RosaryAudioControls({
  plan,
  currentIndex,
  onStepChange,
}: RosaryAudioControlsProps) {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const ttsParallelLanguage = useSettingsStore((s) => s.ttsParallelLanguage ?? "en");
  const ttsSpeed = useSettingsStore((s) => s.ttsSpeed ?? 1) as TtsRate;
  const language: TtsLanguage =
    languageMode === "parallel" ? ttsParallelLanguage : languageMode;

  const playback = useSyncExternalStore(
    subscribeTtsPlayback,
    getTtsPlaybackState,
    getTtsPlaybackState,
  );
  const [packStatusEntry, setPackStatusEntry] = useState<{
    language: TtsLanguage;
    status: PackStatus;
  } | null>(null);
  const packStatus =
    packStatusEntry?.language === language ? packStatusEntry.status : null;
  const [localError, setLocalError] = useState<string | null>(null);
  const currentIndexRef = useRef(currentIndex);
  const onStepChangeRef = useRef(onStepChange);
  useEffect(() => {
    currentIndexRef.current = currentIndex;
    onStepChangeRef.current = onStepChange;
  }, [currentIndex, onStepChange]);

  useEffect(() => {
    let active = true;
    void getCachedPackStatus(language).then((status) => {
      if (active) setPackStatusEntry({ language, status });
    });
    const onPackStatus = (event: Event) => {
      const detail = (event as CustomEvent<{ language: TtsLanguage; status: PackStatus }>).detail;
      if (detail?.language === language) {
        setPackStatusEntry({ language, status: detail.status });
      }
    };
    window.addEventListener("oremus:tts-pack-status", onPackStatus);
    return () => {
      active = false;
      window.removeEventListener("oremus:tts-pack-status", onPackStatus);
    };
  }, [language]);

  useEffect(() => {
    setTtsStepChangeHandler((step) => onStepChangeRef.current(step));
    return () => setTtsStepChangeHandler(null);
  }, []);

  useEffect(() => {
    const onSeek = (event: Event) => {
      const step = (event as CustomEvent<{ step?: unknown }>).detail?.step;
      if (typeof step === "number" && Number.isFinite(step)) {
        seekTtsToStep(step);
      }
    };
    window.addEventListener("oremus:tts-seek", onSeek);
    return () => window.removeEventListener("oremus:tts-seek", onSeek);
  }, []);

  useEffect(() => {
    setTtsPlaybackRate(ttsSpeed);
  }, [ttsSpeed]);

  useEffect(() => {
    if (packStatus?.state !== "installed") return;
    void ensureTtsPrepared(plan, language, ttsSpeed, currentIndexRef.current);
    // Rate is applied separately above; repreparing on every rate tap would
    // interrupt playback. Plan/language/pack changes are the prepare triggers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, language, packStatus?.state]);

  useEffect(() => {
    if (!playback.prepared) return;
    if (currentIndex !== playback.stepIndex) {
      seekTtsToStep(currentIndex);
    }
  }, [currentIndex, playback.prepared, playback.stepIndex]);

  const openAudioPanel = useCallback(() => {
    if (!navigator.onLine && packStatus?.state !== "installed") {
      const message =
        "You’re offline and this audio pack isn’t downloaded yet. Connect to the internet, then download it in Aa.";
      setLocalError(message);
      sessionStorage.setItem("oremus:tts-download-error", message);
      window.dispatchEvent(
        new CustomEvent("oremus:tts-download-error", { detail: message }),
      );
    }
    window.dispatchEvent(new Event("oremus:open-audio-panel"));
  }, [packStatus?.state]);

  const togglePlayback = useCallback(async () => {
    setLocalError(null);
    if (packStatus?.state !== "installed") {
      openAudioPanel();
      return;
    }
    if (playback.status === "playing") {
      pauseTtsPlayback();
      return;
    }
    try {
      const prepared = await ensureTtsPrepared(
        plan,
        language,
        ttsSpeed,
        currentIndexRef.current,
      );
      if (!prepared) {
        openAudioPanel();
        return;
      }
      await playTtsFromStep(currentIndexRef.current);
    } catch (error) {
      setLocalError(
        error instanceof Error
          ? `Audio could not start: ${error.message}`
          : "Audio could not start.",
      );
    }
  }, [language, openAudioPanel, packStatus?.state, plan, playback.status, ttsSpeed]);

  useEffect(() => {
    const onToggle = () => void togglePlayback();
    window.addEventListener("oremus:tts-toggle", onToggle);
    return () => window.removeEventListener("oremus:tts-toggle", onToggle);
  }, [togglePlayback]);

  const label = TTS_PACKS[language].label;
  const isPlaying = playback.status === "playing";
  const isPreparing = playback.status === "preparing";
  const buttonText = !packStatus
    ? "Checking audio pack…"
    : packStatus.state === "missing"
      ? `Download ${label} audio in Aa to play`
      : packStatus.state === "partial"
        ? `Resume ${label} audio download in Aa to play`
        : isPreparing
          ? "Preparing audio…"
          : isPlaying
            ? "Pause"
            : playback.status === "ended"
              ? "Play again"
              : playback.hasPlayed
                ? "Resume"
                : "Play";

  const error = localError ?? (playback.status === "error" ? playback.error : null);

  return (
    <div className="space-y-2">
      <button
        type="button"
        data-testid="rosary-audio-button"
        aria-pressed={isPlaying}
        disabled={!packStatus || isPreparing}
        onClick={() => void togglePlayback()}
        className="min-h-[44px] w-full rounded-md border border-hairline text-sm text-ink disabled:cursor-not-allowed disabled:opacity-55"
      >
        {buttonText}
      </button>
      {packStatus?.state === "installed" ? (
        <p className="text-center text-[11px] text-muted" role="status">
          {label} audio installed and verified · {packStatus.verified}/{packStatus.total} clips
        </p>
      ) : packStatus ? (
        <p className="text-center text-[11px] text-muted" role="status">
          {label} audio is not installed yet. Download it in Aa for offline playback.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-md border border-rubric/50 p-3 text-sm text-rubric">
          {error}
        </p>
      ) : null}
    </div>
  );
}
