import type {
  ChapletId,
  ChapletSessionOptions,
  LiturgicalColor,
  RosaryMysterySetId,
} from "@/types";
import {
  getChapletPackById,
  resolvePrayerEntry,
  type ResolvedPrayerEntry,
  type StarterPacks,
} from "./packs";
import type {
  BilingualTextInput,
  ChapletSequenceItem,
  RosaryBeadScripture,
} from "./schemas";

export interface ChapletEngineOptions extends ChapletSessionOptions {
  chapletId: ChapletId;
  mysterySet: RosaryMysterySetId;
}

export const DEFAULT_CHAPLET_OPTIONS: ChapletEngineOptions = {
  chapletId: "rosary",
  mysterySet: "joyful",
  traditional15: false,
  scripturalMode: false,
  includeFatima: true,
  includeSubTuum: false,
  includeStMichael: false,
  includeLoreto: false,
};

export type ChapletSection = "opening" | "group" | "closing";

export type StepBeadKind =
  | "cross"
  | "announcement"
  | "large"
  | "small"
  | "closing";

export interface ChapletGroupContext {
  number: number;
  totalGroups: number;
  title: BilingualTextInput;
  subtitle?: BilingualTextInput;
  fruit?: BilingualTextInput;
  meditation?: BilingualTextInput;
  citation?: string;
  decadeScripture?: {
    citation: string;
    bibleRef: string;
    text: BilingualTextInput;
  };
}

export interface ChapletStep {
  index: number;
  id: string;
  section: ChapletSection;
  beadKind: StepBeadKind;
  roleTitle: BilingualTextInput;
  subtitle?: BilingualTextInput;
  prayerId: string | null;
  entry: ResolvedPrayerEntry | null;
  groupNumber: number | null;
  beadInGroup: number | null;
  groupBeadTotal: number | null;
  groupContext: ChapletGroupContext | null;
  beadScripture: RosaryBeadScripture | null;
  isTransitionStep: boolean;
}

export interface ChapletPlan {
  chapletId: ChapletId;
  mysterySet: RosaryMysterySetId;
  title: BilingualTextInput;
  subtitle: BilingualTextInput;
  liturgicalColor: LiturgicalColor;
  groupCount: number;
  beadsPerGroup: number;
  totalSteps: number;
  steps: ChapletStep[];
}

function isOptionalItemEnabled(
  toggle: ChapletSequenceItem["optionalToggle"],
  options: ChapletEngineOptions,
): boolean {
  if (!toggle) return true;
  switch (toggle) {
    case "fatima":
      return options.includeFatima;
    case "subTuum":
      return options.includeSubTuum;
    case "stMichael":
      return options.includeStMichael;
    case "loreto":
      return options.includeLoreto;
  }
}

function appendSequenceItems(
  steps: ChapletStep[],
  packs: StarterPacks,
  items: readonly ChapletSequenceItem[],
  section: "opening" | "closing",
  options: ChapletEngineOptions,
): void {
  let isFirstClosing = section === "closing";

  for (const item of items) {
    if (!isOptionalItemEnabled(item.optionalToggle, options)) {
      continue;
    }

    const entry = resolvePrayerEntry(packs, item.prayerId);
    const repeatCount = Math.max(1, item.repeat ?? 1);

    for (let r = 1; r <= repeatCount; r += 1) {
      const roleTitle: BilingualTextInput =
        repeatCount > 1
          ? {
              en: `${item.roleTitle.en} (${r}/${repeatCount})`,
              la: `${item.roleTitle.la} (${r}/${repeatCount})`,
              laAccented: item.roleTitle.laAccented
                ? `${item.roleTitle.laAccented} (${r}/${repeatCount})`
                : undefined,
            }
          : item.roleTitle;

      steps.push({
        index: steps.length,
        id: repeatCount > 1 ? `${item.id}-${r}` : item.id,
        section,
        beadKind: item.beadKind,
        roleTitle,
        subtitle: item.subtitle,
        prayerId: item.prayerId,
        entry,
        groupNumber: null,
        beadInGroup: null,
        groupBeadTotal: null,
        groupContext: null,
        beadScripture: null,
        isTransitionStep: isFirstClosing,
      });
      isFirstClosing = false;
    }
  }
}

