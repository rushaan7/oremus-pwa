import {
  findCueAtTime,
  getStepStartTime,
  getUniqueClipRefs,
  type Timeline,
} from "./timeline";
import { readClipBytes, type TtsClip } from "./packs";

export const MP3_FRAME_BYTES = 144;

/**
 * One valid silent MPEG-2 Layer III frame at 24 kHz / 48 kbps mono.
 * Repeating it gives exact 24 ms increments (25 frames = 0.600 s) without
 * modifying or re-synthesizing any committed prayer clip.
 */
export function createSilenceFrames(frameCount: number): Uint8Array<ArrayBuffer> {
  const count = Math.max(0, Math.floor(frameCount));
  const bytes = new Uint8Array(count * MP3_FRAME_BYTES).fill(0x55);
  const header = [0xff, 0xf3, 0x64, 0xc4, 0x7c, 0x00, 0x00, 0x03, 0x48, 0x00, 0x00, 0x00, 0x00];
  for (let frame = 0; frame < count; frame += 1) {
    bytes.set(header, frame * MP3_FRAME_BYTES);
  }
  return bytes;
}

export type TtsPlayerStatus = "idle" | "playing" | "paused" | "ended" | "error";

export class TtsPlayer {
  private audio: HTMLAudioElement | null = null;
  private url: string | null = null;
  private timeline: Timeline | null = null;
  private lastStep = -1;
  private playbackRate = 1;

  onStepChange?: (step: number) => void;
  onStatusChange?: (status: TtsPlayerStatus) => void;

  get currentStep(): number {
    return this.lastStep;
  }

  get currentTime(): number {
    return this.audio?.currentTime ?? 0;
  }

  get duration(): number {
    return this.audio?.duration ?? this.timeline?.totalDurationSec ?? 0;
  }

  get paused(): boolean {
    return this.audio?.paused ?? true;
  }

  async prepare(
    timeline: Timeline,
    clips: Record<string, TtsClip>,
  ): Promise<void> {
    this.stop();
    this.timeline = timeline;
    this.lastStep = -1;

    const bytes = new Map<string, ArrayBuffer>();
    for (const id of getUniqueClipRefs(timeline)) {
      const clip = clips[id];
      if (!clip) throw new Error(`missing clip ${id}`);
      const clipBytes = await readClipBytes(clip);
      if (!clipBytes) throw new Error(`missing clip ${id}`);
      bytes.set(id, clipBytes);
    }

    const parts: BlobPart[] = [];
    for (const part of timeline.parts) {
      parts.push(bytes.get(part.clipId)!);
      if (part.silenceFramesAfter > 0) {
        parts.push(createSilenceFrames(part.silenceFramesAfter));
      }
    }

    const blob = new Blob(parts, { type: "audio/mpeg" });
    this.url = URL.createObjectURL(blob);
    this.audio = new Audio(this.url);
    this.audio.preload = "auto";
    this.audio.playbackRate = this.playbackRate;
    this.audio.addEventListener("timeupdate", this.sync);
    this.audio.addEventListener("play", this.handlePlay);
    this.audio.addEventListener("pause", this.handlePause);
    this.audio.addEventListener("ended", this.handleEnded);
    this.audio.addEventListener("error", this.handleError);
    document.addEventListener("visibilitychange", this.sync);
  }

  private sync = () => {
    if (!this.audio || !this.timeline) return;
    const cue = findCueAtTime(this.timeline, this.audio.currentTime);
    if (cue && cue.stepIndex !== this.lastStep) {
      this.lastStep = cue.stepIndex;
      this.onStepChange?.(cue.stepIndex);
    }
  };

  private handlePlay = () => {
    this.sync();
    this.onStatusChange?.("playing");
  };

  private handlePause = () => {
    if (this.audio && !this.audio.ended) this.onStatusChange?.("paused");
  };

  private handleEnded = () => {
    this.sync();
    this.onStatusChange?.("ended");
  };

  private handleError = () => {
    this.onStatusChange?.("error");
  };

  async play(): Promise<void> {
    if (!this.audio) throw new Error("audio not prepared");
    await this.audio.play();
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: "Oremus" });
      navigator.mediaSession.setActionHandler("play", () => void this.play());
      navigator.mediaSession.setActionHandler("pause", () => this.pause());
      navigator.mediaSession.setActionHandler("previoustrack", () =>
        this.seekToStep(this.lastStep - 1),
      );
      navigator.mediaSession.setActionHandler("nexttrack", () =>
        this.seekToStep(this.lastStep + 1),
      );
    }
  }

  pause(): void {
    this.audio?.pause();
  }

  setPlaybackRate(rate: number): void {
    this.playbackRate = Math.max(0.85, Math.min(1.25, rate));
    if (this.audio) this.audio.playbackRate = this.playbackRate;
  }

  seekToStep(step: number): boolean {
    if (!this.audio || !this.timeline) return false;
    const time = getStepStartTime(this.timeline, step);
    if (time === undefined) return false;
    this.audio.currentTime = time;
    this.lastStep = -1;
    this.sync();
    return true;
  }

  stop(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.removeEventListener("timeupdate", this.sync);
      this.audio.removeEventListener("play", this.handlePlay);
      this.audio.removeEventListener("pause", this.handlePause);
      this.audio.removeEventListener("ended", this.handleEnded);
      this.audio.removeEventListener("error", this.handleError);
      this.audio.removeAttribute("src");
      this.audio.load();
    }
    document.removeEventListener("visibilitychange", this.sync);
    if (this.url) URL.revokeObjectURL(this.url);
    this.audio = null;
    this.url = null;
    this.timeline = null;
    this.lastStep = -1;
  }
}
