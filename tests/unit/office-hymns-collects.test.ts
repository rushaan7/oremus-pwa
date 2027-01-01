import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { LiturgicalDayInfo } from "@/lib/liturgy/calendar";
import { buildHour } from "@/lib/liturgy/office-engine";
import { OfficePackSchema } from "@/lib/liturgy/office-schema";

const readJson = (path: string) =>
  JSON.parse(readFileSync(path, "utf8")) as unknown;

const officePack = OfficePackSchema.parse(
  readJson("public/data/office/office-pack.json"),
);
const officeStarter = OfficePackSchema.parse(
  readJson("public/data/starter/office-starter.json"),
);

const options = {
  choirMode: false,
  showPostureCues: false,
  traditionalConclusion: false,
  includeTeDeum: false,
};

function stanzaChunks(lines: string[]): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (line === "") {
      if (current.length) chunks.push(current);
      current = [];
    } else {
      current.push(line);
    }
  }
  if (current.length) chunks.push(current);
  return chunks;
}

const MAJOR = "Psalterium/Special/Major Special.txt";
const MINOR = "Psalterium/Special/Minor Special.txt";
const NATIVITY = "Sancti/12-25.txt";
const PENT01 = "Tempora/Pent01-0.txt";

const EXPECTED_HYMNS: Record<
  string,
  {
    lines: number;
    stanzas: number;
    firstEn: string;
    firstLa: string;
    source: string;
  }
> = {
  "lauds-day0": { lines: 15, stanzas: 3, firstEn: "Lo, the dim shadows of the night are waning;", firstLa: "Ecce, jam noctis tenuátur umbra,", source: `${MAJOR} Hymnus Day0 Laudes` },
  "vespers-day0": { lines: 25, stanzas: 5, firstEn: "O blest Creator of the light,", firstLa: "Lucis Creátor óptime,", source: `${MAJOR} Hymnus Day0 Vespera` },
  "lauds-day1": { lines: 45, stanzas: 9, firstEn: "O splendour of God’s glory bright,", firstLa: "Splendor Patérnæ glóriæ,", source: `${MAJOR} Hymnus Day1 Laudes` },
  "vespers-day1": { lines: 25, stanzas: 5, firstEn: "O great Creator of the sky,", firstLa: "Imménse cæli Cónditor,", source: `${MAJOR} Hymnus Day1 Vespera` },
  "lauds-day2": { lines: 25, stanzas: 5, firstEn: "As the bird, whose clarion gay", firstLa: "Ales diéi núntius", source: `${MAJOR} Hymnus Day2 Laudes` },
  "vespers-day2": { lines: 25, stanzas: 5, firstEn: "Earth's mighty Maker, whose command", firstLa: "Tellúris alme Cónditor,", source: `${MAJOR} Hymnus Day2 Vespera` },
  "lauds-day3": { lines: 25, stanzas: 5, firstEn: "Day is breaking, dawn is bright:", firstLa: "Nox, et tenébræ, et núbila,", source: `${MAJOR} Hymnus Day3 Laudes` },
  "vespers-day3": { lines: 25, stanzas: 5, firstEn: "O God, whose hand hath spread the sky,", firstLa: "Cæli Deus sanctíssime,", source: `${MAJOR} Hymnus Day3 Vespera` },
  "lauds-day4": { lines: 25, stanzas: 5, firstEn: "See the golden sun arise!", firstLa: "Lux ecce surgit áurea,", source: `${MAJOR} Hymnus Day4 Laudes` },
  "vespers-day4": { lines: 25, stanzas: 5, firstEn: "O sovereign Lord of nature’s might,", firstLa: "Magnæ Deus poténtiæ,", source: `${MAJOR} Hymnus Day4 Vespera` },
  "lauds-day5": { lines: 30, stanzas: 6, firstEn: "O Christ, whose glory fills the heaven,", firstLa: "Ætérna cæli glória,", source: `${MAJOR} Hymnus Day5 Laudes` },
  "vespers-day5": { lines: 25, stanzas: 5, firstEn: "Maker of man, who from thy throne", firstLa: "Hóminis superne Cónditor,", source: `${MAJOR} Hymnus Day5 Vespera` },
  "lauds-day6": { lines: 20, stanzas: 4, firstEn: "The dawn is sprinkling in the east", firstLa: "Auróra jam spargit polum:", source: `${MAJOR} Hymnus Day6 Laudes` },
  "vespers-day6": { lines: 15, stanzas: 3, firstEn: "As fades the glowing orb of day,", firstLa: "Jam sol recédit ígneus:", source: `${MAJOR} Hymnus Day6 Vespera -> ${PENT01} Hymnus Vespera` },
  "lauds-christmas": { lines: 40, stanzas: 8, firstEn: "From lands that see the sun arise", firstLa: "A solis ortus cárdine", source: `${NATIVITY} Hymnus Laudes` },
  "vespers-christmas": { lines: 35, stanzas: 7, firstEn: "Jesus, the Ransomer of man,", firstLa: "Jesu, Redémptor ómnium,", source: `${NATIVITY} Hymnus Vespera` },
  "lauds-advent": { lines: 25, stanzas: 5, firstEn: "Hark, a herald voice is calling;", firstLa: "En clara vox redárguit", source: `${MAJOR} Hymnus Adv Laudes` },
  "vespers-advent": { lines: 30, stanzas: 6, firstEn: "Bright builder of the heavenly poles,", firstLa: "Creátor alme síderum,", source: `${MAJOR} Hymnus Adv Vespera` },
  "lauds-lent": { lines: 25, stanzas: 5, firstEn: "Jesu, salvation’s Sun Divine,", firstLa: "O sol salútis, íntimis,", source: `${MAJOR} Hymnus Quad Laudes` },
  "vespers-lent": { lines: 25, stanzas: 5, firstEn: "O kind Creator, bow thine ear", firstLa: "Audi, benígne Cónditor,", source: `${MAJOR} Hymnus Quad Vespera` },
  "lauds-easter": { lines: 30, stanzas: 6, firstEn: "The morn had spread her crimson rays,", firstLa: "Auróra cælum púrpurat,", source: `${MAJOR} Hymnus Pasch Laudes` },
  "vespers-easter": { lines: 40, stanzas: 8, firstEn: "At the Lamb’s high feast we sing", firstLa: "Ad régias Agni dapes,", source: `${MAJOR} Hymnus Pasch Vespera` },
  terce: { lines: 15, stanzas: 3, firstEn: "Come Holy Ghost who ever One", firstLa: "Nunc, Sancte, nobis, Spíritus,", source: `${MINOR} Hymnus Tertia` },
  sext: { lines: 15, stanzas: 3, firstEn: "O God of truth, O Lord of might,", firstLa: "Rector potens, verax Deus,", source: `${MINOR} Hymnus Sexta` },
  none: { lines: 15, stanzas: 3, firstEn: "O strength and stay upholding all creation,", firstLa: "Rerum, Deus, tenax vigor,", source: `${MINOR} Hymnus Nona` },
  compline: { lines: 15, stanzas: 3, firstEn: "Before the ending of the day,", firstLa: "Te lucis ante términum,", source: `${MINOR} Hymnus Completorium` },
  "compline-lent": { lines: 35, stanzas: 7, firstEn: "O Christ, who art the Light and Day,", firstLa: "Christe, qui lux es et dies,", source: `${MINOR} Hymnus Completorium Quad (Latin; English stanza-aligned)` },
  matins: { lines: 15, stanzas: 3, firstEn: "O God, by whose command is swayed", firstLa: "Summæ Parens cleméntiæ,", source: `${PENT01} Hymnus Matutinum` },
};

