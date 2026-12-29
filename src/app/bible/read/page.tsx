"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { BibleReader } from "@/components/bible/BibleViews";

function BibleReaderFromQuery() {
  // Read search params through Next's navigation store so in-reader chapter,
  // version and compare changes always re-render the shell (and remount the
  // reader via key) instead of staying frozen on the first URL.
  const searchParams = useSearchParams();
  const v = searchParams.get("v") ?? "DRC";
  const b = (searchParams.get("b") ?? "JHN").toUpperCase();
  const c = Math.max(1, Number(searchParams.get("c")) || 1);
  return <BibleReader key={`${v}:${b}:${c}`} version={v} bookId={b} chapter={c} />;
}

function BibleReaderFallback() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="folio-hero relative px-5 pb-6 pt-6 sm:px-8 sm:pb-8 sm:pt-8">
        <p className="eyebrow text-rubric">Sacred Scripture · Public Domain</p>
        <p className="mt-2 display-title font-serif text-[clamp(2.25rem,10vw,3.1rem)] font-medium text-ink">
          Bible Reader
        </p>
        <p className="mt-2 text-sm text-muted">Opening the chapter…</p>
      </div>
      <div className="scripture-reader space-y-3" aria-hidden="true">
        <span className="oremus-shimmer block h-4 w-11/12 rounded-full" />
        <span className="oremus-shimmer block h-4 w-full rounded-full" />
        <span className="oremus-shimmer block h-4 w-4/5 rounded-full" />
      </div>
    </div>
  );
}

export default function BibleReadPage() {
  return (
    <Suspense fallback={<BibleReaderFallback />}>
      <BibleReaderFromQuery />
    </Suspense>
  );
}
