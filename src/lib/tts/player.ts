import {
  findCueAtTime,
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
  private blob: Blob | null = null;
  private url: string | null = null;
  private retiredUrls: string[] = [];
  private timeline: Timeline | null = null;
  private cueByteStarts: number[] = [];
  private playbackOffsetSec = 0;
  private lastStep = -1;
  private prepareGeneration = 0;
  private playbackRate = 1;
  private pendingSeek: { time: number; step: number; token: number } | null = null;
  private resumeAfterSeek = false;
  private seekToken = 0;

  onStepChange?: (step: number) => void;
  onStatusChange?: (status: TtsPlayerStatus) => void;

  get currentStep(): number {
    return this.lastStep;
  }

  get currentTime(): number {
    return this.audio ? this.playbackOffsetSec + this.audio.currentTime : 0;
  }

  get duration(): number {
    if (this.timeline) return this.timeline.totalDurationSec;
    return this.audio?.duration ?? 0;
  }

  get paused(): boolean {
    return this.audio?.paused ?? true;
  }

  async prepare(
    timeline: Timeline,
    clips: Record<string, TtsClip>,
  ): Promise<void> {
    const generation = ++this.prepareGeneration;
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
      if (generation !== this.prepareGeneration) return;
    }

    const parts: BlobPart[] = [];
    const cueByteStarts: number[] = [];
    let byteOffset = 0;
    for (const part of timeline.parts) {
      const clipBytes = bytes.get(part.clipId)!;
      cueByteStarts.push(byteOffset);
      parts.push(clipBytes);
      byteOffset += clipBytes.byteLength;
      if (part.silenceFramesAfter > 0) {
        const silence = createSilenceFrames(part.silenceFramesAfter);
        parts.push(silence);
        byteOffset += silence.byteLength;
      }
    }

    this.cueByteStarts = cueByteStarts;
    this.playbackOffsetSec = 0;
    this.blob = new Blob(parts, { type: "audio/mpeg" });
    this.url = URL.createObjectURL(this.blob);
    this.audio = new Audio(this.url);
    this.audio.preload = "auto";
    this.audio.playbackRate = this.playbackRate;
    this.audio.addEventListener("timeupdate", this.sync);
    this.audio.addEventListener("loadedmetadata", this.handleLoadedMetadata);
    this.audio.addEventListener("canplay", this.handleCanPlay);
    this.audio.addEventListener("seeked", this.handleSeeked);
    this.audio.addEventListener("play", this.handlePlay);
    this.audio.addEventListener("pause", this.handlePause);
    this.audio.addEventListener("ended", this.handleEnded);
    this.audio.addEventListener("error", this.handleError);
    document.addEventListener("visibilitychange", this.sync);
  }

  private effectiveTime(): number {
    return this.playbackOffsetSec + (this.audio?.currentTime ?? 0);
  }

  private handleLoadedMetadata = () => {
    if (!this.audio) return;
    this.audio.playbackRate = this.playbackRate;
    // A sliced source must start at its first frame. Some WebKit versions
    // briefly retain the previous source's playhead after src/load changes.
    if (this.pendingSeek && this.audio.currentTime > 0.35) {
      this.audio.currentTime = 0;
    }
  };

  private handleCanPlay = () => {
    if (!this.audio) return;
    this.audio.playbackRate = this.playbackRate;
    const token = this.pendingSeek?.token ?? this.seekToken;
    this.pendingSeek = null;
    for (const retiredUrl of this.retiredUrls) {
      URL.revokeObjectURL(retiredUrl);
    }
    this.retiredUrls = [];

    if (this.resumeAfterSeek && this.audio.paused) {
      void this.audio.play().catch((error: unknown) => {
        if (
          token === this.seekToken &&
          this.resumeAfterSeek &&
          (error as { name?: string } | null)?.name !== "AbortError"
        ) {
          this.resumeAfterSeek = false;
          this.onStatusChange?.("error");
        }
      });
    }
    this.sync();
  };

  private handleSeeked = () => {
    if (!this.audio || !this.timeline || !this.pendingSeek) return;
    const cue = findCueAtTime(this.timeline, this.effectiveTime());
    if (
      cue?.stepIndex === this.pendingSeek.step ||
      Math.abs(this.effectiveTime() - this.pendingSeek.time) <= 0.75
    ) {
      this.pendingSeek = null;
    }
    this.sync();
  };

  private sync = () => {
    if (!this.audio || !this.timeline) return;
    const effectiveTime = this.effectiveTime();
    const cue = findCueAtTime(this.timeline, effectiveTime);

    // During a source swap, a queued timeupdate from the previous source can
    // still report its old relative playhead. Do not let that stale event
    // revert the Rosary UI or cancel the user's manual bead jump.
    if (this.pendingSeek) {
      if (cue?.stepIndex === this.pendingSeek.step) {
        this.pendingSeek = null;
      } else if (Math.abs(effectiveTime - this.pendingSeek.time) > 0.75) {
        return;
      } else {
        this.pendingSeek = null;
      }
    }

    if (cue && cue.stepIndex !== this.lastStep) {
      const skipped = (this.timeline.cliplessSteps ?? []).find(
        (st) => st > this.lastStep && st < cue.stepIndex,
      );
      if (skipped !== undefined && this.lastStep >= 0 && !this.audio.paused) {
        // Auto-advance reached a clipless step: pause on it rather
        // than playing through into the next prayer.
        this.audio.pause();
        this.lastStep = skipped;
        this.onStepChange?.(skipped);
        this.onStatusChange?.("paused");
        return;
      }
      this.lastStep = cue.stepIndex;
      this.onStepChange?.(cue.stepIndex);
    }
  };

  private handlePlay = () => {
    this.resumeAfterSeek = false;
    this.sync();
    this.onStatusChange?.("playing");
  };

  private handlePause = () => {
    // Swapping the Blob source pauses the element internally. That is not a
    // user pause when playback is about to resume at the requested bead.
    if (this.pendingSeek && this.resumeAfterSeek) return;
    if (this.audio?.paused && !this.audio.ended) {
      this.onStatusChange?.("paused");
    }
  };

  private handleEnded = () => {
    this.pendingSeek = null;
    this.resumeAfterSeek = false;
    this.sync();
    this.onStatusChange?.("ended");
  };

  private handleError = () => {
    // An interrupted previous Blob source can surface an error while the
    // sliced replacement is loading; canplay for the replacement settles it.
    if (this.pendingSeek) return;
    this.resumeAfterSeek = false;
    this.onStatusChange?.("error");
  };

  async play(): Promise<void> {
    if (!this.audio) throw new Error("audio not prepared");
    this.resumeAfterSeek = false;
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
    this.resumeAfterSeek = false;
    this.audio?.pause();
  }

  setPlaybackRate(rate: number): void {
    this.playbackRate = Math.max(0.85, Math.min(1.25, rate));
    if (this.audio) this.audio.playbackRate = this.playbackRate;
  }

  seekToStep(step: number): boolean {
    if (!this.audio || !this.timeline || !this.blob) return false;

    const cueIndex = this.timeline.cues.findIndex(
      (cue) => cue.stepIndex === step,
    );
    if (cueIndex < 0) {
      // Clipless step (Sorrows/Divine Mercy announcement, uninstalled
      // Loreto): pause here instead of silently seeking past it.
      this.pause();
      this.lastStep = step;
      this.onStepChange?.(step);
      return false;
    }
    const cue = this.timeline.cues[cueIndex]!;

    // The explicit tap handler and the React reconciliation effect can both
    // request the same bead. Coalesce that duplicate instead of swapping the
    // source twice; rapid taps to different beads still replace the target.
    if (
      this.pendingSeek?.step === cue.stepIndex &&
      this.pendingSeek.time === cue.startSec
    ) {
      return true;
    }
    if (
      this.lastStep === cue.stepIndex &&
      this.playbackOffsetSec === cue.startSec &&
      this.audio.currentTime <= 0.75 &&
      !this.audio.ended
    ) {
      return true;
    }

    const byteStart =
      this.cueByteStarts[cueIndex] ??
      Math.round((cue.startSec * 6000) / MP3_FRAME_BYTES) * MP3_FRAME_BYTES;
    const wasPlaying = !this.audio.paused && !this.audio.ended;
    const token = ++this.seekToken;

    this.pendingSeek = { time: cue.startSec, step: cue.stepIndex, token };
    this.resumeAfterSeek = wasPlaying;
    this.lastStep = cue.stepIndex;
    this.onStepChange?.(cue.stepIndex);
    this.playbackOffsetSec = cue.startSec;

    // Do not depend on WebKit seeking inside a long stitched Blob MP3 with
    // no Xing/VBRI header. Every cue begins on a committed clip's first MP3
    // frame, so play a Blob slice from that exact frame to the end instead.
    // Continuous playback remains one seamless source until the next manual
    // bead jump; pause/resume and rate stay on the same audio element.
    const nextUrl = URL.createObjectURL(
      this.blob.slice(byteStart, undefined, "audio/mpeg"),
    );
    if (this.url) this.retiredUrls.push(this.url);
    this.url = nextUrl;
    this.audio.src = nextUrl;
    this.audio.load();
    this.audio.playbackRate = this.playbackRate;

    if (wasPlaying) {
      void this.audio.play().catch((error: unknown) => {
        if (
          token === this.seekToken &&
          this.resumeAfterSeek &&
          (error as { name?: string } | null)?.name !== "AbortError"
        ) {
          this.resumeAfterSeek = false;
          this.onStatusChange?.("error");
        }
      });
    }
    return true;
  }

  stop(): void {
    this.seekToken += 1;
    this.pendingSeek = null;
    this.resumeAfterSeek = false;
    if (this.audio) {
      this.audio.pause();
      this.audio.removeEventListener("timeupdate", this.sync);
      this.audio.removeEventListener("loadedmetadata", this.handleLoadedMetadata);
      this.audio.removeEventListener("canplay", this.handleCanPlay);
      this.audio.removeEventListener("seeked", this.handleSeeked);
      this.audio.removeEventListener("play", this.handlePlay);
      this.audio.removeEventListener("pause", this.handlePause);
      this.audio.removeEventListener("ended", this.handleEnded);
      this.audio.removeEventListener("error", this.handleError);
      this.audio.removeAttribute("src");
      this.audio.load();
    }
    document.removeEventListener("visibilitychange", this.sync);
    if (this.url) URL.revokeObjectURL(this.url);
    for (const retiredUrl of this.retiredUrls) {
      URL.revokeObjectURL(retiredUrl);
    }
    this.audio = null;
    this.blob = null;
    this.url = null;
    this.retiredUrls = [];
    this.timeline = null;
    this.cueByteStarts = [];
    this.playbackOffsetSec = 0;
    this.lastStep = -1;
  }
}
