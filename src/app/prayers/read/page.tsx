"use client";
import { Suspense, useSyncExternalStore } from "react";
import { TreasuryDetail } from "@/components/treasury/TreasuryViews";
function subscribe() { return () => {}; }
function getSearch() { return window.location.search; }
export default function PrayerReadPage() {
  // Single precached shell: slug read client-side so Litanies/Rites/etc.
  // work offline without one precached HTML file per prayer (no #418).
  const search = useSyncExternalStore(subscribe, getSearch, () => "");
  const slug = new URLSearchParams(search).get("slug") ?? "angelus";
  return <Suspense><TreasuryDetail key={slug} slug={slug} /></Suspense>;
}
