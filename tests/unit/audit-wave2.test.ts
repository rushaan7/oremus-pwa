import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Lines = { en: string[]; la: string[] };
type Section = {
  titleEn: string;
  titleLa?: string;
  rubricEn?: string;
  rubricLa?: string;
  lines: Lines;
  variants?: { male: Lines; female: Lines };
};
type Item = {
  slug: string;
  descriptionEn?: string;
  sections: Section[];
};
type Pack = { items: Item[] };

const readJson = (path: string) =>
  JSON.parse(readFileSync(path, "utf8")) as unknown;
const treasury = readJson("public/data/treasury/treasury-pack.json") as Pack;
const core = readJson("public/data/starter/core-prayers.json") as {
  prayers: Record<string, { lines: { en?: string; la?: string; laAccented?: string }[] }>;
};
const item = (slug: string) => {
  const found = treasury.items.find((entry) => entry.slug === slug);
  if (!found) throw new Error(`missing item ${slug}`);
  return found;
};
const section = (slug: string, title: string) => {
  const found = item(slug).sections.find((entry) => entry.titleEn === title);
  if (!found) throw new Error(`missing section ${slug}:${title}`);
  return found;
};
const speakable = (parts: Lines[]) =>
  parts.flatMap((part) => [...part.en, ...part.la]);

describe("Wave 2 — Fatima Prayer", () => {
  it("uses the provenance-pass Latin text in every occurrence", () => {
    const fatima = core.prayers["fatima-prayer"]!.lines[0]!;
    expect(fatima.la).toContain("ad caelum duc");
    expect(fatima.laAccented).toContain("ad cælum duc");
    expect(fatima.la).not.toContain("perduc");
    const treasuryFatima = JSON.stringify(item("fatima-prayer"));
    expect(treasuryFatima).toContain("ad cælum duc");
    expect(treasuryFatima).not.toContain("pérdúc");
  });
});

describe("Wave 2 — Nicene Creed and Veni Sancte Spiritus", () => {
  it("uses the public-domain English Creed from the Order of Mass", () => {
    const creed = section("nicene-creed", "Nicene Creed").lines.en;
    const massCreed = section("order-of-mass", "Creed").lines.en;
    expect(creed).toEqual(massCreed);
    expect(creed.join(" ")).not.toContain("born of the Father before all ages");
  });

  it("restores Consolator optime and uses the 1842 English translation", () => {
    const veni = section("veni-sancte-spiritus", "Veni Sancte Spiritus").lines;
    expect(veni.la.join(" ")).toContain("Consolator optime");
    expect(veni.en.join(" ")).toContain("Sweet Consoler");
  });
});

