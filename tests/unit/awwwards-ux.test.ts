import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Awwwards-informed wayfinding and ease of use", () => {
  const today = readFileSync("src/components/home/TodayView.tsx", "utf8");
  const more = readFileSync("src/app/more/page.tsx", "utf8");
  const search = readFileSync("src/components/search/CommandPalette.tsx", "utf8");
  const rosary = readFileSync("src/components/rosary/RosaryWorkspace.tsx", "utf8");
  const shell = readFileSync("src/components/layout/AppShell.tsx", "utf8");
  const backToTop = readFileSync("src/components/layout/BackToTop.tsx", "utf8");
  const css = readFileSync("src/app/globals.css", "utf8");

  it("surfaces one-tap shortcuts and a first-reading path on Today", () => {
    expect(today).toContain('aria-label="Quick access"');
    expect(today).toContain('testId="home-quick-search"');
    expect(today).toContain('href="/settings/audio"');
    expect(today).toContain('href="/rosary?pocket=1"');
    expect(today).toContain('href="/progress"');
    expect(today).toContain("Begin with Scripture");
    expect(today).toContain("Open Psalm 50");
    expect(today).toContain("vulgateToHebrew(50)");
    expect(today).toContain('title: "Prayer History"');
  });

  it("keeps the library organized by purpose with search and progressive onboarding", () => {
    for (const label of [
      "Prayer & Liturgy",
      "Sacred Reading & Audio",
      "Your Practice",
      "Enter the rhythm",
      "Read, listen, return",
      "Keep a quiet record",
      "Search the whole library",
      "Three gentle ways to begin",
      "Browse voice packs",
    ]) {
      expect(more, label).toContain(label);
    }
    expect(more).toContain("SearchLauncher");
    expect(more).toContain('href: "/settings/audio"');
    expect(more).toContain('href: "/progress"');
  });

  it("adds search suggestions and category filters without changing quick jumps", () => {
    for (const label of [
      "Search suggestions",
      "Filter results by category",
      "EMPTY_SUGGESTIONS",
      "categoryFilter",
      "Exorcism",
      "Psalm 50",
      "Vespers",
    ]) {
      expect(search, label).toContain(label);
    }
    expect(search).toContain("aria-pressed={selected}");
    expect(search).toContain("filteredResults");
  });

  it("replaces the heavy search input outline with a 1px gilt hairline", () => {
    expect(search).toContain('className="search-field');
    expect(search).toContain("search-input");
    expect(search).toContain("inset_1px_0_0_var(--gilt)");
    expect(search).not.toContain("inset_2px_0_0_var(--ink-primary)");
    expect(css).toContain(".search-panel .search-field:focus-within");
    expect(css).toContain(".search-panel .search-input:focus-visible");
    expect(css).toMatch(/\.search-panel \.search-input:focus-visible\s*\{\s*outline: none;/);
    expect(css).toContain('[data-contrast="high"] .search-panel .search-field:focus-within');
  });

  it("deep-links Pocket Mode and exposes its launch beside Format", () => {
    expect(rosary).toContain('params?.get("pocket") === "1"');
    expect(rosary).toContain("window.history.state");
    expect(rosary).toContain('data-testid="pocket-mode-launch"');
    expect(rosary).toContain('setActiveTab("pray")');
    expect(rosary).toContain("setPocketOpen(true)");
  });

  it("mounts a reduced-motion-aware return control for long readers on phones", () => {
    expect(shell).toContain("<BackToTop />");
    expect(backToTop).toContain("REVEAL_AFTER_PX");
    expect(backToTop).toContain("prefers-reduced-motion: reduce");
    expect(backToTop).toContain('data-testid="back-to-top"');
    expect(backToTop).toContain('aria-label="Back to top"');
    expect(css).toContain(".back-to-top");
    expect(css).toContain(".quick-action");
  });
});
