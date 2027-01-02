import type { Metadata } from "next";
import pkg from "../../../../package.json";
import { SourcesCreditsView } from "@/components/settings/SourcesCreditsView";

export const metadata: Metadata = {
  title: "Sources & Credits",
  description:
    "Bundled corpus sources, licenses, permission statuses, provenance caveats and legal attribution notes.",
};

export default function SourcesCreditsPage() {
  return <SourcesCreditsView appVersion={pkg.version} />;
}
