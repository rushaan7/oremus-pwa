import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BIBLE_BOOKS } from "@/lib/bible/catalog";
import {
  getLiturgicalDay,
  marianAntiphonForSeason,
  type LiturgicalDayInfo,
} from "@/lib/liturgy/calendar";
import { buildHour } from "@/lib/liturgy/office-engine";
import { OfficePackSchema } from "@/lib/liturgy/office-schema";
import { getMissalReadingKey } from "@/lib/treasury/readings";
import { readingHref } from "@/components/treasury/TreasuryViews";

const readJson = (path: string) =>
  JSON.parse(readFileSync(path, "utf8")) as unknown;

const officePack = OfficePackSchema.parse(
  readJson("public/data/office/office-pack.json"),
);
const officeStarter = OfficePackSchema.parse(
  readJson("public/data/starter/office-starter.json"),
);

describe("Wave 1 Easter regression", () => {
  it.each([
    ["2026-04-05", "YEAR_A"],
    ["2027-03-28", "YEAR_B"],
    ["2028-04-16", "YEAR_C"],
  ] as const)("%s is Easter Time and uses Regina Caeli", async (date, cycle) => {
    const day = await getLiturgicalDay(date);
    expect(day, date).not.toBeNull();
    expect(day!.season, date).toBe("EASTER_TIME");
    expect(day!.seasonNameEn, date).toBe("Easter Time");
    expect(day!.sundayCycle, date).toBe(cycle);
    expect(marianAntiphonForSeason(day!.season).id, date).toBe("regina-caeli");
  });

  it("serves the Easter Office collect and Regina Caeli at Compline", async () => {
    const day = await getLiturgicalDay("2026-04-05");
    expect(day).not.toBeNull();
    const sections = buildHour(officePack, day!, "compline", {
      choirMode: false,
      showPostureCues: false,
      traditionalConclusion: false,
      includeTeDeum: false,
    });
    const marian = sections.find((section) => section.kind === "marian");
    expect(marian?.titleEn).toBe("Regina Caeli");
    const collect = sections.find((section) => section.kind === "collect");
    expect(collect?.lines?.en.join(" ")).toMatch(/Paschal Feast/i);
  });
});

describe("Wave 1 Order of Mass", () => {
  const treasury = readJson("public/data/treasury/treasury-pack.json") as {
    items: {
      slug: string;
      sections: {
        titleEn: string;
        rubricEn?: string;
        lines: { en: string[]; la: string[] };
      }[];
    }[];
  };
  const mass = treasury.items.find((item) => item.slug === "order-of-mass")!;
  const massText = JSON.stringify(mass);

  it("contains the Words of Consecration in both languages", () => {
    expect(massText).toContain("FOR THIS IS MY BODY.");
    expect(massText).toContain("HOC EST ENIM CORPUS MEUM.");
    expect(massText).toContain(
      "FOR THIS IS THE CHALICE OF MY BLOOD OF THE NEW AND ETERNAL TESTAMENT",
    );
    expect(massText).toContain(
      "HIC EST ENIM CALIX SANGUINIS MEI, NOVI ET AETERNI TESTAMENTI",
    );
  });

  it("keeps every Order of Mass section aligned EN/LA and free of scrape artifacts", () => {
    for (const section of mass.sections) {
      expect(section.lines.en, section.titleEn).toHaveLength(
        section.lines.la.length,
      );
    }
    for (const artifact of [
      "HHe",
      "hHe",
      "tThe",
      " Dead ronounces",
      "contrition. e uncovers",
      "saying: eplacing",
      "aAt",
      "fingers. he words",
      "great Sacrifice. salm 25",
      "SINS. fter",
      "N.p",
      "N.b",
    ]) {
      expect(massText, artifact).not.toContain(artifact);
    }
  });
});

