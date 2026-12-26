import { describe, expect, it } from "vitest";
import { sanitizeSpeakable } from "../../scripts/tts/sanitize";
import { latinToIpa } from "../../scripts/tts/latin-g2p";
describe("pr4a sanitizer", () => {
  it("strips Meditatio heading", () => {
    expect(sanitizeSpeakable("Meditatio: Iesus ad mortem damnatur.")).toBe("Iesus ad mortem damnatur.");
  });
  it("normalizes Israël diaeresis", () => {
    expect(sanitizeSpeakable("In éxitu Israël de Ægýpto")).toContain("Israel");
  });
  it("strips R./V. and verse numerals", () => {
    expect(sanitizeSpeakable("R. Amen.")).toBe("Amen.");
    expect(sanitizeSpeakable("3a Miserére mei, Deus")).toBe("Miserére mei, Deus");
  });
  it("key G2P words pass", () => {
    for (const w of ["Propitius", "Adoramus", "redemisti", "Exorcizo", "alleluja"])
      expect(() => latinToIpa(w)).not.toThrow();
  });
});
describe("pr4a stress spot checks", () => {
  it("IPA stress positions", () => {
    const cases: [string,string][] = [["amoris","amˈoris"],["libera","lˈibera"],["ecclesia","ekklˈesia"],["sanguinis","sˈaŋgwinis"],["virginum","vˈirdʒinum"],["martyrum","mˈartirum"],["saecula","sˈɛkula"],["daemones","dˈɛmones"],["oboediens","obˈɛdiens"],["exorcizo","eksortʃˈidzo"]];
    for (const [w,ipa] of cases) expect(latinToIpa(w)).toBe(ipa);
    expect(() => latinToIpa("Ægýpto","Ægýpto")).not.toThrow();
    expect(latinToIpa("gloriæ")).toContain("ˈ");
    expect(latinToIpa("sæcula")).toBe(latinToIpa("saecula"));
  });
});
