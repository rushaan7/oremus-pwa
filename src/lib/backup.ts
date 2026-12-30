import { z } from "zod";
import { getDb } from "@/lib/db/schema";
import { DEFAULT_SETTINGS, useSettingsStore } from "@/lib/store/settings";
import { resolveStoredTheme, systemPrefersDark } from "@/lib/theme/system";
import type { AppBackupV1 } from "@/types";

export const BackupSchema = z.object({
  app: z.literal("oremus-pwa").optional(),
  version: z.literal(1),
  exportedAt: z.string(),
  settings: z
    .object({
      theme: z.enum(["parchment","vellum","nocturne"]),
      themePreference: z.enum(["system","parchment","vellum","nocturne"]).optional(),
      languageMode: z.enum(["en","la","parallel"]),
      fontSize: z.number(),
      lineHeight: z.enum(["compact","normal","book","airy"]).catch("normal"),
      fontFamily: z.enum(["serif","sans","accessible"]).catch("serif"),
      showLatinAccents: z.boolean(),
      showRubrics: z.boolean(),
      showChantMarkers: z.boolean(),
      showVerseNumbers: z.boolean(),
      showDualPsalmNumbers: z.boolean(),
      keepScreenAwake: z.boolean(),
      hapticsEnabled: z.boolean(),
      audioChimeEnabled: z.boolean(),
      readingFocusMode: z.boolean(),
      highContrast: z.boolean(),
      primaryBibleVersion: z.string().default("DRC"),
    })
    .passthrough(),
  data: z.object({
    rosarySessions: z.array(z.record(z.string(), z.unknown())),
    rosaryLogs: z.array(z.record(z.string(), z.unknown())),
    intentions: z.array(z.record(z.string(), z.unknown())),
    officeCompletions: z.array(z.record(z.string(), z.unknown())),
    highlights: z.array(z.record(z.string(), z.unknown())),
    notes: z.array(z.record(z.string(), z.unknown())),
    bookmarks: z.array(z.record(z.string(), z.unknown())),
    readingPlans: z.array(z.record(z.string(), z.unknown())),
  }),
});

export async function exportBackup(): Promise<AppBackupV1> {
  const db = getDb();
  const s = useSettingsStore.getState();
  const settings = {
    theme: s.theme,
    themePreference: s.themePreference,
    languageMode: s.languageMode,
    fontSize: s.fontSize,
    lineHeight: s.lineHeight,
    fontFamily: s.fontFamily,
    showLatinAccents: s.showLatinAccents,
    showRubrics: s.showRubrics,
    showChantMarkers: s.showChantMarkers,
    showVerseNumbers: s.showVerseNumbers,
    showDualPsalmNumbers: s.showDualPsalmNumbers,
    keepScreenAwake: s.keepScreenAwake,
    hapticsEnabled: s.hapticsEnabled,
    audioChimeEnabled: s.audioChimeEnabled,
    readingFocusMode: s.readingFocusMode,
    highContrast: s.highContrast,
    primaryBibleVersion: s.primaryBibleVersion,
    motionPreference: s.motionPreference,
  };
  const [rosarySessions, rosaryLogs, intentions, officeCompletions, highlights, notes, bookmarks, readingPlans] =
    await Promise.all([
      db.rosarySessions.toArray(),
      db.rosaryLogs.toArray(),
      db.intentions.toArray(),
      db.officeCompletions.toArray(),
      db.highlights.toArray(),
      db.notes.toArray(),
      db.bookmarks.toArray(),
      db.readingPlans.toArray(),
    ]);
  return {
    app: "oremus-pwa",
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    data: {
      rosarySessions,
      rosaryLogs,
      intentions,
      officeCompletions,
      highlights,
      notes,
      bookmarks,
      readingPlans,
    },
  };
}

export function downloadBackup(backup: AppBackupV1): string {
  const date = backup.exportedAt.slice(0, 10);
  const filename = `oremus-backup-${date}.oremus.json`;
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return filename;
}

export async function importBackup(
  raw: unknown,
): Promise<{ imported: Record<string, number> }> {
  const parsed = BackupSchema.parse(raw);
  const db = getDb();
  const data = parsed.data as unknown as AppBackupV1["data"];
  const imported: Record<string, number> = {};
  const put = async (key: keyof typeof data, rows: never[]) => {
    imported[key] = rows.length;
  };
  await db.transaction("rw", [db.rosarySessions,db.rosaryLogs,db.intentions,db.officeCompletions,db.highlights,db.notes,db.bookmarks,db.readingPlans], async () => {
  if (data.rosarySessions.length) await db.rosarySessions.bulkPut(data.rosarySessions);
  if (data.rosaryLogs.length) await db.rosaryLogs.bulkPut(data.rosaryLogs);
  if (data.intentions.length) await db.intentions.bulkPut(data.intentions);
  if (data.officeCompletions.length) await db.officeCompletions.bulkPut(data.officeCompletions);
  if (data.highlights.length) await db.highlights.bulkPut(data.highlights);
  if (data.notes.length) await db.notes.bulkPut(data.notes);
  if (data.bookmarks.length) await db.bookmarks.bulkPut(data.bookmarks);
  if (data.readingPlans.length) await db.readingPlans.bulkPut(data.readingPlans);
  });
  for (const key of Object.keys(data) as (keyof typeof data)[]) {
    await put(key, data[key] as never[]);
  }
  const importedSettings = parsed.settings as unknown as typeof DEFAULT_SETTINGS;
  const resolvedTheme = resolveStoredTheme(
    {
      theme: importedSettings.theme,
      themePreference: importedSettings.themePreference,
    },
    systemPrefersDark(),
  );
  useSettingsStore.setState({
    ...DEFAULT_SETTINGS,
    ...importedSettings,
    theme: resolvedTheme.theme,
    themePreference: resolvedTheme.themePreference,
  });
  return { imported };
}
