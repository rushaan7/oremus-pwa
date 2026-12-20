import type { Metadata } from "next";
import { BibleHome } from "@/components/bible/BibleViews";

export const metadata: Metadata = {
  title: "Sacred Scripture",
  description: "Public-domain Catholic Bible reader: Douay-Rheims, Clementine Vulgate, WEBC and more, offline-first.",
};

export default function BiblePage() {
  return <BibleHome />;
}
