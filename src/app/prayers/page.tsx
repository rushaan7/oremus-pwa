import type { Metadata } from "next";
import Link from "next/link";
import { TreasuryIndex } from "@/components/treasury/TreasuryViews";

export const metadata: Metadata = {
  title: "Treasury of Prayers",
  description: "Essential prayers, litanies, Eucharistic devotions, Stations of the Cross and confession aids in English and Ecclesiastical Latin.",
};

export default function PrayersPage() {
  return (
    <div className="space-y-6">
      <TreasuryIndex
        categories={["essential", "litany", "eucharistic", "confession", "stations"]}
        titleEn="Treasury of Prayers"
        titleLa="Thesaurus Precum"
        basePath="/prayers"
        eyebrow="Thesaurus Precum · traditional texts"
        description="Essential daily prayers, litanies, Eucharistic devotions, the Stations of the Cross, and confession aids — with line-by-line offline audio."
      />
      <Link
        href="/prayers/examination"
        className="inline-flex min-h-[44px] items-center rounded-md border border-hairline bg-page px-4 text-sm font-medium text-ink hover:bg-card"
      >
        Examination of Conscience (private, wipeable)
      </Link>
    </div>
  );
}
