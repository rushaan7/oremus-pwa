import { getDb } from "@/lib/db/schema";
import { BOOK_BY_ID, VERSION_BY_CODE } from "./catalog";
import type { VerseRecord } from "@/types";

export interface ChapterData {
  version: string;
  bookId: string;
  chapter: number;
  verses: string[];
  source: "starter" | "indexeddb" | "helloao" | "wldeh";
}

interface StarterPack {
  versions: Record<string, Record<string, Record<string, string[]>>>;
}

let starterCache: StarterPack | null = null;
async function loadStarter(): Promise<StarterPack | null> {
  if (starterCache) return starterCache;
  try {
    const res = await fetch("/data/bible/starter.json");
    starterCache = (await res.json()) as StarterPack;
    return starterCache;
  } catch {
    return null;
  }
}

let catalogCache: Map<string, number> | null = null;
export async function loadChapterCounts(): Promise<Map<string, number>> {
  if (catalogCache) return catalogCache;
  try {
    const res = await fetch("/data/bible/catalog.json");
    const data = (await res.json()) as {
      books: { id: string; chapters: number }[];
    };
    catalogCache = new Map(data.books.map((b) => [b.id, b.chapters]));
  } catch {
    catalogCache = new Map();
  }
  return catalogCache;
}

function verseText(content: (string | { text?: string })[]): string {
  return content
    .map((part) => (typeof part === "string" ? part : (part.text ?? "")))
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/[\[\]]/g, "")
    .trim();
}

/** Fetch one chapter from bible.helloao.org (on-demand adapter). */
export async function fetchHelloaoChapter(
  versionCode: string,
  bookId: string,
  chapter: number,
): Promise<string[] | null> {
  const version = VERSION_BY_CODE.get(versionCode);
  if (!version?.helloaoId) return null;
  try {
    const res = await fetch(
      `https://bible.helloao.org/api/${version.helloaoId}/${bookId}/${chapter}.json`,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      chapter: {
        content: {
          type: string;
          number?: number;
          content?: (string | { text?: string })[];
        }[];
      };
    };
    const verses: string[] = [];
    for (const entry of data.chapter.content) {
      if (entry.type === "verse" && entry.number) {
        verses[entry.number - 1] = verseText(entry.content ?? []);
      }
    }
    return verses;
  } catch {
    return null;
  }
}

/** wldeh/bible-api fallback adapter (public-domain translations). */
export async function fetchWldehChapter(
  versionCode: string,
  bookId: string,
  chapter: number,
): Promise<string[] | null> {
  const map: Record<string, string> = {
    DRC: "en-dra",
    WEB: "en-web",
    KJVA: "en-kjv",
    ASV: "en-asv",
  };
  const id = map[versionCode];
  if (!id) return null;
  try {
    const res = await fetch(
      `https://cdn.jsdelivr.net/gh/wldeh/bible-api@1d6987e268fcadb1e96ceb487e3d365a5e837f4a/bibles/${id}/books/${bookId.toLowerCase()}/chapters/${chapter}.json`,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      data: { verse: number; text: string }[];
    };
    const verses: string[] = [];
    for (const v of data.data) verses[v.verse - 1] = v.text;
    return verses;
  } catch {
    return null;
  }
}

export async function loadChapter(
  versionCode: string,
  bookId: string,
  chapter: number,
): Promise<ChapterData | null> {
  // 1. Downloaded pack in IndexedDB
  try {
    const db = getDb();
    const rows = await db.verses
      .where("[packId+bookId+chapter]")
      .equals([versionCode, bookId, chapter])
      .sortBy("verse");
    if (rows.length) {
      return {
        version: versionCode,
        bookId,
        chapter,
        verses: (() => { const v: string[] = []; for (const r of rows) v[r.verse - 1] = r.text; return v; })(),
        source: "indexeddb",
      };
    }
  } catch {
    /* IndexedDB unavailable */
  }
  // 2. Bundled starter subset
  const starter = await loadStarter();
  const starterVerses =
    starter?.versions[versionCode]?.[bookId]?.[String(chapter)];
  if (starterVerses?.length) {
    return {
      version: versionCode,
      bookId,
      chapter,
      verses: starterVerses,
      source: "starter",
    };
  }
  // 3. On-demand adapters
  const helloao = await fetchHelloaoChapter(versionCode, bookId, chapter);
  if (helloao?.length) {
    return { version: versionCode, bookId, chapter, verses: helloao, source: "helloao" };
  }
  const wldeh = await fetchWldehChapter(versionCode, bookId, chapter);
  if (wldeh?.length) {
    return { version: versionCode, bookId, chapter, verses: wldeh, source: "wldeh" };
  }
  return null;
}

