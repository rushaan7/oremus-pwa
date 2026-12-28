import type { BilingualLines } from "@/lib/liturgy/office-schema";
import type { TreasurySection } from "./schema";

export type RiteGender = "male" | "female";

/**
 * Resolve a section for the selected gender and optional name.
 * The name is ephemeral UI state: blank keeps the printed "N.", a filled
 * (trimmed) name replaces every "N." placeholder. Nothing is persisted.
 */
export function resolveSectionLines(
  section: TreasurySection,
  gender: RiteGender,
  name: string,
): BilingualLines {
  const base = section.variants?.[gender] ?? section.lines;
  const trimmed = name.trim();
  if (!trimmed) return base;
  const replace = (lines: string[]) =>
    lines.map((line) => line.split("N.").join(trimmed));
  return { en: replace(base.en), la: replace(base.la) };
}
