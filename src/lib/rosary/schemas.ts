import { z } from "zod";
import { ProvenanceMapSchema } from "@/lib/provenance/schema";

export const BilingualTextSchema = z.object({
  en: z.string().min(1),
  la: z.string().min(1),
  laAccented: z.string().min(1).optional(),
  rubric: z.string().optional(),
  citation: z.string().optional(),
});

export const PrayerLineSchema = z.object({
  en: z.string().min(1),
  la: z.string().min(1),
  laAccented: z.string().min(1).optional(),
  marker: z.enum(["V/.", "R/.", "Ant."]).optional(),
  chantPause: z.boolean().optional(),
  flexCue: z.boolean().optional(),
});

export const StarterPrayerSchema = z.object({
  id: z.string().min(1),
  title: BilingualTextSchema,
  rubric: BilingualTextSchema.optional(),
  lines: z.array(PrayerLineSchema).min(1),
});

export const LitanyPetitionSchema = z.object({
  call: BilingualTextSchema,
  response: BilingualTextSchema,
});

export const LitanySectionSchema = z.object({
  heading: BilingualTextSchema.optional(),
  petitions: z.array(LitanyPetitionSchema).min(1),
});

export const StarterLitanySchema = z.object({
  id: z.string().min(1),
  title: BilingualTextSchema,
  rubric: BilingualTextSchema.optional(),
  sections: z.array(LitanySectionSchema).min(1),
  concludingVersicle: PrayerLineSchema.optional(),
  concludingResponse: PrayerLineSchema.optional(),
  concludingCollect: StarterPrayerSchema.optional(),
});

export const CorePrayersPackSchema = z.object({
  packId: z.literal("core-prayers"),
  version: z.number().int().positive(),
  sourceLicense: z.string().min(1),
  provenance: ProvenanceMapSchema.optional(),
  prayers: z.record(z.string(), StarterPrayerSchema),
  litanies: z.record(z.string(), StarterLitanySchema),
});

export const ScriptureVerseEntrySchema = z.object({
  citation: z.string().min(1),
  bibleRef: z.string().min(1),
  text: BilingualTextSchema.optional(),
});

export const RosaryBeadScriptureSchema = z.object({
  bead: z.number().int().min(1).max(10),
  citation: z.string().min(1),
  bibleRef: z.string().min(1),
  text: BilingualTextSchema.optional(),
});

export const RosaryMysterySchema = z.object({
  id: z.string().min(1),
  number: z.number().int().min(1).max(5),
  title: BilingualTextSchema,
  fruit: BilingualTextSchema,
  meditation: BilingualTextSchema,
  decadeScripture: ScriptureVerseEntrySchema.extend({
    text: BilingualTextSchema,
  }),
  beadScriptures: z.array(RosaryBeadScriptureSchema).length(10),
});

export const RosaryMysterySetIdSchema = z.enum([
  "joyful",
  "sorrowful",
  "glorious",
  "luminous",
]);

export const RosaryMysterySetSchema = z.object({
  id: RosaryMysterySetIdSchema,
  title: BilingualTextSchema,
  daysLabel: BilingualTextSchema,
  traditionalDaysLabel: BilingualTextSchema,
  liturgicalColor: z.enum(["white", "red", "violet", "green"]),
  mysteries: z.array(RosaryMysterySchema).length(5),
});

export const WeekdayKeySchema = z.enum(["0", "1", "2", "3", "4", "5", "6"]);

export const ChapletSequenceItemSchema = z.object({
  id: z.string().min(1),
  prayerId: z.string().min(1),
  roleTitle: BilingualTextSchema,
  subtitle: BilingualTextSchema.optional(),
  repeat: z.number().int().min(1).max(10).default(1),
  beadKind: z.enum(["cross", "large", "small", "closing"]),
  optionalToggle: z
    .enum(["fatima", "subTuum", "stMichael", "loreto"])
    .optional(),
});

export const RosaryPackSchema = z.object({
  packId: z.literal("rosary"),
  version: z.number().int().positive(),
  sourceLicense: z.string().min(1),
  title: BilingualTextSchema,
  subtitle: BilingualTextSchema,
  weekdaySchedule: z.record(WeekdayKeySchema, RosaryMysterySetIdSchema),
  traditional15Schedule: z.record(WeekdayKeySchema, RosaryMysterySetIdSchema),
  openingSequence: z.array(ChapletSequenceItemSchema).min(1),
  decadeTemplate: z.object({
    leadPrayerId: z.string().min(1),
    beadPrayerId: z.string().min(1),
    beadCount: z.number().int().min(1).max(10),
    tailPrayerIds: z.array(z.string().min(1)),
  }),
  closingSequence: z.array(ChapletSequenceItemSchema).min(1),
  sets: z.record(RosaryMysterySetIdSchema, RosaryMysterySetSchema),
});

export const ChapletGroupSchema = z.object({
  id: z.string().min(1),
  number: z.number().int().positive(),
  title: BilingualTextSchema,
  subtitle: BilingualTextSchema.optional(),
  meditation: BilingualTextSchema.optional(),
  fruit: BilingualTextSchema.optional(),
  citation: z.string().optional(),
  leadPrayerId: z.string().min(1),
  leadRoleTitle: BilingualTextSchema,
  beadPrayerId: z.string().min(1),
  beadRoleTitle: BilingualTextSchema,
  beadCount: z.number().int().min(1).max(20),
  tailPrayerIds: z.array(z.string().min(1)).optional(),
});

export const ChapletPackSchema = z.object({
  packId: z.string().min(1),
  version: z.number().int().positive(),
  sourceLicense: z.string().min(1),
  title: BilingualTextSchema,
  subtitle: BilingualTextSchema,
  liturgicalColor: z.enum(["white", "red", "violet", "green"]),
  openingSequence: z.array(ChapletSequenceItemSchema).min(1),
  groups: z.array(ChapletGroupSchema).min(1),
  closingSequence: z.array(ChapletSequenceItemSchema).min(1),
});

export type BilingualTextInput = z.infer<typeof BilingualTextSchema>;
export type PrayerLine = z.infer<typeof PrayerLineSchema>;
export type StarterPrayer = z.infer<typeof StarterPrayerSchema>;
export type StarterLitany = z.infer<typeof StarterLitanySchema>;
export type CorePrayersPack = z.infer<typeof CorePrayersPackSchema>;
export type RosaryBeadScripture = z.infer<typeof RosaryBeadScriptureSchema>;
export type RosaryMystery = z.infer<typeof RosaryMysterySchema>;
export type RosaryMysterySet = z.infer<typeof RosaryMysterySetSchema>;
export type RosaryPack = z.infer<typeof RosaryPackSchema>;
export type ChapletSequenceItem = z.infer<typeof ChapletSequenceItemSchema>;
export type ChapletGroup = z.infer<typeof ChapletGroupSchema>;
export type ChapletPack = z.infer<typeof ChapletPackSchema>;