/**
 * Download a full version pack book-by-book into IndexedDB with progress.
 * Chunked per book (never one giant bulkPut) so mobile browsers stay fluid.
 */
export async function downloadPack(
  versionCode: string,
  onProgress: (doneBooks: number, totalBooks: number, bookId: string) => void,
): Promise<{ books: number; verses: number; sizeBytes: number }> {
  const version = VERSION_BY_CODE.get(versionCode);
  if (!version?.helloaoId) {
    throw new Error(`${versionCode} is not available from the helloao adapter.`);
  }
  const counts = await loadChapterCounts();
  const bookIds = [...counts.keys()];
  const db = getDb();
  void navigator.storage?.persist?.().catch(()=>false);
  let totalVerses = 0;
  let sizeBytes = 0;
  for (let i = 0; i < bookIds.length; i++) {
    const bookId = bookIds[i]!;
    const chapters = counts.get(bookId) ?? 0;
    const rows: VerseRecord[] = [];
    for (let ch = 1; ch <= chapters; ch++) {
      let verses = await fetchHelloaoChapter(versionCode, bookId, ch);
      for (let a=0; !verses && a<2; a++) verses = await fetchHelloaoChapter(versionCode, bookId, ch);
      if (!verses) throw new Error(`Chapter ${bookId} ${ch} failed after retries; pack not marked installed. Resume to retry.`);
      verses.forEach((text, idx) => {
        if (!text) return;
        rows.push({
          id: `${versionCode}:${bookId}:${ch}:${idx + 1}`,
          packId: versionCode,
          bookId,
          bookName: BOOK_BY_ID.get(bookId)?.nameEn ?? bookId,
          chapter: ch,
          verse: idx + 1,
          text,
        });
        sizeBytes += text.length;
      });
    }
    if (rows.length) {
      await db.verses.bulkPut(rows);
      totalVerses += rows.length;
    }
    onProgress(i + 1, bookIds.length, bookId);
    // Yield to the main thread between books.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  await db.biblePacks.put({
    id: versionCode,
    code: versionCode,
    name: version.name,
    language: version.language,
    canon:
      version.canonBadge.startsWith("73")
        ? "73-catholic"
        : version.canonBadge.includes("Apocrypha")
          ? "66-apocrypha"
          : "66-protestant",
    license: version.license,
    statusNote: version.note,
    source: "helloao",
    installedAt: new Date().toISOString(),
    sizeBytes,
    checksum: "",
    bookCount: bookIds.length,
    verseCount: totalVerses,
  });
  return { books: bookIds.length, verses: totalVerses, sizeBytes };
}

export async function deletePack(versionCode: string): Promise<void> {
  const db = getDb();
  await db.verses.where("packId").equals(versionCode).delete();
  await db.biblePacks.delete(versionCode);
}

export async function packStats(): Promise<
  Map<string, { verses: number; chapters: number; sizeBytes: number; installedAt: string }>
> {
  const out = new Map<
    string,
    { verses: number; chapters: number; sizeBytes: number; installedAt: string }
  >();
  try {
    const db = getDb();
    for (const meta of await db.biblePacks.toArray()) {
      const rows = await db.verses.where("packId").equals(meta.id).toArray(); const verses = rows.length; const chapters = new Set(rows.map(r=>`${r.bookId}:${r.chapter}`)).size;
      out.set(meta.id, {
        verses, chapters,
        sizeBytes: meta.sizeBytes,
        installedAt: meta.installedAt,
      });
    }
  } catch {
    /* ignore */
  }
  return out;
}
