"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import ListenBar from "./ListenBar";
import { loadTtsManifest } from "@/lib/tts/manifests";
import {
  buildOccurrenceQueue,
  type DisplayRow,
  type OccurrenceStep,
} from "@/lib/tts/occurrence-cues";
import {
  getPackStatus,
  packClipEntries,
  type TtsClip,
} from "@/lib/tts/packs";
import { TtsPlayer, type TtsPlayerStatus } from "@/lib/tts/player";
import { buildTimeline, type ClipMeta } from "@/lib/tts/timeline";
import {
  SEGMENT_GAP_FRAMES,
  type TtsLanguage,
  type TtsRate,
} from "@/lib/tts/controller";
import { useSettingsStore } from "@/lib/store/settings";
import { useAudioDockStore, type DockSession } from "@/lib/tts/dock";
import { applyAudioLanguage, resolveAudioLanguage } from "@/lib/tts/language-sync";

export interface CueAudioController {
  /** Start playback at a display row (line, verse, or occurrence). */
  playRow: (rowIndex: number) => Promise<void>;
  /** Start playback at an occurrence addressed by section and local line. */
  playKey: (section: number, line: number) => Promise<void>;
  /** Seek to a display row without changing play/pause state. */
  seekRow: (rowIndex: number) => void;
  isInstalled: () => boolean;
}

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
  onActiveStep,
  occurrence,
  onControllerChange,
  onPlayableKeysChange,
}: {
  packIds: Record<TtsLanguage, string>;
  cuePrefix: (language: TtsLanguage) => string;
  mode: "lines" | "steps" | "occurrence";
  occurrence?: {
    pack: string;
    slug: string;
    rows: Record<TtsLanguage, DisplayRow[]>;
  };
  title: string;
  onActiveStep?: (step: number) => void;
  onControllerChange?: (controller: CueAudioController | null) => void;
  /** Reports the section:line keys with a resolved cue/clip for this queue. */
  onPlayableKeysChange?: (keys: ReadonlySet<string> | null) => void;
}) {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const ttsParallelLanguage = useSettingsStore((s) => s.ttsParallelLanguage ?? "en");
  const sessionId = useId();
  const language: TtsLanguage = resolveAudioLanguage(
    languageMode,
    ttsParallelLanguage,
  );
  const [rate, setRate] = useState<TtsRate>(1);
  const [installed, setInstalled] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stepCount, setStepCount] = useState<number | null>(null);
  const [stepIndex, setStepIndex] = useState(0);

  const playerRef = useRef<TtsPlayer | null>(null);
  const stepRef = useRef(0);
  const generationRef = useRef(0);
  const mountedRef = useRef(true);
  const preparedRef = useRef(false);
  const playingRef = useRef(false);
  const installedRef = useRef(false);
  const stepCountRef = useRef<number | null>(null);
  const occurrenceQueueRef = useRef<OccurrenceStep[] | null>(null);
  const onActiveStepRef = useRef(onActiveStep);
  const prepareRef = useRef<() => Promise<TtsPlayer | null>>(async () => null);
  const languageRef = useRef(language);
  const rateRef = useRef(rate);
  const titleRef = useRef(title);
  const sessionIdRef = useRef(sessionId);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    onActiveStepRef.current = onActiveStep;
    languageRef.current = language;
    rateRef.current = rate;
    titleRef.current = title;
  }, [language, onActiveStep, rate, title]);

  const patchDock = useCallback((patch: Partial<DockSession>) => {
    useAudioDockStore.getState().patchSession(sessionIdRef.current, patch);
  }, []);

  const applyPlaying = useCallback((next: boolean) => {
    playingRef.current = next;
    if (mountedRef.current) setPlaying(next);
  }, []);

  const applyPrepared = useCallback((next: boolean) => {
    preparedRef.current = next;
    if (mountedRef.current) setPrepared(next);
  }, []);

  const applyInstalled = useCallback((next: boolean) => {
    installedRef.current = next;
    if (mountedRef.current) setInstalled(next);
  }, []);

  const stop = useCallback(() => {
    generationRef.current += 1;
    playerRef.current?.stop();
    applyPlaying(false);
    applyPrepared(false);
  }, [applyPlaying, applyPrepared]);

  const previousLanguageRef = useRef(language);
  useEffect(() => {
    if (previousLanguageRef.current === language) return;
    previousLanguageRef.current = language;
    stop();
  }, [language, stop]);

  // A persistent reading session intentionally keeps playing if the route
  // changes; the dock stays reachable and the next source dismisses it.

  useEffect(() => {
    let active = true;
    loadTtsManifest().then(async (manifest) => {
      const status = await getPackStatus(packIds[language], manifest);
      if (active) applyInstalled(status.state === "installed");
    });
    return () => {
      active = false;
    };
  }, [applyInstalled, language, packIds]);

  // Resolve the playable occurrence keys from the exact same queue builder
  // used for playback so line/grid play affordances never appear for rows
  // without a resolved cue/clip (including placeholder rows and unmatched
  // lines). This is deliberately not an index- or empty-string fallback.
  const occurrencePack = occurrence?.pack;
  const occurrenceSlug = occurrence?.slug;
  const occurrenceRows = occurrence?.rows[language];
  const occurrencePackId = packIds[language];
  useEffect(() => {
    if (
      mode !== "occurrence" ||
      !occurrencePack ||
      !occurrenceSlug ||
      !occurrenceRows
    ) {
      onPlayableKeysChange?.(null);
      return;
    }
    let active = true;
    loadTtsManifest()
      .then((manifest) => {
        if (!active) return;
        const pack = manifest.packs[occurrencePackId];
        if (!pack) {
          onPlayableKeysChange?.(new Set<string>());
          return;
        }
        const queue = buildOccurrenceQueue({
          pack: occurrencePack,
          slug: occurrenceSlug,
          lang: language,
          rows: occurrenceRows,
          clips: pack.clips,
          cues: pack.cues,
          texts: pack.texts,
        });
        onPlayableKeysChange?.(
          new Set(queue.map((step) => `${step.section}:${step.line}`)),
        );
      })
      .catch(() => {
        if (active) onPlayableKeysChange?.(new Set<string>());
      });
    return () => {
      active = false;
    };
  }, [
    language,
    mode,
    occurrencePack,
    occurrencePackId,
    occurrenceRows,
    occurrenceSlug,
    onPlayableKeysChange,
  ]);

  const prepare = useCallback(async (): Promise<TtsPlayer | null> => {
    const generation = ++generationRef.current;
    if (mountedRef.current) setPreparing(true);
    if (mountedRef.current) setError(null);
    patchDock({ isPreparing: true, error: null });
    try {
      const manifest = await loadTtsManifest();
      if (generation !== generationRef.current) return null;
      const activeLanguage = languageRef.current;
      const pack = manifest.packs[packIds[activeLanguage]];
      if (!pack) throw new Error("audio pack missing");
      const occurrenceQueue =
        mode === "occurrence" && occurrence
          ? buildOccurrenceQueue({
              pack: occurrence.pack,
              slug: occurrence.slug,
              lang: activeLanguage,
              rows: occurrence.rows[activeLanguage],
              clips: pack.clips,
              cues: pack.cues,
              texts: pack.texts,
            })
          : null;
      occurrenceQueueRef.current = occurrenceQueue;
      const prefix = cuePrefix(activeLanguage);
      const matching = Object.entries(pack.cues)
        .filter(
          ([key]) =>
            key.startsWith(prefix) && key.includes(`:${activeLanguage}:`),
        )
        .sort(([a], [b]) => {
          const indexOf = (key: string) =>
            Number(key.match(/-(\d+):/)?.[1] ?? 0);
          return indexOf(a) - indexOf(b);
        });
      if (!occurrenceQueue?.length && !matching.length) {
        throw new Error("no audio cue for this prayer");
      }
      const steps = occurrenceQueue
        ? occurrenceQueue.map((step) => [step.clipId])
        : mode === "lines"
          ? matching[0]![1].map((clipId) => [clipId])
          : matching.map(([, clipIds]) => clipIds);
      stepCountRef.current = steps.length;
      if (mountedRef.current) setStepCount(steps.length);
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
        steps.map((clipIds, index) => ({ stepIndex: index, clipIds })),
        clipsById,
        { segmentGapFrames: SEGMENT_GAP_FRAMES },
      );
      if (!timeline || missing.length) {
        throw new Error("audio clips are not downloaded yet");
      }
      const player = playerRef.current ?? new TtsPlayer();
      playerRef.current = player;
      // eslint-disable-next-line react-hooks/immutability -- player callbacks
      player.onStepChange = (step) => {
        stepRef.current = step;
        const queue = occurrenceQueueRef.current;
        const rowIndex = queue ? (queue[step]?.rowIndex ?? -1) : step;
        onActiveStepRef.current?.(rowIndex);
        if (mountedRef.current) setStepIndex(step);
        const count = stepCountRef.current;
        patchDock({
          stepIndex: step,
          stepCount: count,
          progress: count && count > 0 ? Math.min(1, (step + 1) / count) : null,
        });
      };
      player.onStatusChange = (status: TtsPlayerStatus) => {
        const isPlaying = status === "playing";
        applyPlaying(isPlaying);
        if (status === "ended") {
          onActiveStepRef.current?.(-1);
        }
        patchDock({
          isPlaying,
          isPreparing: false,
          toggleLabel:
            status === "ended"
              ? "Play again"
              : isPlaying
                ? "Pause"
                : preparedRef.current
                  ? "Resume"
                  : `Listen — ${titleRef.current}`,
        });
      };
      await player.prepare(timeline, clipsById);
      // Switching audio language reparses the queue in the new language but
      // keeps the reader on the same passage/cue position.
      const resumeStep = Math.max(0, Math.min(stepRef.current, steps.length - 1));
      if (resumeStep > 0) player.seekToStep(resumeStep);
      player.setPlaybackRate(rateRef.current);
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: titleRef.current,
        });
        navigator.mediaSession.setActionHandler("play", () => void player.play());
        navigator.mediaSession.setActionHandler("pause", () => player.pause());
        navigator.mediaSession.setActionHandler("previoustrack", () =>
          player.seekToStep(Math.max(0, stepRef.current - 1)),
        );
        navigator.mediaSession.setActionHandler("nexttrack", () =>
          player.seekToStep(stepRef.current + 1),
        );
      }
      applyPrepared(true);
      patchDock({ isPreparing: false, isPlaying: false, toggleLabel: "Resume" });
      return player;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Audio preparation failed.";
      if (mountedRef.current) setError(message);
      patchDock({ isPreparing: false, error: message });
      return null;
    } finally {
      if (mountedRef.current) setPreparing(false);
      patchDock({ isPreparing: false });
    }
  }, [applyPlaying, applyPrepared, cuePrefix, mode, occurrence, packIds, patchDock]);

  useEffect(() => {
    prepareRef.current = prepare;
  }, [prepare]);

  const toggle = useCallback(async () => {
    useAudioDockStore.getState().reviveSession(sessionIdRef.current);
    if (!installedRef.current) {
      const message =
        "Audio isn’t downloaded yet. Open Offline Audio to install it.";
      if (mountedRef.current) setError(message);
      patchDock({ error: message });
      useAudioDockStore.getState().setExpanded(true);
      return;
    }
    const player =
      preparedRef.current && playerRef.current
        ? playerRef.current
        : await prepareRef.current();
    if (!player) return;
    if (playingRef.current) player.pause();
    else await player.play().catch(() => undefined);
  }, [patchDock]);

  const rowToStep = useCallback((rowIndex: number): number => {
    const queue = occurrenceQueueRef.current;
    if (queue) return queue.findIndex((step) => step.rowIndex === rowIndex);
    return mode === "occurrence" ? -1 : rowIndex;
  }, [mode]);

  const controllerRef = useRef<CueAudioController>({
    playRow: async (rowIndex: number) => {
      useAudioDockStore.getState().reviveSession(sessionIdRef.current);
      if (!installedRef.current) {
        const message = "Download this voice pack to play from any line.";
        if (mountedRef.current) setError(message);
        patchDock({ error: message });
        useAudioDockStore.getState().setExpanded(true);
        return;
      }
      let player = playerRef.current;
      if (!preparedRef.current || !player) {
        player = await prepareRef.current();
        if (!player) return;
      }
      const step = rowToStep(rowIndex);
      if (step < 0) return;
      const count = stepCountRef.current;
      if (count !== null && step >= count) return;
      player.seekToStep(step);
      await player.play().catch(() => undefined);
    },
    playKey: async (section: number, line: number) => {
      useAudioDockStore.getState().reviveSession(sessionIdRef.current);
      if (!installedRef.current) {
        const message = "Download this voice pack to play from any line.";
        if (mountedRef.current) setError(message);
        patchDock({ error: message });
        useAudioDockStore.getState().setExpanded(true);
        return;
      }
      let player = playerRef.current;
      if (!preparedRef.current || !player) {
        player = await prepareRef.current();
        if (!player) return;
      }
      const queue = occurrenceQueueRef.current;
      if (!queue) return;
      const step = queue.findIndex(
        (entry) => entry.section === section && entry.line === line,
      );
      if (step < 0) return;
      const count = stepCountRef.current;
      if (count !== null && step >= count) return;
      player.seekToStep(step);
      await player.play().catch(() => undefined);
    },
    seekRow: (rowIndex: number) => {
      const player = playerRef.current;
      if (!player || !preparedRef.current) return;
      const step = rowToStep(rowIndex);
      if (step < 0) return;
      player.seekToStep(step);
    },
    isInstalled: () => installedRef.current,
  });

  useEffect(() => {
    onControllerChange?.(controllerRef.current);
    return () => onControllerChange?.(null);
  }, [onControllerChange]);

  const dismiss = useCallback(() => {
    stop();
    onActiveStepRef.current?.(-1);
  }, [stop]);

  return (
    <ListenBar
      persistent={prepared || playing || preparing || stepIndex > 0}
      toggleTestId="cue-listen-button"
      session={{
        sessionId,
        title,
        subtitle:
          mode === "occurrence" ? "Line-by-line reading" : "Offline voice",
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
        stepIndex,
        stepCount,
        progress:
          stepCount && stepCount > 0
            ? Math.min(1, (stepIndex + 1) / stepCount)
            : null,
        onDismiss: dismiss,
        onToggle: () => void toggle(),
        prevNextDisabled: stepCount === 1,
        onPrevious: () => {
          playerRef.current?.seekToStep(Math.max(0, stepRef.current - 1));
        },
        onNext: () => {
          playerRef.current?.seekToStep(stepRef.current + 1);
        },
        onLanguageChange: (next) => {
          stop();
          applyAudioLanguage(next);
        },
        onRateChange: (next) => {
          setRate(next);
          playerRef.current?.setPlaybackRate(next);
        },
      }}
    />
  );
}
