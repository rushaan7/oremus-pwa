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
import { packClipEntries, resolveCueClipIds } from "@/lib/tts/packs";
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

    for (const language of ["la", "en"] as TtsLanguage[]) {
      const ids = getClipIdsForStep(plan, step!, language);
      expect(ids).toHaveLength(2);
      expect(ids[0]).toMatch(new RegExp(`^clip:${language}:`));
      // Second clip is the shared response, resolved via the cue map and
      // identical to the Hail Holy Queen cue's final clip. No hardcoded alias.
      const hail = resolveCueClipIds(
        TTS_MANIFEST.packs[packIdForLanguage(language)],
        `cue:prayer:hail-holy-queen:${language}:`,
      );
      expect(ids[1]).toBe(hail.at(-1));
    }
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
      for (const [clipId, clip] of packClipEntries(
        TTS_MANIFEST.packs[packIdForLanguage(language)],
      )) {
        clipsById[clipId] = {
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
      expect(timeline!.cues.map((cue) => cue.stepIndex)).toEqual([
        step!.index,
        step!.index,
        collect!.index,
      ]);
      expect(timeline!.cues.map((cue) => cue.clipId)).toEqual([
        ...getClipIdsForStep(plan, step!, language),
        ...getClipIdsForStep(plan, collect!, language),
      ]);
    }
  });

  it("keeps the standard Rosary closing versicle and response in sequence", () => {
    const plan = planFor("rosary");
    const step = plan.steps.find(
      (candidate) => candidate.prayerId === "hail-holy-queen",
    );
    expect(step).toBeDefined();

    for (const language of ["la", "en"] as TtsLanguage[]) {
      const ids = getClipIdsForStep(plan, step!, language);
      expect(ids).toHaveLength(4);
      expect(new Set(ids).size).toBe(4);
      expect(ids.every((id) => id.startsWith(`clip:${language}:`))).toBe(true);
    }
  });
});
