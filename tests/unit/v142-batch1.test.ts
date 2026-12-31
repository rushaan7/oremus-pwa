import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { invitatoryAntiphon } from "@/lib/liturgy/office-engine";
import type { LiturgicalDayInfo } from "@/lib/liturgy/calendar";
import { buildTimeline } from "@/lib/tts/timeline";

const day = (over: Partial<LiturgicalDayInfo>): LiturgicalDayInfo =>
  ({ nameEn: "", commons: [], ...over }) as LiturgicalDayInfo;

describe("invitatory antiphon", () => {
  it("Christmas incl Dec 26 never King of apostles", () => {
    const a = invitatoryAntiphon(day({ nameEn: "Saint Stephen, the First Martyr" }), "christmas");
    expect(a.en[0]).toContain("Christ is born");
    expect(a.la[0]).toContain("Christus natus est");
  });
  it.each([
    ["advent", "King who is to come"],
    ["lent", "tempted and suffered"],
    ["easter", "risen indeed"],
    ["ordinary", "Come, let us adore the Lord."],
  ])("%s antiphon", (season, text) => {
    expect(invitatoryAntiphon(day({}), season).en[0]).toContain(text);
  });
  it("Apostles feast in Ordinary Time keeps King of apostles", () => {
    const a = invitatoryAntiphon(day({ nameEn: "Saints Peter and Paul, Apostles" }), "ordinary");
    expect(a.en[0]).toContain("King of apostles");
  });
});

describe("calendar Ash Wednesday-Holy Saturday", () => {
  type CalRow = { id: string; nameEn: string; color: string };
  const cal = JSON.parse(readFileSync("public/data/liturgical-calendar.json", "utf8")) as Record<string, CalRow>;
  const byId = (id: string) =>
    Object.values(cal).filter((r) => r.id === id);
  it("names and colours", () => {
    for (const r of byId("ash_wednesday")) { expect(r.nameEn).toBe("Ash Wednesday"); expect(r.color).toBe("violet"); }
    for (const r of byId("thursday_after_ash_wednesday")) expect(r.nameEn).toBe("Thursday after Ash Wednesday");
    for (const r of byId("friday_after_ash_wednesday")) expect(r.nameEn).toBe("Friday after Ash Wednesday");
    for (const r of byId("saturday_after_ash_wednesday")) expect(r.nameEn).toBe("Saturday after Ash Wednesday");
    for (const r of byId("holy_thursday")) { expect(r.nameEn).toBe("Holy Thursday"); expect(r.color).toBe("white"); }
    for (const r of byId("holy_saturday")) { expect(r.nameEn).toBe("Holy Saturday/Easter Vigil"); expect(r.color).toBe("white"); }
    for (const r of Object.values(cal)) expect(r.nameEn).not.toContain("  ");
  });
});

describe("clipless steps", () => {
  const clip = { file: "x.mp3", sha256: "0", byteLength: 144, frameCount: 1, durationSec: 0.024 };
  it("timeline records clipless steps; Loreto installed vs not", () => {
    const uninstalled = buildTimeline(
      [{ stepIndex: 79, clipIds: ["a"] }, { stepIndex: 80, clipIds: [] }, { stepIndex: 81, clipIds: ["a"] }],
      { a: clip },
    ).timeline!;
    expect(uninstalled.cliplessSteps).toEqual([80]);
    expect(uninstalled.cues.map((c) => c.stepIndex)).toEqual([79, 81]);
    const installed = buildTimeline(
      [{ stepIndex: 79, clipIds: ["a"] }, { stepIndex: 80, clipIds: ["a"] }, { stepIndex: 81, clipIds: ["a"] }],
      { a: clip },
    ).timeline!;
    expect(installed.cliplessSteps).toEqual([]);
  });
});
