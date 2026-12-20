import { z } from "zod";

export const OfficeVerseSchema = z.object({
  ref: z.string().min(1),
  en: z.string().min(1),
  la: z.string().min(1),
});

export const OfficePsalmSchema = z.object({
  id: z.number().int().positive(),
  kind: z.enum(["psalm", "canticle"]),
  titleEn: z.string().optional(),
  titleLa: z.string().optional(),
  verses: z.array(OfficeVerseSchema).min(1),
});

export const PsalmAssignmentSchema = z.object({
  antiphonEn: z.string(),
  antiphonLa: z.string(),
  /** Psalm/canticle reference, e.g. "92", "118(33-48)", "210" (canticle) */
  ref: z.string().min(1),
});

export const BilingualLinesSchema = z.object({
  en: z.array(z.string()),
  la: z.array(z.string()),
});

export const CommonEntrySchema = z.object({
  id: z.string().min(1),
  titleEn: z.string().min(1),
  titleLa: z.string().optional(),
  antiphonsVespers: BilingualLinesSchema.optional(),
  hymnVespers: BilingualLinesSchema.optional(),
  antiphonsLauds: BilingualLinesSchema.optional(),
});

export const OfficePackSchema = z.object({
  packId: z.string().min(1),
  version: z.number().int().positive(),
  sourceLicense: z.string().min(1),
  generatedFrom: z.object({
    repo: z.string(),
    paths: z.array(z.string()),
  }),
  psalms: z.record(z.string(), OfficePsalmSchema),
  assignments: z.object({
    lauds: z.record(z.string(), z.array(PsalmAssignmentSchema)),
    vespers: z.record(z.string(), z.array(PsalmAssignmentSchema)),
    matins: z.record(z.string(), z.array(PsalmAssignmentSchema)),
    terce: z.record(z.string(), z.array(PsalmAssignmentSchema)),
    sext: z.record(z.string(), z.array(PsalmAssignmentSchema)),
    none: z.record(z.string(), z.array(PsalmAssignmentSchema)),
    compline: z.record(z.string(), z.array(PsalmAssignmentSchema)),
  }),
  hymns: z.record(z.string(), BilingualLinesSchema),
  capitula: z.record(z.string(), BilingualLinesSchema),
  responsories: z.record(z.string(), BilingualLinesSchema),
  versicles: z.record(z.string(), BilingualLinesSchema),
  ordinary: z.record(z.string(), BilingualLinesSchema),
  marianAntiphons: z.record(z.string(), BilingualLinesSchema),
  collects: z.record(z.string(), BilingualLinesSchema),
  commons: z.array(CommonEntrySchema),
});

export type OfficePack = z.infer<typeof OfficePackSchema>;
export type OfficePsalm = z.infer<typeof OfficePsalmSchema>;
export type PsalmAssignment = z.infer<typeof PsalmAssignmentSchema>;
export type BilingualLines = z.infer<typeof BilingualLinesSchema>;
export type CommonEntry = z.infer<typeof CommonEntrySchema>;

/** BYO licensed pack: same shape, user-supplied, stored only in IndexedDB. */
export const ByoOfficePackSchema = OfficePackSchema.extend({
  packId: z.string().min(1),
  license: z.string().min(1),
});
export type ByoOfficePack = z.infer<typeof ByoOfficePackSchema>;
