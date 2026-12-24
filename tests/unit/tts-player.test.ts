import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildTimeline } from "../../src/lib/tts/timeline";
import { TtsPlayer } from "../../src/lib/tts/player";
import type { TtsClip } from "../../src/lib/tts/packs";

vi.mock("../../src/lib/tts/packs", () => ({
  readClipBytes: async (clip: TtsClip) =>
    new ArrayBuffer(clip.byteLength ?? clip.bytes ?? 0),
}));

class MockAudio extends EventTarget {
  static instances: MockAudio[] = [];

  src: string;
  preload = "";
  playbackRate = 1;
  currentTime = 0;
  duration = Number.NaN;
  paused = true;
  ended = false;
  playCalls = 0;
  loadCalls = 0;

  constructor(src = "") {
    super();
    this.src = src;
    MockAudio.instances.push(this);
  }

  load() {
    this.loadCalls += 1;
    this.currentTime = 0;
    this.paused = true;
  }

  async play() {
    this.playCalls += 1;
    this.paused = false;
    this.ended = false;
    queueMicrotask(() => this.dispatchEvent(new Event("play")));
  }

  pause() {
    this.paused = true;
    this.dispatchEvent(new Event("pause"));
  }

  removeAttribute(name: string) {
    if (name === "src") this.src = "";
  }
}

const clips: Record<
  string,
  TtsClip & { byteLength: number; frameCount: number; durationSec: number }
> = {
  sign: {
    file: "sign.mp3",
    sha256: "sign",
    byteLength: 1440,
    frameCount: 100,
    durationSec: 2,
  },
  creed: {
    file: "creed.mp3",
    sha256: "creed",
    byteLength: 2880,
    frameCount: 200,
    durationSec: 4,
  },
  pater: {
    file: "pater.mp3",
    sha256: "pater",
    byteLength: 1440,
    frameCount: 100,
    durationSec: 2,
  },
};

function timeline() {
  const result = buildTimeline(
    [
      { stepIndex: 0, clipIds: ["sign"] },
      { stepIndex: 1, clipIds: ["creed"] },
      { stepIndex: 2, clipIds: ["pater"] },
    ],
    clips,
  );
  if (!result.timeline) throw new Error("timeline fixture failed");
  return result.timeline;
}

describe("TtsPlayer bead seeking", () => {
  const blobs: Blob[] = [];
  const revokeObjectURL = vi.fn();

  beforeEach(() => {
    MockAudio.instances = [];
    blobs.length = 0;
    revokeObjectURL.mockClear();
    vi.stubGlobal("Audio", MockAudio);
    vi.stubGlobal("document", new EventTarget());
    vi.stubGlobal("URL", {
      createObjectURL: (blob: Blob) => {
        blobs.push(blob);
        return `blob:mock-${blobs.length}`;
      },
      revokeObjectURL,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("swaps to a Blob slice at the target cue instead of seeking the whole Blob", async () => {
    const player = new TtsPlayer();
    const steps: number[] = [];
    player.onStepChange = (step) => steps.push(step);

    await player.prepare(timeline(), clips);
    expect(blobs.map((blob) => blob.size)).toEqual([5760]);
    expect(player.seekToStep(0)).toBe(true);
    await player.play();

    const audio = MockAudio.instances[0]!;
    audio.currentTime = 1.2;
    expect(player.seekToStep(1)).toBe(true);

    expect(audio.src).toBe("blob:mock-3");
    expect(blobs.at(-1)?.size).toBe(4320);
    expect(player.currentStep).toBe(1);
    expect(player.currentTime).toBe(2);
    expect(steps).toEqual([0, 1]);

    // A stale retained playhead from the previous source must not emit the
    // wrong step while the sliced source is still loading.
    audio.currentTime = 100;
    audio.dispatchEvent(new Event("timeupdate"));
    expect(steps).toEqual([0, 1]);

    audio.currentTime = 0.2;
    audio.dispatchEvent(new Event("canplay"));
    expect(player.currentTime).toBeCloseTo(2.2);
    expect(revokeObjectURL).toHaveBeenCalled();
  });

  it("coalesces rapid bead jumps to the latest target and preserves pause/rate", async () => {
    const player = new TtsPlayer();
    const steps: number[] = [];
    player.onStepChange = (step) => steps.push(step);

    await player.prepare(timeline(), clips);
    player.setPlaybackRate(1.25);
    expect(player.seekToStep(0)).toBe(true);
    await player.play();
    const audio = MockAudio.instances[0]!;
    expect(audio.playbackRate).toBe(1.25);

    expect(player.seekToStep(2)).toBe(true);
    expect(player.seekToStep(1)).toBe(true);
    expect(player.currentStep).toBe(1);
    expect(player.currentTime).toBe(2);
    expect(blobs.at(-1)?.size).toBe(4320);
    expect(steps).toEqual([0, 2, 1]);

    player.pause();
    const playCalls = audio.playCalls;
    expect(player.seekToStep(2)).toBe(true);
    expect(audio.playCalls).toBe(playCalls);
    expect(player.currentTime).toBe(6);
    expect(audio.playbackRate).toBe(1.25);

    await player.play();
    expect(audio.paused).toBe(false);
    expect(player.currentStep).toBe(2);
  });
});
