import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BilingualBlock } from "@/components/treasury/BilingualBlock";
import {
  buildOccurrenceQueue,
  normalizeSpeakableText,
} from "@/lib/tts/occurrence-cues";
import { loadTtsManifest } from "@/lib/tts/manifests";
import packJson from "../../public/data/treasury/treasury-pack.json";

type Item = { slug: string; sections: { titleEn: string; lines: { en: string[]; la: string[] } }[] };
const items = (packJson as unknown as { items: Item[] }).items;

describe("v2.0.1 table blessings placeholder rows", () => {
  it("never cues a lone ~ row or a blessing-of-water clip", async () => {
    const item = items.find((x) => x.slug === "table-blessings")!;
    const manifest = await loadTtsManifest();
    for (const lang of ["en", "la"] as const) {
      const rows = item.sections.flatMap((section, s) => section.lines[lang].map((text, line) => ({ section: s, line, text })));
      expect(rows.filter((r) => r.text.trim() === "~").length).toBeGreaterThan(0);
      const pack = manifest.packs[`rites-${lang}`]; const steps = buildOccurrenceQueue({ pack: "rites", slug: item.slug, lang, rows, clips: pack!.clips, cues: pack!.cues, texts: pack!.texts });
      expect(steps.filter((s) => s.text.trim() === "~")).toEqual([]);
      expect(steps.filter((s) => s.clipId?.includes("blessing-of-water"))).toEqual([]);
    }
  });
  it("empty/punctuation-only text never matches any clip", async () => {
    const manifest = await loadTtsManifest();
    const rows = [{ section: 0, line: 0, text: "~" }, { section: 0, line: 1, text: "†" }, { section: 0, line: 2, text: "" }];
    const pack = manifest.packs["rites-en"]; expect(buildOccurrenceQueue({ pack: "rites", slug: "table-blessings", lang: "en", rows, clips: pack!.clips, cues: pack!.cues, texts: pack!.texts })).toEqual([]);
  });
  it("renders zero orphan play buttons when cues are missing or unmatched", async () => {
    const item = items.find((x) => x.slug === "table-blessings")!;
    const manifest = await loadTtsManifest();
    const pack = manifest.packs["rites-en"]!;
    const rows = item.sections.flatMap((section, sectionIndex) =>
      section.lines.en.map((text, line) => ({ section: sectionIndex, line, text })),
    );
    const steps = buildOccurrenceQueue({
      pack: "rites",
      slug: item.slug,
      lang: "en",
      rows,
      clips: pack.clips,
      cues: pack.cues,
      texts: pack.texts,
    });
    expect(steps.some((step) => step.clipId.includes("blessing-of-water"))).toBe(false);

    const renderAll = (keys: ReadonlySet<string> | null) =>
      item.sections
        .map((section, sectionIndex) => {
          const local =
            keys === null
              ? null
              : new Set(
                  [...keys]
                    .filter((key) => key.startsWith(`${sectionIndex}:`))
                    .map((key) => Number(key.slice(key.indexOf(":") + 1))),
                );
          return renderToStaticMarkup(
            createElement(BilingualBlock, {
              lines: section.lines,
              onPlayLine: () => {},
              playableLines: local,
            }),
          );
        })
        .join("");

    const playCount = (markup: string) =>
      (markup.match(/aria-label="Play from this line/g) ?? []).length;
    const rowCount = (markup: string) =>
      (markup.match(/data-line-index="/g) ?? []).length;
    const speakableRows = rows.filter((row) =>
      normalizeSpeakableText(row.text).length > 0,
    ).length;

    const resolved = renderAll(
      new Set(steps.map((step) => `${step.section}:${step.line}`)),
    );
    expect(playCount(resolved)).toBe(steps.length);
    expect(rowCount(resolved)).toBe(speakableRows);
    expect(resolved).not.toContain("~");

    const unmatched = renderAll(new Set());
    expect(playCount(unmatched)).toBe(0);
    expect(rowCount(unmatched)).toBe(speakableRows);

    const resolving = renderAll(null);
    expect(playCount(resolving)).toBe(0);
    expect(rowCount(resolving)).toBe(speakableRows);
  });
});

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}
function ratio(a: string, b: string): number {
  const x = luminance(a); const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function themeVars(css: string, theme: string, high: boolean): Record<string, string> {
  const grab = (selector: string) => {
    const m = css.match(new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\{([^}]*)\\}"));
    return Object.fromEntries([...((m?.[1] ?? "").matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6})/g) ?? [])].map((x) => [x[1]!, x[2]!]));
  };
  const base = grab(`[data-theme="${theme}"]`);
  return high ? { ...base, ...grab(`[data-theme="${theme}"][data-contrast="high"]`) } : base;
}

describe("v2.0.1 theme contrast", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  it("high contrast never reduces contrast in any theme", () => {
    for (const theme of ["parchment", "vellum", "nocturne"]) {
      const normal = themeVars(css, theme, false);
      const high = themeVars(css, theme, true);
      for (const fg of ["--ink-primary", "--ink-secondary", "--rubric", "--border-hairline"]) {
        expect(ratio(high[fg]!, high["--bg-page"]!), `${theme} ${fg}`).toBeGreaterThanOrEqual(ratio(normal[fg]!, normal["--bg-page"]!));
      }
      expect(ratio(high["--ink-primary"]!, high["--bg-page"]!)).toBeGreaterThanOrEqual(4.5);
      if (theme === "nocturne") expect(ratio(high["--border-hairline"]!, high["--bg-page"]!)).toBeGreaterThanOrEqual(3);
    }
  });
  it("nocturne stays dark with light ink in both contrast modes", () => {
    for (const high of [false, true]) {
      const v = themeVars(css, "nocturne", high);
      expect(luminance(v["--bg-page"]!)).toBeLessThan(luminance(v["--ink-primary"]!));
    }
  });
});
