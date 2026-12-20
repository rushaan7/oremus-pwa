import corePrayersRaw from "../../../public/data/starter/core-prayers.json";
import divineMercyRaw from "../../../public/data/starter/divine-mercy.json";
import rosaryRaw from "../../../public/data/starter/rosary.json";
import sevenSorrowsRaw from "../../../public/data/starter/seven-sorrows.json";
import type { ChapletId, RosaryMysterySetId } from "@/types";
import {
  ChapletPackSchema,
  CorePrayersPackSchema,
  RosaryPackSchema,
  type BilingualTextInput,
  type ChapletPack,
  type CorePrayersPack,
  type RosaryPack,
  type StarterLitany,
  type StarterPrayer,
} from "./schemas";

export interface StarterPacks {
  corePrayers: CorePrayersPack;
  rosary: RosaryPack;
  divineMercy: ChapletPack;
  sevenSorrows: ChapletPack;
}

export type StarterPacksLoadResult =
  | { ok: true; packs: StarterPacks }
  | { ok: false; error: string; issues: string[] };

export type ResolvedPrayerEntry =
  | { kind: "prayer"; prayer: StarterPrayer }
  | { kind: "litany"; litany: StarterLitany };

export interface RawStarterPacksInput {
  corePrayers: unknown;
  rosary: unknown;
  divineMercy: unknown;
  sevenSorrows: unknown;
}

/** Format Zod issues into concise path-scoped diagnostics. */
function formatZodIssues(
  packLabel: string,
  issues: readonly { path: PropertyKey[]; message: string }[],
): string[] {
  return issues.slice(0, 5).map((issue) => {
    const path = issue.path.length > 0 ? issue.path.map(String).join(".") : "(root)";
    return `${packLabel} [${path}]: ${issue.message}`;
  });
}

function collectMissingPrayerRefs(packs: StarterPacks): string[] {
  const missing: string[] = [];
  const hasEntry = (id: string) =>
    Boolean(packs.corePrayers.prayers[id] ?? packs.corePrayers.litanies[id]);

  const checkId = (context: string, id: string) => {
    if (!hasEntry(id)) {
      missing.push(`${context}: unknown prayerId "${id}"`);
    }
  };

  for (const item of packs.rosary.openingSequence) {
    checkId(`rosary.openingSequence.${item.id}`, item.prayerId);
  }
  checkId("rosary.decadeTemplate.leadPrayerId", packs.rosary.decadeTemplate.leadPrayerId);
  checkId("rosary.decadeTemplate.beadPrayerId", packs.rosary.decadeTemplate.beadPrayerId);
  for (const tailId of packs.rosary.decadeTemplate.tailPrayerIds) {
    checkId("rosary.decadeTemplate.tailPrayerIds", tailId);
  }
  for (const item of packs.rosary.closingSequence) {
    checkId(`rosary.closingSequence.${item.id}`, item.prayerId);
  }

  for (const [label, chaplet] of [
    ["divine-mercy", packs.divineMercy],
    ["seven-sorrows", packs.sevenSorrows],
  ] as const) {
    for (const item of chaplet.openingSequence) {
      checkId(`${label}.openingSequence.${item.id}`, item.prayerId);
    }
    for (const group of chaplet.groups) {
      checkId(`${label}.groups.${group.id}.leadPrayerId`, group.leadPrayerId);
      checkId(`${label}.groups.${group.id}.beadPrayerId`, group.beadPrayerId);
      for (const tailId of group.tailPrayerIds ?? []) {
        checkId(`${label}.groups.${group.id}.tailPrayerIds`, tailId);
      }
    }
    for (const item of chaplet.closingSequence) {
      checkId(`${label}.closingSequence.${item.id}`, item.prayerId);
    }
  }

  return missing;
}