describe("Wave 2 — Exorcism", () => {
  it("uses singular English and the corrected female Latin in the Preparatory Prayer", () => {
    const prep = section("rite-major-exorcism", "Preparatory Prayer");
    expect(prep.lines.en.join(" ")).toContain("this thy servant");
    expect(prep.variants!.female.en.join(" ")).toContain("this thy handmaid");
    expect(prep.variants!.male.en.join(" ")).toContain("this thy servant");
    expect(prep.variants!.female.la.join(" ")).toContain("ut hanc famulam tuam");
    expect(JSON.stringify(prep)).not.toContain("hunc hanc");
  });

  it("corrects Oratio III to the traditional adult-baptism collect", () => {
    const prayer = section("rite-major-exorcism", "Prayer III");
    for (const lines of [
      prayer.lines,
      prayer.variants!.male,
      prayer.variants!.female,
    ]) {
      expect(lines.la.join(" ")).toContain("sobolem novae prolis adscribe");
      expect(lines.la.join(" ")).toContain("filii promissionis");
      expect(lines.la.join(" ")).not.toContain("procreationis");
      expect(lines.la.join(" ")).not.toContain("gratia se gaudeat recepisse");
      expect(lines.en.join(" ")).toContain("children of promise");
    }
  });

  it("restores Vicit leo and moves spoken cross rubrics to rubric fields", () => {
    const step9 = section("rite-major-exorcism", "Step 9 · Presentation of the Cross");
    expect(step9.lines.la).toContain("Vicit leo de tribu Iuda, radix David.");
    expect(step9.lines.en.join(" ")).toMatch(/lion of the tribe of Juda/i);
    const rite = item("rite-major-exorcism");
    for (const lines of speakable(
      rite.sections.flatMap((entry) => [
        entry.lines,
        entry.variants?.male,
        entry.variants?.female,
      ].filter((part): part is Lines => Boolean(part))),
    )) {
      expect(lines).not.toContain("The following three crosses are made on the breast of the possessed.");
      expect(lines).not.toContain("Tres cruces sequentes fiant in pectore daemoniaci.");
      expect(lines).not.toContain("Sequentes cruces fiant in fronte obsessi.");
      expect(lines).not.toContain("make the sign of the cross");
      expect(lines).not.toContain("fiat signum crucis");
      expect(lines).not.toContain("Amen. or");
    }
    expect(section("rite-major-exorcism", "Exorcism Formula I").rubricEn).toContain(
      "forehead",
    );
    expect(section("rite-major-exorcism", "Prayer I").rubricEn).toContain("breast");
    expect(section("rite-major-exorcism", "Exorcism Formula III").rubricEn).toContain(
      "sign of the cross",
    );
  });

  it("fixes the optional psalm wording and refines the 1614 attribution", () => {
    const psalm67 = section("rite-major-exorcism", "Psalm 67 (Exsurgat Deus)");
    expect(psalm67.lines.en.join(" ")).toContain("a free rain, O God");
    const psalm30 = section("rite-major-exorcism", "Psalm 30 (In te, Domine, speravi)");
    expect(psalm30.lines.en[7]).toContain("But I have hoped in the Lord:");
    expect(psalm30.lines.en[8]).not.toContain("But I have hoped in the Lord:");
    const psalm90 = section("rite-major-exorcism", "Step 4 · Psalmody — Psalm 90 (Qui habitat)");
    expect(psalm90.lines.en[1]).toContain("God of Jacob");
    const step10 = section("rite-major-exorcism", "Step 10 · The Exorcism Formulas — I Command You");
    expect(step10.rubricEn).toContain("Selected passages");
    expect(step10.rubricEn).not.toContain("1614 or 1916");
    expect(step10.rubricEn).toContain("three headings");
  });

  it("cleans stale parenthetical gender cues in manifest-exorcism", () => {
    const manifest = readFileSync("src/lib/tts/manifest-exorcism.json", "utf8");
    expect(manifest).not.toContain("ab hac famula Dei , quae");
    expect(manifest).not.toContain("(from this handmaid of God , who");
    expect(manifest).not.toContain("(from this handmaid of God , whom");
  });
});

describe("Wave 2 — Litanies", () => {
  it("adds the 2021 St Joseph invocations and fixes labels/responses", () => {
    const joseph = section("litany-st-joseph", "Invocations");
    for (const phrase of [
      "Custos Redemptoris",
      "Serve Christi",
      "Minister salutis",
      "Almae Familiae praeses",
      "Fulcimen in difficultatibus",
      "Patrone exsulum",
      "Patrone afflictorum",
      "Patrone pauperum",
    ]) {
      expect(joseph.lines.la.join(" ")).toContain(phrase);
    }
    expect(joseph.lines.la.join(" ")).not.toContain("Familiae sacrae praeses");
    expect(joseph.lines.en.join(" ")).toContain("Guardian of the Redeemer");
    expect(joseph.lines.en.join(" ")).toContain("Minister of salvation");
    expect(joseph.lines.en.at(-1)).toBe(
      "Lamb of God, who takest away the sins of the world, have mercy on us.",
    );
  });

  it("restores the Litany of the Saints and removes duplicated responses", () => {
    const saints = section("litany-saints", "Invocations");
    const en = saints.lines.en.join(" ");
    const la = saints.lines.la.join(" ");
    for (const saint of [
      "James",
      "Philip",
      "Bartholomew",
      "Matthew",
      "Simon",
      "Thaddeus",
      "Matthias",
      "Barnabas",
      "Luke",
      "Mark",
    ]) {
      expect(en).toContain(`Saint ${saint}, pray for us.`);
    }
    expect(la).toContain("Sancte Philippe, ora pro nobis.");
    expect(la).toContain("Sancte Marce, ora pro nobis.");
    expect(la).toContain("Omnes sancti Martyres, orate pro nobis.");
    expect(la).toContain("Ut Domnum Apostolicum");
    expect(en).not.toContain("pray for us, pray for us");
    expect(en).not.toContain("O Lord, pray for us.");
  });

  it("restores Sacred Heart responses, removes Holy Name and Dying duplicates, and translates Humility", () => {
    const sacredHeart = section("litany-sacred-heart", "Invocations").lines;
    expect(sacredHeart.en).toContain(
      "Heart of Jesus, Son of the eternal Father, have mercy on us.",
    );
    expect(sacredHeart.en).toContain("God the Father of heaven, have mercy on us.");
    expect(sacredHeart.la[5]).toBe("Pater de caelis, Deus, miserere nobis.");
    const holyName = section("litany-holy-name", "Invocations").lines.en.join(" ");
    expect(holyName).not.toContain("have mercy on us, have mercy on us");
    expect(holyName).not.toContain("have mercy on us, O Lord, have mercy on us");
    const dying = section("litany-dying", "Invocations").lines.en.join(" ");
    expect(dying).not.toContain("pray for this soul, pray for this soul");
    const humility = section("litany-humility", "Invocations").lines.la;
    expect(humility.filter((line) => line === "Libera me, Iesu.")).toHaveLength(0);
    expect(humility).toContain("A desiderio aestimandi, libera me, Iesu.");
    expect(humility).toContain("Ut alii plus quam ego aestimentur, Iesu, da mihi gratiam id desiderandi.");
  });

  it("appends the Loreto conclusion to the treasury item", () => {
    const loreto = section("litany-of-loreto", "Concluding Prayer");
    expect(loreto.lines.en.join(" ")).toContain("Grant, we beseech Thee, O Lord God");
    expect(loreto.lines.la.join(" ")).toContain("Ora pro nobis, sancta Dei Genetrix.");
    expect(loreto.lines.la.join(" ")).toContain("Concede nos famulos tuos");
  });
});

