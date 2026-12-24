import manifestJson from "./manifest.json";
import {
  downloadPack,
  getPackStatus,
  removePack,
  type PackStatus,
  type TtsClip,
  type TtsManifest,
} from "./packs";
import { TtsPlayer, type TtsPlayerStatus } from "./player";
import { buildTimeline, type ClipMeta } from "./timeline";
import type { ChapletPlan, ChapletStep } from "@/lib/rosary/engine";

export type TtsLanguage = "en" | "la";
export type TtsRate = 0.85 | 1 | 1.25;

export const TTS_MANIFEST = manifestJson as TtsManifest;

/**
 * Segment joins are kept exactly as synthesized unless Rushan's listen
 * verdict changes this to 25 frames (25 × 24 ms = 0.600 s). The player and
 * timeline already support that gap without touching the committed MP3s.
 */
export const SEGMENT_GAP_FRAMES = 0;

export const TTS_PACKS: Record<
  TtsLanguage,
  { packId: string; label: string; voice: string }
> = {
  en: { packId: "en-bm_george", label: "English", voice: "bm_george" },
  la: { packId: "la-im_nicola", label: "Latin", voice: "im_nicola" },
};

export interface TtsPlaybackState {
  status: "idle" | "preparing" | TtsPlayerStatus;
  prepared: boolean;
  language: TtsLanguage | null;
  stepIndex: number;
  rate: number;
  error: string | null;
  packState: PackStatus["state"] | "unknown";
  hasPlayed: boolean;
}

const player = new TtsPlayer();
const listeners = new Set<() => void>();
const packStatusCache = new Map<string, Promise<PackStatus>>();
const packStatusTokens = new Map<string, number>();
const packDownloads = new Map<TtsLanguage, Promise<PackStatus>>();
const packDownloadListeners = new Map<
  TtsLanguage,
  Set<(completed: number, total: number) => void>
>();
const packDownloadProgress = new Map<
  TtsLanguage,
  { completed: number; total: number }
>();

let state: TtsPlaybackState = {
  status: "idle",
  prepared: false,
  language: null,
  stepIndex: 0,
  rate: 1,
  error: null,
  packState: "unknown",
  hasPlayed: false,
};
let preparedSignature: string | null = null;
let prepareToken = 0;
let stepChangeHandler: ((step: number) => void) | null = null;

function emit(next: Partial<TtsPlaybackState>): void {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("oremus:tts-state", { detail: state }),
    );
  }
}

export function subscribeTtsPlayback(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getTtsPlaybackState(): TtsPlaybackState {
  return state;
}

export function setTtsStepChangeHandler(
  handler: ((step: number) => void) | null,
): void {
  stepChangeHandler = handler;
}

player.onStepChange = (step) => {
  emit({ stepIndex: step });
  stepChangeHandler?.(step);
};
player.onStatusChange = (status) => {
  emit({
    status,
    hasPlayed: state.hasPlayed || status === "playing",
    error: status === "error" ? "Audio playback failed." : state.error,
  });
};

export function packIdForLanguage(language: TtsLanguage): string {
  return TTS_PACKS[language].packId;
}

export function languageForPackId(packId: string): TtsLanguage | null {
  if (packId === TTS_PACKS.en.packId) return "en";
  if (packId === TTS_PACKS.la.packId) return "la";
  return null;
}

export function getCachedPackStatus(
  language: TtsLanguage,
  force = false,
): Promise<PackStatus> {
  const packId = packIdForLanguage(language);
  if (force) {
    packStatusCache.delete(packId);
    packStatusTokens.set(packId, (packStatusTokens.get(packId) ?? 0) + 1);
  }
  let pending = packStatusCache.get(packId);
  if (!pending) {
    const token = (packStatusTokens.get(packId) ?? 0) + 1;
    packStatusTokens.set(packId, token);
    pending = getPackStatus(packId, TTS_MANIFEST).then((status) => {
      // A lagging Cache API read must not overwrite a newer status for the
      // same pack, especially while the other pack is still downloading.
      if (
        packStatusTokens.get(packId) === token &&
        state.language === language
      ) {
        emit({ packState: status.state });
      }
      return status;
    });
    packStatusCache.set(packId, pending);
  }
  return pending;
}

function notifyPackChanged(language: TtsLanguage, status: PackStatus): void {
  const packId = packIdForLanguage(language);
  packStatusTokens.set(packId, (packStatusTokens.get(packId) ?? 0) + 1);
  packStatusCache.set(packId, Promise.resolve(status));
  if (state.language === language) emit({ packState: status.state });
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("oremus:tts-pack-status", {
        detail: { language, status },
      }),
    );
  }
}

