import { describe, expect, it } from "vitest";
import { sanitizeSpeakable } from "../../scripts/tts/sanitize";
import {
  assertManifestValid,
  buildManifest,
  buildPack,
  loretoCueArrays,
  textHashOf,
} from "../../scripts/tts/manifest-builder";

describe("speakability sanitizer", () => {
  it("strips markers and role prefixes", () => {
    expect(sanitizeSpeakable("V/. The Angel of the Lord declared unto Mary.")).toBe(
      "The Angel of the Lord declared unto Mary.",
    );
    expect(sanitizeSpeakable("R/. And she conceived.")).toBe("And she conceived.");
    expect(sanitizeSpeakable("Ant. Salve, Regina * †")).toBe("Salve, Regina");
    expect(sanitizeSpeakable("Meditation: Consider her sorrow.")).toBe(
      "Consider her sorrow.",
    );
    expect(sanitizeSpeakable("Priest: Dominus vobiscum.")).toBe("Dominus vobiscum.");
  });
  it("excludes rubrics, placeholders and checklist items", () => {
    expect(sanitizeSpeakable("~")).toBeNull();
    expect(sanitizeSpeakable("Remember ~ in thy prayers.")).toBeNull();
    expect(sanitizeSpeakable("")).toBeNull();
    expect(sanitizeSpeakable("[All kneel]")).toBeNull();
    expect(sanitizeSpeakable("Have I prayed?", { exclude: true })).toBeNull();
  });
});

describe("schema v2 manifest builder", () => {
  const clip = (text: string, input: string) => ({
    file: `en-bm_george/${textHashOf(text).slice(0, 16)}-abc.mp3`,
    sha256: "a".repeat(64),
    bytes: 144,
    byteLength: 144,
    frameCount: 1,
    durationSec: 0.024,
    textHash: textHashOf(text),
    inputHash: input,
  });
  it("collision gate rejects one text with two synthesis inputs", () => {
    const pack = buildPack({
      language: "en",
      voice: "bm_george",
      legacyPackId: "en-bm_george",
      clips: { "clip:a": clip("Amen.", "stress-1"), "clip:b": clip("Amen.", "stress-2") },
      cues: { "cue:prayer:x:en:1": ["clip:a"] },
    });
    expect(() => buildManifest({ "rosary-core-en": pack })).toThrow(
      /different synthesis inputs/,
    );
  });
  it("loreto combined lines reuse call+response clip arrays", () => {
    const cues = loretoCueArrays(
      [{ call: "Sancta Maria,", response: "Ora pro nobis." }],
      "la",
      (text) => `clip:${textHashOf(text).slice(0, 16)}`,
    );
    const [key, clipIds] = Object.entries(cues)[0]!;
    expect(key).toMatch(/^cue:litany:litany-of-loreto:la:/);
    expect(clipIds).toEqual([
      `clip:${textHashOf("Sancta Maria,").slice(0, 16)}`,
      `clip:${textHashOf("Ora pro nobis.").slice(0, 16)}`,
    ]);
  });
  it("assertManifestValid rejects wrong cache name", () => {
    expect(() =>
      assertManifestValid({
        schemaVersion: 2,
        status: "approved",
        cacheName: "other",
        packs: {},
      }),
    ).toThrow(/cacheName/);
  });
});
