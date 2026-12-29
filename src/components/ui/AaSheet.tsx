"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "motion/react";
import { Check, Minus, Plus } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ThemeMiniature } from "@/components/ui/ThemeMiniature";
import { useSettingsStore } from "@/lib/store/settings";
import { APP_CONFIG } from "@/config/app";
import { systemThemeLabel } from "@/lib/theme/system";
import { cn } from "@/lib/utils/cn";
import type { LineHeightPreset, ThemeMode } from "@/types";

const VoicePanel = dynamic(() => import("@/components/tts/VoicePanel"), {
  ssr: false,
});

const THEME_CHOICES: { id: ThemeMode; label: string }[] = [
  { id: "parchment", label: "Parchment" },
  { id: "vellum", label: "Vellum" },
  { id: "nocturne", label: "Nocturne" },
];

const LINE_HEIGHTS: { value: LineHeightPreset; label: string }[] = [
  { value: "compact", label: "Compact" },
  { value: "book", label: "Book" },
  { value: "airy", label: "Airy" },
];

const SPRING_PILL = { type: "spring" as const, stiffness: 410, damping: 36, mass: 0.76 };

function optionClass(selected: boolean): string {
  return cn(
    "relative isolate min-h-[44px] flex-1 overflow-hidden rounded-full border px-2 text-[13px] transition-all duration-300",
    selected
      ? "border-liturgical bg-card font-medium text-ink shadow-[inset_0_0_0_1px_var(--liturgical-active),0_4px_14px_-8px_var(--liturgical-active)]"
      : "border-hairline bg-page/40 font-normal text-muted hover:text-ink",
  );
}

