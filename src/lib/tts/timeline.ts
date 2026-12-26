export interface ClipMeta {
  file: string;
  sha256: string;
  byteLength: number;
  frameCount: number;
  durationSec: number;
}

export interface StepInput {
  stepIndex: number;
  clipIds: string[];
  pauseRepeats?: number;
}

export interface Cue {
  startSec: number;
  endSec: number;
  stepIndex: number;
  clipId: string;
}

export interface TimelinePart {
  clipId: string;
  silenceFramesAfter: number;
}

export interface Timeline {
  cues: Cue[];
  clips: string[];
  parts: TimelinePart[];
  totalDurationSec: number;
  cliplessSteps: number[];
}

export const MP3_FRAME_DURATION_SEC = 0.024;

export function buildTimeline(
  steps: StepInput[],
  clips: Record<string, ClipMeta>,
  options: { segmentGapFrames?: number; silenceClip?: string } = {},
): { timeline?: Timeline; missing: string[] } {
  const missing: string[] = [];
  const cues: Cue[] = [];
  const flat: string[] = [];
  const parts: TimelinePart[] = [];
  const segmentGapFrames = Math.max(0, Math.floor(options.segmentGapFrames ?? 0));
  let time = 0;

  const push = (stepIndex: number, id: string, silenceFramesAfter = 0) => {
    const clip = clips[id];
    if (!clip || clip.frameCount <= 0 || clip.durationSec <= 0) {
      missing.push(id);
      return;
    }
    const gapSec = silenceFramesAfter * MP3_FRAME_DURATION_SEC;
    cues.push({
      startSec: time,
      endSec: time + clip.durationSec + gapSec,
      stepIndex,
      clipId: id,
    });
    flat.push(id);
    parts.push({ clipId: id, silenceFramesAfter });
    time += clip.durationSec + gapSec;
  };

  for (const step of steps) {
    step.clipIds.forEach((id, index) => {
      push(
        step.stepIndex,
        id,
        index < step.clipIds.length - 1 ? segmentGapFrames : 0,
      );
    });
    if (options.silenceClip) {
      for (let i = 0; i < (step.pauseRepeats ?? 0); i += 1) {
        push(step.stepIndex, options.silenceClip);
      }
    }
  }

  if (missing.length) return { missing };
  return {
    missing,
    timeline: { cues, clips: flat, parts, totalDurationSec: time, cliplessSteps: steps.filter((st) => !st.clipIds.length).map((st) => st.stepIndex) },
  };
}

export function findCueAtTime(timeline: Timeline, time: number): Cue | undefined {
  const clamped = Math.max(0, Math.min(time, timeline.totalDurationSec));
  return (
    timeline.cues.find((cue) => clamped >= cue.startSec && clamped < cue.endSec) ??
    timeline.cues[timeline.cues.length - 1]
  );
}

export function getStepStartTime(
  timeline: Timeline,
  stepIndex: number,
): number | undefined {
  return timeline.cues.find((cue) => cue.stepIndex === stepIndex)?.startSec;
}

export function getUniqueClipRefs(timeline: Timeline): string[] {
  return [...new Set(timeline.clips)];
}
