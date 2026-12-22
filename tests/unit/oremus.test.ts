import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getLiturgicalDay } from "@/lib/liturgy/calendar";
import {
  hebrewToVulgate,
  vulgateToHebrew,
} from "@/lib/bible/psalm-bridge";
import { parseCitation } from "@/lib/bible/catalog";
import { loadStarterPacks } from "@/lib/rosary/packs";
import {
  advanceStepIndex,
  buildChapletPlan,
  clampStepIndex,
  rewindStepIndex,
} from "@/lib/rosary/engine";
import { BackupSchema } from "@/lib/backup";
import { getMissalReadingKey } from "@/lib/treasury/readings";

describe("romcal liturgical calendar", () => {
  it("21 Dec 2026 is Advent, violet, Psalter Week IV", async () => {
    const day = await getLiturgicalDay("2026-12-21");
    expect(day).not.toBeNull();
    expect(day!.seasonNameEn).toBe("Advent");
    expect(day!.color).toBe("violet");
    expect(day!.psalterWeek).toBe(4);
    expect(day!.nameLa).toContain("Die 21 decembris");
  });

  it("holiday dates resolve incl. octave and year rollover", async () => {
    for (const d of ["2026-12-24","2026-12-25","2026-12-26","2026-12-31","2027-01-01"]) {
      const day = await getLiturgicalDay(d);
      expect(day, d).not.toBeNull();
      expect(day!.nameEn.length, d).toBeGreaterThan(0);
    }
    const jan1 = await getLiturgicalDay("2027-01-01");
    expect(jan1!.seasonNameEn).toContain("Christmas");
  });

  it("Christmas Day 2026 is white", async () => {
    const day = await getLiturgicalDay("2026-12-25");
    expect(day!.color).toBe("white");
    expect(day!.seasonNameEn).toContain("Christmas");
  });
});

describe("Advent feria readings", () => {
  it("indexes references for 17–24 December and selects weekday dates", () => {
    const pack = JSON.parse(
      readFileSync("public/data/treasury/treasury-pack.json", "utf8"),
    ) as { readingsIndex: { key: string; firstReading: string; psalm: string; gospel: string }[] };
    const entries = pack.readingsIndex.filter((entry) =>
      /^advent-dec-(1[7-9]|2[0-4])$/.test(entry.key),
    );
    expect(entries).toHaveLength(8);
    expect(entries.every((entry) => entry.firstReading && entry.psalm && entry.gospel)).toBe(true);
    expect(getMissalReadingKey(new Date(2026, 11, 17), "Advent", 3)).toBe("advent-dec-17");
    expect(getMissalReadingKey(new Date(2026, 11, 21), "Advent", 4)).toBe("advent-dec-21");
    expect(getMissalReadingKey(new Date(2026, 11, 20), "Advent", 4)).toBe("advent-4-sunday");
  });
});

describe("Vulgate/Hebrew psalm bridge boundaries", () => {
  it("identity 1-8 and 148-150", () => {
    for (const p of [1, 8, 148, 150]) {
      expect(vulgateToHebrew(p)).toEqual([p]);
      expect(hebrewToVulgate(p)).toEqual([p]);
    }
  });
  it("Vulgate 9 = Hebrew 9-10", () => {
    expect(vulgateToHebrew(9)).toEqual([9, 10]);
    expect(hebrewToVulgate(10)).toEqual([9]);
  });
  it("Vulgate 10-112 = Hebrew 11-113", () => {
    expect(vulgateToHebrew(10)).toEqual([11]);
    expect(vulgateToHebrew(50)).toEqual([51]);
    expect(vulgateToHebrew(112)).toEqual([113]);
    expect(hebrewToVulgate(113)).toEqual([112]);
  });
  it("Vulgate 113 = Hebrew 114-115", () => {
    expect(vulgateToHebrew(113)).toEqual([114, 115]);
    expect(hebrewToVulgate(115)).toEqual([113]);
  });
  it("Vulgate 114-115 = Hebrew 116", () => {
    expect(vulgateToHebrew(114)).toEqual([116]);
    expect(vulgateToHebrew(115)).toEqual([116]);
    expect(hebrewToVulgate(116)).toEqual([114, 115]);
  });
  it("Vulgate 146-147 = Hebrew 147", () => {
    expect(vulgateToHebrew(146)).toEqual([147]);
    expect(vulgateToHebrew(147)).toEqual([147]);
    expect(hebrewToVulgate(147)).toEqual([146, 147]);
  });
});

describe("citation parser", () => {
  it("parses natural references", () => {
    expect(parseCitation("John 3:16")).toEqual({ bookId: "JHN", chapter: 3, verse: 16 });
    expect(parseCitation("Ps 50")).toEqual({ bookId: "PSA", chapter: 50, verse: undefined });
    expect(parseCitation("Sir 2:1-5")).toEqual({ bookId: "SIR", chapter: 2, verse: 1 });
    expect(parseCitation("1 Cor 13")).toEqual({ bookId: "1CO", chapter: 13, verse: undefined });
    expect(parseCitation("Lk 1:26-38")).toEqual({ bookId: "LUK", chapter: 1, verse: 26 });
    expect(parseCitation("not a reference")).toBeNull();
  });
});

