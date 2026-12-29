"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ChapletPlan } from "@/lib/rosary/engine";
import { useSettingsStore } from "@/lib/store/settings";
import type { PackStatus } from "@/lib/tts/packs";
import ListenBar from "./ListenBar";
import {
  ensureTtsPrepared,
  getCachedPackStatus,
  getTtsPlaybackState,
  pauseTtsPlayback,
  playTtsFromStep,
  seekTtsToStep,
  stopTtsPlayback,
  setTtsPlaybackRate,
  setTtsStepChangeHandler,
  packIdForLanguage,
  subscribeTtsPlayback,
  TTS_PACKS,
  type TtsLanguage,
  type TtsRate,
} from "@/lib/tts/controller";

interface RosaryAudioControlsProps {
  plan: ChapletPlan;
  currentIndex: number;
  onStepChange: (step: number) => void;
  onPrevious?: () => void;
  onNext?: () => void;
}

export default function RosaryAudioControls({
  plan,
  currentIndex,
  onStepChange,
  onPrevious,
  onNext,
}: RosaryAudioControlsProps) {
  const setLanguageMode = useSettingsStore((s) => s.setLanguageMode);
  const setTtsParallelLanguage = useSettingsStore((s) => s.setTtsParallelLanguage);
  const setTtsVoiceId = useSettingsStore((s) => s.setTtsVoiceId);
  const setTtsSpeed = useSettingsStore((s) => s.setTtsSpeed);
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
    return () => {
      setTtsStepChangeHandler(null);
      stopTtsPlayback();
    };
  }, []);
  const prevLanguageRef = useRef(language);
  useEffect(() => {
    if (prevLanguageRef.current !== language) {
      prevLanguageRef.current = language;
      stopTtsPlayback();
    }
  }, [language]);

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
      setLocalError(
        "You’re offline and this audio pack isn’t downloaded yet. Connect to the internet, then download it from Offline Audio.",
      );
    }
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
      ? `Download ${label} audio to play`
      : packStatus.state === "partial"
        ? `Resume ${label} audio download to play`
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
    <ListenBar
      toggleTestId="rosary-audio-button"
      dismissible={false}
      session={{
        title: plan.chapletId === "rosary" ? "The Holy Rosary" : "Chaplet",
        subtitle: `${label} voice · step ${Math.min(currentIndex + 1, plan.steps.length)} of ${plan.steps.length}`,
        stepIndex: currentIndex,
        stepCount: plan.steps.length,
        progress:
          plan.steps.length > 0
            ? Math.min(1, (currentIndex + 1) / plan.steps.length)
            : null,
        toggleLabel: buttonText,
        isPlaying,
        isPreparing: !packStatus || isPreparing,
        installed: packStatus?.state === "installed",
        statusText:
          packStatus?.state === "installed"
            ? `${label} audio installed and verified · ${packStatus.verified}/${packStatus.total} clips`
            : null,
        error,
        language,
        rate: ttsSpeed,
        onDismiss: () => stopTtsPlayback(),
        onToggle: () => void togglePlayback(),
        onPrevious,
        onNext,
        onLanguageChange: (next) => {
          setTtsParallelLanguage(next);
          setTtsVoiceId(packIdForLanguage(next));
          if (languageMode !== "parallel") setLanguageMode(next);
        },
        onRateChange: (rate) => {
          setTtsSpeed(rate);
          setTtsPlaybackRate(rate);
        },
      }}
    />
  );
}