function buildTailTitle(
  packs: StarterPacks,
  prayerId: string,
): BilingualTextInput {
  const resolved = resolvePrayerEntry(packs, prayerId);
  if (resolved?.kind === "prayer") {
    return resolved.prayer.title;
  }
  if (resolved?.kind === "litany") {
    return resolved.litany.title;
  }
  return { en: prayerId, la: prayerId };
}

function buildRosaryPlan(
  packs: StarterPacks,
  options: ChapletEngineOptions,
): ChapletPlan {
  const { rosary } = packs;
  const effectiveSetId: RosaryMysterySetId =
    options.traditional15 && options.mysterySet === "luminous"
      ? "glorious"
      : options.mysterySet;
  const mysterySet = rosary.sets[effectiveSetId];
  const steps: ChapletStep[] = [];

  appendSequenceItems(steps, packs, rosary.openingSequence, "opening", options);

  const { leadPrayerId, beadPrayerId, beadCount, tailPrayerIds } =
    rosary.decadeTemplate;
  const leadEntry = resolvePrayerEntry(packs, leadPrayerId);
  const beadEntry = resolvePrayerEntry(packs, beadPrayerId);
  const leadTitle = buildTailTitle(packs, leadPrayerId);
  const beadTitle = buildTailTitle(packs, beadPrayerId);

  const totalGroups = mysterySet.mysteries.length;

  for (const mystery of mysterySet.mysteries) {
    const groupContext: ChapletGroupContext = {
      number: mystery.number,
      totalGroups,
      title: mystery.title,
      fruit: mystery.fruit,
      meditation: mystery.meditation,
      decadeScripture: mystery.decadeScripture,
    };

    // 1. Mystery announcement & contemplation step
    steps.push({
      index: steps.length,
      id: `${mystery.id}-announce`,
      section: "group",
      beadKind: "announcement",
      roleTitle: {
        en: `Decade ${mystery.number} · Mystery`,
        la: `Decas ${mystery.number} · Mysterium`,
        laAccented: `Decas ${mystery.number} · Mystérium`,
      },
      subtitle: mystery.title,
      prayerId: null,
      entry: null,
      groupNumber: mystery.number,
      beadInGroup: null,
      groupBeadTotal: beadCount,
      groupContext,
      beadScripture: null,
      isTransitionStep: true,
    });

    // 2. Large bead: Lead prayer (Our Father)
    steps.push({
      index: steps.length,
      id: `${mystery.id}-lead`,
      section: "group",
      beadKind: "large",
      roleTitle: leadTitle,
      prayerId: leadPrayerId,
      entry: leadEntry,
      groupNumber: mystery.number,
      beadInGroup: null,
      groupBeadTotal: beadCount,
      groupContext,
      beadScripture: null,
      isTransitionStep: false,
    });

    // 3. Small beads: 10 Hail Marys with per-bead Scripture references
    for (let bead = 1; bead <= beadCount; bead += 1) {
      const beadScripture =
        mystery.beadScriptures.find((entry) => entry.bead === bead) ?? null;

      steps.push({
        index: steps.length,
        id: `${mystery.id}-bead-${bead}`,
        section: "group",
        beadKind: "small",
        roleTitle: {
          en: `${beadTitle.en} (${bead}/${beadCount})`,
          la: `${beadTitle.la} (${bead}/${beadCount})`,
          laAccented: beadTitle.laAccented
            ? `${beadTitle.laAccented} (${bead}/${beadCount})`
            : undefined,
        },
        prayerId: beadPrayerId,
        entry: beadEntry,
        groupNumber: mystery.number,
        beadInGroup: bead,
        groupBeadTotal: beadCount,
        groupContext,
        beadScripture,
        isTransitionStep: false,
      });
    }

    // 4. Decade tail prayers (Gloria Patri + optional Fatima Prayer)
    for (const tailId of tailPrayerIds) {
      if (tailId === "fatima-prayer" && !options.includeFatima) {
        continue;
      }
      steps.push({
        index: steps.length,
        id: `${mystery.id}-tail-${tailId}`,
        section: "group",
        beadKind: "closing",
        roleTitle: buildTailTitle(packs, tailId),
        prayerId: tailId,
        entry: resolvePrayerEntry(packs, tailId),
        groupNumber: mystery.number,
        beadInGroup: null,
        groupBeadTotal: beadCount,
        groupContext,
        beadScripture: null,
        isTransitionStep: false,
      });
    }
  }

  appendSequenceItems(steps, packs, rosary.closingSequence, "closing", options);

  return {
    chapletId: "rosary",
    mysterySet: effectiveSetId,
    title: mysterySet.title,
    subtitle: options.traditional15
      ? mysterySet.traditionalDaysLabel
      : mysterySet.daysLabel,
    liturgicalColor: mysterySet.liturgicalColor,
    groupCount: totalGroups,
    beadsPerGroup: beadCount,
    totalSteps: steps.length,
    steps,
  };
}

