import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PrayerProvenance } from "@/components/provenance/PrayerProvenance";
import {
  mapProvenanceStatus,
  officeProvenanceFromMetadata,
  resolveProvenance,
} from "@/lib/provenance/display";
import { CorePrayersPackSchema } from "@/lib/rosary/schemas";
import { TreasuryPackSchema } from "@/lib/treasury/schema";

const core = CorePrayersPackSchema.parse(
  JSON.parse(readFileSync("public/data/starter/core-prayers.json", "utf8")),
);
const treasury = TreasuryPackSchema.parse(
  JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8")),
);

const coreIds = [...Object.keys(core.prayers), ...Object.keys(core.litanies)].sort();
const scopedTreasury = treasury.items
  .filter(
    (item) =>
      item.category === "essential" ||
      item.category === "eucharistic" ||
      item.slug === "litany-of-loreto",
  )
  .map((item) => item.slug)
  .sort();

function render(entry?: Parameters<typeof PrayerProvenance>[0]["entry"]) {
  return renderToStaticMarkup(createElement(PrayerProvenance, { entry }));
}

function assertProvenance(map: typeof core.provenance, ids: string[]) {
  expect(map).toBeDefined();
  for (const id of ids) {
    const entry = map?.[id];
    expect(entry, id).toBeDefined();
    expect(["verified", "permission", "editorial-translation", "replaced"]).toContain(
      entry!.status,
    );
    expect(entry!.rights.trim().length).toBeGreaterThan(0);
    expect(entry!.sources.length).toBeGreaterThan(0);
    for (const source of entry!.sources) {
      expect(source.work.trim().length, `${id}: work`).toBeGreaterThan(0);
      expect(source.edition.trim().length, `${id}: edition`).toBeGreaterThan(0);
      expect(source.license.trim().length, `${id}: license`).toBeGreaterThan(0);
    }
  }
}

