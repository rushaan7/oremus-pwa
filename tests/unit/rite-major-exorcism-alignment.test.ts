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
          expect(row.length, item.titleEn).toBeLessThanOrEqual(450);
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

  it("fills all formerly empty English rows in the affected sections", () => {
    for (const part of ["Antiphon", "John 1:1–14", "Profession of Faith", "Exorcism Formula III"]) {
      const item = section(part);
      expect(item.lines.en.every((line) => line.trim().length > 0), item.titleEn).toBe(true);
    }
    expect(section("Antiphon").lines.en[0]).toBeTruthy();
    expect(section("Antiphon").lines.en[2]).toBeTruthy();
    expect(section("John 1:1–14").lines.en[15]).toBeTruthy();
    expect(section("John 1:1–14").lines.en[17]).toBeTruthy();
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

  it("preserves curated spellings and the six male-base gender variants", () => {
    const allText = rite.sections.flatMap((item) => {
      const sets = item.variants ? Object.values(item.variants) : [item.lines];
      return [item.titleEn, item.titleLa, ...sets.flatMap((lines) => [...lines.en, ...lines.la])];
    }).join(" ");
    for (const exact of ["Domnum", "adiutorio", "eius", "Reppelle", "among", "amongst", "Saint Michael"]) {
      expect(allText).toContain(exact);
    }
    expect(allText).toMatch(/Spiritus Sancte/);
    expect(allText).toMatch(/Holy Spirit/);
    expect(rite.sections.filter((item) => item.variants)).toHaveLength(6);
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
