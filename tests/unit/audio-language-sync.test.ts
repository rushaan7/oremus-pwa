import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { useSettingsStore } from "@/lib/store/settings";
import {
  applyAudioLanguage,
  resolveAudioLanguage,
} from "@/lib/tts/language-sync";
import { resolveSectionLines } from "@/lib/treasury/gender";
import { TreasuryPackSchema } from "@/lib/treasury/schema";

const pack = TreasuryPackSchema.parse(
  JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8")),
);
const nicene = pack.items.find((item) => item.slug === "nicene-creed")!;
const exorcism = pack.items.find((item) => item.slug === "rite-major-exorcism")!;
const genderedExorcism = exorcism.sections.filter((section) => section.variants);

describe("audio language sync across non-Rosary readers", () => {
  beforeEach(() => {
    useSettingsStore.setState({
      languageMode: "en",
      ttsParallelLanguage: "en",
      ttsVoiceId: "",
    });
  });

  it("toggling audio LA → EN updates the Nicene Creed reader text language", () => {
    const section = nicene.sections[0]!;

    const laResult = applyAudioLanguage("la");
    expect(laResult).toEqual({
      languageMode: "la",
      ttsParallelLanguage: "la",
    });
    expect(useSettingsStore.getState().languageMode).toBe("la");
    const latinLines = resolveSectionLines(section, "male", "");
    expect(latinLines.la).toEqual(section.lines.la);
    expect(latinLines.la.join(" ")).toContain("Credo in unum Deum");

    const enResult = applyAudioLanguage("en");
    expect(enResult).toEqual({
      languageMode: "en",
      ttsParallelLanguage: "en",
    });
    expect(useSettingsStore.getState().languageMode).toBe("en");
    const englishLines = resolveSectionLines(section, "male", "");
    expect(englishLines.en).toEqual(section.lines.en);
    expect(englishLines.en.join(" ")).toContain("I believe in one God");
  });

  it("keeps Parallel selected while switching only the spoken side", () => {
    useSettingsStore.setState({
      languageMode: "parallel",
      ttsParallelLanguage: "en",
    });
    expect(resolveAudioLanguage("parallel", "en")).toBe("en");
    expect(resolveAudioLanguage("parallel", "la")).toBe("la");
    expect(resolveAudioLanguage("en", "la")).toBe("en");
    expect(resolveAudioLanguage("la", "en")).toBe("la");

    const result = applyAudioLanguage("la");
    expect(result).toEqual({
      languageMode: "parallel",
      ttsParallelLanguage: "la",
    });
    expect(useSettingsStore.getState().languageMode).toBe("parallel");
    expect(useSettingsStore.getState().ttsParallelLanguage).toBe("la");
  });

  it("keeps the Rite of Major Exorcism gendered sections and N. substitution aligned across audio toggles", () => {
    expect(genderedExorcism).toHaveLength(13);
    const withNameEn = genderedExorcism.filter((section) =>
      section.lines.en.some((line) => line.includes("N.")),
    );
    const withNameLa = genderedExorcism.filter((section) =>
      section.lines.la.some((line) => line.includes("N.")),
    );
    expect(withNameEn.length).toBeGreaterThan(0);
    expect(withNameLa.length).toBeGreaterThan(0);

    applyAudioLanguage("la");
    expect(useSettingsStore.getState().languageMode).toBe("la");
    for (const section of withNameLa) {
      const resolved = resolveSectionLines(section, "female", "Maria");
      expect(resolved.la.join(" ")).not.toContain("N.");
      expect(resolved.la.join(" ")).toContain("Maria");
    }

    applyAudioLanguage("en");
    expect(useSettingsStore.getState().languageMode).toBe("en");
    for (const section of withNameEn) {
      const resolved = resolveSectionLines(section, "female", "Maria");
      expect(resolved.en.join(" ")).not.toContain("N.");
      expect(resolved.en.join(" ")).toContain("Maria");
    }
  });

  it("wires CueListenBar through the shared audio-language sync helper", () => {
    const source = readFileSync("src/components/tts/CueListenBar.tsx", "utf8");
    expect(source).toContain("applyAudioLanguage(next)");
    expect(source).toContain("resolveAudioLanguage(");
    expect(source).not.toContain("setLanguage(next)");
  });
});
