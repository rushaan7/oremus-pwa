import type { Metadata } from "next";
import { TreasuryDetail } from "@/components/treasury/TreasuryViews";

export const metadata: Metadata = { title: "Rite" };

export default async function RiteDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <TreasuryDetail slug={slug} />;
}
