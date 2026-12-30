import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  classifyHorizontalSwipe,
  isInteractiveSwipeTarget,
} from "@/lib/utils/swipe";
import { DARK_ICON_SET, LIGHT_ICON_SET, resolveThemeIconSet } from "@/lib/theme/icons";

describe("theme-matched selection and scrollbar styles", () => {
  const css = readFileSync("src/app/globals.css", "utf8");

  it("defines selection and scrollbar tokens for every theme and high contrast", () => {
    for (const token of [
      "--selection-bg",
      "--selection-fg",
      "--selection-input-bg",
      "--selection-input-fg",
      "--scrollbar-thumb",
      "--scrollbar-thumb-hover",
    ]) {
      const count = (css.match(new RegExp(`${token}:`, "g")) ?? []).length;
      expect(count, token).toBeGreaterThanOrEqual(6);
    }
    expect(css).toContain("::selection");
    expect(css).toContain("::-moz-selection");
    expect(css).toContain("::-webkit-selection");
    expect(css).toContain("input::selection");
    expect(css).toContain("scrollbar-width: thin");
    expect(css).toContain("::-webkit-scrollbar-thumb");
    expect(css).toContain("::-webkit-scrollbar-thumb:hover");
  });

  it("uses direct per-theme colors for selection and scrollbars (no var/color-mix)", () => {
    expect(css).toMatch(
      /html\[data-theme="nocturne"\] ::selection\s*\{\s*background-color:\s*#5c4b2a;\s*color:\s*#f4efe4;/,
    );
    expect(css).toMatch(
      /html\[data-theme="parchment"\]\[data-contrast="high"\] ::selection\s*\{\s*background-color:\s*#111110;\s*color:\s*#f7f2e7;/,
    );
    expect(css).toMatch(
      /html\[data-theme="nocturne"\] \*::-webkit-scrollbar-thumb\s*\{\s*background-color:\s*rgba\(240, 235, 224, 0\.24\);/,
    );
    expect(css).toMatch(
      /html\[data-theme="parchment"\]\[data-contrast="high"\][\s\S]*scrollbar-color:\s*rgba\(17, 17, 16, 0\.58\) transparent;/,
    );
  });
});

describe("theme icon variants", () => {
  it("resolves light icons for parchment/vellum and dark icons for nocturne", () => {
    expect(resolveThemeIconSet("parchment")).toBe(LIGHT_ICON_SET);
    expect(resolveThemeIconSet("vellum")).toBe(LIGHT_ICON_SET);
    expect(resolveThemeIconSet("nocturne")).toBe(DARK_ICON_SET);
    expect(DARK_ICON_SET.appleTouchIcon).toMatch(/apple-touch-icon-dark\.png$/);
    expect(DARK_ICON_SET.faviconSvg).toMatch(/favicon-dark\.svg$/);
  });
});

describe("rosary horizontal swipe classification", () => {
  it("maps left swipe to next and right swipe to previous", () => {
    expect(classifyHorizontalSwipe(-80, 10)).toBe("left");
    expect(classifyHorizontalSwipe(80, 10)).toBe("right");
  });

  it("enforces the 50px distance and 1.5 axis ratio guards", () => {
    expect(classifyHorizontalSwipe(-50, 0)).toBeNull();
    expect(classifyHorizontalSwipe(50, 0)).toBeNull();
    expect(classifyHorizontalSwipe(-60, 50)).toBeNull();
    expect(classifyHorizontalSwipe(-76, 50)).toBe("left");
  });

  it("ignores interactive controls and missing targets", () => {
    const matches = { closest: () => ({}) } as unknown as Element;
    const misses = { closest: () => null } as unknown as Element;
    expect(isInteractiveSwipeTarget(matches)).toBe(true);
    expect(isInteractiveSwipeTarget(misses)).toBe(false);
    expect(isInteractiveSwipeTarget(null)).toBe(false);
  });

  it("removes the fleeting Pocket Mode previous-bead pill", () => {
    const pocket = readFileSync(
      "src/components/rosary/PocketMode.tsx",
      "utf8",
    );
    expect(pocket).not.toContain("Previous bead");
    expect(pocket).not.toContain("rewindKey");
  });

  it("keeps a single close affordance in Verse actions and no Home theme picker", () => {
    const bible = readFileSync("src/components/bible/BibleViews.tsx", "utf8");
    const today = readFileSync("src/components/home/TodayView.tsx", "utf8");
    expect(bible).not.toContain("Close verse actions");
    expect(today).not.toContain("Theme surface");
    expect(today).not.toContain("Language display mode");
  });

  it("renders a single round Rosary jump row with Open, 1–5 and Close", () => {
    const beadRing = readFileSync(
      "src/components/rosary/BeadRingSVG.tsx",
      "utf8",
    );
    const workspace = readFileSync(
      "src/components/rosary/RosaryWorkspace.tsx",
      "utf8",
    );
    expect(beadRing).not.toContain(">Open<");
    expect(beadRing).not.toContain(">Close<");
    expect(beadRing).not.toContain("rounded-md border px-2");
    expect(workspace).toContain('data-testid="rosary-jump-row"');
    expect(workspace).toContain("flex-nowrap");
    expect(workspace).toContain("rounded-full");
    expect(workspace).toContain("border-gilt");
    expect(workspace).toContain("Jump to opening prayers");
    expect(workspace).toContain("Jump to closing prayers");
    expect(workspace).toMatch(/\[1, 2, 3, 4, 5\]\.map/);
  });

  it("removes inline page-level language switchers outside Aa and Settings", () => {
    for (const file of [
      "src/components/home/TodayView.tsx",
      "src/components/rosary/RosaryWorkspace.tsx",
      "src/components/office/OfficeWorkspace.tsx",
      "src/components/treasury/TreasuryViews.tsx",
    ]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toContain("Language display mode");
      expect(source, file).not.toContain("Language mode");
      expect(source, file).not.toContain("LanguageBar");
    }
  });
});
