import type { Metadata } from "next";
import { Examination } from "@/components/treasury/TreasuryViews";

export const metadata: Metadata = {
  title: "Examination of Conscience",
  description: "Private, local-only examination checklist with one-tap wipe.",
};

export default function ExaminationPage() {
  return <Examination />;
}