/** Validate raw starter pack payloads with Zod and verify prayer ID references. */
export function validateStarterPacks(
  raw: RawStarterPacksInput,
): StarterPacksLoadResult {
  const issues: string[] = [];

  const coreParsed = CorePrayersPackSchema.safeParse(raw.corePrayers);
  if (!coreParsed.success) {
    issues.push(...formatZodIssues("core-prayers.json", coreParsed.error.issues));
  }

  const rosaryParsed = RosaryPackSchema.safeParse(raw.rosary);
  if (!rosaryParsed.success) {
    issues.push(...formatZodIssues("rosary.json", rosaryParsed.error.issues));
  }

  const divineMercyParsed = ChapletPackSchema.safeParse(raw.divineMercy);
  if (!divineMercyParsed.success) {
    issues.push(
      ...formatZodIssues("divine-mercy.json", divineMercyParsed.error.issues),
    );
  }

  const sevenSorrowsParsed = ChapletPackSchema.safeParse(raw.sevenSorrows);
  if (!sevenSorrowsParsed.success) {
    issues.push(
      ...formatZodIssues("seven-sorrows.json", sevenSorrowsParsed.error.issues),
    );
  }

  if (
    !coreParsed.success ||
    !rosaryParsed.success ||
    !divineMercyParsed.success ||
    !sevenSorrowsParsed.success
  ) {
    return {
      ok: false,
      error: "One or more starter prayer packs failed schema validation.",
      issues,
    };
  }

  const packs: StarterPacks = {
    corePrayers: coreParsed.data,
    rosary: rosaryParsed.data,
    divineMercy: divineMercyParsed.data,
    sevenSorrows: sevenSorrowsParsed.data,
  };

  const missingRefs = collectMissingPrayerRefs(packs);
  if (missingRefs.length > 0) {
    return {
      ok: false,
      error: "Starter prayer packs contain unresolved prayer references.",
      issues: missingRefs,
    };
  }

  return { ok: true, packs };
}

let cachedStarterResult: StarterPacksLoadResult | null = null;

/**
 * Load and Zod-validate the bundled starter packs.
 * Packs are imported from `public/data/starter/*.json` so they are precached
 * inside Next.js chunks by Serwist and remain immediately available offline.
 */
export function loadStarterPacks(): StarterPacksLoadResult {
  if (!cachedStarterResult) {
    cachedStarterResult = validateStarterPacks({
      corePrayers: corePrayersRaw,
      rosary: rosaryRaw,
      divineMercy: divineMercyRaw,
      sevenSorrows: sevenSorrowsRaw,
    });
  }
  return cachedStarterResult;
}

/** Look up a prayer definition by ID inside the validated core-prayers pack. */
export function getPrayerById(
  packs: StarterPacks,
  prayerId: string,
): StarterPrayer | null {
  return packs.corePrayers.prayers[prayerId] ?? null;
}

/** Look up a litany definition by ID inside the validated core-prayers pack. */
export function getLitanyById(
  packs: StarterPacks,
  litanyId: string,
): StarterLitany | null {
  return packs.corePrayers.litanies[litanyId] ?? null;
}

/** Resolve any sequence `prayerId` to either a prayer or a litany entry. */
export function resolvePrayerEntry(
  packs: StarterPacks,
  prayerId: string,
): ResolvedPrayerEntry | null {
  const prayer = getPrayerById(packs, prayerId);
  if (prayer) {
    return { kind: "prayer", prayer };
  }
  const litany = getLitanyById(packs, prayerId);
  if (litany) {
    return { kind: "litany", litany };
  }
  return null;
}

/** Get the chaplet pack corresponding to a non-Rosary chaplet preset. */
export function getChapletPackById(
  packs: StarterPacks,
  chapletId: Exclude<ChapletId, "rosary">,
): ChapletPack {
  return chapletId === "divine-mercy" ? packs.divineMercy : packs.sevenSorrows;
}

/**
 * Resolve today's recommended Rosary mystery set using the pack's
 * weekday or Traditional 15-decade schedule.
 */
export function getRecommendedMysterySet(
  rosaryPack: RosaryPack,
  date: Date = new Date(),
  traditional15: boolean = false,
): RosaryMysterySetId {
  const weekdayKey = String(date.getDay()) as "0" | "1" | "2" | "3" | "4" | "5" | "6";
  return traditional15
    ? rosaryPack.traditional15Schedule[weekdayKey]
    : rosaryPack.weekdaySchedule[weekdayKey];
}

/** Return the Latin text honoring the user's stress-accent preference. */
export function pickLatinText(
  text: Pick<BilingualTextInput, "la" | "laAccented">,
  showLatinAccents: boolean,
): string {
  return showLatinAccents && text.laAccented ? text.laAccented : text.la;
}