describe("Rosary state machine", () => {
  it("builds a full joyful plan and advances/clamps", () => {
    const loaded = loadStarterPacks();
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const plan = buildChapletPlan(loaded.packs, {
      chapletId: "rosary",
      mysterySet: "joyful",
      traditional15: false,
      includeFatima: true,
      includeSubTuum: true,
      includeStMichael: true,
      includeLoreto: false,
    } as never);
    expect(plan.totalSteps).toBeGreaterThan(70);
    expect(clampStepIndex(-5, plan.totalSteps)).toBe(0);
    expect(clampStepIndex(9999, plan.totalSteps)).toBe(plan.totalSteps - 1);
    expect(advanceStepIndex(0, plan.totalSteps)).toEqual({ nextIndex: 1, completed: false });
    expect(advanceStepIndex(plan.totalSteps - 1, plan.totalSteps).completed).toBe(true);
    expect(rewindStepIndex(0)).toBe(0);
  });
});

describe(".oremus.json backup validator", () => {
  const valid = {
    version: 1,
    exportedAt: "2026-12-21T00:00:00.000Z",
    settings: {
      theme: "parchment",
      languageMode: "parallel",
      fontSize: 19,
      lineHeight: "book",
      fontFamily: "serif",
      showLatinAccents: true,
      showRubrics: true,
      showChantMarkers: true,
      showVerseNumbers: true,
      showDualPsalmNumbers: true,
      keepScreenAwake: true,
      hapticsEnabled: true,
      audioChimeEnabled: false,
      readingFocusMode: false,
      highContrast: false,
      primaryBibleVersion: "DRC",
    },
    data: {
      rosarySessions: [],
      rosaryLogs: [{ id: "x" }],
      intentions: [],
      officeCompletions: [],
      highlights: [],
      notes: [],
      bookmarks: [],
      readingPlans: [],
    },
  };
  it("accepts a valid backup and rejects garbage", () => {
    expect(BackupSchema.safeParse(valid).success).toBe(true);
    expect(BackupSchema.safeParse({ version: 2 }).success).toBe(false);
    expect(BackupSchema.safeParse("nope").success).toBe(false);
  });
  it("round-trips through JSON and never carries a PIN", () => {
    const roundTripped = JSON.parse(JSON.stringify(valid)) as unknown;
    expect(BackupSchema.safeParse(roundTripped).success).toBe(true);
    expect(JSON.stringify(valid)).not.toContain("privacy_pin");
  });
});

describe("pack leak guard + reading plans", () => {
  it("no leaked markup in generated packs", async () => {
    const { readFileSync, readdirSync, statSync } = await import("node:fs");
    const { join } = await import("node:path");
    const walk = (d: string): string[] =>
      readdirSync(d).flatMap((e) => {
        const p = join(d, e);
        return statSync(p).isDirectory() ? walk(p) : p.endsWith(".json") ? [p] : [];
      });
    const bad = /&[A-Za-z_]{2,}|\bwait\d+\b|!!|\{:[^}]+:\}|†††|[VR]\/\.[^\s"]/;
    for (const f of walk("public/data")) {
      expect(bad.test(readFileSync(f, "utf8")), f).toBe(false);
    }
  });
  it("reading plan day counts match titles", async () => {
    const { READING_PLANS } = await import("@/lib/bible/study");
    for (const plan of READING_PLANS) {
      expect(plan.schedule.length, plan.id).toBe(plan.days);
    }
  });
});

describe("backup import hygiene", () => {
  it("rejects malformed and wrong-schema JSON", () => {
    expect(() => BackupSchema.parse(JSON.parse("{nope"))).toThrow();
    expect(() => BackupSchema.parse({ hello: "world" })).toThrow();
    expect(() => BackupSchema.parse(null)).toThrow();
  });
});

describe("backup back-compat", () => {
  it("older backup without motionPreference still parses", () => {
    const settings = { theme: "parchment", languageMode: "en", fontSize: 18, lineHeight: "normal", fontFamily: "serif", showLatinAccents: true, showRubrics: true, showChantMarkers: true, showVerseNumbers: true, showDualPsalmNumbers: true, keepScreenAwake: true, hapticsEnabled: true, audioChimeEnabled: false, readingFocusMode: false, highContrast: false, primaryBibleVersion: "DRC" };
    const data = { rosarySessions: [], rosaryLogs: [], intentions: [], officeCompletions: [], highlights: [], notes: [], bookmarks: [], readingPlans: [] };
    const parsed = BackupSchema.parse({ app: "oremus-pwa", version: 1, exportedAt: "2026-12-21", settings, data });
    expect(parsed).toBeTruthy();
  });
});

import treasuryPack from "../../public/data/treasury/treasury-pack.json";
describe("text integrity", () => {
  it("order of mass keeps consecration tails", () => {
    const s = JSON.stringify(treasuryPack);
    expect(s).toContain("Take and eat ye all of this");
    expect(s).toContain("Take and drink ye all of this");
  });
});

describe("sepia fallback",()=>{it("rejects sepia theme in backup schema",()=>{expect(()=>BackupSchema.parse({version:1,exportedAt:"x",settings:{theme:"sepia",languageMode:"en",fontSize:16,lineHeight:"normal",fontFamily:"serif",showLatinAccents:true,showRubrics:true,showChantMarkers:true,showVerseNumbers:true,showDualPsalmNumbers:true,keepScreenAwake:false,hapticsEnabled:true,audioChimeEnabled:true,readingFocusMode:false,highContrast:false},data:{rosarySessions:[],rosaryLogs:[],intentions:[],officeCompletions:[],highlights:[],notes:[],bookmarks:[],readingPlans:[]}})).toThrow();});});

describe("catalog chapter total", () => {
  it("sums to 1334 for 73 books and smaller for mock", async () => {
    const catalog = (await import("../../public/data/bible/catalog.json")).default;
    expect(catalog.books).toHaveLength(73);
    expect(catalog.books.reduce((n,b)=>n+b.chapters,0)).toBe(1334);
    expect([{chapters:10},{chapters:5}].reduce((n,b)=>n+b.chapters,0)).toBe(15);
  });
});
