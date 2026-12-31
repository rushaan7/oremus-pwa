import type { Metadata } from "next";
import { TreasuryIndex } from "@/components/treasury/TreasuryViews";

export const metadata: Metadata = {
  title: "Blessings & Rites",
  description: "Rituale Romanum blessings and rites in English and Ecclesiastical Latin; source status noted in Legal & Sources.",
};

export default function RitesPage() {
  return (
    <TreasuryIndex
      categories={["rite"]}
      titleEn="Blessings & Rites"
      titleLa="Rituale Romanum"
      basePath="/rites"
      eyebrow="Rituale Romanum · traditional texts"
      description="Traditional blessings, prayers for the sick and dying, the Office of the Dead, and the Rite of Major Exorcism — in English and Ecclesiastical Latin, with offline audio. Source and licence status varies; see Legal & Sources."
      filterGroups={[
        {
          label: "Blessings",
          slugs: ["blessing-of-water", "blessing-of-home", "table-blessings"],
        },
        {
          label: "Sick & Dying",
          slugs: ["blessing-of-sick", "prayers-for-dying"],
        },
        { label: "Dead", slugs: ["office-of-dead"] },
        { label: "Exorcism", slugs: ["rite-major-exorcism"] },
      ]}
    />
  );
}
