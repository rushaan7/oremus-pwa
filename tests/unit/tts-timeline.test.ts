import { describe, it, expect } from "vitest";
import {
  buildTimeline,
  findCueAtTime,
  getStepStartTime,
  getUniqueClipRefs,
} from "../../src/lib/tts/timeline";
import { createSilenceFrames } from "../../src/lib/tts/player";

const clips = {
  ave: { file: "a.mp3", sha256: "x", byteLength: 1, frameCount: 100, durationSec: 2 },
  sil: { file: "s.mp3", sha256: "y", byteLength: 1, frameCount: 50, durationSec: 1 },
};

describe("timeline", () => {
  it("cues dedupe seams", () => {
    const { timeline } = buildTimeline(
      [
        { stepIndex: 0, clipIds: ["ave"], pauseRepeats: 1 },
        { stepIndex: 1, clipIds: ["ave"] },
      ],
      clips,
      { silenceClip: "sil" },
    );
    expect(timeline!.totalDurationSec).toBe(5);
    expect(getUniqueClipRefs(timeline!)).toEqual(["ave", "sil"]);
    expect(findCueAtTime(timeline!, 2)?.clipId).toBe("sil");
    expect(findCueAtTime(timeline!, -1)?.stepIndex).toBe(0);
    expect(findCueAtTime(timeline!, 99)?.stepIndex).toBe(1);
    expect(getStepStartTime(timeline!, 1)).toBe(3);
    expect(getStepStartTime(timeline!, 9)).toBeUndefined();
  });

  it("missing", () =>
    expect(buildTimeline([{ stepIndex: 0, clipIds: ["no"] }], clips).missing).toEqual([
      "no",
    ]));

  it("adds exact segment-gap frames only between segments of one prayer", () => {
    const { timeline } = buildTimeline(
      [
        { stepIndex: 0, clipIds: ["ave", "ave"] },
        { stepIndex: 1, clipIds: ["ave"] },
      ],
      clips,
      { segmentGapFrames: 25 },
    );
    expect(timeline!.totalDurationSec).toBeCloseTo(6.6);
    expect(timeline!.parts.map((part) => part.silenceFramesAfter)).toEqual([
      25, 0, 0,
    ]);
    expect(getStepStartTime(timeline!, 1)).toBeCloseTo(4.6);
  });

  it("creates valid 144-byte silent MP3 frames", () => {
    const frames = createSilenceFrames(25);
    expect(frames.byteLength).toBe(3600);
    for (let offset = 0; offset < frames.byteLength; offset += 144) {
      expect([...frames.slice(offset, offset + 4)]).toEqual([0xff, 0xf3, 0x64, 0xc4]);
    }
  });
});
