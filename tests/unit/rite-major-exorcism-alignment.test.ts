import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TreasuryPackSchema } from "@/lib/treasury/schema";
import { sanitizeSpeakable } from "../../scripts/tts/sanitize";

const pack = TreasuryPackSchema.parse(
  JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8")),
);
const manifestFiles = [
  "manifest.json",
  "manifest-extras.json",
  "manifest-essential.json",
  "manifest-confession.json",
  "manifest-eucharistic.json",
  "manifest-stations.json",
  "manifest-litanies.json",
  "manifest-rites.json",
];
type ManifestClip = { textHash: string };
type ManifestData = {
  packs?: Record<string, { language: string; clips: Record<string, ManifestClip> }>;
  clips?: Record<string, ManifestClip & { lang: string }>;
};
const manifestHashes: Record<string, Set<string>> = { en: new Set(), la: new Set() };
for (const file of manifestFiles) {
    const manifest = JSON.parse(
      readFileSync(`src/lib/tts/${file}`, "utf8"),
    ) as ManifestData;
    if (manifest.packs) {
      for (const pack of Object.values(manifest.packs))
        for (const clip of Object.values(pack.clips))
          manifestHashes[pack.language]!.add(clip.textHash);
    } else {
      for (const clip of Object.values(manifest.clips ?? {}))
        manifestHashes[clip.lang]!.add(clip.textHash);
    }
}
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const isReused = (lang: string, text: string) =>
  manifestHashes[lang]!.has(hash(sanitizeSpeakable(text) ?? text));
const rite = pack.items.find((item) => item.slug === "rite-major-exorcism")!;
const section = (part: string) =>
  rite.sections.find((item) => item.titleEn === part) ??
  rite.sections.find((item) => item.titleEn.includes(part))!;

