import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getLiturgicalDay, type LiturgicalDayInfo } from "@/lib/liturgy/calendar";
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

describe("resolved Office commons", () => {
  it("resolves all 29 commons in both runtime and starter packs without raw markers", () => {
    expect(officePack.commons).toHaveLength(29);
    expect(officeStarter.commons).toEqual(officePack.commons);
    for (const entry of officePack.commons) {
      expect(JSON.stringify(entry), entry.id).not.toMatch(/[@$&#]/);
      for (const field of [
        "antiphonsVespers",
        "hymnVespers",
        "antiphonsLauds",
      ] as const) {
        const value = entry[field];
        if (!value) continue;
        expect(value.en.length, `${entry.id}.${field} en`).toBeGreaterThan(0);
        expect(value.la.length, `${entry.id}.${field} la`).toBeGreaterThan(0);
        expect(value.en.length, `${entry.id}.${field}`).toBe(value.la.length);
      }
    }
  });

  it("copies same-common and referenced claim antiphons into both languages", () => {
    const byId = new Map(officePack.commons.map((entry) => [entry.id, entry]));
    for (const id of ["c1", "c1p", "c2", "c3", "c4", "c5"]) {
      const entry = byId.get(id)!;
      expect(entry.antiphonsLauds, id).toEqual(entry.antiphonsVespers);
    }
    for (const id of ["c6", "c7", "c8"]) {
      const entry = byId.get(id)!;
      expect(entry.antiphonsLauds?.en.join(" "), id).not.toContain(";;");
      expect(entry.antiphonsLauds?.la.join(" "), id).not.toContain(";;");
      expect(entry.antiphonsLauds?.en.length, id).toBe(entry.antiphonsVespers?.en.length);
    }
    expect(byId.get("c2p")?.hymnVespers).toEqual(byId.get("c2")?.hymnVespers);
    expect(byId.get("c10")?.hymnVespers).toEqual(byId.get("c11")?.hymnVespers);
    expect(byId.get("c10")?.antiphonsLauds).toEqual(byId.get("c11")?.antiphonsLauds);
  });

  it("expands Divinum Officium sections and line substitutions", () => {
    const byId = new Map(officePack.commons.map((entry) => [entry.id, entry]));

    const c3p = byId.get("c3p")!.hymnVespers!;
    expect(c3p.en.join(" ")).toContain("O glorious King of martyr hosts");
    expect(c3p.la.join(" ")).toContain("Rex glorióse Mártyrum");
    expect(c3p.en[0]).not.toMatch(/^v\./);
    expect(c3p.la[0]).not.toMatch(/^\{:/);

    const c11Vespers = byId.get("c11")!.antiphonsVespers!;
    expect(c11Vespers.en.join(" ")).toContain("While the King sitteth at his table");
    expect(c11Vespers.en.join(" ")).toContain("I am black but comely");
    expect(c11Vespers.la.join(" ")).toContain("Dum esset Rex");
    expect(c11Vespers.en.join(" ")).not.toContain("@");
    const c11Lauds = byId.get("c11")!.antiphonsLauds!;
    expect(c11Lauds.en.join(" ")).toContain("His left hand");
    expect(c11Lauds.la.join(" ")).toContain("Læva ejus");
    expect(c11Lauds.en.join(" ")).not.toContain(";;");
    expect(c11Lauds.la.join(" ")).not.toContain(";;");

    const c9Lauds = byId.get("c9")!.antiphonsLauds!;
    expect(c9Lauds.en.join(" ")).toContain("The bones which thou hast broken");
    expect(c9Lauds.la.join(" ")).toContain("Exsultábunt Dómino");
    expect(c9Lauds.en.join(" ")).toContain(";;148;149;150");
    expect(c9Lauds.la.join(" ")).toContain(";;148;149;150");
  });
});

describe("Office common wiring in buildHour", () => {
  it("uses the Blessed Virgin Mary common for Vespers and Lauds", async () => {
    const day = await getLiturgicalDay("2026-11-21");
    expect(day).not.toBeNull();
    expect(day!.commons).toEqual(["BlessedVirginMary"]);
    const c11 = officePack.commons.find((entry) => entry.id === "c11")!;

    const vespers = buildHour(officePack, day!, "vespers", options);
    const vespersHymn = vespers.find((section) => section.id === "hymn");
    expect(vespersHymn?.lines).toEqual(c11.hymnVespers);
    const vespersPsalms = vespers.filter((section) => section.kind === "psalm");
    expect(vespersPsalms[0]?.antiphon?.en).toContain("While the King sitteth");
    expect(vespersPsalms[0]?.antiphon?.la).toContain("Dum esset Rex");
    expect(vespersPsalms[0]?.antiphon?.en).not.toContain(";;");

    const lauds = buildHour(officePack, day!, "lauds", options);
    const laudsPsalms = lauds.filter((section) => section.kind === "psalm");
    expect(laudsPsalms[0]?.antiphon?.en).toContain("While the King sitteth");
    expect(laudsPsalms[1]?.antiphon?.en).toContain("His left hand");
    const laudsHymn = lauds.find((section) => section.id === "hymn");
    const fallbackLauds = buildHour(
      officePack,
      { ...day!, commons: [] },
      "lauds",
      options,
    );
    expect(laudsHymn?.lines).toEqual(
      fallbackLauds.find((section) => section.id === "hymn")?.lines,
    );
  });

  it("uses the virgin martyr common for a saint day with clear commons", async () => {
    const day = await getLiturgicalDay("2026-01-21");
    expect(day).not.toBeNull();
    expect(day!.commons).toEqual(["VirginMartyrs", "Virgins"]);
    const c6 = officePack.commons.find((entry) => entry.id === "c6")!;
    const vespers = buildHour(officePack, day!, "vespers", options);
    expect(vespers.find((section) => section.id === "hymn")?.lines).toEqual(
      c6.hymnVespers,
    );
    const psalms = vespers.filter((section) => section.kind === "psalm");
    expect(psalms[0]?.antiphon?.en).toBe(
      c6.antiphonsVespers!.en[0]!.split(";;")[0]!.trim(),
    );
    expect(psalms[0]?.antiphon?.la).toBe(
      c6.antiphonsVespers!.la[0]!.split(";;")[0]!.trim(),
    );
  });

  it("keeps the season/hour fallback when no common applies or mapping is ambiguous", async () => {
    const day = await getLiturgicalDay("2026-02-06");
    expect(day).not.toBeNull();
    expect(day!.commons).toEqual(["Martyrs"]);
    const ambiguous = buildHour(officePack, day!, "vespers", options);
    const fallback = buildHour(
      officePack,
      { ...day!, commons: [] },
      "vespers",
      options,
    );
    expect(ambiguous).toEqual(fallback);

    const base = (await getLiturgicalDay("2026-01-13"))!;
    const synthetic = (
      commons: string[],
      rank = "MEMORIAL",
    ): LiturgicalDayInfo => ({ ...base, commons, rank });
    const clear = buildHour(
      officePack,
      synthetic(["Bishops"], "MEMORIAL"),
      "vespers",
      options,
    );
    const clearFallback = buildHour(
      officePack,
      synthetic([], "MEMORIAL"),
      "vespers",
      options,
    );
    expect(clear).not.toEqual(clearFallback);
    for (const commons of [
      ["Martyrs", "Bishops"],
      ["PopeOrBishop"],
      ["HolyWomen"],
      ["MercyWorkers"],
      ["Martyrs", "Pastors"],
      ["Martyrs", "Missionaries"],
    ]) {
      expect(
        buildHour(officePack, synthetic(commons), "vespers", options),
        commons.join("+"),
      ).toEqual(clearFallback);
    }
    expect(
      buildHour(
        officePack,
        synthetic(["BlessedVirginMary"], "WEEKDAY"),
        "vespers",
        options,
      ),
    ).toEqual(clearFallback);
  });
});
