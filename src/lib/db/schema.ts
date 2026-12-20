import Dexie, { type EntityTable } from "dexie";
import { APP_CONFIG } from "@/config/app";
import type {
  BiblePackMeta,
  BookmarkRecord,
  CachedLiturgicalDay,
  CrossRefRecord,
  HighlightRecord,
  LiturgicalPackRecord,
  NoteRecord,
  OfficeCompletionEntry,
  PersonalIntention,
  ReadingPlanProgress,
  RosaryLogEntry,
  RosarySession,
  SearchIndexMeta,
  VerseRecord,
} from "@/types";

/**
 * Local-first IndexedDB database (`oremus-db`) storing offline packs,
 * liturgical day caches, Rosary sessions/logs, Bible verses, and personal notes.
 * Lightweight UI preferences live in Zustand (`oremus_settings`).
 */
export class OremusDatabase extends Dexie {
  rosarySessions!: EntityTable<RosarySession, "id">;
  rosaryLogs!: EntityTable<RosaryLogEntry, "id">;
  intentions!: EntityTable<PersonalIntention, "id">;
  officeCompletions!: EntityTable<OfficeCompletionEntry, "id">;
  liturgicalDays!: EntityTable<CachedLiturgicalDay, "dateKey">;
  liturgicalPacks!: EntityTable<LiturgicalPackRecord, "id">;
  biblePacks!: EntityTable<BiblePackMeta, "id">;
  verses!: EntityTable<VerseRecord, "id">;
  crossReferences!: EntityTable<CrossRefRecord, "id">;
  highlights!: EntityTable<HighlightRecord, "id">;
  notes!: EntityTable<NoteRecord, "id">;
  bookmarks!: EntityTable<BookmarkRecord, "id">;
  readingPlans!: EntityTable<ReadingPlanProgress, "planId">;
  searchMeta!: EntityTable<SearchIndexMeta, "id">;

  constructor() {
    super(APP_CONFIG.dbName);

    this.version(APP_CONFIG.dbVersion).stores({
      rosarySessions: "id, chapletId, mysterySet, completed, updatedAt",
      rosaryLogs: "id, chapletId, mysterySet, completedAt",
      intentions: "id, status, createdAt",
      officeCompletions: "id, dateKey, hour, [dateKey+hour], completedAt",
      liturgicalDays: "dateKey, season, color, cachedAt",
      liturgicalPacks: "id, edition, isByo, installedAt",
      biblePacks: "id, code, language, installedAt",
      verses: "id, packId, [packId+bookId+chapter], [packId+bookId+chapter+verse]",
      crossReferences: "id, fromKey, toKey",
      highlights: "id, packId, [packId+bookId+chapter], createdAt",
      notes: "id, packId, [packId+bookId+chapter], updatedAt",
      bookmarks: "id, type, ref, createdAt",
      readingPlans: "planId, updatedAt",
      searchMeta: "id, scope, packId, updatedAt",
    });
  }
}

let dbInstance: OremusDatabase | null = null;

/** Check whether browser IndexedDB is available in the current runtime. */
export function isIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

/** Lazily instantiate and return the shared `oremus-db` Dexie database instance. */
export function getDb(): OremusDatabase {
  if (!isIndexedDbAvailable()) {
    throw new Error("IndexedDB is only available in browser contexts.");
  }
  if (!dbInstance) {
    dbInstance = new OremusDatabase();
  }
  return dbInstance;
}

export interface DatabaseOverview {
  available: boolean;
  dbName: string;
  schemaVersion: number;
  counts: {
    rosarySessions: number;
    rosaryLogs: number;
    intentions: number;
    officeCompletions: number;
    liturgicalDays: number;
    liturgicalPacks: number;
    biblePacks: number;
    verses: number;
    highlights: number;
    notes: number;
    bookmarks: number;
    readingPlans: number;
  };
  storageEstimate: {
    usageBytes: number | null;
    quotaBytes: number | null;
  };
}

/** Inspect local IndexedDB table counts and browser storage quota without network calls. */
export async function getDatabaseOverview(): Promise<DatabaseOverview> {
  if (!isIndexedDbAvailable()) {
    return {
      available: false,
      dbName: APP_CONFIG.dbName,
      schemaVersion: APP_CONFIG.dbVersion,
      counts: {
        rosarySessions: 0,
        rosaryLogs: 0,
        intentions: 0,
        officeCompletions: 0,
        liturgicalDays: 0,
        liturgicalPacks: 0,
        biblePacks: 0,
        verses: 0,
        highlights: 0,
        notes: 0,
        bookmarks: 0,
        readingPlans: 0,
      },
      storageEstimate: { usageBytes: null, quotaBytes: null },
    };
  }

  const db = getDb();
  const [
    rosarySessions,
    rosaryLogs,
    intentions,
    officeCompletions,
    liturgicalDays,
    liturgicalPacks,
    biblePacks,
    verses,
    highlights,
    notes,
    bookmarks,
    readingPlans,
    estimate,
  ] = await Promise.all([
    db.rosarySessions.count(),
    db.rosaryLogs.count(),
    db.intentions.count(),
    db.officeCompletions.count(),
    db.liturgicalDays.count(),
    db.liturgicalPacks.count(),
    db.biblePacks.count(),
    db.verses.count(),
    db.highlights.count(),
    db.notes.count(),
    db.bookmarks.count(),
    db.readingPlans.count(),
    typeof navigator !== "undefined" && navigator.storage?.estimate
      ? navigator.storage.estimate()
      : Promise.resolve(undefined),
  ]);

  return {
    available: true,
    dbName: APP_CONFIG.dbName,
    schemaVersion: APP_CONFIG.dbVersion,
    counts: {
      rosarySessions,
      rosaryLogs,
      intentions,
      officeCompletions,
      liturgicalDays,
      liturgicalPacks,
      biblePacks,
      verses,
      highlights,
      notes,
      bookmarks,
      readingPlans,
    },
    storageEstimate: {
      usageBytes: typeof estimate?.usage === "number" ? estimate.usage : null,
      quotaBytes: typeof estimate?.quota === "number" ? estimate.quota : null,
    },
  };
}