export function downloadTtsPack(
  language: TtsLanguage,
  onProgress?: (completed: number, total: number) => void,
): Promise<PackStatus> {
  const existing = packDownloads.get(language);
  if (existing) {
    if (onProgress) {
      packDownloadListeners.get(language)?.add(onProgress);
      const lastProgress = packDownloadProgress.get(language);
      if (lastProgress) {
        onProgress(lastProgress.completed, lastProgress.total);
      }
      void existing.then(
        () => packDownloadListeners.get(language)?.delete(onProgress),
        () => packDownloadListeners.get(language)?.delete(onProgress),
      );
    }
    return existing;
  }

  const listeners = new Set<
    (completed: number, total: number) => void
  >();
  if (onProgress) listeners.add(onProgress);
  packDownloadListeners.set(language, listeners);
  packDownloadProgress.delete(language);

  const download = (async () => {
    const status = await downloadPack(packIdForLanguage(language), TTS_MANIFEST, {
      onProgress: (completed, total) => {
        packDownloadProgress.set(language, { completed, total });
        listeners.forEach((listener) => listener(completed, total));
      },
    });
    notifyPackChanged(language, status);
    return status;
  })();
  packDownloads.set(language, download);
  const cleanup = () => {
    if (packDownloads.get(language) === download) {
      packDownloads.delete(language);
      packDownloadListeners.delete(language);
      packDownloadProgress.delete(language);
    }
  };
  void download.then(cleanup, cleanup);
  return download;
}

export async function removeTtsPack(language: TtsLanguage): Promise<PackStatus> {
  if (state.language === language) stopTtsPlayback();
  const status = await removePack(packIdForLanguage(language), TTS_MANIFEST);
  notifyPackChanged(language, status);
  return status;
}

/**
 * build-units deduplicates identical spoken lines by language + text hash.
 * The Seven Sorrows response is therefore stored once as the standard
 * Rosary closing response (hail-holy-queen line 3), not as a second
 * seven-sorrows-versicle line 1 clip. Reuse that committed clip in sequence
 * after the Seven Sorrows versicle instead of synthesizing a duplicate.
 */
const SHARED_RESPONSE_CLIP_IDS: Partial<
  Record<string, Partial<Record<TtsLanguage, string[]>>>
> = {
  "seven-sorrows-versicle": {
    en: ["hail-holy-queen:en:3"],
    la: ["hail-holy-queen:la:3"],
  },
};

export function getClipIdsForStep(
  plan: ChapletPlan,
  step: ChapletStep,
  language: TtsLanguage,
): string[] {
  const pack = TTS_MANIFEST.packs[packIdForLanguage(language)];
  const clips = pack?.clips ?? [];

  if (step.prayerId) {
    const ownClipIds = clips
      .filter((clip) => clip.id?.startsWith(`${step.prayerId}:${language}:`))
      .sort((a, b) => {
        const aIndex = Number(a.id?.split(":").at(-1) ?? 0);
        const bIndex = Number(b.id?.split(":").at(-1) ?? 0);
        return aIndex - bIndex;
      })
      .map((clip) => clip.id!)
      .filter(Boolean);
    const sharedClipIds = (
      SHARED_RESPONSE_CLIP_IDS[step.prayerId]?.[language] ?? []
    ).filter(
      (id) =>
        clips.some((clip) => clip.id === id) && !ownClipIds.includes(id),
    );
    return [...ownClipIds, ...sharedClipIds];
  }

  if (
    plan.chapletId === "rosary" &&
    step.beadKind === "announcement" &&
    step.groupNumber
  ) {
    const id = `mystery:${plan.mysterySet}-${step.groupNumber}:${language}`;
    return clips.some((clip) => clip.id === id) ? [id] : [];
  }

  return [];
}

