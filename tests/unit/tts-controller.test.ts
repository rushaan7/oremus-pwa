import { describe, expect, it } from "vitest";
import { loadStarterPacks } from "@/lib/rosary/packs";
import {
  buildChapletPlan,
  DEFAULT_CHAPLET_OPTIONS,
} from "@/lib/rosary/engine";
import {
  getClipIdsForStep,
  packIdForLanguage,
  TTS_MANIFEST,
  type TtsLanguage,
} from "@/lib/tts/controller";
import { buildTimeline, type ClipMeta } from "@/lib/tts/timeline";

function planFor(chapletId: "rosary" | "seven-sorrows") {
  const loaded = loadStarterPacks();
  expect(loaded.ok).toBe(true);
  if (!loaded.ok) throw new Error("starter packs failed to load");
  return buildChapletPlan(loaded.packs, {
    ...DEFAULT_CHAPLET_OPTIONS,
    chapletId,
    mysterySet: "sorrowful",
  });
}

describe("TTS versicle/response clip mapping", () => {
  it("speaks the Seven Sorrows versicle and shared response in sequence", () => {
    const plan = planFor("seven-sorrows");
    const step = plan.steps.find(
      (candidate) => candidate.prayerId === "seven-sorrows-versicle",
    );
    expect(step).toBeDefined();

    expect(getClipIdsForStep(plan, step!, "la")).toEqual([
      "seven-sorrows-versicle:la:0",
      "hail-holy-queen:la:3",
    ]);
    expect(getClipIdsForStep(plan, step!, "en")).toEqual([
      "seven-sorrows-versicle:en:0",
      "hail-holy-queen:en:3",
    ]);
  });

  it("binds both shared-response cues to the Seven Sorrows step", () => {
    const plan = planFor("seven-sorrows");
    const step = plan.steps.find(
      (candidate) => candidate.prayerId === "seven-sorrows-versicle",
    );
    const collect = plan.steps.find(
      (candidate) => candidate.prayerId === "seven-sorrows-collect",
    );
    expect(step).toBeDefined();
    expect(collect).toBeDefined();

    for (const language of ["la", "en"] as TtsLanguage[]) {
      const clipsById: Record<string, ClipMeta> = {};
      for (const clip of TTS_MANIFEST.packs[packIdForLanguage(language)]?.clips ?? []) {
        if (!clip.id) continue;
        clipsById[clip.id] = {
          file: clip.file,
          sha256: clip.sha256,
          byteLength: clip.byteLength ?? clip.bytes ?? 0,
          frameCount: clip.frameCount ?? 0,
          durationSec: clip.durationSec ?? 0,
        };
      }
      const { timeline, missing } = buildTimeline(
        [
          {
            stepIndex: step!.index,
            clipIds: getClipIdsForStep(plan, step!, language),
          },
          {
            stepIndex: collect!.index,
            clipIds: getClipIdsForStep(plan, collect!, language),
          },
        ],
        clipsById,
      );

      expect(missing).toEqual([]);
      expect(timeline!.cues.map((cue) => [cue.clipId, cue.stepIndex])).toEqual([
        [`seven-sorrows-versicle:${language}:0`, step!.index],
        [`hail-holy-queen:${language}:3`, step!.index],
        [`seven-sorrows-collect:${language}:0`, collect!.index],
      ]);
    }
  });

  it("keeps the standard Rosary closing versicle and response in sequence", () => {
    const plan = planFor("rosary");
    const step = plan.steps.find(
      (candidate) => candidate.prayerId === "hail-holy-queen",
    );
    expect(step).toBeDefined();

    expect(getClipIdsForStep(plan, step!, "la")).toEqual([
      "hail-holy-queen:la:0",
      "hail-holy-queen:la:1",
      "hail-holy-queen:la:2",
      "hail-holy-queen:la:3",
    ]);
    expect(getClipIdsForStep(plan, step!, "en")).toEqual([
      "hail-holy-queen:en:0",
      "hail-holy-queen:en:1",
      "hail-holy-queen:en:2",
      "hail-holy-queen:en:3",
    ]);
  });
});
