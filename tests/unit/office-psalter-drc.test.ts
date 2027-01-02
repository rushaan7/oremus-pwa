import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OfficePackSchema } from "@/lib/liturgy/office-schema";

const WORD_RE = /[A-Za-z0-9\u00C0-\u024F]+(?:['’][A-Za-z0-9\u00C0-\u024F]+)*/g;

function norm(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’‘]/g, "'")
    .toLowerCase();
}

function tokens(text: string): string[] {
  return norm(text).match(WORD_RE) ?? [];
}

const office = OfficePackSchema.parse(
  JSON.parse(readFileSync("public/data/office/office-pack.json", "utf8")),
);
const starter = OfficePackSchema.parse(
  JSON.parse(readFileSync("public/data/starter/office-starter.json", "utf8")),
);
const bible = JSON.parse(
  readFileSync("public/data/bible/starter.json", "utf8"),
) as { versions: { DRC: { PSA: Record<string, string[]> } } };
const drc = bible.versions.DRC.PSA;

describe("Office Psalter DRC alignment", () => {
  it("matches every English Psalm 1-150 to the DRC starter after accounting for DO labels and superscriptions", () => {
    let titlePsalms = 0;
    let tokenCount = 0;
    for (let id = 1; id <= 150; id++) {
      const psalm = office.psalms[String(id)];
      const verses = drc[String(id)];
      expect(psalm, `Psalm ${id} present`).toBeDefined();
      expect(psalm!.kind, `Psalm ${id} kind`).toBe("psalm");
      expect(verses, `DRC Psalm ${id}`).toBeDefined();
      const officeTokens = tokens(psalm!.verses.map((verse) => verse.en).join(" "));
      const drcTokens = tokens(verses!.join(" "));
      tokenCount += officeTokens.length;
      expect(drcTokens.length, `Psalm ${id} token count`).toBeGreaterThanOrEqual(
        officeTokens.length,
      );
      const offset = drcTokens.length - officeTokens.length;
      if (offset > 0) titlePsalms++;
      expect(officeTokens, `Psalm ${id} DRC suffix`).toEqual(
        drcTokens.slice(offset),
      );
      for (const verse of psalm!.verses) {
        expect(verse.en, `${id}:${verse.ref} en`).not.toMatch(/\(\d+[a-z]?\)/);
        expect(verse.en, `${id}:${verse.ref} en`).not.toMatch(/\(bow head\)/i);
        expect(verse.en.trim(), `${id}:${verse.ref} en nonempty`).not.toBe("");
        expect(verse.la.trim(), `${id}:${verse.ref} la nonempty`).not.toBe("");
      }
    }
    expect(tokenCount).toBeGreaterThan(15000);
    expect(titlePsalms).toBeGreaterThan(90);
  });

  it("synchronizes office-starter and preserves Divinum Officium attribution", () => {
    for (const [id, psalm] of Object.entries(starter.psalms)) {
      expect(psalm, `starter Psalm ${id}`).toEqual(office.psalms[id]);
    }
    expect(starter.hymns).toEqual(office.hymns);
    expect(starter.collects).toEqual(office.collects);
    for (const pack of [office, starter]) {
      expect(pack.sourceLicense).toContain("Douay-Rheims");
      expect(pack.sourceLicense).toContain("Divinum Officium");
    }
    expect(office.psalms["20"]!.verses[0]!.en).toContain(
      "In thy strength, O Lord, the king shall joy",
    );
    expect(office.psalms["94"]!.verses[0]!.en).toContain(
      "Come let us praise the Lord with joy",
    );
    expect(office.psalms["127"]!.verses.map((verse) => verse.en).join(" ")).toContain(
      "Thy children as olive plants",
    );
    expect(Object.values(office.psalms).filter((psalm) => psalm.kind === "canticle")).toHaveLength(50);
  });

  it("records confirmed DRC typo corrections and a clean comparison report", () => {
    const corrections = JSON.parse(
      readFileSync("scripts/data/office-psalter-drc-corrections.json", "utf8"),
    ) as { corrections: { psalm: number; verse: number; to: string }[] };
    expect(corrections.corrections).toHaveLength(56);
    expect(corrections.corrections.find((c) => c.psalm === 11 && c.verse === 6)?.to).toContain(
      "I will set him in safety",
    );
    for (const correction of corrections.corrections) {
      const psalmText = (drc[String(correction.psalm)] ?? []).join(" ");
      expect(psalmText, `Psalm ${correction.psalm}:${correction.verse}`).toContain(
        correction.to,
      );
    }
    const report = readFileSync("docs/OFFICE_PSALTER_AUDIT.md", "utf8");
    expect(report).toContain("Unresolved non-DRC segments: 0");
    expect(report).toContain("Psalms compared: 150");
    const workspace = readFileSync(
      "src/components/office/OfficeWorkspace.tsx",
      "utf8",
    );
    expect(workspace).toContain("aligned to the bundled");
    expect(workspace).toContain("Divinum Officium");
    expect(workspace).not.toContain("not uniformly Douay-Rheims");
  });
});
