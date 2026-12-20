import type { Metadata } from "next";
import { RosaryWorkspace } from "@/components/rosary/RosaryWorkspace";

export const metadata: Metadata = {
  title: "Rosary & Chaplets",
  description:
    "Interactive Holy Rosary, Divine Mercy, and Seven Sorrows chaplets in English and Ecclesiastical Latin.",
};

export default function RosaryPage() {
  return <RosaryWorkspace />;
}
