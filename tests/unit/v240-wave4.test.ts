import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { easterSunday } from "@/lib/liturgy/calendar-runtime";
import { resolveMissalProper } from "@/lib/treasury/readings";
import type { LiturgicalDayInfo } from "@/lib/liturgy/calendar";

const treasury = JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8"));
const source = (path: string) => readFileSync(path, "utf8");
const day = (over: Partial<LiturgicalDayInfo>): LiturgicalDayInfo =>
  ({
    date: "2026-10-25",
    id: "ordinary_time_31_sunday",
    nameEn: "",
    nameLa: "",
    rank: "SUNDAY",
    rankNameEn: "Sunday",
    rankNameLa: "Dominica",
    precedence: "",
    season: "ORDINARY_TIME",
    seasonNameEn: "Ordinary Time",
    seasonNameLa: "Per annum",
    color: "green",
    colorNameEn: "green",
    colorNameLa: "viridis",
    psalterWeek: 0,
    weekOfSeason: 31,
    sundayCycle: "YEAR_A",
    weekdayCycle: "YEAR_2",
    isHolyDayOfObligation: false,
    isSunday: true,
    commons: [],
    commemorations: [],
    ...over,
  }) as LiturgicalDayInfo;

describe("v2.4 calendar and missal scalability", () => {
  it("computes Easter and movable feasts beyond the static 2026-2028 table", () => {
    expect(easterSunday(2029).toISOString().slice(0, 10)).toBe("2029-04-01");
    expect(easterSunday(2030).toISOString().slice(0, 10)).toBe("2030-04-21");
    expect(easterSunday(2031).toISOString().slice(0, 10)).toBe("2031-04-13");
  });

  it("resolves every season and cycle to a computed proper without fixed-year lists", () => {
    expect(resolveMissalProper(day({})).properId).toBe("ordinary-31-sunday-A");
    expect(resolveMissalProper(day({ sundayCycle: "YEAR_B", weekOfSeason: 12 })).properId).toBe(
      "ordinary-12-sunday-B",
    );
    expect(
      resolveMissalProper(day({ season: "ADVENT", date: "2029-12-17", weekOfSeason: 3 })),
    ).toMatchObject({ key: "advent-dec-17", bundled: true });
    expect(
      resolveMissalProper(day({ season: "LENT", date: "2029-02-26", id: "lent_1_sunday" })).key,
    ).toBe("lent-1-sunday");
    expect(
      resolveMissalProper(day({ season: "EASTER_TIME", date: "2029-04-01", id: "easter_sunday" })),
    ).toMatchObject({ key: "easter-sunday", bundled: true });
    expect(resolveMissalProper(day({ date: "2029-01-03", id: "generic", isSunday: false }))).toMatchObject({
      bundled: false,
    });
  });
});