describe("Core and Eucharistic prayer provenance", () => {
  it("records source and edition metadata for every scoped item", () => {
    expect(Object.keys(core.provenance ?? {}).sort()).toEqual(coreIds);
    expect(Object.keys(treasury.provenance ?? {}).sort()).toEqual(scopedTreasury);
    assertProvenance(core.provenance, coreIds);
    assertProvenance(treasury.provenance, scopedTreasury);
  });

  it("pins the corrected and replaced texts", () => {
    const stMichael = core.prayers["st-michael"]!.lines[0]!.en;
    expect(stMichael).toContain("malice and snares");
    expect(stMichael).not.toContain("wickedness and snares");
    expect(JSON.stringify(treasury.items.find((i) => i.slug === "st-michael"))).toContain(
      "malice and snares",
    );

    const rosaryCollect = core.prayers["rosary-collect"]!.lines[0]!;
    expect(rosaryCollect.en).toContain("meditating on these mysteries in the most holy Rosary");
    expect(rosaryCollect.la).toContain("sacratissimo");
    expect(rosaryCollect.la).not.toContain("sanctissimo");

    expect(core.prayers["seven-sorrows-collect"]!.lines[0]!.en).toContain(
      "Grant, we beseech Thee, O Lord Jesus Christ",
    );
    expect(core.prayers["fatima-prayer"]!.lines[0]!.en).toContain(
      "especially those who most need Thy mercy",
    );
    expect(core.prayers["fatima-prayer"]!.lines[0]!.la).toContain("ad caelum duc");
    expect(core.prayers["eternal-father"]!.lines[0]!.en).toContain(
      "Thine only-begotten Son",
    );
    expect(core.prayers["eternal-father"]!.lines[0]!.la).toContain("Unigeniti tui");
    expect(core.prayers["sorrowful-passion"]!.lines[0]!.en).toContain(
      "By His sorrowful Passion",
    );
    expect(core.prayers["holy-god-trisagion"]!.lines[0]!.en).toContain("Holy Strong One");
    expect(core.prayers["divine-mercy-closing"]!.lines[0]!.en).toContain(
      "as a fount of mercy",
    );
    expect(core.prayers["divine-mercy-closing"]!.lines[0]!.la).toContain("fluxisti");

    const angelus = treasury.items.find((i) => i.slug === "angelus")!;
    const angelusEn = JSON.stringify(angelus);
    expect(angelusEn).toContain("conceived of the Holy Ghost");
    expect(angelusEn).not.toContain("conceived of the Holy Spirit");

    const regina = treasury.items.find((i) => i.slug === "regina-caeli")!;
    const reginaEn = JSON.stringify(regina);
    expect(reginaEn).toContain("hath arisen, as He said");
    expect(reginaEn).toContain("hath risen indeed");
    expect(reginaEn).not.toContain("gavest joy");

    const morning = treasury.items.find((i) => i.slug === "morning-offering")!;
    expect(JSON.stringify(morning)).toContain("intention of the Apostleship of Prayer");
    expect(JSON.stringify(morning)).toContain("Apostolatus Orationis");

    const faith = treasury.items.find((i) => i.slug === "act-of-faith")!;
    expect(JSON.stringify(faith)).toContain("Father, Son and Holy Ghost");

    const veni = treasury.items.find((i) => i.slug === "veni-sancte-spiritus")!;
    const veniEn = JSON.stringify(veni);
    expect(veniEn).toContain("Sweet Consoler");
    expect(veniEn).not.toContain("O best Consoler");

    const adoro = treasury.items.find((i) => i.slug === "adoro-te-devote")!;
    expect(JSON.stringify(adoro)).toContain("Humbly I adore Thee, hidden Deity");
    expect(JSON.stringify(adoro)).not.toContain("never to waste");

    const ave = treasury.items.find((i) => i.slug === "ave-verum")!;
    expect(JSON.stringify(ave)).toContain("hilastic hecatomb");
    expect(JSON.stringify(ave)).not.toContain("O merciful Jesus");

    const anima = treasury.items.find((i) => i.slug === "anima-christi")!;
    expect(JSON.stringify(anima)).toContain("From the evil enemy defend me");
    expect(JSON.stringify(anima)).toContain("For all eternity");

    const communion = treasury.items.find((i) => i.slug === "spiritual-communion")!;
    expect(JSON.stringify(communion)).toContain("Most Blessed Sacrament");
    expect(JSON.stringify(communion)).toContain("possess Thee within my soul");
  });

  it("keeps unchanged entries stable", () => {
    expect(core.prayers["sign-of-cross"]!.lines[0]!.en).toBe(
      "In the name of the Father, and of the Son, and of the Holy Ghost. Amen.",
    );
    expect(core.prayers["our-father"]!.lines[0]!.en).toBe(
      "Our Father, Who art in heaven, hallowed be Thy name;",
    );
    expect(core.prayers["hail-mary"]!.lines[0]!.en).toBe(
      "Hail Mary, full of grace, the Lord is with thee; blessed art thou among women, and blessed is the fruit of thy womb, Jesus.",
    );
    expect(core.prayers["glory-be"]!.lines[0]!.en).toBe(
      "Glory be to the Father, and to the Son, and to the Holy Ghost.",
    );
    expect(core.prayers["sub-tuum-praesidium"]!.lines[0]!.en).toBe(
      "We fly to thy patronage, O holy Mother of God; despise not our petitions in our necessities, but deliver us always from all dangers, O glorious and blessed Virgin.",
    );
    expect(core.prayers["hail-holy-queen"]!.lines[2]!.en).toBe(
      "Pray for us, O holy Mother of God.",
    );
    expect(core.prayers["apostles-creed"]!.lines[0]!.en).toContain(
      "the third day He rose again from the dead",
    );

    const mass = treasury.items.find((i) => i.slug === "order-of-mass")!;
    const nicene = treasury.items.find((i) => i.slug === "nicene-creed")!;
    const massCreed = mass.sections.find((s) => s.titleEn === "Creed")!;
    expect(nicene.sections[0]!.lines.en).toEqual(massCreed.lines.en);

    const benediction = treasury.items.find((i) => i.slug === "benediction")!;
    expect(benediction.sections.map((s) => s.titleEn)).toEqual([
      "O Salutaris Hostia",
      "Tantum Ergo",
      "Divine Praises",
    ]);
    const oSalutaris = benediction.sections.find((s) => s.titleEn === "O Salutaris Hostia")!;
    expect(oSalutaris.lines.en[0]).toBe(
      "O saving Victim, opening wide the gate of heaven to man below; our foes press on from every side; thine aid supply, thy strength bestow.",
    );
    const divinePraises = benediction.sections.find((s) => s.titleEn === "Divine Praises")!;
    expect(divinePraises.lines.en[0]).toBe("Blessed be God.");
    expect(divinePraises.lines.en.at(-1)).toBe(
      "Blessed be God in his angels and in his saints.",
    );

    const audit = readFileSync("docs/LEGAL.md", "utf8");
    expect(audit).not.toMatch(/\|\s*(UNVERIFIED|PARTIAL|NOT EDITION-VERIFIED)\s*\|/);
  });
});



