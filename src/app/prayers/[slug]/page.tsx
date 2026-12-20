import type { Metadata } from "next";
import { TreasuryDetail } from "@/components/treasury/TreasuryViews";

export const metadata: Metadata = { title: "Prayer" };

export default async function PrayerDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <TreasuryDetail slug={slug} />;
}