function buildGenericChapletPlan(
  packs: StarterPacks,
  chapletId: Exclude<ChapletId, "rosary">,
  options: ChapletEngineOptions,
): ChapletPlan {
  const pack = getChapletPackById(packs, chapletId);
  const steps: ChapletStep[] = [];

  appendSequenceItems(steps, packs, pack.openingSequence, "opening", options);

  const totalGroups = pack.groups.length;
  const maxBeads = pack.groups.reduce(
    (max, group) => Math.max(max, group.beadCount),
    0,
  );

  for (const group of pack.groups) {
    const groupContext: ChapletGroupContext = {
      number: group.number,
      totalGroups,
      title: group.title,
      subtitle: group.subtitle,
      fruit: group.fruit,
      meditation: group.meditation,
      citation: group.citation,
    };

    // Group announcement step
    steps.push({
      index: steps.length,
      id: `${group.id}-announce`,
      section: "group",
      beadKind: "announcement",
      roleTitle: group.title,
      subtitle: group.subtitle,
      prayerId: null,
      entry: null,
      groupNumber: group.number,
      beadInGroup: null,
      groupBeadTotal: group.beadCount,
      groupContext,
      beadScripture: null,
      isTransitionStep: true,
    });

    // Large bead: group lead prayer
    steps.push({
      index: steps.length,
      id: `${group.id}-lead`,
      section: "group",
      beadKind: "large",
      roleTitle: group.leadRoleTitle,
      prayerId: group.leadPrayerId,
      entry: resolvePrayerEntry(packs, group.leadPrayerId),
      groupNumber: group.number,
      beadInGroup: null,
      groupBeadTotal: group.beadCount,
      groupContext,
      beadScripture: null,
      isTransitionStep: false,
    });

    // Small beads
    const beadEntry = resolvePrayerEntry(packs, group.beadPrayerId);
    for (let bead = 1; bead <= group.beadCount; bead += 1) {
      steps.push({
        index: steps.length,
        id: `${group.id}-bead-${bead}`,
        section: "group",
        beadKind: "small",
        roleTitle: {
          en: `${group.beadRoleTitle.en} (${bead}/${group.beadCount})`,
          la: `${group.beadRoleTitle.la} (${bead}/${group.beadCount})`,
          laAccented: group.beadRoleTitle.laAccented
            ? `${group.beadRoleTitle.laAccented} (${bead}/${group.beadCount})`
            : undefined,
        },
        prayerId: group.beadPrayerId,
        entry: beadEntry,
        groupNumber: group.number,
        beadInGroup: bead,
        groupBeadTotal: group.beadCount,
        groupContext,
        beadScripture: null,
        isTransitionStep: false,
      });
    }

    for (const tailId of group.tailPrayerIds ?? []) {
      steps.push({
        index: steps.length,
        id: `${group.id}-tail-${tailId}`,
        section: "group",
        beadKind: "closing",
        roleTitle: buildTailTitle(packs, tailId),
        prayerId: tailId,
        entry: resolvePrayerEntry(packs, tailId),
        groupNumber: group.number,
        beadInGroup: null,
        groupBeadTotal: group.beadCount,
        groupContext,
        beadScripture: null,
        isTransitionStep: false,
      });
    }
  }

  appendSequenceItems(steps, packs, pack.closingSequence, "closing", options);

  return {
    chapletId,
    mysterySet: options.mysterySet,
    title: pack.title,
    subtitle: pack.subtitle,
    liturgicalColor: pack.liturgicalColor,
    groupCount: totalGroups,
    beadsPerGroup: maxBeads,
    totalSteps: steps.length,
    steps,
  };
}

