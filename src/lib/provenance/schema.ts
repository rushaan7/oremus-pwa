import { z } from "zod";

export const ProvenanceSourceSchema = z.object({
  language: z.enum(["en", "la", "en+la"]).optional(),
  section: z.string().min(1).optional(),
  work: z.string().min(1),
  edition: z.string().min(1),
  year: z.number().int().positive().optional(),
  url: z.string().url().optional(),
  license: z.string().min(1),
  locator: z.string().optional(),
  note: z.string().optional(),
});

export const ProvenanceEntrySchema = z.object({
  status: z.enum(["verified", "permission", "editorial-translation", "replaced"]),
  rights: z.string().min(1),
  sources: z.array(ProvenanceSourceSchema).min(1),
  note: z.string().optional(),
});

export const ProvenanceMapSchema = z.record(z.string(), ProvenanceEntrySchema);

export type ProvenanceSource = z.infer<typeof ProvenanceSourceSchema>;
export type ProvenanceEntry = z.infer<typeof ProvenanceEntrySchema>;
