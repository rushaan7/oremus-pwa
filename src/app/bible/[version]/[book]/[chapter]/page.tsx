import type { Metadata } from "next";
import { BibleReader } from "@/components/bible/BibleViews";

export const metadata: Metadata = { title: "Sacred Scripture" };

export default async function BibleChapterPage({
  params,
}: {
  params: Promise<{ version: string; book: string; chapter: string }>;
}) {
  const { version, book, chapter } = await params;
  return (
    <BibleReader
      version={version}
      bookId={book.toUpperCase()}
      chapter={Math.max(1, Number(chapter) || 1)}
    />
  );
}
