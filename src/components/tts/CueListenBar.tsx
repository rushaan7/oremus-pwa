"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ListenBar from "./ListenBar";
import { loadTtsManifest } from "@/lib/tts/manifests"; import { buildOccurrenceQueue, type DisplayRow } from "@/lib/tts/occurrence-cues";
import {
  getPackStatus,
  packClipEntries,
  type TtsClip,
} from "@/lib/tts/packs";
import { TtsPlayer } from "@/lib/tts/player";
import { buildTimeline, type ClipMeta } from "@/lib/tts/timeline";
import { SEGMENT_GAP_FRAMES, type TtsLanguage, type TtsRate } from "@/lib/tts/controller";
import { useSettingsStore } from "@/lib/store/settings";

/**
 * Generic ListenBar session over schema v2 cues.
 * mode "lines": one cue whose clips are the spoken lines (Essential).
 * mode "steps": many cues in manifest order, each a step (Loreto petitions).
 * One language plays at a time; toggling EN|LA restarts cleanly.
 */
export default function CueListenBar({
  packIds,
  cuePrefix,
  mode,
  title,
  onActiveStep, occurrence,
}: {
  packIds: Record<TtsLanguage, string>;
  cuePrefix: (language: TtsLanguage) => string;
  mode: "lines" | "steps" | "occurrence"; occurrence?: { pack: string; slug: string; rows: Record<TtsLanguage, DisplayRow[]> };
  title: string;
  onActiveStep?: (step: number) => void;
}) {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const [language, setLanguage] = useState<TtsLanguage>(
    languageMode === "la" ? "la" : "en",
  );
  const [rate, setRate] = useState<TtsRate>(1);
  const [installed, setInstalled] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stepCount, setStepCount] = useState<number | null>(null);
  const playerRef = useRef<TtsPlayer | null>(null);
  const stepRef = useRef(0);
  const generationRef = useRef(0);

  const stop = useCallback(() => {
    generationRef.current += 1;
    playerRef.current?.stop();
    setPlaying(false);
    setPrepared(false);
  }, []);

  useEffect(() => stop, [stop]);

  useEffect(() => {
    let active = true;
    loadTtsManifest().then(async (manifest) => {
      const status = await getPackStatus(packIds[language], manifest);
      if (active) setInstalled(status.state === "installed");
    });
    return () => {
      active = false;
    };
  }, [language, packIds]);

  const prepare = useCallback(async () => {
    const generation = ++generationRef.current;
    setPreparing(true);
    setError(null);
    try {
      const manifest = await loadTtsManifest();
      if (generation !== generationRef.current) return false;
      const pack = manifest.packs[packIds[language]];
      if (!pack) throw new Error("audio pack missing");
      const occurrenceQueue = mode === "occurrence" && occurrence ? buildOccurrenceQueue({ pack: occurrence.pack, slug: occurrence.slug, lang: language, rows: occurrence.rows[language], clips: pack.clips, cues: pack.cues, texts: pack.texts }) : null; const prefix = cuePrefix(language);
      const matching = Object.entries(pack.cues)
        .filter(
          ([key]) =>
            key.startsWith(prefix) && key.includes(`:${language}:`),
        )
        .sort(([a], [b]) => {
          const indexOf = (key: string) =>
            Number(key.match(/-(\d+):/)?.[1] ?? 0);
          return indexOf(a) - indexOf(b);
        });
      if (!occurrenceQueue?.length && !matching.length) throw new Error("no audio cue for this prayer");
      const steps = occurrenceQueue ? occurrenceQueue.map((step) => [step.clipId]) : mode === "lines" ? matching[0]![1].map((clipId) => [clipId]) : matching.map(([, clipIds]) => clipIds);
      setStepCount(steps.length);
      const clipsById: Record<string, TtsClip & ClipMeta> = {};
      for (const [clipId, clip] of packClipEntries(pack)) {
        clipsById[clipId] = {
          ...clip,
          byteLength: clip.byteLength ?? clip.bytes ?? 0,
          frameCount: clip.frameCount ?? 0,
          durationSec: clip.durationSec ?? 0,
        };
      }
      const { timeline, missing } = buildTimeline(
        steps.map((clipIds, stepIndex) => ({ stepIndex, clipIds })),
        clipsById,
        { segmentGapFrames: SEGMENT_GAP_FRAMES },
      );
      if (!timeline || missing.length)
        throw new Error("audio clips are not downloaded yet");
      const player = playerRef.current ?? new TtsPlayer();
      playerRef.current = player;
      // eslint-disable-next-line react-hooks/immutability -- player callbacks
      player.onStepChange = (step) => {
        stepRef.current = step;
        onActiveStep?.(occurrenceQueue ? (occurrenceQueue[step]?.rowIndex ?? -1) : step);
      };
      player.onStatusChange = (status) => {
        setPlaying(status === "playing");
        if (status === "ended") onActiveStep?.(-1);
      };
      await player.prepare(timeline, clipsById);
      player.setPlaybackRate(rate);
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({ title });
        navigator.mediaSession.setActionHandler("play", () => void player.play());
        navigator.mediaSession.setActionHandler("pause", () => player.pause());
        navigator.mediaSession.setActionHandler("previoustrack", () =>
          player.seekToStep(Math.max(0, stepRef.current - 1)),
        );
        navigator.mediaSession.setActionHandler("nexttrack", () =>
          player.seekToStep(stepRef.current + 1),
        );
      }
      setPrepared(true);
      return player;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Audio preparation failed.");
      return null;
    } finally {
      setPreparing(false);
    }
  }, [cuePrefix, language, mode, occurrence, onActiveStep, packIds, rate, title]);

  const toggle = useCallback(async () => {
    if (!installed) return;
    const player = prepared && playerRef.current ? playerRef.current : await prepare();
    if (!player) return;
    if (playing) player.pause();
    else await player.play().catch(() => undefined);
  }, [installed, playing, prepare, prepared]);

  return (
    <ListenBar
      toggleTestId="cue-listen-button"
      session={{
        toggleLabel: preparing
          ? "Preparing…"
          : playing
            ? "Pause"
            : prepared
              ? "Resume"
              : installed
                ? `Listen — ${title}`
                : "Download audio to play",
        isPlaying: playing,
        isPreparing: preparing,
        installed,
        statusText: installed ? "Offline ready" : null,
        error,
        language,
        rate,
        onToggle: () => void toggle(),
        prevNextDisabled: stepCount === 1,
        onPrevious: () =>
          playerRef.current?.seekToStep(Math.max(0, stepRef.current - 1)),
        onNext: () => playerRef.current?.seekToStep(stepRef.current + 1),
        onLanguageChange: (next) => {
          stop();
          onActiveStep?.(-1);
          setLanguage(next);
        },
        onRateChange: (next) => {
          setRate(next);
          playerRef.current?.setPlaybackRate(next);
        },
      }}
    />
  );
}
