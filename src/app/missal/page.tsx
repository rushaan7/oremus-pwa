import type { Metadata } from "next";
import { MissalView } from "@/components/treasury/TreasuryViews";

export const metadata: Metadata = {
  title: "Missal Companion",
  description: "Public-domain Order of Mass Ordinary and Daily Mass Readings reference index.",
};

export default function MissalPage() {
  return <MissalView />;
}
