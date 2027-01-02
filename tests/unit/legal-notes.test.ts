import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LegalNotesView } from "@/components/settings/LegalNotesView";
import {
  SOURCES_CREDITS_GROUPS,
  type CreditGroup,
} from "@/components/settings/SourcesCreditsView";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
const markup = renderToStaticMarkup(
  createElement(LegalNotesView, { appVersion: pkg.version }),
);

describe("Legal Notes screen", () => {
  it("renders the back control, title, disclaimer and grouped cards", () => {
    expect(markup).toContain('data-testid="legal-notes-view"');
    expect(markup).toContain('href="/settings"');
    expect(markup).toMatch(/>Legal Notes</);
    expect(markup).toContain("not ecclesiastical approval or rights clearance");
    for (const id of [
      "corpus-licensing",
      "prayer-provenance",
      "privacy-storage",
      "third-party-components",
    ]) {
      expect(markup).toContain(`data-testid="legal-section-${id}"`);
      expect(markup).toContain(`id="legal-section-${id}"`);
      expect(markup).toContain(`aria-labelledby="legal-section-${id}"`);
    }
    for (const title of [
      "Corpus Licensing",
      "Prayer Provenance",
      "Privacy &amp; Storage",
      "Third-Party Components",
    ]) {
      expect(markup).toContain(title);
    }
    expect(markup).toContain("<details");
    expect(markup).toContain("<summary");
    expect(markup).toContain("min-h-[44px]");
    expect(markup).toContain("motion-reduce:transition-none");
    expect(markup).toContain("focus-visible:outline");
  });

  it("reuses the shared credits catalog with no duplicated entries", () => {
    expect(markup).toContain("Douay-Rheims (Challoner) (DRC)");
    expect(markup).toContain("Divinum Officium Office Corpus");
    expect(markup).toContain("Core Prayers (Starter Pack)");
    expect(markup).toContain("romcal Calendar Engine");
    expect(markup).toContain("Kokoro-82M Speech Model");
    expect(markup).toContain("English Voice — bm_george");

    const thirdParty = SOURCES_CREDITS_GROUPS.filter((group) =>
      ["calendar", "audio-tts"].includes(group.id),
    ).flatMap((group) => group.entries);
    expect(thirdParty.length).toBeGreaterThan(0);
    for (const entry of thirdParty) {
      const occurrences = markup.split(entry.name).length - 1;
      expect(occurrences, entry.name).toBe(1);
      expect(markup).toContain(`data-testid="legal-row-component-${entry.id}"`);
    }

    const source = readFileSync(
      "src/components/settings/LegalNotesView.tsx",
      "utf8",
    );
    expect(source).toContain("SOURCES_CREDITS_GROUPS");
    expect(source).toContain("BIBLE_VERSIONS");
    expect(source).toContain("APP_CONFIG.attribution");
    expect(source).not.toContain("fetch(");
    expect(source).not.toContain("useEffect");
    expect(source).not.toContain("XMLHttpRequest");
    expect(source).not.toContain("https://");
  });

  it("shows privacy, provenance and third-party details", () => {
    expect(markup).toContain("Verified (scoped)");
    expect(markup).toContain("Partial / mixed provenance");
    expect(markup).toContain("Unverified / traditional form");
    expect(markup).toContain("Permission, editorial translation and replacement");
    expect(markup).toContain("Preferences, prayer progress, notes and BYO packs stay on this device.");
    expect(markup).toContain("Optional network requests");
    expect(markup).toContain("Bring-your-own licensed packs");
    expect(markup).toContain("Apache-2.0");
    expect(markup).toContain("MIT License");
    expect(markup).toContain("Rights &amp; caveats");
  });

  it("renders a graceful missing-metadata fallback", () => {
    const emptyMarkup = renderToStaticMarkup(
      createElement(LegalNotesView, {
        creditsGroups: [] as CreditGroup[],
        appVersion: pkg.version,
      }),
    );
    expect(emptyMarkup).toContain('data-testid="legal-missing-metadata"');
    expect(emptyMarkup).toContain("Third-party component metadata is missing");
    expect(emptyMarkup).toContain("Bundled liturgy metadata is missing");
    expect(emptyMarkup).toContain("Bundled prayer metadata is missing");
  });

  it("shows the app version, related links and route wiring", () => {
    expect(markup).toContain(`Oremus v${pkg.version}`);
    expect(markup).toContain('aria-label="Related legal screens"');
    expect(markup).toContain('href="/settings/sources"');
    expect(markup).toContain("/settings#corpus-license-attribution");
    expect(markup).toContain("/settings#data-privacy");

    const page = readFileSync("src/app/settings/legal/page.tsx", "utf8");
    expect(page).toContain("LegalNotesView");
    expect(page).toContain("Legal Notes");
    expect(page).toContain("appVersion={pkg.version}");

    const sources = readFileSync(
      "src/components/settings/SourcesCreditsView.tsx",
      "utf8",
    );
    expect(sources).toContain('href="/settings/legal"');
    expect(sources).toContain('href="/settings/legal#privacy-storage"');
  });
});