describe("prayer provenance display", () => {
  it("maps recorded and legacy statuses to the four display labels", () => {
    expect(mapProvenanceStatus("verified")).toBe("verified");
    expect(mapProvenanceStatus("permission")).toBe("verified");
    expect(mapProvenanceStatus("partial")).toBe("partial");
    expect(mapProvenanceStatus("unverified")).toBe("unverified");
    expect(mapProvenanceStatus("editorial-translation")).toBe("traditional");
    expect(mapProvenanceStatus("replaced")).toBe("traditional");
    expect(mapProvenanceStatus("traditional-form")).toBe("traditional");
    expect(mapProvenanceStatus(undefined)).toBe("traditional");
  });

  it("renders verified metadata with its edition note and expandable legal guidance", () => {
    const entry = core.provenance!["sign-of-cross"];
    const markup = render(entry);
    expect(markup).toContain('aria-label="Text provenance"');
    expect(markup).toContain('data-testid="prayer-provenance"');
    expect(markup).toContain('data-provenance-status="verified"');
    expect(markup).toContain("Verified");
    expect(markup).toContain("Key of Heaven");
    expect(markup).toContain("John Murphy, Baltimore, 1901");
    expect(markup).toContain("<details");
    expect(markup).toContain("<summary");
    expect(markup).toContain("Provenance note");
    expect(markup).toContain("not ecclesiastical approval or rights clearance");
    expect(markup).toContain("/settings#corpus-license-attribution");
    expect(markup).toContain("Legal provenance guidance");
    expect(markup).toContain("min-h-[44px]");
  });

  it("maps replacement/editorial and permission entries without overstating verification", () => {
    const replaced = render(core.provenance!["fatima-prayer"]);
    expect(replaced).toContain('data-provenance-status="traditional"');
    expect(replaced).toContain("Traditional form");
    expect(replaced).toContain("Oremus editorial translation");
    expect(replaced).toContain("MIT (project)");

    const permission = render(treasury.provenance!["nicene-creed"]);
    expect(permission).toContain('data-provenance-status="verified"');
    expect(permission).toContain("Divinum Officium");
    expect(permission).toContain("permission");
  });

  it("renders partial and unverified statuses for representative metadata", () => {
    const partial = render({
      status: "partial",
      rights: "Mixed provenance",
      sources: [
        {
          language: "en+la",
          work: "Test corpus",
          edition: "Test edition, 1900",
          year: 1900,
          license: "Public domain",
        },
      ],
    });
    expect(partial).toContain('data-provenance-status="partial"');
    expect(partial).toContain("Partial");
    expect(partial).toContain("Test corpus — Test edition, 1900");

    const unverified = render({
      status: "unverified",
      rights: "No witness reached",
      sources: [
        {
          language: "en",
          work: "Unverified text",
          edition: "Traditional form",
          license: "Public domain",
        },
      ],
    });
    expect(unverified).toContain('data-provenance-status="unverified"');
    expect(unverified).toContain("Unverified");
  });

  it("shows a safe fallback when metadata is missing", () => {
    for (const entry of [undefined, null, {}]) {
      const markup = render(entry as never);
      expect(markup).toContain('data-provenance-status="traditional"');
      expect(markup).toContain("Traditional form");
      expect(markup).toContain("Source metadata not recorded");
      expect(markup).toContain("Traditional text; no source or edition metadata is recorded.");
      expect(markup).toContain("/settings#corpus-license-attribution");
    }
    expect(resolveProvenance(undefined).missing).toBe(true);
    expect(resolveProvenance({}).missing).toBe(true);
  });

  it("renders multi-source entries with section labels and keeps the text offline", () => {
    const markup = render(treasury.provenance!["benediction"]);
    expect(markup).toContain("O Salutaris Hostia");
    expect(markup).toContain("Tantum Ergo");
    expect(markup).toContain("Divine Praises");
    expect(markup).toContain("+5 more");
    const componentSource = readFileSync(
      "src/components/provenance/PrayerProvenance.tsx",
      "utf8",
    );
    expect(componentSource).not.toContain("fetch(");
    expect(componentSource).not.toContain("https://");
  });

  it("derives a partial Office provenance note from the recorded Office metadata", () => {
    const officeEntry = officeProvenanceFromMetadata({
      sourceLicense:
        "Divinum Officium (MIT repository) · English Psalms aligned to the bundled Douay-Rheims starter Bible",
      generatedFrom: {
        repo: "DivinumOfficium/divinum-officium",
        paths: ["web/www/horas/English/Psalterium", "web/www/horas/Latin/Psalterium"],
      },
    });
    expect(officeEntry?.status).toBe("partial");
    const markup = render(officeEntry);
    expect(markup).toContain('data-provenance-status="partial"');
    expect(markup).toContain("Divinum Officium Office corpus");
    expect(markup).toContain("Douay-Rheims");
    expect(render(officeProvenanceFromMetadata(null))).toContain("Source metadata not recorded");
  });

  it("wires provenance into Treasury, Office and the legal guidance anchor", () => {
    const treasuryView = readFileSync(
      "src/components/treasury/TreasuryViews.tsx",
      "utf8",
    );
    expect(treasuryView).toContain("PrayerProvenance");
    expect(treasuryView).toContain("pack?.provenance?.[item.slug]");
    expect(treasuryView).toContain('item.category === "eucharistic"');

    const office = readFileSync(
      "src/components/office/OfficeWorkspace.tsx",
      "utf8",
    );
    expect(office).toContain("PrayerProvenance");
    expect(office).toContain("officeProvenanceFromMetadata(pack)");

    const settings = readFileSync(
      "src/components/settings/SettingsView.tsx",
      "utf8",
    );
    expect(settings).toContain('id="corpus-license-attribution"');
  });
});
