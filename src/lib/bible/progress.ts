"use client";

export interface BibleProgressEntry {
  version: string;
  bookId: string;
  chapter: number;
  updatedAt: string;
}

export interface BibleProgress {
  last: BibleProgressEntry | null;
  /** Keyed by `${version}:${bookId}:${chapter}` */
  chapters: Record<string, BibleProgressEntry>;
}

export const EMPTY_BIBLE_PROGRESS: BibleProgress = { last: null, chapters: {} };

const STORAGE_KEY = "oremus_bible_progress_v1";
const EVENT = "oremus:bible-progress";

let cachedRaw: string | null = null;
let cached: BibleProgress = EMPTY_BIBLE_PROGRESS;

export function bibleProgressKey(
  version: string,
  bookId: string,
  chapter: number,
): string {
  return `${version}:${bookId}:${chapter}`;
}

function parseProgress(raw: string | null): BibleProgress {
  if (!raw) return EMPTY_BIBLE_PROGRESS;
  try {
    const parsed = JSON.parse(raw) as Partial<BibleProgress> | null;
    if (!parsed || typeof parsed !== "object") return EMPTY_BIBLE_PROGRESS;
    const chapters: Record<string, BibleProgressEntry> = {};
    if (parsed.chapters && typeof parsed.chapters === "object") {
      for (const [key, entry] of Object.entries(parsed.chapters)) {
        if (
          entry &&
          typeof entry === "object" &&
          typeof (entry as BibleProgressEntry).version === "string" &&
          typeof (entry as BibleProgressEntry).bookId === "string" &&
          typeof (entry as BibleProgressEntry).chapter === "number"
        ) {
          chapters[key] = entry as BibleProgressEntry;
        }
      }
    }
    const lastRaw = parsed.last;
    const last =
      lastRaw &&
      typeof lastRaw === "object" &&
      typeof lastRaw.version === "string" &&
      typeof lastRaw.bookId === "string" &&
      typeof lastRaw.chapter === "number"
        ? (lastRaw as BibleProgressEntry)
        : null;
    return { last, chapters };
  } catch {
    return EMPTY_BIBLE_PROGRESS;
  }
}

export function readBibleProgress(): BibleProgress {
  if (typeof window === "undefined") return EMPTY_BIBLE_PROGRESS;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return EMPTY_BIBLE_PROGRESS;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  cached = parseProgress(raw);
  return cached;
}

function writeBibleProgress(next: BibleProgress): void {
  cached = next;
  cachedRaw = JSON.stringify(next);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, cachedRaw);
  } catch {
    /* storage may be unavailable (private mode / quota) */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeBibleProgress(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Remember where the reader last was (called when a chapter opens). */
export function rememberBiblePosition(
  version: string,
  bookId: string,
  chapter: number,
): void {
  const current = readBibleProgress();
  if (
    current.last &&
    current.last.version === version &&
    current.last.bookId === bookId &&
    current.last.chapter === chapter
  ) {
    return;
  }
  writeBibleProgress({
    ...current,
    last: {
      version,
      bookId,
      chapter,
      updatedAt: new Date().toISOString(),
    },
  });
}

export function markChapterRead(
  version: string,
  bookId: string,
  chapter: number,
  read = true,
): BibleProgress {
  const current = readBibleProgress();
  const key = bibleProgressKey(version, bookId, chapter);
  const chapters = { ...current.chapters };
  if (read) {
    chapters[key] = {
      version,
      bookId,
      chapter,
      updatedAt: new Date().toISOString(),
    };
  } else {
    delete chapters[key];
  }
  const next = { last: current.last, chapters };
  writeBibleProgress(next);
  return next;
}

export function isChapterRead(
  progress: BibleProgress,
  version: string,
  bookId: string,
  chapter: number,
): boolean {
  return Boolean(progress.chapters[bibleProgressKey(version, bookId, chapter)]);
}

export function resetBibleProgress(): void {
  writeBibleProgress({ last: null, chapters: {} });
}
