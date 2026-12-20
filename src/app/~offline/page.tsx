import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Settings, WifiOff } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import { PaperCard } from "@/components/ui/PaperCard";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Offline",
  description: "Oremus offline fallback page.",
};

export default function OfflinePage() {
  return (
    <div className="space-y-6 py-4">
      <header className="space-y-2 border-b border-hairline pb-5">
        <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-muted">
          <WifiOff className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Offline Sanctuary</span>
        </div>
        <h1 className="font-serif text-3xl font-normal text-ink">
          You are currently offline
        </h1>
        <p lang="la" className="font-serif text-sm italic text-muted">
          {APP_CONFIG.whisper.accented}
        </p>
      </header>

      <PaperCard liturgicalRibbon padding="lg" className="space-y-4">
        <p className="prayer-prose text-ink">
          This route has not been cached in your device storage yet. Any
          previously visited pages, your saved settings (
          <code className="rounded border border-hairline bg-page px-1.5 py-0.5 text-xs">
            {APP_CONFIG.settingsStorageKey}
          </code>
          ), and local IndexedDB data (
          <code className="rounded border border-hairline bg-page px-1.5 py-0.5 text-xs">
            {APP_CONFIG.dbName}
          </code>
          ) remain intact on this device.
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-4 py-2 text-sm font-medium text-ink hover:bg-elevated"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
            <span>Return to Today</span>
          </Link>
          <Link
            href="/settings"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-4 py-2 text-sm font-medium text-ink hover:bg-elevated"
          >
            <Settings className="h-4 w-4" strokeWidth={1.5} />
            <span>Settings</span>
          </Link>
        </div>
      </PaperCard>
    </div>
  );
}
