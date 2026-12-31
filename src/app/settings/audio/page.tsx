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
      <header className="folio-hero relative px-5 pb-7 pt-7 sm:px-8 sm:pb-9 sm:pt-9">
        <svg
          aria-hidden="true"
          viewBox="0 0 200 200"
          className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 text-liturgical opacity-[0.09]"
        >
          <circle cx="100" cy="100" r="74" fill="none" stroke="currentColor" strokeWidth="1" />
          <circle cx="100" cy="100" r="56" fill="none" stroke="currentColor" strokeWidth="0.8" strokeDasharray="1.6 6" />
          <path d="M60 108V92a40 40 0 0 1 80 0v16M52 108h20v30H52zM128 108h20v30h-20z" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M60 138c0 12 14 16 24 18" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
        <div className="relative space-y-2.5">
          <Link
            href="/settings"
            className="editorial-link inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted hover:text-ink"
          >
            ← Settings
          </Link>
          <p className="eyebrow flex items-center gap-2 text-rubric">
            <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-liturgical shadow-[0_0_0_3px_var(--liturgical-soft)]" />
            Voice Library · Offline Verified
          </p>
          <h1 className="display-title font-serif text-[clamp(2.4rem,10.5vw,3.7rem)] font-medium text-ink">
            Offline Audio
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted">
            Nine bilingual packs — eighteen English and Latin voices — stored
            on this device for offline playback. Every clip is hash-verified
            before it is cached.
          </p>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2 text-[11px] text-muted">
          <span className="rounded-full border border-hairline bg-page/70 px-3 py-1.5">9 packs</span>
          <span className="rounded-full border border-hairline bg-page/70 px-3 py-1.5">18 voices</span>
          <span className="rounded-full border border-hairline bg-page/70 px-3 py-1.5">2,246 MP3s</span>
          <span className="rounded-full border border-hairline bg-page/70 px-3 py-1.5">74.07 MiB</span>
          <span className="rounded-full border border-liturgical bg-liturgical-soft px-3 py-1.5 font-medium text-ink">Works offline</span>
        </div>
      </header>
      <OfflineAudioPanel />
    </div>
  );
}
