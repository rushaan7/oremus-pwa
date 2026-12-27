import { describe, expect, it } from "vitest";
import { allPackIds, isKnownPackId, packIds } from "../../src/lib/tts/pack-ids";
import { removePack } from "../../src/lib/tts/packs";
describe("packIds", () => {
  it("sixteen known packs", () => {
    expect(allPackIds).toHaveLength(16); expect(packIds.litanies.la).toBe("litanies-la"); expect(isKnownPackId("rites-en")).toBe(true);
    expect(packIds.rosaryCore.en).toBe("rosary-core-en");
    expect(isKnownPackId("rosary-extras-la")).toBe(true);
    expect(isKnownPackId("nope")).toBe(false);
  });
  it("removePack unknown id is a no-op status", async () => {
    const status = await removePack("nope", { packs: {} } as never);
    expect(status.state).not.toBe("installed");
  });
});
