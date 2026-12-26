"use client";
import { Suspense, useSyncExternalStore } from "react";
import { BibleReader } from "@/components/bible/BibleViews";
function subscribe() { return () => {}; }
function getSearch() { return window.location.search; }
export default function BibleReadPage() {
  // Read params client-side: the precached offline page must honour
  // ?v=&b=&c= instead of build-time defaults (Psalm 50 != John 1).
  const search = useSyncExternalStore(subscribe, getSearch, () => "");
  const p = new URLSearchParams(search);
  const v = p.get("v") ?? "DRC";
  const b = (p.get("b") ?? "JHN").toUpperCase();
  const c = Math.max(1, Number(p.get("c")) || 1);
  return <Suspense><BibleReader key={`${v}:${b}:${c}`} version={v} bookId={b} chapter={c} /></Suspense>;
}
