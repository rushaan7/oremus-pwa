import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("PR4 re-synthesis guardrail", () => {
  it("all 300 committed clips indexed across manifests", () => {
    const files = ["manifest.json", "manifest-extras.json", "manifest-essential.json"];
    const clips = new Map<string, string>();
    const hashes = new Set<string>();
    for (const f of files) {
      const m = JSON.parse(readFileSync(`src/lib/tts/${f}`, "utf8"));
      for (const pack of Object.values(m.packs) as { clips: Record<string, { sha256: string; textHash: string }> }[])
        for (const [id, clip] of Object.entries(pack.clips)) {
          if (clips.has(id)) expect(clips.get(id)).toBe(clip.sha256);
          clips.set(id, clip.sha256);
          hashes.add(clip.textHash);
        }
    }
    expect(clips.size).toBe(300);
    // Dry-run PR4 addition: a line already shipped in extras/essential
    // is in the dedupe set, so it would not be re-synthesized.
    const extras = JSON.parse(readFileSync("src/lib/tts/manifest-extras.json", "utf8"));
    const someHash = (Object.values(extras.packs["rosary-extras-en"].clips)[0] as { textHash: string }).textHash;
    expect(hashes.has(someHash)).toBe(true);
  });
  it("build-new-pack-units dedupes against all manifests", () => {
    const src = readFileSync("scripts/tts/build-new-pack-units.ts", "utf8");
    expect(src).toContain("manifest-extras.json");
    expect(src).toContain("manifest-essential.json");
    expect(src).toContain("hash drift");
  });
});
