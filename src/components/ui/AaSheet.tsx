"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useSettingsStore } from "@/lib/store/settings";

const VoicePanel = dynamic(() => import("@/components/tts/VoicePanel"), {
  ssr: false,
});

function optionClass(selected: boolean): string {
  return `min-h-[44px] flex-1 rounded-md border px-2 text-sm transition-colors ${
    selected
      ? "border-liturgical bg-elevated font-semibold text-ink shadow-[inset_0_0_0_1px_var(--liturgical-active)]"
      : "border-hairline bg-page/40 font-normal text-muted"
  }`;
}

export function AaButton() {
  const [open, setOpen] = useState(false);
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const languageMode = useSettingsStore((s) => s.languageMode);
  const setLanguageMode = useSettingsStore((s) => s.setLanguageMode);
  const fontSize = useSettingsStore((s) => s.fontSize);
  const setFontSize = useSettingsStore((s) => s.setFontSize);

  useEffect(() => {
    const openAudioPanel = () => setOpen(true);
    window.addEventListener("oremus:open-audio-panel", openAudioPanel);
    return () =>
      window.removeEventListener("oremus:open-audio-panel", openAudioPanel);
  }, []);

  return (
    <>
      <button
        type="button"
        aria-label="Aa reading sheet"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-sm font-medium text-muted hover:text-ink"
      >
        Aa
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Reading">
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-xs text-muted">Theme</p>
            <div className="flex gap-2">
              {(["parchment", "vellum", "nocturne"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={theme === value}
                  onClick={() => setTheme(value)}
                  className={`${optionClass(theme === value)} capitalize`}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs text-muted">Language</p>
            <div className="flex gap-2">
              {(
                [
                  ["en", "English"],
                  ["la", "Latin"],
                  ["parallel", "Parallel"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={languageMode === value}
                  onClick={() => setLanguageMode(value)}
                  className={optionClass(languageMode === value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-h-[44px] items-center justify-between gap-3">
            <p className="text-sm text-muted">Font size</p>
            <div className="flex items-center rounded-full border border-hairline bg-page/40 p-0.5">
              <button
                type="button"
                aria-label="Decrease font size"
                onClick={() => setFontSize(fontSize - 1)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-sm text-ink"
              >
                A−
              </button>
              <span
                aria-label={`Font size ${fontSize}`}
                className="w-8 text-center text-sm font-medium tabular-nums text-ink"
              >
                {fontSize}
              </span>
              <button
                type="button"
                aria-label="Increase font size"
                onClick={() => setFontSize(fontSize + 1)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-sm text-ink"
              >
                A+
              </button>
            </div>
          </div>

          <VoicePanel onNavigate={() => setOpen(false)} />
        </div>
      </BottomSheet>
    </>
  );
}
