import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  computeScrollTarget,
  nextFollowPaused,
  shouldShowJump,
} from "@/lib/ui/scroll-follow";
import { DOCK_AUTO_COLLAPSE_MS, DockIdleTimer } from "@/lib/tts/dock-idle";
import { TreasurySectionCard } from "@/components/treasury/TreasuryViews";
import packJson from "../../public/data/treasury/treasury-pack.json";

type Section = {
  titleEn: string;
  collapsible?: boolean;
  optional?: boolean;
  lines: { en: string[]; la: string[] };
};
type Item = { slug: string; sections: Section[] };
const items = (packJson as unknown as { items: Item[] }).items;

describe("v2.2.0 audio auto-follow and Jump to current", () => {
  it("pauses auto-follow on manual scroll and resumes on jump or playback start", () => {
    expect(nextFollowPaused(false, "manual")).toBe(true);
    expect(nextFollowPaused(true, "manual")).toBe(true);
    expect(nextFollowPaused(true, "jump")).toBe(false);
    expect(nextFollowPaused(true, "play-start")).toBe(false);
  });

  it("uses hysteresis so the Jump pill does not bounce on the threshold", () => {
    expect(shouldShowJump(false, { top: 260, bottom: 310, height: 50 }, 844)).toBe(false);
    expect(shouldShowJump(false, { top: 40, bottom: 110, height: 70 }, 844)).toBe(true);
    expect(shouldShowJump(true, { top: 130, bottom: 190, height: 60 }, 844)).toBe(true);
    expect(shouldShowJump(true, { top: 160, bottom: 220, height: 60 }, 844)).toBe(false);
  });

  it("centers an out-of-band active line and leaves comfortable lines alone", () => {
    expect(
      computeScrollTarget({
        rect: { top: 200, bottom: 260, height: 60 },
        viewportHeight: 844,
        currentScrollTop: 0,
        topInset: 96,
        bottomInset: 200,
      }),
    ).toBeNull();
    expect(
      computeScrollTarget({
        rect: { top: 700, bottom: 760, height: 60 },
        viewportHeight: 844,
        currentScrollTop: 0,
        topInset: 96,
        bottomInset: 200,
      }),
    ).toBe(360);
    expect(
      computeScrollTarget({
        rect: { top: 400, bottom: 460, height: 60 },
        viewportHeight: 844,
        currentScrollTop: 0,
        topInset: 96,
        bottomInset: 200,
        force: true,
      }),
    ).toBe(60);
  });

  it("wires wheel, touch and pointer pause plus reduced-motion scrolling", () => {
    const jump = readFileSync("src/components/ui/JumpToCurrent.tsx", "utf8");
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(jump).toContain("nextFollowPaused");
    expect(jump).toContain("shouldShowJump");
    expect(jump).toContain("computeScrollTarget");
    expect(jump).toContain('main.addEventListener("wheel"');
    expect(jump).toContain('main.addEventListener("touchmove"');
    expect(jump).toContain('main.addEventListener("pointermove"');
    expect(jump).toContain("prefers-reduced-motion: reduce");
    expect(jump).toContain('dataset.motion === "off"');
    const jumpBlock = css.slice(
      css.indexOf(".jump-current {"),
      css.indexOf(".jump-current__orb {"),
    );
    expect(jumpBlock).not.toContain("backdrop-filter");
    expect(jumpBlock).toContain("opacity 200ms");
    expect(jumpBlock).toContain("translate3d(0, 8px, 0)");
    expect(css).toContain(".jump-current.is-visible");
  });
});