describe("Wave 1 Office data and engine", () => {
  it("has no raw Divinum Officium macros or empty English arrays", () => {
    for (const key of ["capitula", "versicles", "responsories", "hymns"] as const) {
      const text = JSON.stringify(officePack[key]);
      for (const marker of ["@:", "@Tempora", "@Psalterium"]) {
        expect(text, `${key}:${marker}`).not.toContain(marker);
      }
    }
    for (const key of [
      "sext-sunday",
      "sext-feria",
      "none-sunday",
      "none-feria",
    ]) {
      expect(officePack.capitula[key]?.en.length, key).toBeGreaterThan(0);
      expect(officePack.capitula[key]?.la.length, key).toBeGreaterThan(0);
    }
    for (const key of ["sext-sunday", "sext-feria", "none-sunday", "none-feria"]) {
      expect(officePack.versicles[key]?.en.length, key).toBeGreaterThan(0);
      expect(officePack.versicles[key]?.la.length, key).toBeGreaterThan(0);
    }
    expect(officePack.responsories["lauds-easter"]?.en.length).toBeGreaterThan(0);
    expect(officePack.hymns["vespers-day6"]?.en.length).toBeGreaterThan(0);
    expect(officePack.hymns["compline-lent"]?.en.length).toBeGreaterThan(0);
    expect(officePack.hymns["lauds-christmas"]?.en.length).toBeGreaterThan(0);
    expect(officePack.hymns["vespers-christmas"]?.en.length).toBeGreaterThan(0);
    expect(officePack.hymns["matins"]?.en.length).toBeGreaterThan(0);
    expect(officePack.collects["ordinary"]?.en.length).toBeGreaterThan(0);
    expect(officePack.ordinary["invitatory"]?.en.join(" ")).not.toMatch(/[_^+=]/);
    expect(officePack.ordinary["divinum-auxilium"]?.la).toHaveLength(2);
    const teDeum = officePack.ordinary["te-deum"]!;
    expect(teDeum.en.join(" ")).not.toContain("~");
    expect(teDeum.la.join(" ")).not.toContain("~");
    expect(teDeum.la.filter((line) => /^Et laudámus/i.test(line))).toHaveLength(1);
    expect(teDeum.la.join(" ")).toContain("numerári");
    expect(teDeum.la.join(" ")).not.toContain("munerári");
    for (const hour of Object.values(officePack.assignments)) {
      for (const day of Object.values(hour)) {
        for (const assignment of day) {
          expect(assignment.ref).toMatch(/^\d+(?:\(\d+-\d+\))?$/);
        }
      }
    }
  });

  it("keeps office-starter in sync with the runtime pack", () => {
    expect(officeStarter.capitula).toEqual(officePack.capitula);
    expect(officeStarter.versicles).toEqual(officePack.versicles);
    expect(officeStarter.responsories).toEqual(officePack.responsories);
    expect(officeStarter.hymns).toEqual(officePack.hymns);
    expect(officeStarter.ordinary).toEqual(officePack.ordinary);
    expect(officeStarter.collects).toEqual(officePack.collects);
    expect(officeStarter.assignments).toEqual(officePack.assignments);
  });

  it("uses the Ordinary collect and Matins hymn instead of Advent/Lauds fallbacks", () => {
    const day = {
      date: "2026-01-13",
      id: "feria",
      nameEn: "Tuesday of the First Week in Ordinary Time",
      nameLa: "Feria Tertia",
      rank: "FERIA",
      rankNameEn: "Feria",
      rankNameLa: "feria",
      precedence: "",
      season: "ORDINARY_TIME",
      seasonNameEn: "Ordinary Time",
      seasonNameLa: "Per annum",
      color: "green",
      colorNameEn: "green",
      colorNameLa: "viridis",
      psalterWeek: 1,
      weekOfSeason: 1,
      sundayCycle: "YEAR_2",
      weekdayCycle: "YEAR_2",
      isHolyDayOfObligation: false,
      isSunday: false,
      commons: [],
      commemorations: [],
    } as LiturgicalDayInfo;
    const options = {
      choirMode: false,
      showPostureCues: false,
      traditionalConclusion: false,
      includeTeDeum: false,
    };
    const lauds = buildHour(officePack, day, "lauds", options);
    const collect = lauds.find((section) => section.kind === "collect");
    expect(collect?.lines?.en.join(" ")).not.toMatch(/Stir up/i);
    expect(collect?.lines?.en.join(" ")).toMatch(/Grant, O Lord/i);
    const matins = buildHour(officePack, day, "matins", options);
    const hymn = matins.find((section) => section.id === "matins-hymn");
    expect(hymn?.lines?.en.join(" ")).toMatch(/O God, by whose command/i);
  });
});