export function AaButton() {
  const [open, setOpen] = useState(false);
  const theme = useSettingsStore((s) => s.theme);
  const themePreference = useSettingsStore((s) => s.themePreference);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const languageMode = useSettingsStore((s) => s.languageMode);
  const setLanguageMode = useSettingsStore((s) => s.setLanguageMode);
  const fontSize = useSettingsStore((s) => s.fontSize);
  const setFontSize = useSettingsStore((s) => s.setFontSize);
  const lineHeight = useSettingsStore((s) => s.lineHeight);
  const setLineHeight = useSettingsStore((s) => s.setLineHeight);
  const showLatinAccents = useSettingsStore((s) => s.showLatinAccents);

  useEffect(() => {
    const openAudioPanel = () => setOpen(true);
    window.addEventListener("oremus:open-audio-panel", openAudioPanel);
    return () =>
      window.removeEventListener("oremus:open-audio-panel", openAudioPanel);
  }, []);

  const previewEnglish =
    "Glory be to the Father, and to the Son, and to the Holy Ghost.";
  const previewLatin = showLatinAccents
    ? "Glória Patri, et Fílio, et Spirítui Sancto."
    : "Gloria Patri, et Filio, et Spiritui Sancto.";

  return (
    <>
      <button
        type="button"
        aria-label="Aa reading sheet"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full font-serif text-[15px] font-medium text-ink/80 hover:bg-elevated/60 hover:text-ink"
      >
        Aa
      </button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Reading">
        <div className="space-y-5 pb-2">
          {/* Live page preview */}
          <div className="aa-preview relative overflow-hidden rounded-[22px] border border-hairline px-5 pb-5 pt-4">
            <span aria-hidden="true" className="aa-preview__rule" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-gilt/70 to-transparent"
            />
            <div className="relative mb-3 flex items-center justify-between">
              <p className="eyebrow text-[10px] text-faint">Live preview</p>
              <span className="font-serif text-[11px] italic tracking-[0.06em] text-gilt">
                Orémus
              </span>
            </div>
            <div
              key={`${fontSize}-${languageMode}-${lineHeight}`}
              className="oremus-settle-in relative"
              style={{
                fontSize: `${Math.min(fontSize, 23)}px`,
                lineHeight:
                  lineHeight === "compact" ? 1.48 : lineHeight === "airy" ? 2 : 1.72,
              }}
            >
              {languageMode === "parallel" ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <p lang="en" className="prayer-prose text-[inherit] leading-[inherit]">
                    {previewEnglish}
                  </p>
                  <p
                    lang="la"
                    className="prayer-prose border-l border-hairline pl-3 text-[inherit] italic leading-[inherit] text-ink/85"
                  >
                    {previewLatin}
                  </p>
                </div>
              ) : (
                <p
                  lang={languageMode === "la" ? "la" : "en"}
                  className={cn(
                    "prayer-prose text-[inherit] leading-[inherit]",
                    languageMode === "la" && "italic",
                    languageMode === "en" && "drop-cap",
                  )}
                >
                  {languageMode === "la" ? previewLatin : previewEnglish}
                </p>
              )}
            </div>
          </div>

          {/* Theme */}
          <section>
            <div className="mb-2.5 flex items-baseline justify-between">
              <p className="eyebrow text-faint">Surface</p>
              <span className="text-[11px] capitalize text-muted">
                {themePreference === "system"
                  ? `System · ${systemThemeLabel(theme)}`
                  : theme}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {THEME_CHOICES.map((choice) => {
                const selected = theme === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setTheme(choice.id)}
                    className={cn(
                      "group relative flex min-h-[92px] flex-col items-stretch justify-between gap-2 rounded-2xl border p-2.5 text-left transition-all duration-300",
                      selected
                        ? "border-liturgical bg-card shadow-[0_10px_26px_-18px_var(--liturgical-active),inset_0_1px_0_var(--codex-edge)]"
                        : "border-hairline bg-page/40 hover:bg-card/70",
                    )}
                  >
                    <ThemeMiniature theme={choice.id} className="h-[46px]" />
                    <span className="flex w-full items-center justify-between gap-1 px-0.5">
                      <span className="text-[12.5px] capitalize text-ink">{choice.id}</span>
                      {selected ? (
                        <Check className="h-3.5 w-3.5 text-liturgical" strokeWidth={2.2} />
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Language */}
          <section>
            <p className="eyebrow mb-2.5 text-faint">Language</p>
            <div className="flex gap-2">
              {(
                [
                  ["en", "English"],
                  ["la", "Latin"],
                  ["parallel", "Parallel"],
                ] as const
              ).map(([value, label]) => {
                const selected = languageMode === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setLanguageMode(value)}
                    className={optionClass(selected)}
                  >
                    {selected ? (
                      <motion.span
                        layoutId="aa-language-pill"
                        initial={false}
                        transition={SPRING_PILL}
                        aria-hidden="true"
                        className="absolute inset-0 -z-10 rounded-full border border-liturgical/60 bg-card shadow-[inset_0_1px_0_var(--codex-edge),0_5px_14px_-8px_var(--liturgical-active)]"
                      />
                    ) : null}
                    <span className="relative">{label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Type size */}
          <section className="rounded-[20px] border border-hairline bg-page/50 p-4 shadow-[inset_0_1px_0_var(--codex-edge)]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-ink">Type size</p>
                <p className="text-xs text-muted">Tune the reading voice</p>
              </div>
              <div className="flex items-center rounded-full border border-hairline bg-card p-1 shadow-[inset_0_1px_2px_rgba(60,40,20,0.06)]">
                <button
                  type="button"
                  aria-label="Decrease font size"
                  disabled={fontSize <= APP_CONFIG.typography.fontSizeMin}
                  onClick={() => setFontSize(fontSize - 1)}
                  className="aa-step inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink disabled:opacity-35"
                >
                  <Minus className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <motion.span
                  key={fontSize}
                  initial={{ scale: 0.84, opacity: 0.45 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: "spring", stiffness: 480, damping: 30 }}
                  aria-label={`Font size ${fontSize}`}
                  className="w-9 text-center text-[15px] font-semibold tabular-nums text-ink"
                >
                  {fontSize}
                </motion.span>
                <button
                  type="button"
                  aria-label="Increase font size"
                  disabled={fontSize >= APP_CONFIG.typography.fontSizeMax}
                  onClick={() => setFontSize(fontSize + 1)}
                  className="aa-step inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-ink disabled:opacity-35"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
            </div>
            <div className="mt-3 flex items-end justify-between gap-1 px-1" aria-hidden="true">
              {[14, 17, 20, 23, 26, 28].map((size) => (
                <span
                  key={size}
                  className={cn(
                    "w-full rounded-full transition-all duration-300",
                    fontSize >= size
                      ? "bg-gradient-to-t from-liturgical to-gilt"
                      : "bg-hairline",
                  )}
                  style={{ height: `${Math.max(3, (size - 12) * 0.9)}px` }}
                />
              ))}
            </div>
          </section>

          {/* Line height */}
          <section>
            <p className="eyebrow mb-2.5 text-faint">Rhythm</p>
            <div className="flex gap-2">
              {LINE_HEIGHTS.map((option) => {
                const selected = lineHeight === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setLineHeight(option.value)}
                    className={optionClass(selected)}
                  >
                    {selected ? (
                      <motion.span
                        layoutId="aa-rhythm-pill"
                        initial={false}
                        transition={SPRING_PILL}
                        aria-hidden="true"
                        className="absolute inset-0 -z-10 rounded-full border border-liturgical/60 bg-card shadow-[inset_0_1px_0_var(--codex-edge),0_5px_14px_-8px_var(--liturgical-active)]"
                      />
                    ) : null}
                    <span className="relative">{option.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <VoicePanel onNavigate={() => setOpen(false)} />
        </div>
      </BottomSheet>
    </>
  );
}
