import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isBundledScriptureRef, readingHref } from "@/components/treasury/TreasuryViews";
import type { LiturgicalDayInfo } from "@/lib/liturgy/calendar";
import {
  resolveMissalEntry,
  type MissalIndex,
} from "@/lib/treasury/missal-index";

const index = JSON.parse(
  readFileSync("public/data/missal/1962-index.json", "utf8"),
) as MissalIndex;

const day = (date: string, over: Partial<LiturgicalDayInfo> = {}): LiturgicalDayInfo => {
  const ms = Date.parse(`${date}T12:00:00Z`);
  return {
    date,
    id: "generic",
    nameEn: "",
    nameLa: "",
    rank: "WEEKDAY",
    rankNameEn: "Weekday",
    rankNameLa: "Feria",
    precedence: "",
    season: "ORDINARY_TIME",
    seasonNameEn: "Ordinary Time",
    seasonNameLa: "Per annum",
    color: "green",
    colorNameEn: "green",
    colorNameLa: "viridis",
    psalterWeek: 1,
    weekOfSeason: 1,
    sundayCycle: "YEAR_A",
    weekdayCycle: "YEAR_1",
    isHolyDayOfObligation: false,
    isSunday: new Date(ms).getUTCDay() === 0,
    commons: [],
    commemorations: [],
    ...over,
  } as LiturgicalDayInfo;
};

const resolved = (date: string, over: Partial<LiturgicalDayInfo> = {}) => {
  const value = resolveMissalEntry(day(date, over), index);
  expect(value, `${date} should resolve`).not.toBeNull();
  return value!;
};

const TEXT_FIELDS = [
  "introit",
  "collect",
  "epistle",
  "gradual",
  "gospel",
  "offertory",
  "secret",
  "preface",
  "communion",
  "postcommunion",
] as const;