function planSignature(plan: ChapletPlan, language: TtsLanguage): string {
  return JSON.stringify({
    chapletId: plan.chapletId,
    mysterySet: plan.mysterySet,
    language,
    gap: SEGMENT_GAP_FRAMES,
    steps: plan.steps.map((step) => [step.prayerId, step.beadKind, step.groupNumber]),
  });
}

export async function ensureTtsPrepared(
  plan: ChapletPlan,
  language: TtsLanguage,
  rate: TtsRate,
  initialStep: number,
): Promise<boolean> {
  const signature = planSignature(plan, language);
  player.setPlaybackRate(rate);

  if (preparedSignature === signature && state.prepared) {
    emit({ language, rate, error: null });
    return true;
  }

  const wasPlaying = state.status === "playing";
  const token = ++prepareToken;
  emit({
    status: "preparing",
    prepared: false,
    language,
    rate,
    stepIndex: initialStep,
    error: null,
  });

  try {
    const packStatus = await getCachedPackStatus(language);
    if (token !== prepareToken) return false;
    emit({ packState: packStatus.state });
    if (packStatus.state !== "installed") {
      preparedSignature = null;
      emit({ status: "idle", prepared: false });
      return false;
    }

    const packClips = TTS_MANIFEST.packs[packIdForLanguage(language)]?.clips ?? [];
    const clipsById: Record<string, TtsClip & ClipMeta> = {};
    for (const clip of packClips) {
      if (!clip.id) continue;
      clipsById[clip.id] = {
        ...clip,
        byteLength: clip.byteLength ?? clip.bytes ?? 0,
        frameCount: clip.frameCount ?? 0,
        durationSec: clip.durationSec ?? 0,
      };
    }

    const { timeline, missing } = buildTimeline(
      plan.steps.map((step) => ({
        stepIndex: step.index,
        clipIds: getClipIdsForStep(plan, step, language),
      })),
      clipsById,
      { segmentGapFrames: SEGMENT_GAP_FRAMES },
    );
    if (!timeline || missing.length) {
      throw new Error(`missing audio clips: ${missing.join(", ")}`);
    }
    if (!timeline.cues.length) throw new Error("no audio clips for this chaplet");

    await player.prepare(timeline, clipsById);
    if (token !== prepareToken) return false;
    player.setPlaybackRate(rate);
    preparedSignature = signature;
    emit({ status: "paused", prepared: true, language, rate, error: null, hasPlayed: wasPlaying });
    player.seekToStep(initialStep);

    if (wasPlaying) await player.play();
    return true;
  } catch (error) {
    if (token !== prepareToken) return false;
    preparedSignature = null;
    emit({
      status: "error",
      prepared: false,
      error: error instanceof Error ? error.message : "Audio preparation failed.",
    });
    return false;
  }
}

export async function playTtsFromStep(step: number): Promise<void> {
  if (!state.prepared) throw new Error("audio pack is not installed");
  if (state.status === "ended" || state.stepIndex !== step) {
    player.seekToStep(step);
  }
  emit({ error: null });
  await player.play();
}

export function pauseTtsPlayback(): void {
  player.pause();
}

export function seekTtsToStep(step: number): boolean {
  if (!state.prepared) return false;
  return player.seekToStep(step);
}

export function setTtsPlaybackRate(rate: TtsRate): void {
  player.setPlaybackRate(rate);
  emit({ rate });
}

export function stopTtsPlayback(): void {
  prepareToken += 1;
  preparedSignature = null;
  player.stop();
  emit({ status: "idle", prepared: false, error: null, hasPlayed: false });
}
