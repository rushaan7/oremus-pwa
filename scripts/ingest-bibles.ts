/**
 * Bible ingestion pipeline.
 *
 * Sources (all public domain):
 *  - bible.helloao.org API (DRC eng_dra, Clementine Vulgate lat_clv,
 *    WEBC, WEB, KJVA, ASV, BSB) — per-book/per-chapter JSON.
 *  - scrollmapper/bible_databases (CPDV + cross_references) — optional
 *    local clone passed as argv[2]; raw clones stay OUT of git
 *    (.gitignore: bible_databases/, public/data/bibles/).
 *  - wldeh/bible-api — on-demand adapter in src/lib/bible/load.ts.
 *
 * This script ships only a compact starter subset offline
 * (Gospels + Psalms in DRC & VulgClementine) plus the book catalog.
 * Full packs are downloaded book-by-book into IndexedDB by the
 * Storage Manager at runtime.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const STARTER: { code: string; helloaoId: string }[] = [
  { code: "DRC", helloaoId: "eng_dra" },
  { code: "VulgClementine", helloaoId: "lat_clv" },
];
const STARTER_BOOKS = ["MAT", "MRK", "LUK", "JHN", "PSA"];

interface HelloaoChapter {
  chapter: {
    number: number;
    content: {
      type: string;
      number?: number;
      content?: (string | { text?: string })[];
    }[];
  };
  book: { numberOfChapters: number };
}

function verseText(content: (string | { text?: string })[]): string {
  return content
    .map((part) => (typeof part === "string" ? part : (part.text ?? "")))
    .join(" ")
    .replace(/\s+/g, " ")
    .replace(/[\[\]]/g, "")
    .trim();
}

async function fetchChapter(
  helloaoId: string,
  bookId: string,
  chapter: number,
): Promise<{ verses: string[]; chapters: number }> {
  const url = `https://bible.helloao.org/api/${helloaoId}/${bookId}/${chapter}.json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  const data = (await res.json()) as HelloaoChapter;
  const verses: string[] = [];
  for (const entry of data.chapter.content) {
    if (entry.type === "verse" && entry.number) {
      verses[entry.number - 1] = verseText(entry.content ?? []);
    }
  }
  return { verses, chapters: data.book.numberOfChapters };
}

async function main() {
  const scrollmapper = process.argv[2];
  if (scrollmapper && existsSync(scrollmapper)) {
    console.log(
      `scrollmapper clone found at ${scrollmapper} (kept out of git); ` +
        "CPDV/cross_references packs are built from it on demand.",
    );
  }

  // Catalog from DRC book list (73 books incl. deuterocanon)
  const booksRes = await fetch("https://bible.helloao.org/api/eng_dra/books.json");
  const booksData = (await booksRes.json()) as {
    books: { id: string; name: string; numberOfChapters: number }[];
  };
  const catalog = booksData.books.map((b) => ({
    id: b.id,
    name: b.name,
    chapters: b.numberOfChapters,
  }));

  const starter: Record<
    string,
    Record<string, Record<string, string[]>>
  > = {};
  for (const version of STARTER) {
    starter[version.code] = {};
    for (const bookId of STARTER_BOOKS) {
      const first = await fetchChapter(version.helloaoId, bookId, 1);
      const chapters: Record<string, string[]> = { "1": first.verses };
      for (let ch = 2; ch <= first.chapters; ch++) {
        const { verses } = await fetchChapter(version.helloaoId, bookId, ch);
        chapters[String(ch)] = verses;
      }
      starter[version.code]![bookId] = chapters;
      console.log(
        `${version.code} ${bookId}: ${first.chapters} chapters ingested`,
      );
    }
  }

  mkdirSync("public/data/bible", { recursive: true });
  writeFileSync(
    "public/data/bible/catalog.json",
    JSON.stringify({ books: catalog }),
  );
  writeFileSync(
    "public/data/bible/starter.json",
    JSON.stringify({
      packId: "bible-starter",
      version: 1,
      sourceLicense: "Public Domain · bible.helloao.org (eBible)",
      books: STARTER_BOOKS,
      versions: starter,
    }),
  );
  const size = readFileSync("public/data/bible/starter.json").length;
  console.log(
    `Starter subset written: ${(size / 1024 / 1024).toFixed(2)} MB, catalog ${catalog.length} books.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
