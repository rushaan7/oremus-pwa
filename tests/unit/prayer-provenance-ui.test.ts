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

function render(entry?: Parameters<typeof PrayerProvenance>[0]["entry"]) {
  return renderToStaticMarkup(createElement(PrayerProvenance, { entry }));
}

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
