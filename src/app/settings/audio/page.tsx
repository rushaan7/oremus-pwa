import type { Metadata } from "next";
import Link from "next/link";
import OfflineAudioPanel from "@/components/tts/OfflineAudioPanel";

export const metadata: Metadata = {
  title: "Offline Audio",
  description: "Download Oremus voice packs for offline playback.",
};

export default function OfflineAudioPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2 border-b border-hairline pb-5">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted">
          Settings
        </p>
        <h1 className="font-serif text-3xl font-normal tracking-tight text-ink">
          Offline Audio
        </h1>
        <p className="text-sm text-muted">
          Voice packs stored on this device for offline playback.{" "}
          <Link href="/settings" className="font-medium text-ink underline">
            Back to Settings
          </Link>
        </p>
      </header>
      <OfflineAudioPanel />
    </div>
  );
}
