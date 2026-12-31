import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resolveSectionLines } from "@/lib/treasury/gender";
import { TreasuryPackSchema } from "@/lib/treasury/schema";

const pack = TreasuryPackSchema.parse(
  JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8")),
);
const rite = pack.items.find((item) => item.slug === "rite-major-exorcism")!;
const gendered = rite.sections.filter((section) => section.variants);
const originalGendered = gendered.filter((section) => !section.titleEn.startsWith("Supplementary"));
const text = (gender: "male" | "female") =>
  originalGendered
    .flatMap((section) => [
      ...section.variants![gender].en,
      ...section.variants![gender].la,
    ])
    .join(" ");

describe("Rite of Major Exorcism gender variants", () => {
  it("has structured variants in exactly eight sections", () => {
    expect(gendered).toHaveLength(13);
    expect(originalGendered).toHaveLength(8);
    expect(originalGendered.map((section) => section.titleEn)).toEqual([
      expect.stringContaining("Intercessions"),
      expect.stringContaining("Preparatory Prayer"),
      expect.stringContaining("Step 10"),
      expect.stringContaining("Prayer I"),
      expect.stringContaining("Exorcism Formula II"),
        expect.stringContaining("Prayer II"),
        expect.stringContaining("Exorcism Formula III"),
      expect.stringContaining("Prayer III"),
    ]);
    for (const section of gendered) {
      expect(section.lines).toEqual(section.variants!.male);
    }
  });

  it("male text has no feminine forms or parentheses", () => {
    const male = text("male");
    expect(male.replace(/\((make the sign of the cross[^)]*|fiat signum crucis[^)]*)\)/g, "")).not.toMatch(/[()]/);
    expect(male).not.toMatch(/\b(handmaid|ancillam|famula|munita|tuta|firmata|sincera|haec|quae|quam|Salvam)\b/);
    expect(male).not.toMatch(/\b(her|she)\b/);
    expect(male).toMatch(/munitus/);
    expect(male).toMatch(/tutus/);
    expect(male).toMatch(/firmatus/);
    expect(male).toMatch(/sincerus/);
  });

  it("female text has no masculine forms or parentheses", () => {
    const female = text("female");
    expect(female.replace(/\((make the sign of the cross[^)]*|fiat signum crucis[^)]*)\)/g, "")).not.toMatch(/[()]/);
    expect(female).not.toMatch(/\b(servum|famulum|famulus|munitus|tutus|firmatus|sincerus|hic|Salvum)\b/);
    for (const form of ["ancillam", "famula", "munita", "tuta", "firmata", "sincera", "haec", "quae", "quam"]) {
      expect(female).toContain(form);
    }
  });

  it("replaces N. with a trimmed name and keeps blank as N.", () => {
    for (const section of gendered) {
      const male = resolveSectionLines(section, "male", "  Michael  ");
      const female = resolveSectionLines(section, "female", " Maria ");
      const blank = resolveSectionLines(section, "female", "   ");
      expect([...male.en, ...male.la].join(" ")).not.toContain("N.");
      expect([...female.en, ...female.la].join(" ")).not.toContain("N.");
      expect(blank).toEqual(section.variants!.female);
    }
    const withName = gendered.filter((section) =>
      [...section.lines.en, ...section.lines.la].some((line) => line.includes("N.")),
    );
    expect(withName.length).toBeGreaterThan(0);
    for (const section of withName) {
      expect(resolveSectionLines(section, "male", "Michael").la.join(" ")).toContain("Michael");
      expect(resolveSectionLines(section, "female", "Maria").la.join(" ")).toContain("Maria");
    }
  });
});