describe("Wave 1 Bible starter and catalog", () => {
  const bible = readJson("public/data/bible/starter.json") as {
    versions: Record<string, Record<string, Record<string, string[]>>>;
  };

  it("keeps DRC and Clementine Vulgate verse counts equal in all starter chapters", () => {
    for (const book of ["MAT", "MRK", "LUK", "JHN", "PSA"]) {
      const drcBook = bible.versions.DRC![book]!;
      const vulgBook = bible.versions.VulgClementine![book]!;
      for (const chapter of Object.keys(drcBook)) {
        expect(
          vulgBook[chapter]?.length,
          `${book} ${chapter}`,
        ).toBe(drcBook[chapter]?.length);
      }
    }
  });

  it("removes the confirmed DRC OCR defects", () => {
    const drc = JSON.stringify(bible.versions.DRC);
    for (const defect of [
      "comedown",
      "visitest hi?",
      "remembered the:",
      "For till his judgments",
      "best regarded",
      "Any my tongue",
      "have been any bread",
      "and let the net which he hath hidden catch him: and let the net which he hath hidden catch him:",
    ]) {
      expect(drc, defect).not.toContain(defect);
    }
  });

  it("matches the catalog order and naming to BIBLE_BOOKS", () => {
    const catalog = readJson("public/data/bible/catalog.json") as {
      books: { id: string; name: string; chapters: number }[];
    };
    expect(catalog.books.map((book) => book.id)).toEqual(
      BIBLE_BOOKS.map((book) => book.id),
    );
    expect(catalog.books.map((book) => book.name)).toEqual(
      BIBLE_BOOKS.map((book) => book.nameEn),
    );
    expect(catalog.books.reduce((sum, book) => sum + book.chapters, 0)).toBe(
      1334,
    );
  });
});

describe("Wave 1 Rosary, missal and reading links", () => {
  it("adds 'out' to Luke 23:46 in the Rosary starter", () => {
    const rosary = JSON.stringify(readJson("public/data/starter/rosary.json"));
    expect(rosary).toContain("And Jesus crying out with a loud voice");
    expect(rosary).not.toContain("And Jesus crying with a loud voice");
  });

  it("maps normalized Hebrew Psalm numbers to the intended DRC Psalm", () => {
    expect(readingHref("Psalm 80")).toBe("/bible/read?v=DRC&b=PSA&c=79");
    expect(readingHref("Psalm 85")).toBe("/bible/read?v=DRC&b=PSA&c=84");
    expect(readingHref("Psalm 89")).toBe("/bible/read?v=DRC&b=PSA&c=88");
    expect(readingHref("Psalm 98")).toBe("/bible/read?v=DRC&b=PSA&c=97");
    expect(readingHref("Psalm 25")).toBe("/bible/read?v=DRC&b=PSA&c=24");
    expect(readingHref("Psalm 118")).toBe("/bible/read?v=DRC&b=PSA&c=117");
    expect(readingHref("Psalm 72")).toBe("/bible/read?v=DRC&b=PSA&c=71");
  });

  it("returns not-indexed instead of mislabeling unindexed days", () => {
    expect(
      getMissalReadingKey(new Date(2026, 11, 25), "Christmas Time", 1),
    ).toBe("christmas-day");
    expect(
      getMissalReadingKey(new Date(2026, 11, 26), "Christmas Time", 1),
    ).toBe("not-indexed");
    expect(getMissalReadingKey(new Date(2026, 3, 5), "Easter Time", 1)).toBe(
      "easter-sunday",
    );
    expect(getMissalReadingKey(new Date(2026, 3, 6), "Easter Time", 1)).toBe(
      "not-indexed",
    );
    expect(getMissalReadingKey(new Date(2026, 11, 1), "Advent", 1)).toBe(
      "not-indexed",
    );
  });
});
