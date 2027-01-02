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



export type ProvenanceDisplayStatus = "verified" | "partial" | "unverified" | "traditional";

export interface ProvenanceDisplayInput {
  status?: string;
  rights?: string;
  sources?: readonly ProvenanceSource[];
  note?: string;
}

export interface ResolvedProvenance {
  status: ProvenanceDisplayStatus;
  label: string;
  sourceLine: string;
  rights: string;
  sources: readonly ProvenanceSource[];
  note?: string;
  missing: boolean;
}

export const PROVENANCE_STATUS_LABELS: Record<ProvenanceDisplayStatus, string> = {
  verified: "Verified",
  partial: "Partial",
  unverified: "Unverified",
  traditional: "Traditional form",
};

export function mapProvenanceStatus(status: string | undefined | null): ProvenanceDisplayStatus {
  switch ((status ?? "").toLowerCase()) {
    case "verified":
    case "permission":
      return "verified";
    case "partial":
      return "partial";
    case "unverified":
      return "unverified";
    default:
      return "traditional";
  }
}

function formatSourceLine(sources: readonly ProvenanceSource[]): string {
  if (!sources.length) return "Source metadata not recorded";
  const primary = sources[0]!;
  const base = `${primary.work} — ${primary.edition}`;
  return sources.length > 1 ? `${base} · +${sources.length - 1} more` : base;
}

export function resolveProvenance(
  entry?: ProvenanceDisplayInput | ProvenanceEntry | null,
): ResolvedProvenance {
  const sources = entry?.sources ?? [];
  const hasMetadata = Boolean(
    entry &&
      (entry.status ||
        entry.rights ||
        entry.note ||
        sources.length > 0),
  );
  if (!hasMetadata) {
    return {
      status: "traditional",
      label: PROVENANCE_STATUS_LABELS.traditional,
      sourceLine: "Source metadata not recorded",
      rights: "Traditional text; no source or edition metadata is recorded.",
      sources: [],
      missing: true,
    };
  }
  const status = mapProvenanceStatus(entry?.status);
  return {
    status,
    label: PROVENANCE_STATUS_LABELS[status],
    sourceLine: formatSourceLine(sources),
    rights:
      entry?.rights?.trim() ||
      "Rights status is recorded in the legal provenance guidance.",
    sources,
    ...(entry?.note ? { note: entry.note } : {}),
    missing: sources.length === 0,
  };
}

export function sourceLabel(source: ProvenanceSource): string {
  return [source.language, source.section].filter(Boolean).join(" · ");
}

export function officeProvenanceFromMetadata(
  meta:
    | {
        sourceLicense?: string;
        generatedFrom?: { repo: string; paths: string[] };
      }
    | null
    | undefined,
): ProvenanceDisplayInput | null {
  if (!meta?.sourceLicense && !meta?.generatedFrom) return null;
  const repo = meta.generatedFrom?.repo ?? "DivinumOfficium/divinum-officium";
  const paths = meta.generatedFrom?.paths?.join(", ") ?? "web/www/horas";
  return {
    status: "partial",
    rights:
      "Mixed provenance: English Psalms aligned to the public-domain Douay-Rheims starter Bible; structure, Latin, commons, hymns and collects from Divinum Officium under its MIT repository licence and permission-based credits.",
    sources: [
      {
        language: "en+la",
        work: "Divinum Officium Office corpus",
        edition: `${repo} (${paths})`,
        license: "MIT repository; English Psalms aligned to DRC",
        ...(meta.sourceLicense ? { note: meta.sourceLicense } : {}),
      },
    ],
    ...(meta.sourceLicense ? { note: meta.sourceLicense } : {}),
  };
}
