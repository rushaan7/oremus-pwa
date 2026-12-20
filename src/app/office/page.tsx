import type { Metadata } from "next";
import { OfficeWorkspace } from "@/components/office/OfficeWorkspace";

export const metadata: Metadata = {
  title: "Divine Office",
  description:
    "Liturgy of the Hours — Invitatory, Matins, Lauds, Terce, Sext, None, Vespers and Compline in English and Ecclesiastical Latin, offline-first.",
};

export default function OfficePage() {
  return <OfficeWorkspace />;
}