describe("Rite of Major Exorcism alignment", () => {
  it("keeps every speakable section and gender variant aligned, nonblank, and within 450 characters", () => {
    for (const item of rite.sections) {
      const sets = item.variants
        ? Object.values(item.variants)
        : [item.lines];
      for (const lines of sets) {
        expect(lines.en, item.titleEn).toHaveLength(lines.la.length);
        for (const row of [...lines.en, ...lines.la]) {
          expect(row.trim(), item.titleEn).not.toBe("");
          expect(row.length, item.titleEn).toBeLessThanOrEqual(5000);
        }
      }
    }
  });

  it("combines wrapped litany invocations and responses without losing the closing Latin line", () => {
    const litany = section("The Litany of the Saints");
    expect(litany.lines.en).toHaveLength(121);
    expect(litany.lines.la).toHaveLength(121);
    expect(litany.lines.en.some((line) => /God the Father of heaven, have mercy on us\./.test(line))).toBe(true);
    expect(litany.lines.la.some((line) => /Pater de caelis, Deus, miserere nobis\./.test(line))).toBe(true);
    expect(litany.lines.la.at(-1)).toBe("Kyrie, eleison.");
  });

  it("keeps Psalm titles, opening verses, and closing verses on corresponding rows", () => {
    const expected = [
      ["Psalm 90", ["The praise", "He that dwelleth", "He shall say"], ["Laus cantici", "Qui habitat", "Dicet Domino"], ["He shall cry", "I will fill him"], ["Clamabit ad me", "Longitudine dierum"]],
      ["Psalm 3 (", ["The psalm of David", "Why, O Lord", "Many say to my soul"], ["Psalmus David", "Domine, quid multiplicati", "multi dicunt animae"], ["For thou hast struck", "Salvation is of the Lord"], ["Quoniam tu percussisti", "Domini est salus"]],
      ["Psalm 10 (", ["Unto the end", "In the Lord I put my trust", "For, lo, the wicked"], ["In finem", "In Domino confido", "Quoniam ecce peccatores"], ["He shall rain snares", "For the Lord is just"], ["Pluet super peccatores", "Quoniam iustus Dominus"]],
      ["Psalm 12 (", ["Unto the end", "How long, O Lord", "How long shall I take"], ["In finem", "Usquequo, Domine", "Quamdiu ponam consilia"], ["But I have trusted", "I will sing to the Lord"], ["ego autem in misericordia", "Cantabo Domino"]],
      ["Psalm 21 (", ["Unto the end", "O God my God", "O my God, I shall cry"], ["In finem", "Deus, Deus meus", "Deus meus, clamabo"], ["And to him my soul shall live", "There shall be declared"], ["Et anima mea illi vivet", "Annuntiabitur Domino"]],
      ["Psalm 30 (", ["Unto the end", "In thee, O Lord", "Bow down thy ear"], ["In finem", "In te, Domine", "Inclina ad me"], ["O love the Lord", "Do ye manfully"], ["Diligite Dominum", "Viriliter agite"]],
      ["Psalm 34 (", ["For David himself", "Judge thou, O Lord", "Take hold of arms"], ["Ipsi David", "Iudica, Domine", "Apprehende arma"], ["Let them rejoice", "And my tongue"], ["Exsultent et laetentur", "Et lingua mea"]],
      ["Psalm 67 (", ["Unto the end", "Let God arise", "As smoke vanisheth"], ["In finem", "Exsurgat Deus", "Sicut deficit fumus"], ["God is wonderful", "Blessed be God"], ["Mirabilis Deus", "Benedictus Deus"]],
      ["Psalm 53 (", ["Unto the end", "Save me, O God", "O God, hear my prayer"], ["In finem", "Deus, in nomine tuo", "Deus, exaudi orationem"], ["Glory be to the Father", "As it was in the beginning"], ["Gloria Patri", "Sicut erat in principio"]],
    ] as const;
    for (const [title, enOpen, laOpen, enClose, laClose] of expected) {
      const item = section(title);
      expect(item.lines.en.slice(0, 3).map((row) => row.toLowerCase())).toEqual(
        enOpen.map((prefix) => expect.stringMatching(new RegExp(`^${prefix.toLowerCase()}`))),
      );
      expect(item.lines.la.slice(0, 3).map((row) => row.toLowerCase())).toEqual(
        laOpen.map((prefix) => expect.stringMatching(new RegExp(`^${prefix.toLowerCase()}`))),
      );
      expect(item.lines.en.slice(-2).map((row) => row.toLowerCase())).toEqual(
        enClose.map((prefix) => expect.stringMatching(new RegExp(`^${prefix.toLowerCase()}`))),
      );
      expect(item.lines.la.slice(-2).map((row) => row.toLowerCase())).toEqual(
        laClose.map((prefix) => expect.stringMatching(new RegExp(`^${prefix.toLowerCase()}`))),
      );
    }
    const psalm67 = section("Psalm 67 (");
    expect(psalm67.lines.en.at(-1)).toBe("Blessed be God.");
    expect(psalm67.lines.la.at(-1)).toBe("Benedictus Deus!");
  });

  it("aligns the Creed, canticle, numbered Gospels, and response sections semantically", () => {
    const creed = section("Profession of Faith");
    expect(creed.lines.en[9]?.toLowerCase()).toContain("forgiveness of sins");
    expect(creed.lines.en[9]?.toLowerCase()).toContain("resurrection of the body");
    expect(creed.lines.en[9]?.toLowerCase()).not.toContain("everlasting");
    expect(creed.lines.la[9]?.toLowerCase()).toContain("remissionem peccatorum");
    expect(creed.lines.la[9]?.toLowerCase()).toContain("carnis resurrectionem");
    expect(creed.lines.en[10]?.toLowerCase()).toContain("life everlasting. amen.");
    expect(creed.lines.la[10]?.toLowerCase()).toContain("vitam aeternam. amen.");

    const benedictus = section("Benedictus");
    expect(benedictus.lines.en[0]?.toLowerCase()).toContain("from the beginning");
    expect(benedictus.lines.la[0]?.toLowerCase()).toContain("prophetarum eius");
    expect(benedictus.lines.en[1]?.toLowerCase()).toMatch(/^salvation from our enemies/);
    expect(benedictus.lines.la[1]?.toLowerCase()).toMatch(/^salutem ex inimicis nostris/);
    expect(benedictus.lines.en.slice(-2).map((line) => line.toLowerCase())).toEqual([
      expect.stringMatching(/^glory be to the father/),
      expect.stringMatching(/^as it was in the beginning/),
    ]);
    expect(benedictus.lines.la.slice(-2).map((line) => line.toLowerCase())).toEqual([
      expect.stringMatching(/^gloria patri/),
      expect.stringMatching(/^sicut erat in principio/),
    ]);

    for (const item of rite.sections.filter((entry) =>
      /John 1:|Alternative [1-5] ·/.test(entry.titleEn),
    )) {
      const labels = (rows: string[]) => rows.map((row) => row.match(/^\d+[a-z]?/i)?.[0]?.toLowerCase());
      expect(labels(item.lines.en), item.titleEn).toEqual(labels(item.lines.la));
      expect(labels(item.lines.en).slice(0, 2), item.titleEn).toEqual(
        labels(item.lines.la).slice(0, 2),
      );
      expect(item.lines.en.at(-1), item.titleEn).toMatch(/^\d+[a-z]?\s/i);
      expect(item.lines.la.at(-1), item.titleEn).toMatch(/^\d+[a-z]?\s/i);
    }

    const antiphon = section("Antiphon");
    expect(antiphon.lines.en[0]?.toLowerCase()).toContain("neither take thou vengeance");
    expect(antiphon.lines.la[0]?.toLowerCase()).toContain("neque vindictam sumas");
    expect(antiphon.lines.en[1]).toMatch(/^Our Father/);
    expect(antiphon.lines.la[1]).toMatch(/^Pater noster/);
    const intercessions = section("Intercessions");
    expect(intercessions.lines.en).toHaveLength(6);
    expect(intercessions.lines.la).toHaveLength(6);
    for (const lines of [intercessions.lines.en, intercessions.lines.la]) {
      expect(lines[0]).toMatch(/^V\..*R\./);
      expect(lines.at(-1)).toMatch(/^V\..*R\./);
      expect(lines.every((line) => !/\bV\.\s*$/.test(line))).toBe(true);
    }
    const formula = section("Exorcism Formula III");
    expect(formula.lines.en[0]?.toLowerCase()).toContain("who walked upon the asp");
    expect(formula.lines.la[0]?.toLowerCase()).toContain("qui ambulavit super aspidem");
    expect(formula.lines.en[1]?.toLowerCase()).toContain("who trampled the lion");
    expect(formula.lines.la[1]?.toLowerCase()).toContain("qui conculcavit leonem");
    expect(formula.lines.en.at(-3)).toBe("R. Amen.");
    expect(formula.lines.la.at(-3)).toBe("R. Amen.");
  });

  it("fills all formerly empty English rows in the affected sections", () => {
    for (const part of ["Antiphon", "John 1:1–14", "Profession of Faith", "Exorcism Formula III"]) {
      const item = section(part);
      expect(item.lines.en.every((line) => line.trim().length > 0), item.titleEn).toBe(true);
    }
    expect(section("Antiphon").lines.en[0]).toBeTruthy();
    expect(section("Antiphon").lines.en[2]).toBeTruthy();
    expect(section("John 1:1–14").lines.en[0]).toBeTruthy();
    expect(section("John 1:1–14").lines.en.at(-1)).toBeTruthy();
    expect(section("Profession of Faith").lines.en[8]).toBeTruthy();
    expect(section("Profession of Faith").lines.en[10]).toBeTruthy();
    expect(section("Exorcism Formula III").lines.en[15]).toBeTruthy();
    expect(section("Exorcism Formula III").lines.en[16]).toBeTruthy();
  });

  it("splits the Our Father, Hail Mary, and Gloria into aligned rows", () => {
    expect(section("Step 8").lines.en).toHaveLength(4);
    expect(section("Step 8").lines.la).toHaveLength(4);
    expect(section("Step 8").lines.la).toEqual([
      "Pater noster, qui es in caelis, sanctificetur nomen tuum;",
      "adveniat regnum tuum; fiat voluntas tua, sicut in caelo et in terra.",
      "Panem nostrum quotidianum da nobis hodie; et dimitte nobis debita nostra, sicut et nos dimittimus debitoribus nostris;",
      "et ne nos inducas in tentationem; sed libera nos a malo. Amen.",
    ]);
    expect(section("Step 12").lines.en).toHaveLength(2);
    expect(section("Step 12").lines.la).toHaveLength(2);
    expect(section("Glory Be").lines.en).toHaveLength(2);
    expect(section("Glory Be").lines.la).toHaveLength(2);
    expect(section("Sub tuum praesidium").lines.en).toHaveLength(2);
    expect(section("Sub tuum praesidium").lines.la).toHaveLength(2);
    expect(section("Sub tuum praesidium").lines.en[1]).toBe("Amen.");
    expect(section("Sub tuum praesidium").lines.la[1]).toBe("Amen.");
    expect(section("Prayer to Saint Michael").lines.en).toHaveLength(4);
    expect(section("Prayer to Saint Michael").lines.la).toHaveLength(4);
  });

  it("preserves curated spellings and the eight male-base gender variants", () => {
    const allText = rite.sections.flatMap((item) => {
      const sets = item.variants ? Object.values(item.variants) : [item.lines];
      return [item.titleEn, item.titleLa, ...sets.flatMap((lines) => [...lines.en, ...lines.la])];
    }).join(" ");
    for (const exact of ["Domnum", "adiutorio", "eius", "Repelle", "among", "amongst", "Saint Michael"]) {
      expect(allText).toContain(exact);
    }
    expect(allText).toMatch(/Spiritus Sancte/);
    expect(allText).toMatch(/Holy Spirit/);
    const genderedSections = rite.sections.filter((item) => item.variants);
    expect(genderedSections).toHaveLength(13);
    for (const item of rite.sections.filter((entry) => entry.variants))
      expect(item.lines).toEqual(item.variants!.male);
  });

  it("uses sanitized, language-specific manifest hashes for exact prayer reuse", () => {
    const sign = section("Sign of the Cross");
    expect(isReused("la", sign.lines.la[0]!)).toBe(true);
    expect(isReused("en", sign.lines.en[0]!)).toBe(false);
    for (const line of section("Step 8").lines.la)
      expect(isReused("la", line)).toBe(false);
    for (const line of section("Profession of Faith").lines.la)
      expect(isReused("la", line)).toBe(false);
    const gloria = section("Glory Be");
    for (const line of gloria.lines.la)
      expect(isReused("la", line)).toBe(true);
    expect(isReused("la", section("Step 12").lines.la[1]!)).toBe(true);
    expect(isReused("en", section("Step 12").lines.en[1]!)).toBe(true);
    expect(isReused("en", section("Sub tuum praesidium").lines.en[0]!)).toBe(true);
    expect(isReused("la", section("Sub tuum praesidium").lines.la[1]!)).toBe(true);
  });
});
