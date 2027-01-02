import { z } from "zod";
import { BilingualLinesSchema } from "@/lib/liturgy/office-schema";
import { ProvenanceMapSchema } from "@/lib/provenance/schema";

export const TreasurySectionSchema = z.object({
  titleEn: z.string(),
  titleLa: z.string().optional(),
  rubricEn: z.string().optional(),
  rubricLa: z.string().optional(),
  collapsible: z.boolean().optional(),
  optional: z.boolean().optional(),
  lines: BilingualLinesSchema,
  // Structured gender variants (Rite of Major Exorcism); lines is the male variant.
  variants: z
    .object({ male: BilingualLinesSchema, female: BilingualLinesSchema })
    .optional(),
  psalmRef: z.string().optional(),
});

export const TreasuryItemSchema = z.object({
  slug: z.string().min(1),
  category: z.enum([
    "essential",
    "litany",
    "eucharistic",
    "confession",
    "stations",
    "rite",
    "missal",
  ]),
  titleEn: z.string().min(1),
  titleLa: z.string().min(1),
  descriptionEn: z.string().optional(),
  tags: z.array(z.string()),
  sections: z.array(TreasurySectionSchema).min(1),
});

export const ReadingIndexEntrySchema = z.object({
  key: z.string(),
  labelEn: z.string(),
  firstReading: z.string(),
  psalm: z.string(),
  secondReading: z.string().optional(),
  gospel: z.string(),
});

export const TreasuryPackSchema = z.object({
  packId: z.string(),
  version: z.number().int().positive(),
  sourceLicense: z.string(),
  provenance: ProvenanceMapSchema.optional(),
  items: z.array(TreasuryItemSchema),
  readingsIndex: z.array(ReadingIndexEntrySchema),
});

export type TreasurySection = z.infer<typeof TreasurySectionSchema>;
export type TreasuryItem = z.infer<typeof TreasuryItemSchema>;
export type TreasuryPack = z.infer<typeof TreasuryPackSchema>;
export type ReadingIndexEntry = z.infer<typeof ReadingIndexEntrySchema>;

export const CATEGORY_LABELS: Record<TreasuryItem["category"], string> = {
  essential: "Essential & Daily",
  litany: "Litanies",
  eucharistic: "Eucharistic Devotions",
  confession: "Confession",
  stations: "Stations of the Cross",
  rite: "Blessings & Rites",
  missal: "Missal Companion",
};