describe("v2.4 reader audio lifecycle and controls", () => {
  it("stops audio when leaving a section and hides the floating dock", () => {
    const shell = source("src/components/layout/AppShell.tsx");
    expect(shell).toContain("<RouteAudioGuard />");
    const guard = source("src/components/tts/RouteAudioGuard.tsx");
    expect(guard).toContain("session?.onDismiss?.()");
    expect(guard).toContain("clearSession()");
    expect(guard).toContain('pathname === "/prayers/read"');
    expect(guard).toContain('addEventListener("pageshow", check)');
    const listen = source("src/components/tts/ListenBar.tsx");
    expect(listen).toContain("dismissRef.current?.()");
    expect(listen).toContain("if (!persistentRef.current)");
  });

  it("collapses the expanded AudioDock on an outside pointer tap", () => {
    const dock = source("src/components/tts/AudioDock.tsx");
    expect(dock).toContain("data-audio-dock");
    expect(dock).toContain('document.addEventListener("pointerdown", onPointerDown, true)');
    expect(dock).toContain('target.closest("[data-audio-dock], [data-jump-to-current]")');
    expect(dock).toContain("Math.hypot");
    expect(dock).toContain('role="dialog"][aria-modal="true"');
    expect(dock).toContain("idleTimerRef.current?.cancel()");
    const jump = source("src/components/ui/JumpToCurrent.tsx");
    expect(jump).toContain("data-jump-to-current");
  });

  it("measures installed audio from one cache.keys pass and manifest bytes", () => {
    const packs = source("src/lib/tts/packs.ts");
    expect(packs).toContain("cache.keys()");
    expect(packs).toContain("invalidateTtsCacheIndex");
    const controller = source("src/lib/tts/controller.ts");
    expect(controller).toContain("invalidateTtsCacheIndex()");
    expect(packs).not.toContain("for (const [path, size] of byPath) {\n    if (await cache.match(path))");
    const panel = source("src/components/tts/OfflineAudioPanel.tsx");
    expect(panel).not.toContain("setInterval(() => void refreshTotal(), 1500)");
    expect(panel).toContain("oremus:tts-total-refresh");
  });

  it("labels the exorcism panel as the person exorcised and keeps the name ephemeral", () => {
    const views = source("src/components/treasury/TreasuryViews.tsx");
    expect(views).toContain("Person exorcised");
    expect(views).toContain("Adjusts Latin and English pronouns and fills N.");
    expect(views).toContain('isExorcism ? "Person exorcised: gender and name" : "Person: gender"');
    expect(views).not.toContain("Minister &amp; intention");
  });
});

describe("v2.4 liturgical texts", () => {
  const exorcism = treasury.items.find((item: { slug: string }) => item.slug === "rite-major-exorcism");
  const find = (start: string) =>
    exorcism.sections.find((section: { titleEn: string }) => section.titleEn.startsWith(start));

  it("restores the third exorcism and omitted prayers with dual-gender variants", () => {
    for (const title of [
      "Supplementary · Prayer after the First Collect",
      "Supplementary · Prayer after the Gospels",
      "Supplementary · Prayer after the Cross",
      "Supplementary · Third Exorcism Formula",
      "Supplementary · Prayer after Liberation",
    ]) {
      const section = find(title);
      expect(section, title).toBeTruthy();
      expect(section.variants.male.en.length).toBe(section.variants.male.la.length);
      expect(section.variants.female.en.length).toBe(section.variants.female.la.length);
    }
    expect(find("Supplementary · Third Exorcism Formula").variants.female.en.join(" ")).toContain("her");
    expect(find("Supplementary · Prayer after the Gospels").variants.female.la.join(" ")).toContain("famulae");
    expect(find("Supplementary · Third Exorcism Formula").lines.la.join(" ")).toContain(
      "Adiuro ergo te, omnis immundissime spiritus",
    );
    expect(find("Supplementary · Third Exorcism Formula").lines.la.join(" ")).toContain("Nazareni");
    expect(find("Supplementary · Prayer after Liberation").variants.female.la.join(" ")).toContain(
      "famula tua",
    );
  });

  it("cleanly removes the confession time placeholder and speaks natural prose", () => {
    const guide = treasury.items.find((item: { slug: string }) => item.slug === "confession-guide");
    const section = guide.sections.find((s: { titleEn: string }) => s.titleEn === "In the Confessional");
    expect(section.lines.en.join(" ")).not.toMatch(/\(time\)/);
    expect(section.lines.la.join(" ")).not.toMatch(/\(tempus\)/);
    expect(section.rubricEn).toContain("time since your last confession");
    expect(section.lines.en[0]).toContain("some time since my last confession");
  });

  it("adds female Litany for the Dying pronoun variants", () => {
    const litany = treasury.items.find((item: { slug: string }) => item.slug === "litany-dying");
    const prayer = litany.sections.find((s: { variants?: unknown }) => s.variants);
    expect(prayer.variants.female.la.join(" ")).toContain("famulam tuam");
    expect(prayer.variants.female.en.join(" ")).toContain("handmaid");
    expect(prayer.variants.male.la.join(" ")).toContain("servum tuum");
  });
});
