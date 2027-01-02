"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Minus, Plus, RotateCcw } from "lucide-react";
import { APP_CONFIG } from "@/config/app";
import {
  getDatabaseOverview,
  type DatabaseOverview,
} from "@/lib/db";
import {
  useSettingsStore,
  type BooleanSettingKey,
} from "@/lib/store/settings";
import { THEME_OPTIONS } from "@/lib/theme/tokens";
import { systemThemeLabel } from "@/lib/theme/system";
import { cn } from "@/lib/utils/cn";
import type {
  FontFamilyPreset,
  LanguageMode,
  LineHeightPreset,
  ThemeMode,
} from "@/types";
import { Accordion } from "@/components/ui/Accordion";
import { PaperCard } from "@/components/ui/PaperCard";
import { ThemeMiniature } from "@/components/ui/ThemeMiniature";
import { DataPrivacySection } from "./DataPrivacySection";
import { HapticTrigger } from "@/components/ui/HapticTrigger";
import { RubricText } from "@/components/ui/RubricText";
import {
  SegmentedToggle,
  type SegmentedOption,
} from "@/components/ui/SegmentedToggle";

const LANGUAGE_OPTIONS: readonly SegmentedOption<LanguageMode>[] = [
  { value: "en", label: "English" },
  { value: "la", label: "Latine" },
  { value: "parallel", label: "Parallel" },
];

const LINE_HEIGHT_OPTIONS: readonly SegmentedOption<LineHeightPreset>[] = [
  { value: "compact", label: "Compact" },
  { value: "book", label: "Book" },
  { value: "airy", label: "Airy" },
];

const FONT_FAMILY_OPTIONS: readonly SegmentedOption<FontFamilyPreset>[] = [
  { value: "serif", label: "Crimson Pro" },
  { value: "sans", label: "Inter" },
  { value: "accessible", label: "Hyperlegible" },
];

interface ToggleRowProps {
  id: BooleanSettingKey;
  label: string;
  description: string;
  checked: boolean;
  onToggle: (key: BooleanSettingKey) => void;
}

function SettingToggleRow({
  id,
  label,
  description,
  checked,
  onToggle,
}: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-hairline/70 py-3.5 last:border-b-0 last:pb-0 first:pt-0">
      <div className="space-y-0.5">
        <label htmlFor={`toggle-${id}`} className="block text-sm font-medium text-ink">
          {label}
        </label>
        <p className="text-xs leading-relaxed text-muted">{description}</p>
      </div>
      <button
        id={`toggle-${id}`}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onToggle(id)}
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors",
          checked
            ? "border-liturgical bg-liturgical"
            : "border-hairline bg-page",
        )}
      >
        <span className="sr-only">{label}</span>
        <span
          aria-hidden="true"
          className={cn(
            "inline-block h-5 w-5 rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.25)] transition-transform duration-300 [transition-timing-function:var(--ease-spring-soft)]",
            checked
              ? "translate-x-6 bg-[#FAF8F3]"
              : "translate-x-1 bg-muted",
          )}
        />
      </button>
    </div>
  );
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "Unavailable";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function emptySubscribe(): () => void {
  return () => {};
}

