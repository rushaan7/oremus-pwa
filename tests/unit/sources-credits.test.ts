import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  CREDIT_STATUS_LABELS,
  SOURCES_CREDITS_GROUPS,
  SourcesCreditsView,
  type CreditGroup,
} from "@/components/settings/SourcesCreditsView";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
const markup = renderToStaticMarkup(
  createElement(SourcesCreditsView, { appVersion: pkg.version }),
);

describe("Sources & Credits screen", () => {
  it("renders a back control, title, intro, grouped cards and expandable rows", () => {
    expect(markup).toContain('data-testid="sources-credits-view"');
    expect(markup).toContain('href="/settings"');
    expect(markup).toContain("Sources &amp; Credits");
    expect(markup).toContain("not ecclesiastical approval or rights clearance");
    for (const title of [
      "Bible",
      "Liturgy &amp; Office",
      "Prayers &amp; Devotions",
      "Calendar",
      "Audio &amp; TTS",
    ]) {
      expect(markup).toContain(title);
    }
    for (const id of [
      "bible",
      "liturgy-office",
      "prayers-devotions",
      "calendar",
      "audio-tts",
    ]) {
      expect(markup).toContain(`data-testid="credits-group-${id}"`);
      expect(markup).toContain(`aria-labelledby="sources-group-${id}"`);
    }
    expect(markup).toContain("<details");
    expect(markup).toContain("<summary");
    expect(markup).toContain("min-h-[44px]");
    expect(markup).toContain("motion-reduce:transition-none");
    expect(markup).toContain("focus-visible:outline");
  });

  it("lists representative corpora with statuses, source lines, editions and caveats", () => {
    for (const name of [
      "Douay-Rheims (Challoner)",
      "Clementine Vulgate",
      "Divinum Officium Office Corpus",
      "1962 Daily Missal &amp; Lectionary",
      "Order of Mass (Ordinary)",
      "Core Prayers (Starter Pack)",
      "Eucharistic Prayers &amp; Benediction",
      "Litany of Loreto",
      "romcal Calendar Engine",
      "Kokoro-82M Speech Model",
      "English Voice — bm_george",
      "Latin Voice — im_nicola",
      "Offline Audio Packs",
    ]) {
      expect(markup, name).toContain(name);
    }
    for (const label of ["Edition", "License / permission", "Rights &amp; caveats", "Last updated"]) {
      expect(markup).toContain(label);
    }
    for (const label of ["Verified", "Partial", "Unverified", "Permission-based"]) {
      expect(markup).toContain(label);
    }
    expect(markup).toContain('data-credit-status="permission"');
    expect(markup).toContain('data-credit-status="partial"');
    expect(markup).toContain('data-credit-status="unverified"');
    expect(markup).toContain('data-credit-status="verified"');
    expect(markup).toContain("Status: ");
    expect(markup).toContain("Source: ");
  });

  it("maps the recorded groups and statuses accurately", () => {
    const byId = new Map(SOURCES_CREDITS_GROUPS.map((group) => [group.id, group]));
    expect([...byId.keys()]).toEqual([
      "bible",
      "liturgy-office",
      "prayers-devotions",
      "calendar",
      "audio-tts",
    ]);
    const entry = (groupId: string, entryId: string) =>
      byId.get(groupId)?.entries.find((item) => item.id === entryId);
    expect(entry("liturgy-office", "office-corpus")?.status).toBe("partial");
    expect(entry("liturgy-office", "missal-1962")?.status).toBe("permission");
    expect(entry("liturgy-office", "major-exorcism")?.status).toBe("unverified");
    expect(entry("prayers-devotions", "litany-of-loreto")?.status).toBe("verified");
    expect(entry("prayers-devotions", "core-prayers")?.status).toBe("partial");
    expect(entry("prayers-devotions", "eucharistic-prayers")?.status).toBe("partial");
    expect(entry("calendar", "romcal-engine")?.status).toBe("verified");
    expect(entry("audio-tts", "kokoro-model")?.status).toBe("verified");
    expect(entry("audio-tts", "audio-packs")?.status).toBe("partial");
    expect(CREDIT_STATUS_LABELS.permission).toBe("Permission-based");

    for (const group of SOURCES_CREDITS_GROUPS) {
      expect(group.entries.length, group.id).toBeGreaterThan(0);
      for (const item of group.entries) {
        expect(item.name.trim(), `${group.id}/${item.id}`).not.toHaveLength(0);
        expect(item.sourceLine?.trim(), `${group.id}/${item.id}: source`).not.toHaveLength(0);
        expect(item.edition?.trim(), `${group.id}/${item.id}: edition`).not.toHaveLength(0);
        expect(item.license?.trim(), `${group.id}/${item.id}: license`).not.toHaveLength(0);
        expect(item.rights?.trim(), `${group.id}/${item.id}: rights`).not.toHaveLength(0);
        expect(item.lastUpdated?.trim(), `${group.id}/${item.id}: updated`).not.toHaveLength(0);
      }
    }
  });

  it("renders empty and missing-metadata fallbacks", () => {
    const groups: CreditGroup[] = [
      { id: "empty-group", title: "Empty Group", entries: [] },
      {
        id: "fallback-group",
        title: "Fallback Group",
        entries: [{ id: "missing-corpus", name: "Missing Metadata Corpus" }],
      },
    ];
    const fallbackMarkup = renderToStaticMarkup(
      createElement(SourcesCreditsView, { groups, appVersion: pkg.version }),
    );
    expect(fallbackMarkup).toContain("No source records are listed for this group.");
    expect(fallbackMarkup).toContain("Missing Metadata Corpus");
    expect(fallbackMarkup).toContain("Source metadata not recorded");
    expect(fallbackMarkup).toContain("Not recorded");
    expect(fallbackMarkup).toContain('data-testid="credit-missing-missing-corpus"');
    expect(fallbackMarkup).toContain("Source metadata is missing for this entry.");
    expect(fallbackMarkup).toContain('data-credit-status="unverified"');
    expect(fallbackMarkup).toContain("Unverified");

    const emptyMarkup = renderToStaticMarkup(
      createElement(SourcesCreditsView, { groups: [], appVersion: pkg.version }),
    );
    expect(emptyMarkup).toContain('data-testid="sources-credits-empty"');
    expect(emptyMarkup).toContain("Source metadata unavailable");
    expect(emptyMarkup).toContain("could not be loaded");
    expect(emptyMarkup).toContain(`Oremus v${pkg.version}`);
  });

  it("shows the app version and in-app legal links and stays offline", () => {
    expect(markup).toContain(`Oremus v${pkg.version}`);
    expect(markup).toContain("/settings#corpus-license-attribution");
    expect(markup).toContain("/settings#data-privacy");
    expect(markup).toContain('aria-label="In-app legal notes"');
    expect(markup).toContain("Corpus &amp; license attribution");
    expect(markup).toContain("Data &amp; privacy notes");

    const source = readFileSync(
      "src/components/settings/SourcesCreditsView.tsx",
      "utf8",
    );
    expect(source).not.toContain("fetch(");
    expect(source).not.toContain("useEffect");
    expect(source).not.toContain("XMLHttpRequest");
    expect(source).not.toContain("https://");
  });

  it("wires the screen from Settings and its route", () => {
    const settings = readFileSync("src/components/settings/SettingsView.tsx", "utf8");
    expect(settings).toContain('href="/settings/sources"');
    expect(settings).toContain("Sources &amp; Credits");

    const privacy = readFileSync("src/components/settings/DataPrivacySection.tsx", "utf8");
    expect(privacy).toContain('id="data-privacy"');

    const page = readFileSync("src/app/settings/sources/page.tsx", "utf8");
    expect(page).toContain("SourcesCreditsView");
    expect(page).toContain("Sources & Credits");
    expect(page).toContain("appVersion={pkg.version}");
  });
});