describe("complete Office hymns", () => {
  it("keeps all 28 DO-verified hymns complete, aligned and synchronized", () => {
    expect(Object.keys(officePack.hymns).sort()).toEqual(
      Object.keys(EXPECTED_HYMNS).sort(),
    );
    expect(officeStarter.hymns).toEqual(officePack.hymns);
    for (const [key, expected] of Object.entries(EXPECTED_HYMNS)) {
      const hymn = officePack.hymns[key];
      expect(hymn, key).toBeDefined();
      expect(hymn!.en.length, key).toBe(expected.lines);
      expect(hymn!.la.length, key).toBe(expected.lines);
      expect(hymn!.en[0], key).toBe(expected.firstEn);
      expect(hymn!.la[0], key).toBe(expected.firstLa);
      expect(hymn!.en.at(-1), key).toBe("Amen.");
      expect(hymn!.la.at(-1), key).toBe("Amen.");
      const enChunks = stanzaChunks(hymn!.en);
      const laChunks = stanzaChunks(hymn!.la);
      expect(enChunks.length, key).toBe(expected.stanzas);
      expect(laChunks.length, key).toBe(expected.stanzas);
      expect(enChunks.map((chunk) => chunk.length), key).toEqual(
        laChunks.map((chunk) => chunk.length),
      );
      expect(JSON.stringify(hymn), key).not.toMatch(/[@$&#]/);
    }
  });

  it("keeps the three formerly partial hymns complete in both languages", () => {
    for (const key of ["vespers-day6", "compline-lent", "matins"] as const) {
      const hymn = officePack.hymns[key];
      expect(hymn, key).toBeDefined();
      expect(hymn!.en.length, key).toBeGreaterThan(0);
      expect(hymn!.la.length, key).toBeGreaterThan(0);
      expect(stanzaChunks(hymn!.en).map((chunk) => chunk.length), key).toEqual(
        stanzaChunks(hymn!.la).map((chunk) => chunk.length),
      );
    }
    expect(officePack.hymns["compline-lent"]!.la).toHaveLength(35);
    expect(officePack.hymns["compline-lent"]!.la[0]).toBe(
      "Christe, qui lux es et dies,",
    );
    expect(officePack.hymns["matins"]!.la[0]).toBe("Summæ Parens cleméntiæ,");
    expect(officePack.hymns["vespers-day6"]!.la[0]).toBe(
      "Jam sol recédit ígneus:",
    );
  });
});

const EXPECTED_COLLECTS: Record<string, { firstEn: string; firstLa: string }> = {
  "advent-1": {
    firstEn: "Stir up, O Lord, we pray thee, thy strength, and come among us",
    firstLa: "Excita, quǽsumus, Dómine, poténtiam tuam, et veni:",
  },
  "advent-2": {
    firstEn: "Stir up our hearts, O Lord, to make ready the ways",
    firstLa: "Excita, Dómine, corda nostra ad præparándas Unigéniti tui vias:",
  },
  "advent-3": {
    firstEn: "O Lord, we beseech thee, mercifully incline thine ears",
    firstLa: "Aurem tuam, quǽsumus, Dómine, précibus nostris accómmoda:",
  },
  "advent-4": {
    firstEn: "Stir up, we beseech thee, O Lord, thy power, and come;",
    firstLa: "Excita, quǽsumus, Dómine, poténtiam tuam, et veni:",
  },
  christmas: {
    firstEn: "O Almighty and everlasting God, do Thou order all our actions",
    firstLa: "Omnípotens sempitérne Deus, dírige actus nostros in beneplácito tuo:",
  },
  lent: {
    firstEn: "O God, Who dost every year purge thy Church by the Fast of Forty Days",
    firstLa: "Deus, qui Ecclésiam tuam ánnua quadragesimáli observatióne puríficas:",
  },
  easter: {
    firstEn: "Grant, we beseech Thee, almighty God, that we who have celebrated the Paschal Feast",
    firstLa: "Præsta, quǽsumus, omnípotens Deus: ut qui paschália festa perégimus,",
  },
  ordinary: {
    firstEn: "Grant, O Lord, we beseech thee, that the course of this world",
    firstLa: "Da nobis, quǽsumus, Dómine: ut et mundi cursus pacífice",
  },
};

describe("seasonal example Office collects", () => {
  it("keeps the eight seasonal collect entries aligned and synchronized", () => {
    expect(Object.keys(officePack.collects).sort()).toEqual(
      Object.keys(EXPECTED_COLLECTS).sort(),
    );
    expect(officeStarter.collects).toEqual(officePack.collects);
    for (const [key, expected] of Object.entries(EXPECTED_COLLECTS)) {
      const collect = officePack.collects[key];
      expect(collect, key).toBeDefined();
      expect(collect!.en, key).toHaveLength(1);
      expect(collect!.la, key).toHaveLength(1);
      expect(collect!.en[0], key).toContain(expected.firstEn);
      expect(collect!.la[0], key).toContain(expected.firstLa);
      expect(JSON.stringify(collect), key).not.toMatch(/[@$&#]/);
    }
  });

  it("labels rendered collects as seasonal examples, not daily Propers", () => {
    const day: LiturgicalDayInfo = {
      date: "2026-01-13",
      id: "ordinary_time_1_tuesday",
      nameEn: "Tuesday of the First Week of Ordinary Time",
      nameLa: "Feria tertia, hebdomada prima per annum",
      rank: "WEEKDAY",
      rankNameEn: "Weekday",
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
    };
    const collect = buildHour(officePack, day, "lauds", options).find(
      (section) => section.kind === "collect",
    );
    expect(collect?.titleEn).toMatch(/Seasonal Example/i);
    expect(collect?.titleLa).toMatch(/Exemplum Temporale/i);
    expect(collect?.lines?.en.join(" ")).toContain("Grant, O Lord");
    const workspace = readFileSync(
      "src/components/office/OfficeWorkspace.tsx",
      "utf8",
    );
    expect(workspace).toContain("seasonal examples");
    expect(workspace).toContain("not the daily");
    expect(workspace).toContain("Proper collect");
  });
});