export function SettingsView() {
  const settings = useSettingsStore();
  const [dbOverview, setDbOverview] = useState<DatabaseOverview | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const hasVibrate = useSyncExternalStore(emptySubscribe, () => typeof navigator !== "undefined" && typeof navigator.vibrate === "function", () => false);
  const wakeLockSupported = useSyncExternalStore(
    emptySubscribe,
    () => typeof navigator !== "undefined" && "wakeLock" in navigator,
    () => null,
  );

  useEffect(() => {
    let active = true;
    getDatabaseOverview()
      .then((overview) => {
        if (active) setDbOverview(overview);
      })
      .catch(() => {
        if (active) setDbOverview(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const previewLatin = settings.showLatinAccents
    ? "Glória Patri, et Fílio, et Spíritui Sancto."
    : "Gloria Patri, et Filio, et Spiritui Sancto.";

  const previewEnglish =
    "Glory be to the Father, and to the Son, and to the Holy Ghost.";
  const themePreference = settings.themePreference ?? "system";
  const isSystemTheme = themePreference === "system";
  const systemResolvedLabel = systemThemeLabel(settings.theme);

  return (
    <div className="space-y-8">
      <header className="folio-hero relative px-5 pb-7 pt-7 sm:px-8 sm:pb-9 sm:pt-9">
        <div className="space-y-2">
          <p className="eyebrow flex items-center gap-2 text-rubric">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full bg-liturgical shadow-[0_0_0_3px_var(--liturgical-soft)]"
            />
            Preferences &amp; Typography
          </p>
          <h1 className="display-title font-serif text-[clamp(2.4rem,10.5vw,3.7rem)] font-medium text-ink">
            Settings
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted">
            All preferences persist immediately in{" "}
            <code className="rounded-md border border-hairline bg-page px-1.5 py-0.5 text-xs text-ink">
              {APP_CONFIG.settingsStorageKey}
            </code>{" "}
            on this device.
          </p>
        </div>
      </header>

      {/* 1. Theme Surface */}
      <Accordion title="Appearance & Motion" preview="Theme surface · high contrast" defaultOpen><PaperCard padding="md" className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-serif text-xl font-normal text-ink">
            Reading Surface Theme
          </h2>
          <p className="text-xs text-muted">
            Zero-flicker surface palettes crafted for daylight, warm sepia, and
            OLED night prayer.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Theme selection"
          className="grid gap-3 sm:grid-cols-3"
        >
          <button
            type="button"
            role="radio"
            aria-checked={isSystemTheme}
            onClick={() => settings.setThemePreference("system")}
            className={cn(
              "group flex min-h-[92px] cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-all sm:col-span-3",
              isSystemTheme
                ? "border-liturgical bg-page shadow-[0_12px_28px_-22px_var(--liturgical-active),inset_0_1px_0_var(--codex-edge)]"
                : "border-hairline bg-page/60 hover:bg-page",
            )}
          >
            <span className="flex min-w-0 items-center gap-3.5">
              <span
                aria-hidden="true"
                className="inline-flex h-11 w-[4.5rem] shrink-0 overflow-hidden rounded-full border border-hairline shadow-[inset_0_1px_0_var(--codex-edge)]"
              >
                <span
                  className="h-full w-1/2"
                  style={{ backgroundColor: APP_CONFIG.themes.parchment.background }}
                />
                <span
                  className="h-full w-1/2"
                  style={{ backgroundColor: APP_CONFIG.themes.nocturne.background }}
                />
              </span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ink">System</span>
                  <span className="rounded-full border border-liturgical/50 bg-liturgical-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink">
                    System · {systemResolvedLabel}
                  </span>
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-muted">
                  Auto — follows this device&apos;s Light or Dark appearance.
                </span>
              </span>
            </span>
            {isSystemTheme ? (
              <Check
                className="h-4 w-4 shrink-0 text-liturgical"
                strokeWidth={2}
              />
            ) : null}
          </button>
          {THEME_OPTIONS.map((option) => {
            const active = themePreference === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => settings.setTheme(option.id as ThemeMode)}
                className={cn(
                  "group flex min-h-[108px] cursor-pointer flex-col justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all",
                  active
                    ? "border-liturgical bg-page shadow-[0_12px_28px_-22px_var(--liturgical-active),inset_0_1px_0_var(--codex-edge)]"
                    : "border-hairline bg-page/60 hover:bg-page",
                )}
              >
                <ThemeMiniature theme={option.id} className="h-[48px]" />
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-ink">
                      {option.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">{option.subtitle}</p>
                  </div>
                  {active ? (
                    <Check
                      className="mb-0.5 h-4 w-4 shrink-0 text-liturgical"
                      strokeWidth={2}
                    />
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>

        <div className="border-t border-hairline pt-2">
          <SettingToggleRow
            id="highContrast"
            label="High Contrast Text & Borders"
            description="Increases secondary ink and hairline border contrast while preserving paper tone."
            checked={settings.highContrast}
            onToggle={settings.toggleBooleanPreference}
          />
        </div>
      </PaperCard></Accordion>

      {/* 2. Language & Liturgical Notation */}
      <Accordion title="Language & Liturgical Notation" preview="English · Latin · rubrics & accents"><PaperCard padding="md" className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-normal text-ink">
              Language Mode
            </h2>
            <p className="text-xs text-muted">
              Switch globally between English, Ecclesiastical Latin, and
              Parallel view.
            </p>
          </div>
          <SegmentedToggle
            label="Global language mode"
            value={settings.languageMode}
            options={LANGUAGE_OPTIONS}
            onChange={settings.setLanguageMode}
          />
        </div>

        <div className="border-t border-hairline pt-3">
          <SettingToggleRow
            id="showLatinAccents"
            label="Ecclesiastical Latin Stress Marks"
            description="Show acute stress accents (e.g., Orémus, Glória) in Latin prayers and headings."
            checked={settings.showLatinAccents}
            onToggle={settings.toggleBooleanPreference}
          />
          <SettingToggleRow
            id="showRubrics"
            label="Liturgical Rubrics & Versicle Cues"
            description="Display ceremonial notes and V/. R/. markers in muted Rubric Crimson."
            checked={settings.showRubrics}
            onToggle={settings.toggleBooleanPreference}
          />
          <SettingToggleRow
            id="showChantMarkers"
            label="Chant Pause (*) & Flex (†) Markers"
            description="Show traditional breath pause asterisks and cross cues inside psalms and prayers."
            checked={settings.showChantMarkers}
            onToggle={settings.toggleBooleanPreference}
          />
          <SettingToggleRow
            id="showVerseNumbers"
            label="Verse Numbers"
            description="Display subtle elevated verse numbers in Scripture readings."
            checked={settings.showVerseNumbers}
            onToggle={settings.toggleBooleanPreference}
          />
          <SettingToggleRow
            id="showDualPsalmNumbers"
            label="Dual Psalm Numbering (Vulgate / Hebrew)"
            description="Show both Septuagint/Vulgate and Masoretic/Hebrew psalm numbers side by side."
            checked={settings.showDualPsalmNumbers}
            onToggle={settings.toggleBooleanPreference}
          />
        </div>
      </PaperCard></Accordion>

      {/* 3. Typography & Live Preview */}
      <Accordion title="Typography & Reading Comfort" preview="Type size · line height · preview"><PaperCard padding="md" className="space-y-5">
        <div className="space-y-1">
          <h2 className="font-serif text-xl font-normal text-ink">
            Typography &amp; Reading Comfort
          </h2>
          <p className="text-xs text-muted">
            Optimal 65ch line length with adjustable text size (14px–28px) and
            breathing room.
          </p>
        </div>

        {/* Font Size Slider + Stepper */}
        <div className="space-y-2.5 rounded-md border border-hairline bg-page p-4">
          <div className="flex items-center justify-between">
            <label
              htmlFor="font-size-slider"
              className="text-sm font-medium text-ink"
            >
              Prayer Text Size
            </label>
            <span className="tabular-nums text-sm font-medium text-ink">
              {settings.fontSize}px
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Decrease font size"
              onClick={() => settings.setFontSize(settings.fontSize - 1)}
              disabled={
                settings.fontSize <= APP_CONFIG.typography.fontSizeMin
              }
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md border border-hairline bg-card text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Minus className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <input
              id="font-size-slider"
              type="range"
              min={APP_CONFIG.typography.fontSizeMin}
              max={APP_CONFIG.typography.fontSizeMax}
              step={APP_CONFIG.typography.fontSizeStep}
              value={settings.fontSize}
              onChange={(e) => settings.setFontSize(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-[var(--liturgical-active)]"
            />
            <button
              type="button"
              aria-label="Increase font size"
              onClick={() => settings.setFontSize(settings.fontSize + 1)}
              disabled={
                settings.fontSize >= APP_CONFIG.typography.fontSizeMax
              }
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-md border border-hairline bg-card text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Line Height & Font Family */}
        <div className="grid gap-4 [&>*]:min-w-0 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-sm font-medium text-ink">Line Height Preset</p>
            <SegmentedToggle
              label="Line height preset"
              value={settings.lineHeight}
              options={LINE_HEIGHT_OPTIONS}
              onChange={settings.setLineHeight}
              className="w-full"
            />
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-ink">Reading Typeface</p>
            <SegmentedToggle
              label="Reading typeface"
              value={settings.fontFamily}
              options={FONT_FAMILY_OPTIONS}
              onChange={settings.setFontFamily}
              className="w-full"
            />
          </div>
        </div>

        <SettingToggleRow
          id="readingFocusMode"
          label="Reading Focus Mode"
          description="Minimizes chrome distractions during extended Office and Bible reading."
          checked={settings.readingFocusMode}
          onToggle={settings.toggleBooleanPreference}
        />

        {/* Live Sample */}
        <div className="space-y-2 rounded-md border border-hairline bg-page p-4 sm:p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
            Live Typography Preview
          </p>
          {settings.languageMode === "parallel" ? (
            <div className="grid gap-4 [&>*]:min-w-0 md:grid-cols-2">
              <p lang="en" className="prayer-prose">
                <RubricText variant="marker">V/.</RubricText>
                {previewEnglish}
                {settings.showChantMarkers ? (
                  <span className="ml-1.5 text-rubric" aria-hidden="true">
                    *
                  </span>
                ) : null}
              </p>
              <p lang="la" className="prayer-prose">
                <RubricText variant="marker">V/.</RubricText>
                {previewLatin}
                {settings.showChantMarkers ? (
                  <span className="ml-1.5 text-rubric" aria-hidden="true">
                    *
                  </span>
                ) : null}
              </p>
            </div>
          ) : (
            <p
              lang={settings.languageMode === "la" ? "la" : "en"}
              className="prayer-prose"
            >
              <RubricText variant="marker">V/.</RubricText>
              {settings.languageMode === "la" ? previewLatin : previewEnglish}
              {settings.showChantMarkers ? (
                <span className="ml-1.5 text-rubric" aria-hidden="true">
                  *
                </span>
              ) : null}
            </p>
          )}
        </div>
      </PaperCard></Accordion>

      {/* 4. Prayer Ergonomics (Wake Lock, Haptics, Audio) */}
      <Accordion title="Prayer Ergonomics & Audio" preview="Wake lock · haptics · chime · offline audio"><PaperCard padding="md" className="space-y-3">
        <Link href="/settings/audio" className="flex min-h-[44px] items-center justify-between rounded-md border border-hairline px-3 text-sm font-medium text-ink">
          <span>Offline Audio</span><span aria-hidden="true">→</span>
        </Link>
        <div className="space-y-1">
          <h2 className="font-serif text-xl font-normal text-ink">
            Prayer Ergonomics &amp; Sensory Cues
          </h2>
          <p className="text-xs text-muted">
            {wakeLockSupported === null
              ? "Checking device Wake Lock capability..."
              : wakeLockSupported
                ? "Screen Wake Lock API is supported by this browser."
                : "Screen Wake Lock API is not supported in this browser; fallback display sleep applies."}
          </p>
        </div>

        <div className="border-t border-hairline pt-2">
          <SettingToggleRow
            id="keepScreenAwake"
            label="Keep Screen Awake While Praying"
            description="Requests Screen Wake Lock during Rosary & Breviary sessions."
            checked={settings.keepScreenAwake}
            onToggle={settings.toggleBooleanPreference}
          />
          <SettingToggleRow
            id="hapticsEnabled"
            label="Tactile Bead Haptics"
            description="Subtle pulse on Hail Mary beads, double-pulse on decade transitions. Uses a light system tap on iOS (Safari does not support custom vibration patterns). Keep System Haptics turned on in iPhone Settings."
            checked={settings.hapticsEnabled}
            onToggle={settings.toggleBooleanPreference}
          />
          <div className="flex flex-wrap items-center gap-3 px-1 py-2">
            <HapticTrigger kind="transition" ariaLabel="Test haptic tap" onAction={() => {}} className="min-h-[44px] items-center rounded-md border border-hairline px-4 text-sm text-ink">Test Tap</HapticTrigger>
            <label className="flex flex-wrap items-center gap-2 text-sm text-ink">Motion
              <select aria-label="Motion preference" className="min-h-[44px] rounded-md border border-hairline bg-page px-3 text-sm"
                value={settings.motionPreference} onChange={(e) => settings.setMotionPreference(e.target.value as "full" | "subtle" | "off")}>
                <option value="full">Full</option><option value="subtle">Subtle</option><option value="off">Off</option>
              </select>
            </label>
            <p className="text-xs text-muted">On iPhone, haptics use native switch Taptic feedback paired with visual feedback.</p>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" aria-label="Native iOS haptic switch test"
                {...({ switch: "" } as Record<string, string>)} />
              Native switch — tap me
            </label>
            <p className="text-xs text-muted">
              {hasVibrate
                ? "Detected: Vibration API"
                : "Detected: iOS switch fallback (requires iOS 17.4+ & System Haptics ON; may be suppressed in Low Power Mode)"}
            </p>
          </div>
          <SettingToggleRow
            id="audioChimeEnabled"
            label="Soft Web Audio Bell Chime"
            description="Synthesizes a gentle local chime on decade transitions with zero network downloads."
            checked={settings.audioChimeEnabled}
            onToggle={settings.toggleBooleanPreference}
          />
        </div>
      </PaperCard></Accordion>

      {/* 5. Local Storage & Reset */}
      <Accordion title="Storage & Backup" preview="IndexedDB · export & import · reset"><PaperCard padding="md" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-normal text-ink">
              Local Storage &amp; Database
            </h2>
            <p className="text-xs text-muted">
              IndexedDB{" "}
              <code className="rounded border border-hairline bg-page px-1 py-0.5 text-[11px] text-ink">
                {APP_CONFIG.dbName}
              </code>{" "}
              · Backup format{" "}
              <code className="rounded border border-hairline bg-page px-1 py-0.5 text-[11px] text-ink">
                {APP_CONFIG.backup.fileExtension}
              </code>
            </p>
          </div>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  settings.resetPreferences();
                  setConfirmReset(false);
                }}
                className="min-h-[44px] cursor-pointer rounded-md border border-rubric bg-page px-3.5 py-2 text-xs font-medium text-rubric hover:bg-elevated"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[44px] cursor-pointer rounded-md border border-hairline bg-page px-3.5 py-2 text-xs font-medium text-ink hover:bg-elevated"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-hairline bg-page px-3.5 py-2 text-xs font-medium text-ink hover:bg-elevated"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Reset Preferences</span>
            </button>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-3 border-t border-hairline pt-4 text-xs sm:grid-cols-4">
          <div className="rounded border border-hairline bg-page p-3">
            <dt className="text-muted">IndexedDB Status</dt>
            <dd className="mt-1 font-medium text-ink">
              {dbOverview?.available
                ? `Connected (v${dbOverview.schemaVersion})`
                : "Unavailable"}
            </dd>
          </div>
          <div className="rounded border border-hairline bg-page p-3">
            <dt className="text-muted">Storage Used</dt>
            <dd className="mt-1 tabular-nums font-medium text-ink">
              {formatBytes(dbOverview?.storageEstimate.usageBytes ?? null)}
            </dd>
          </div>
          <div className="rounded border border-hairline bg-page p-3">
            <dt className="text-muted">Bible Packs</dt>
            <dd className="mt-1 tabular-nums font-medium text-ink">
              {dbOverview?.counts.biblePacks ?? 0} installed
            </dd>
          </div>
          <div className="rounded border border-hairline bg-page p-3">
            <dt className="text-muted">Sync Mode</dt>
            <dd className="mt-1 font-medium text-ink">Local-Only</dd>
          </div>
        </dl>
      </PaperCard></Accordion>

      <DataPrivacySection />

      {/* Transparency & Licensing Attribution */}
      <div id="corpus-license-attribution" className="scroll-mt-24">
        <PaperCard padding="md" className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
            Corpus &amp; License Attribution
          </p>
          <p className="text-sm font-medium text-ink">
            {APP_CONFIG.attribution.licenseBadge}
          </p>
          <p className="text-xs leading-relaxed text-muted">
            {APP_CONFIG.attribution.complianceNote}
          </p>
          <p className="text-xs leading-relaxed text-muted">
            {APP_CONFIG.attribution.privacyNote}
          </p>
          <Link
            href="/settings/sources"
            className="editorial-link inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-liturgical"
          >
            <span>Sources &amp; Credits</span>
            <span aria-hidden="true">→</span>
          </Link>
        </PaperCard>
      </div>
    </div>
  );
}
