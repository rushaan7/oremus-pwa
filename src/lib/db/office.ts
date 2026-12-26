import type { CanonicalHour, OfficeCompletionEntry } from "@/types";
import { getDb, isIndexedDbAvailable } from "./schema";
import {
  ByoOfficePackSchema,
  type ByoOfficePack,
} from "@/lib/liturgy/office-schema";

function entryId(dateKey: string, hour: CanonicalHour): string {
  return `${dateKey}:${hour}`;
}

export async function getOfficeCompletions(
  dateKey: string,
): Promise<OfficeCompletionEntry[]> {
  if (!isIndexedDbAvailable()) return [];
  return getDb().officeCompletions.where("dateKey").equals(dateKey).toArray();
}

export async function setOfficePrayed(
  dateKey: string,
  hour: CanonicalHour,
  prayed: boolean,
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = getDb();
  if (prayed) {
    await db.officeCompletions.put({
      id: entryId(dateKey, hour),
      dateKey,
      hour,
      completedAt: new Date().toISOString(),
    });
  } else {
    await db.officeCompletions.delete(entryId(dateKey, hour));
  }
}

export async function saveOfficeScroll(
  dateKey: string,
  hour: CanonicalHour,
  scrollOffset: number,
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = getDb();
  const existing = await db.officeCompletions.get(entryId(dateKey, hour));
  await db.officeCompletions.put({
    id: entryId(dateKey, hour),
    dateKey,
    hour,
    completedAt: existing?.completedAt ?? "",
    scrollOffset,
  });
}

export async function getOfficeScroll(
  dateKey: string,
  hour: CanonicalHour,
): Promise<number> {
  if (!isIndexedDbAvailable()) return 0;
  const existing = await getDb().officeCompletions.get(entryId(dateKey, hour));
  return existing?.scrollOffset ?? 0;
}

/**
 * BYO Licensed Pack importer.
 * Validates a user-supplied JSON office pack with Zod and stores it strictly
 * in local IndexedDB. Nothing is uploaded or redistributed.
 */
export async function importByoOfficePack(
  file: File,
): Promise<{ ok: true; pack: ByoOfficePack } | { ok: false; error: string }> {
  try {
    const text = await file.text();
    const parsed = ByoOfficePackSchema.safeParse(JSON.parse(text));
    if (!parsed.success) {
      return {
        ok: false,
        error: `Pack failed validation: ${parsed.error.issues[0]?.message ?? "unknown error"}`,
      };
    }
    const pack = parsed.data;
    if (isIndexedDbAvailable()) {
      await getDb().liturgicalPacks.put({
        id: pack.packId,
        name: pack.packId,
        edition: "byo-licensed",
        license: pack.license,
        isByo: true,
        installedAt: new Date().toISOString(),
        sizeBytes: text.length,
        payload: pack as unknown as Record<string, unknown>,
      });
    }
    return { ok: true, pack };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not read pack file.",
    };
  }
}

export async function getByoOfficePack(): Promise<ByoOfficePack | null> {
  if (!isIndexedDbAvailable()) return null;
  // IndexedDB cannot index booleans; filter in JS.
  const rows = (await getDb().liturgicalPacks.toArray().catch(() => []))
    .filter((r) => r.isByo);
  const row = rows[rows.length - 1];
  if (!row) return null;
  const parsed = ByoOfficePackSchema.safeParse(row.payload);
  return parsed.success ? parsed.data : null;
}
