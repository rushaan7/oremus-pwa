import type { Metadata } from "next";
import pkg from "../../../../package.json";
import { LegalNotesView } from "@/components/settings/LegalNotesView";

export const metadata: Metadata = {
  title: "Legal Notes",
  description:
    "Offline legal notes for corpus licensing, prayer provenance, privacy and third-party components.",
};

export default function LegalNotesPage() {
  return <LegalNotesView appVersion={pkg.version} />;
}