/**
 * Pure chaplet state-machine builder: turns validated starter packs + user options
 * into an ordered, deterministic step sequence for Rosary, Divine Mercy, or Seven Sorrows.
 */
export function buildChapletPlan(
  packs: StarterPacks,
  options: ChapletEngineOptions,
): ChapletPlan {
  if (options.chapletId === "rosary") {
    return buildRosaryPlan(packs, options);
  }
  return buildGenericChapletPlan(packs, options.chapletId, options);
}

/** Clamp a step index safely inside `[0, totalSteps - 1]`. */
export function clampStepIndex(index: number, totalSteps: number): number {
  if (totalSteps <= 0) return 0;
  return Math.max(0, Math.min(index, totalSteps - 1));
}

/** Compute the next step index or signal completion when advancing past the last step. */
export function advanceStepIndex(
  currentIndex: number,
  totalSteps: number,
): { nextIndex: number; completed: boolean } {
  if (totalSteps <= 0) {
    return { nextIndex: 0, completed: true };
  }
  if (currentIndex >= totalSteps - 1) {
    return { nextIndex: totalSteps - 1, completed: true };
  }
  return { nextIndex: currentIndex + 1, completed: false };
}

/** Compute the previous step index, clamped at 0. */
export function rewindStepIndex(currentIndex: number): number {
  return Math.max(0, currentIndex - 1);
}

/** Find the starting step index for a given 1-based group/decade number. */
export function getGroupStartIndex(
  steps: readonly ChapletStep[],
  groupNumber: number,
): number {
  const found = steps.find((step) => step.groupNumber === groupNumber);
  return found ? found.index : 0;
}

function ordinalLabel(num: number): string {
  switch (num) {
    case 1:
      return "1st";
    case 2:
      return "2nd";
    case 3:
      return "3rd";
    default:
      return `${num}th`;
  }
}

/** Format a concise human-readable progress label for Resume cards & Pocket mode. */
export function formatStepSummary(
  plan: ChapletPlan,
  stepIndex: number,
): string {
  const step = plan.steps[clampStepIndex(stepIndex, plan.totalSteps)];
  if (!step) return "";

  if (step.section === "opening") {
    return `Opening · ${step.roleTitle.en}`;
  }
  if (step.section === "closing") {
    return `Closing · ${step.roleTitle.en}`;
  }

  const groupWord =
    plan.chapletId === "seven-sorrows" ? "Sorrow" : "Decade";
  const groupPrefix = step.groupNumber
    ? `${ordinalLabel(step.groupNumber)} ${groupWord}`
    : groupWord;

  if (step.beadKind === "announcement") {
    return `${groupPrefix} · Mystery`;
  }
  return `${groupPrefix} · ${step.roleTitle.en}`;
}
