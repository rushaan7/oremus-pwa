import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readingHref } from "@/components/treasury/TreasuryViews";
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

describe("1962 daily Missal citation index", () => {
  it("contains a complete temporal cycle and major fixed feasts", () => {
    expect(Object.keys(index.temporal)).toHaveLength(54);
    expect(Object.keys(index.sanctoral)).toHaveLength(17);
    for (const entry of [
      ...Object.values(index.temporal),
      ...Object.values(index.sanctoral),
    ]) {
      for (const field of ["introit", "gradual", "epistle", "gospel"] as const) {
        expect(entry[field]).toBeTruthy();
        expect(entry[field]).not.toBe("0");
      }
    }
    expect(index.temporal.pent24!.titleEn).toContain("Last Sunday");
    expect(index.sanctoral["12-25"]!.gospel).toBe("John 1:1-14");
  });

  it("uses Vulgate Psalm numbering for links from the 1962 index", () => {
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
  });

  it("resolves Advent, Christmas, Lent, Easter and Pentecost across 2026-2032", () => {
    expect(resolved("2026-11-29")).toMatchObject({ key: "temporal:adv1" });
    expect(resolved("2026-12-25", { rank: "SOLEMNITY" })).toMatchObject({
      key: "sanctoral:12-25",
      gospel: "John 1:1-14",
    });
    expect(resolved("2026-02-18")).toMatchObject({ key: "temporal:ash-wednesday", weekdayFallback: false });
    expect(resolved("2026-04-05")).toMatchObject({ key: "temporal:pasc0", weekdayFallback: false });
    expect(resolved("2026-05-24")).toMatchObject({ key: "temporal:pasc7" });
    expect(resolved("2026-06-07")).toMatchObject({ key: "temporal:pent02" });
    expect(resolved("2026-07-31")).toMatchObject({ key: "temporal:pent09", weekdayFallback: true });
    expect(resolved("2026-08-07")).toMatchObject({ key: "temporal:pent10", weekdayFallback: true });
    expect(resolved("2027-03-28")).toMatchObject({ key: "temporal:pasc0" });
    expect(resolved("2028-04-16")).toMatchObject({ key: "temporal:pasc0" });
    expect(resolved("2030-04-21")).toMatchObject({ key: "temporal:pasc0" });
    expect(resolved("2032-03-28")).toMatchObject({ key: "temporal:pasc0" });
  });

  it("resolves major fixed solemnities and weekdays", () => {
    expect(resolved("2026-03-19")).toMatchObject({
      key: "sanctoral:03-19",
      epistle: "Sirach 45:1-6",
    });
    expect(resolved("2026-06-29")).toMatchObject({
      key: "sanctoral:06-29",
      gospel: "Matthew 16:13-19",
    });
    expect(resolved("2026-08-15")).toMatchObject({ key: "sanctoral:08-15" });
    expect(resolved("2026-12-08")).toMatchObject({
      key: "sanctoral:12-08",
      epistle: "Proverbs 8:22-35",
    });
    expect(resolved("2026-01-07")).toMatchObject({ key: "temporal:epi1" });
    expect(resolved("2026-02-23")).toMatchObject({ key: "temporal:quad1" });
  });

  it("resolves every civil day from 2026 through 2032 without gaps", () => {
    const start = Date.UTC(2026, 0, 1);
    const end = Date.UTC(2033, 0, 1);
    for (let ms = start; ms < end; ms += 86_400_000) {
      const date = new Date(ms).toISOString().slice(0, 10);
      const value = resolved(date);
      expect(value.gospel).toBeTruthy();
      expect(value.epistle).toBeTruthy();
    }
  });

  it("fetches the index on demand rather than importing it into the home bundle", () => {
    const loader = readFileSync("src/lib/treasury/missal-index.ts", "utf8");
    expect(loader).toContain('fetch("/data/missal/1962-index.json")');
    const view = readFileSync("src/components/treasury/TreasuryViews.tsx", "utf8");
    expect(view).toContain("loadMissalIndex");
    expect(view).not.toContain("readingsIndex");
  });
});