describe("v2.2.0 audio dock inactivity collapse and no close control", () => {
  it("DockIdleTimer resets, pauses, resumes and cancels cleanly", () => {
    vi.useFakeTimers();
    try {
      expect(DOCK_AUTO_COLLAPSE_MS).toBe(8000);
      let fired = 0;
      const timer = new DockIdleTimer(DOCK_AUTO_COLLAPSE_MS, () => {
        fired += 1;
      });
      timer.reset();
      vi.advanceTimersByTime(7999);
      expect(fired).toBe(0);
      vi.advanceTimersByTime(1);
      expect(fired).toBe(1);

      timer.reset();
      vi.advanceTimersByTime(5000);
      timer.reset();
      vi.advanceTimersByTime(7999);
      expect(fired).toBe(1);
      vi.advanceTimersByTime(1);
      expect(fired).toBe(2);

      timer.reset();
      timer.pause();
      vi.advanceTimersByTime(20000);
      expect(fired).toBe(2);
      timer.resume();
      vi.advanceTimersByTime(7999);
      expect(fired).toBe(2);
      vi.advanceTimersByTime(1);
      expect(fired).toBe(3);

      timer.reset();
      timer.cancel();
      vi.advanceTimersByTime(20000);
      expect(fired).toBe(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it("binds dock interactions and removes the close button and dismiss plumbing", () => {
    const dock = readFileSync("src/components/tts/AudioDock.tsx", "utf8");
    const store = readFileSync("src/lib/tts/dock.ts", "utf8");
    const listenBar = readFileSync("src/components/tts/ListenBar.tsx", "utf8");
    expect(dock).toContain("DOCK_AUTO_COLLAPSE_MS");
    expect(dock).toContain("DockIdleTimer");
    for (const event of [
      '"pointerdown"',
      '"click"',
      '"input"',
      '"keydown"',
      '"focusin"',
      '"focusout"',
    ]) {
      expect(dock, event).toContain(event);
    }
    expect(dock).not.toContain("Close audio player");
    expect(dock).not.toContain("dismissSession");
    expect(store).not.toContain("dismissSession");
    expect(store).not.toContain("reviveSession");
    expect(store).not.toContain("dismissedIds");
    expect(listenBar).not.toContain("dismissible");
  });
});

describe("v2.2.0 search, Rosary, Office and Bible polish", () => {
  it("pre-warms the static search index off the tap path and defers focus", () => {
    const palette = readFileSync("src/components/search/CommandPalette.tsx", "utf8");
    const launcher = readFileSync("src/components/search/SearchLauncher.tsx", "utf8");
    expect(palette).toContain('import MiniSearch from "minisearch"');
    expect(palette).not.toContain('import("minisearch")');
    expect(palette).toContain("loadSearchIndex");
    expect(palette).toContain('window.addEventListener("oremus:warm-search", warm)');
    expect(palette).toContain('if (displayedPhase !== "open") return;');
    expect(launcher).toContain('new Event("oremus:warm-search")');
  });

  it("removes the duplicate Pocket Mode option inside Rosary Format", () => {
    const rosary = readFileSync("src/components/rosary/RosaryWorkspace.tsx", "utf8");
    expect((rosary.match(/<span>Pocket Mode<\/span>/g) ?? []).length).toBe(1);
    expect(rosary).not.toContain("setFormatOpen(false); setPocketOpen(true)");
    expect(rosary).toContain('data-testid="pocket-mode-launch"');
    expect(rosary).toContain('params?.get("pocket") === "1"');
  });

  it("separates the Office day line from the date controls", () => {
    const office = readFileSync("src/components/office/OfficeWorkspace.tsx", "utf8");
    expect(office).toMatch(/folio-hero relative space-y-5/);
    expect(office).toContain('data-testid="office-day-line"');
    expect(office).toContain('data-testid="office-date-controls"');
    expect(office).toContain("leading-relaxed");
  });

  it("renames the Bible local trigger without touching the global Aa sheet", () => {
    const bible = readFileSync("src/components/bible/BibleViews.tsx", "utf8");
    expect(bible).toContain('aria-label="Bible reading options"');
    expect(bible).toContain('title="Bible reading options"');
    expect(bible).toContain("<span>View</span>");
    expect(bible).not.toContain('aria-label="Reading options"');
  });

  it("bumps package.json and lockfile root to 2.2.0", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
    const lock = JSON.parse(readFileSync("package-lock.json", "utf8")) as {
      version: string;
      packages: Record<string, { version?: string }>;
    };
    expect(pkg.version).toBe("2.2.0");
    expect(lock.version).toBe("2.2.0");
    expect(lock.packages[""]?.version).toBe("2.2.0");
  });
});

describe("v2.2.0 Exorcism optional psalm headings render once", () => {
  it("renders each optional psalm number, title and marker exactly once when expanded", () => {
    const rite = items.find((item) => item.slug === "rite-major-exorcism");
    expect(rite).toBeTruthy();
    const optionalIndex =
      rite!.sections.findIndex((section) => section.collapsible && section.optional);
    expect(optionalIndex).toBeGreaterThanOrEqual(0);
    for (const [index, section] of rite!.sections.entries()) {
      if (!section.optional) continue;
      expect(section.collapsible, section.titleEn).toBe(true);
      const number = String(index + 1).padStart(2, "0");
      const markup = renderToStaticMarkup(
        createElement(TreasurySectionCard, {
          section,
          index,
          heading: createElement("div", null, `${number} ${section.titleEn}`),
          body: createElement("p", null, "Psalm body"),
          open: true,
        }),
      );
      expect(markup).toContain("<details");
      expect(markup).toMatch(/<details[^>]*open/);
      const text = markup
        .replace(/<[^>]+>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ");
      const titlePattern = new RegExp(
        section.titleEn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "g",
      );
      expect((text.match(titlePattern) ?? []).length, section.titleEn).toBe(1);
      expect(
        (text.match(new RegExp(`\\b${number}\\b`, "g")) ?? []).length,
        section.titleEn,
      ).toBe(1);
      expect((text.match(/\(optional\)/g) ?? []).length, section.titleEn).toBe(1);
      expect(text, section.titleEn).not.toContain("(optional) Optional");
    }
  });
});