describe("Wave 2 — Table Blessings, blessings, and confession", () => {
  it("removes ~ and # rows and restores ordinary verses with proper Oremus placement", () => {
    const table = item("table-blessings");
    const text = JSON.stringify(table);
    expect(text).not.toContain('"~"');
    expect(text).not.toContain("#BEFORE SUPPER");
    expect(text).not.toContain("#ANTE COENAM");
    for (const title of [
      "Versus Ante Prandium",
      "Versus Ante Coenam",
      "Versus Post Prandium",
      "Versus Post Coenam",
    ]) {
      expect(table.sections.some((entry) => entry.titleEn === title)).toBe(true);
    }
    const ante = section("table-blessings", "Oratio Ante").lines;
    expect(ante.en[0]).toMatch(/^Let us pray\./);
    expect(ante.la[0]).toMatch(/^Oremus\./);
    expect(section("table-blessings", "Oratio Post").lines.en).toContain(
      "R. From henceforth now and for ever.",
    );
    const before = section("table-blessings", "Benedictio mensae in CD et P — Before Supper");
    const after = section("table-blessings", "Benedictio mensae in CD et P — At the End of Supper");
    expect(before.rubricEn).toContain("Before supper");
    expect(after.rubricEn).toContain("At the end of supper");
  });

  it("aligns the sick English collect with the Ezechias Latin collect", () => {
    const sick = section("blessing-of-sick", "Blessing of the Sick").lines;
    expect(sick.en[4]).toContain("grant thy servant Ezechias fifteen years");
    expect(sick.la[4]).toContain("famulo tuo Ezechiae ter quinos annos");
  });

  it("puts Oremus before the water blessing prayer", () => {
    const blessing = section("blessing-of-water", "Blessing").lines;
    expect(blessing.en[0]).toBe("V/. The Lord be with you.");
    expect(blessing.en[2]).toMatch(/^Let us pray\. O God, who for the salvation/);
    expect(blessing.la[2]).toMatch(/^Oremus\. Deus, qui ad salutem/);
  });

  it("removes the alternate Act of Contrition", () => {
    const contrition = item("acts-of-contrition");
    expect(contrition.sections).toHaveLength(1);
    expect(contrition.sections[0]!.titleEn).toBe("Traditional Act of Contrition");
    expect(JSON.stringify(contrition)).not.toContain("Lord Jesus, Son of God");
    expect(JSON.stringify(contrition)).not.toContain("in choosing to do wrong");
    const manifest = readFileSync("src/lib/tts/manifest-confession.json", "utf8");
    expect(manifest).not.toContain("Lord Jesus, Son of God");
    expect(manifest).not.toContain("Domine Iesu, Fili Dei");
  });

  it("keeps the updated O Sanguis et Aqua closing text and accurate Divine Mercy label", () => {
    expect(core.prayers["divine-mercy-closing"]!.lines[0]!.la).toContain(
      "O Sanguis et Aqua, qui ex Corde Iesu tamquam fons misericordiae pro nobis fluxisti, in te confido.",
    );
    const divineMercy = readJson("public/data/starter/divine-mercy.json") as {
      sourceLicense: string;
    };
    expect(divineMercy.sourceLicense).toContain("1930s");
    expect(divineMercy.sourceLicense).not.toContain("pre-1929 public-domain");
  });
});