describe("1962 daily lectionary table and Mass propers", () => {
  it("contains a complete day table for 2026 through 2032", () => {
    expect(index.schemaVersion).toBe(2);
    expect(index.range).toEqual({ start: "2026-01-01", end: "2032-12-31" });
    const expectedDays = Math.round(
      (Date.UTC(2033, 0, 1) - Date.UTC(2026, 0, 1)) / 86_400_000,
    );
    expect(Object.keys(index.days)).toHaveLength(expectedDays);
    expect(Object.keys(index.propers).length).toBeGreaterThanOrEqual(200);
    expect(Object.keys(index.temporal ?? {})).toHaveLength(54);
    expect(Object.keys(index.sanctoral ?? {})).toHaveLength(17);
  });

  it("resolves every civil date in 2026-2032 with all ten Mass propers", () => {
    const start = Date.UTC(2026, 0, 1);
    const end = Date.UTC(2033, 0, 1);
    for (let ms = start; ms < end; ms += 86_400_000) {
      const date = new Date(ms).toISOString().slice(0, 10);
      const value = resolved(date);
      expect(value.dayTitleEn, `${date} day title`).toBeTruthy();
      expect(value.titleEn, `${date} proper title`).toBeTruthy();
      expect(value.citations, `${date} citations`).toBeTruthy();
      for (const field of TEXT_FIELDS) {
        expect(value[field], `${date} ${field}`).toBeTruthy();
      }
    }
  });

  it("resolves traditional temporal and sanctoral days across seasons and years", () => {
    expect(resolved("2026-01-01")).toMatchObject({
      key: "sanctoral:01-01",
      kind: "sanctoral",
    });
    expect(resolved("2026-02-18")).toMatchObject({
      key: "temporal:ash-wednesday",
      weekdayFallback: false,
    });
    expect(resolved("2026-02-23")).toMatchObject({
      key: "temporal:quad1-1",
      weekdayFallback: false,
    });
    expect(resolved("2026-03-19")).toMatchObject({
      key: "sanctoral:03-19",
      kind: "sanctoral",
    });
    expect(resolved("2026-04-05")).toMatchObject({ key: "temporal:pasc0" });
    expect(resolved("2026-05-24")).toMatchObject({ key: "temporal:pasc7" });
    expect(resolved("2026-05-31")).toMatchObject({ key: "temporal:pent01" });
    expect(resolved("2026-06-07")).toMatchObject({ key: "temporal:pent02" });
    expect(resolved("2026-07-21")).toMatchObject({
      key: "temporal:pent08",
      weekdayFallback: true,
    });
    expect(resolved("2026-08-15")).toMatchObject({ key: "sanctoral:08-15" });
    expect(resolved("2026-11-01")).toMatchObject({ key: "sanctoral:11-01" });
    expect(resolved("2026-11-29")).toMatchObject({ key: "temporal:adv1" });
    expect(resolved("2026-12-25")).toMatchObject({
      key: "sanctoral:12-25",
      citations: { gospel: "John 1:1-14" },
    });
    expect(resolved("2026-12-25").gospel).toContain("In the beginning was the Word");
    expect(resolved("2027-03-28")).toMatchObject({ key: "temporal:pasc0" });
    expect(resolved("2028-04-16")).toMatchObject({ key: "temporal:pasc0" });
    expect(resolved("2030-04-21")).toMatchObject({ key: "temporal:pasc0" });
    expect(resolved("2032-03-28")).toMatchObject({ key: "temporal:pasc0" });
    expect(resolved("2026-02-02")).toMatchObject({ key: "sanctoral:02-02" });
  });

  it("uses Vulgate Psalm numbering and labels reference-only books", () => {
    expect(readingHref("Psalm 50:1-3", "vulgate")).toBe(
      "/bible/read?v=DRC&b=PSA&c=50",
    );
    expect(readingHref("Psalm 80", "vulgate")).toBe(
      "/bible/read?v=DRC&b=PSA&c=80",
    );
    expect(readingHref("Psalm 80")).toBe("/bible/read?v=DRC&b=PSA&c=79");
    expect(readingHref("Revelation 12:1", "vulgate")).toBe(
      "/bible/read?v=DRC&b=REV&c=12#v1",
    );
    expect(readingHref("4 Esdras 2:34-35", "vulgate")).toBe("/bible");
    expect(isBundledScriptureRef("Psalm 50:1-3")).toBe(true);
    expect(isBundledScriptureRef("Matthew 26:1-75")).toBe(true);
    expect(isBundledScriptureRef("Isaiah 55:6-11")).toBe(false);
    expect(isBundledScriptureRef("4 Esdras 2:34-35")).toBe(false);

    const lentMonday = resolved("2026-02-23");
    expect(lentMonday.citations.introit).toBe("Psalm 122:2");
    expect(readingHref(lentMonday.citations.introit, "vulgate")).toBe(
      "/bible/read?v=DRC&b=PSA&c=122",
    );
    expect(lentMonday.citations.gospel).toBe("Matthew 25:31-46");
    expect(isBundledScriptureRef(lentMonday.citations.gospel)).toBe(true);
    expect(isBundledScriptureRef(lentMonday.citations.epistle)).toBe(false);
  });

  it("keeps the legacy citation compatibility maps complete", () => {
    for (const entry of [
      ...Object.values(index.temporal ?? {}),
      ...Object.values(index.sanctoral ?? {}),
    ]) {
      for (const field of ["introit", "gradual", "epistle", "gospel"] as const) {
        expect(entry[field]).toBeTruthy();
        expect(entry[field]).not.toBe("0");
      }
    }
    expect(index.temporal?.pent24?.titleEn).toContain("Last Sunday");
    expect(index.sanctoral?.["12-25"]?.gospel).toBe("John 1:1-14");
  });

  it("returns null outside the bundled range and in the Missal fallback copy", () => {
    expect(resolveMissalEntry(day("2033-01-01"), index)).toBeNull();
    const loader = readFileSync("src/lib/treasury/missal-index.ts", "utf8");
    expect(loader).toContain('fetch("/data/missal/1962-index.json")');
    expect(loader).not.toContain("resolveMissalProper");
    expect(loader).toContain("weekdayFallback");
    const view = readFileSync("src/components/treasury/TreasuryViews.tsx", "utf8");
    expect(view).toContain("loadMissalIndex");
    expect(view).not.toContain("readingsIndex");
    expect(view).toContain("No 1962 Missal proper is bundled");
    expect(view).toContain("could not be loaded");
    expect(view).toContain("Postcommunion");
  });

  it("keeps the index fetched on demand rather than importing it into the home bundle", () => {
    const loader = readFileSync("src/lib/treasury/missal-index.ts", "utf8");
    expect(loader).toContain('fetch("/data/missal/1962-index.json")');
    expect(loader).not.toContain("resolveMissalProper");
    const view = readFileSync("src/components/treasury/TreasuryViews.tsx", "utf8");
    expect(view).toContain("loadMissalIndex");
    expect(view).not.toContain("readingsIndex");
  });
});
