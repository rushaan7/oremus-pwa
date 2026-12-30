"use client";

import { SPRING_PILL } from "@/lib/motion/presets";
import { motion } from "motion/react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { HapticTrigger } from "@/components/ui/HapticTrigger";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  HeartHandshake,
  History,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  playRosaryChime,
  triggerRosaryHaptic,
  useWakeLock,
} from "@/lib/audio";
import {
  createNewRosarySessionId,
  discardActiveRosarySessions,
  getIntentions,
  getLatestActiveRosarySession,
  getRosaryLogs,
  logRosaryCompletion,
  markRosarySessionCompleted,
  saveRosarySession,
} from "@/lib/db";
import {
  advanceStepIndex,
  buildChapletPlan,
  clampStepIndex,
  DEFAULT_CHAPLET_OPTIONS,
  formatStepSummary,
  getGroupStartIndex,
  rewindStepIndex,
  type ChapletEngineOptions,
} from "@/lib/rosary/engine";
import { formatDuration, formatTimerClock } from "@/lib/rosary/history";
import {
  getRecommendedMysterySet,
  loadStarterPacks,
  pickLatinText,
  type StarterPacks,
} from "@/lib/rosary/packs";
import type { BilingualTextInput } from "@/lib/rosary/schemas";
import { useSettingsStore } from "@/lib/store/settings";
import { useSwipeNavigation } from "@/lib/hooks/useSwipeNavigation";
import { cn } from "@/lib/utils/cn";
import Link from "next/link";
import { bibleHref } from "@/lib/bible/catalog";

function bibleRefHref(ref: string): string {
  const m = ref.match(/^([1-3]?[A-Z]{2,3})\.(\d+)\.(\d+)/);
  return m ? bibleHref("DRC", m[1]!, Number(m[2]), Number(m[3])) : "/bible";
}
import type {
  ChapletId,
  LanguageMode,
  PersonalIntention,
  RosaryLogEntry,
  RosaryMode,
  RosaryMysterySetId,
  RosarySession,
} from "@/types";
import { LiturgicalBadge } from "@/components/ui/LiturgicalBadge";
import { PaperCard } from "@/components/ui/PaperCard";
import { RubricText } from "@/components/ui/RubricText";
import {
  SegmentedToggle,
  type SegmentedOption,
} from "@/components/ui/SegmentedToggle";
import { BeadRingSVG } from "./BeadRingSVG";
import { BilingualPrayerView } from "./BilingualPrayerView";
import { HistoryPanel } from "./HistoryPanel";
import { IntentionsPanel } from "./IntentionsPanel";
import { PocketMode } from "./PocketMode";

type WorkspaceTab = "pray" | "intentions" | "history";

const RosaryAudioControls = dynamic(
  () => import("@/components/tts/RosaryAudioControls"),
  {
    ssr: false,
    loading: () => (
      <button
        type="button"
        disabled
        className="min-h-[44px] w-full rounded-md border border-hairline text-sm text-muted"
      >
        Checking audio pack…
      </button>
    ),
  },
);

function dispatchTtsSeek(step: number) {
  // Keep the TTS controller in its lazy chunk, but make bead navigation an
  // explicit seek in the tap handler rather than relying only on a later
  // React effect noticing that the UI and playback step indexes differ.
  window.dispatchEvent(
    new CustomEvent("oremus:tts-seek", { detail: { step } }),
  );
}

const CHAPLET_OPTIONS: readonly SegmentedOption<ChapletId>[] = [
  { value: "rosary", label: "Rosary" },
  { value: "divine-mercy", label: "Mercy" },
  { value: "seven-sorrows", label: "Sorrows" },
];

const MYSTERY_SET_LIST: readonly {
  id: RosaryMysterySetId;
  shortLabel: string;
}[] = [
  { id: "joyful", shortLabel: "Joyful" },
  { id: "sorrowful", shortLabel: "Sorrowful" },
  { id: "glorious", shortLabel: "Glorious" },
  { id: "luminous", shortLabel: "Luminous" },
];

function renderBilingualInline(
  text: BilingualTextInput,
  languageMode: LanguageMode,
  showLatinAccents: boolean,
) {
  if (languageMode === "la") {
    return <span lang="la">{pickLatinText(text, showLatinAccents)}</span>;
  }
  if (languageMode === "en") {
    return <span lang="en">{text.en}</span>;
  }
  return (
    <span className="inline-flex flex-col gap-0.5">
      <span lang="en">{text.en}</span>
      <span lang="la" className="text-[0.9em] text-muted">
        {pickLatinText(text, showLatinAccents)}
      </span>
    </span>
  );
}

function OptionSwitch({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-hairline bg-page px-3 py-2 text-left transition-colors hover:bg-elevated/50"
    >
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink">{label}</p>
        {description ? (
          <p className="text-[11px] text-muted">{description}</p>
        ) : null}
      </div>
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors",
          checked ? "border-liturgical bg-liturgical" : "border-hairline bg-card",
        )}
      >
        <span
          className={cn(
            "inline-block h-3.5 w-3.5 rounded-full transition-transform",
            checked ? "translate-x-4 bg-[#FAF8F3]" : "translate-x-0.5 bg-muted",
          )}
        />
      </span>
    </button>
  );
}

export function RosaryWorkspace() {
  const packResult = useMemo(() => loadStarterPacks(), []);

  if (!packResult.ok) {
    return (
      <div className="space-y-4">
        <header className="border-b border-hairline pb-4">
          <h1 className="font-serif text-3xl font-normal text-ink">
            Rosary &amp; Chaplets
          </h1>
        </header>
        <PaperCard padding="lg" className="space-y-3 border-rubric/50">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-rubric">
            Starter Pack Validation Error
          </p>
          <p className="text-sm text-ink">{packResult.error}</p>
          <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
            {packResult.issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </PaperCard>
      </div>
    );
  }

  return <RosaryWorkspaceReady packs={packResult.packs} />;
}

function RosaryWorkspaceReady({ packs }: { packs: StarterPacks }) {
  const languageMode = useSettingsStore((s) => s.languageMode);
  const showLatinAccents = useSettingsStore((s) => s.showLatinAccents);
  const showRubrics = useSettingsStore((s) => s.showRubrics);
  const showChantMarkers = useSettingsStore((s) => s.showChantMarkers);
  const audioChimeEnabled = useSettingsStore((s) => s.audioChimeEnabled);
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);
  const keepScreenAwake = useSettingsStore((s) => s.keepScreenAwake);
  const toggleBooleanPreference = useSettingsStore(
    (s) => s.toggleBooleanPreference,
  );

  const todaySet = useMemo(
    () => getRecommendedMysterySet(packs.rosary, new Date(), false),
    [packs.rosary],
  );

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("pray");
  const [options, setOptions] = useState<ChapletEngineOptions>(() => ({
    ...DEFAULT_CHAPLET_OPTIONS,
    mysterySet: todaySet,
  }));
  const [stepIndex, setStepIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [pocketOpen, setPocketOpen] = useState(false);
  const [formatOpen, setFormatOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [completedSummary, setCompletedSummary] = useState<{
    title: string;
    durationSeconds: number;
    intentionText?: string;
  } | null>(null);

  const [sessionId, setSessionId] = useState<string>(() =>
    createNewRosarySessionId(),
  );
  const [sessionStartedAt, setSessionStartedAt] = useState<string>(() =>
    new Date().toISOString(),
  );
  const [attachedIntention, setAttachedIntention] = useState<{
    id?: string;
    text?: string;
  }>({});
  const [dbHydrated, setDbHydrated] = useState(false);
  const [intentions, setIntentions] = useState<PersonalIntention[]>([]);
  const [logs, setLogs] = useState<RosaryLogEntry[]>([]);

  const plan = useMemo(
    () => buildChapletPlan(packs, options),
    [packs, options],
  );
  const safeIndex = clampStepIndex(stepIndex, plan.totalSteps);
  const currentStep = plan.steps[safeIndex] ?? plan.steps[0]!;

  const activeMode: RosaryMode = pocketOpen
    ? "pocket"
    : options.scripturalMode && options.chapletId === "rosary"
      ? "scriptural"
      : "standard";

  const wakeLock = useWakeLock(
    keepScreenAwake && activeTab === "pray" && !completedSummary,
  );

  const refreshPersistedLists = useCallback(async () => {
    const [loadedIntentions, loadedLogs] = await Promise.all([
      getIntentions(),
      getRosaryLogs(),
    ]);
    setIntentions(loadedIntentions);
    setLogs(loadedLogs);
  }, []);

  // Hydrate unfinished session, intentions, and logs from Dexie once on mount.
  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        const params =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search)
            : null;
        const requestedTab = params?.get("tab");
        const startToday = params?.get("start") === "today";
        const openPocket = params?.get("pocket") === "1";
        if (params?.has("pocket")) {
          params.delete("pocket");
          const remaining = params.toString();
          window.history.replaceState(
            window.history.state,
            "",
            `${window.location.pathname}${remaining ? `?${remaining}` : ""}${window.location.hash}`,
          );
        }

        const [latestSession, loadedIntentions, loadedLogs] = await Promise.all([
          getLatestActiveRosarySession(),
          getIntentions(),
          getRosaryLogs(),
        ]);
        if (!active) return;

        setIntentions(loadedIntentions);
        setLogs(loadedLogs);

        if (
          requestedTab === "intentions" ||
          requestedTab === "history"
        ) {
          setActiveTab(requestedTab);
        }

        if (startToday) {
          const recSet = getRecommendedMysterySet(
            packs.rosary,
            new Date(),
            false,
          );
          setOptions({
            ...DEFAULT_CHAPLET_OPTIONS,
            mysterySet: recSet,
          });
          setStepIndex(0);
          setElapsedSeconds(0);
          setSessionId(createNewRosarySessionId());
          setSessionStartedAt(new Date().toISOString());
        } else if (latestSession) {
          const restoredChaplet: ChapletId =
            latestSession.chapletId === "divine-mercy" ||
            latestSession.chapletId === "seven-sorrows"
              ? latestSession.chapletId
              : "rosary";

          const restoredOptions: ChapletEngineOptions = {
            chapletId: restoredChaplet,
            mysterySet: latestSession.mysterySet,
            traditional15: latestSession.options?.traditional15 ?? false,
            scripturalMode:
              latestSession.options?.scripturalMode ??
              latestSession.mode === "scriptural",
            includeFatima: latestSession.options?.includeFatima ?? true,
            includeSubTuum: latestSession.options?.includeSubTuum ?? false,
            includeStMichael: latestSession.options?.includeStMichael ?? false,
            includeLoreto: latestSession.options?.includeLoreto ?? false,
          };

          setOptions(restoredOptions);
          setStepIndex(latestSession.beadIndex);
          setElapsedSeconds(latestSession.elapsedSeconds ?? 0);
          setSessionId(latestSession.id);
          setSessionStartedAt(latestSession.startedAt);
          if (latestSession.intentionId || latestSession.intentionText) {
            setAttachedIntention({
              id: latestSession.intentionId,
              text: latestSession.intentionText,
            });
          }
          if (latestSession.mode === "pocket") {
            setPocketOpen(true);
          }
        }
        if (openPocket) {
          setActiveTab("pray");
          setPocketOpen(true);
        }
      } catch {
        /* keep local defaults if IndexedDB is unavailable */
      } finally {
        if (active) {
          setDbHydrated(true);
        }
      }
    }

    void hydrate();
    return () => {
      active = false;
    };
  }, [packs.rosary]);

  // Live elapsed timer (1s tick while actively praying & tab visible)
  useEffect(() => {
    if (!dbHydrated || completedSummary || activeTab !== "pray") {
      return;
    }
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setElapsedSeconds((prev) => prev + 1);
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [dbHydrated, completedSummary, activeTab]);

  // Persist current session to Dexie on every meaningful step/option change
  const elapsedRef = useRef(elapsedSeconds);
  useEffect(() => {
    elapsedRef.current = elapsedSeconds;
  }, [elapsedSeconds]);

  const persistSessionNow = useCallback(
    (overrideElapsed?: number) => {
      if (!dbHydrated || completedSummary) return;
      const summary = formatStepSummary(plan, safeIndex);
      const payload: RosarySession = {
        id: sessionId,
        chapletId: options.chapletId,
        mysterySet: plan.mysterySet,
        mode: activeMode,
        beadIndex: safeIndex,
        totalSteps: plan.totalSteps,
        stepSummary: summary,
        elapsedSeconds: overrideElapsed ?? elapsedRef.current,
        options: {
          traditional15: options.traditional15,
          scripturalMode: options.scripturalMode,
          includeFatima: options.includeFatima,
          includeSubTuum: options.includeSubTuum,
          includeStMichael: options.includeStMichael,
          includeLoreto: options.includeLoreto,
        },
        startedAt: sessionStartedAt,
        updatedAt: new Date().toISOString(),
        intentionId: attachedIntention.id,
        intentionText: attachedIntention.text,
        completed: false,
      };
      void saveRosarySession(payload);
    },
    [
      dbHydrated,
      completedSummary,
      plan,
      safeIndex,
      sessionId,
      options,
      activeMode,
      sessionStartedAt,
      attachedIntention,
    ],
  );

  useEffect(() => {
    if (!dbHydrated || completedSummary) return;
    persistSessionNow();
  }, [dbHydrated, completedSummary, persistSessionNow]);

  // Also periodically checkpoint elapsedSeconds every 5s
  useEffect(() => {
    if (!dbHydrated || completedSummary) return;
    const id = window.setInterval(() => {
      persistSessionNow(elapsedRef.current);
    }, 5000);
    return () => window.clearInterval(id);
  }, [dbHydrated, completedSummary, persistSessionNow]);

  const handleCompleteChaplet = useCallback(async () => {
    playRosaryChime(audioChimeEnabled, "complete");
    triggerRosaryHaptic(hapticsEnabled, "complete");
    setPocketOpen(false);

    const finalDuration = elapsedRef.current;
    const label =
      plan.chapletId === "rosary"
        ? `Holy Rosary · ${plan.title.en}`
        : plan.title.en;

    await Promise.all([
      markRosarySessionCompleted(sessionId),
      logRosaryCompletion({
        chapletId: plan.chapletId,
        mysterySet: plan.mysterySet,
        mode: activeMode,
        durationSeconds: finalDuration,
        intentionText: attachedIntention.text,
      }),
    ]);

    setCompletedSummary({
      title: label,
      durationSeconds: finalDuration,
      intentionText: attachedIntention.text,
    });
    await refreshPersistedLists();
  }, [
    audioChimeEnabled,
    hapticsEnabled,
    plan,
    sessionId,
    activeMode,
    attachedIntention.text,
    refreshPersistedLists,
  ]);

  const handleAdvance = useCallback(() => {
    if (completedSummary) return;
    const { nextIndex, completed } = advanceStepIndex(
      safeIndex,
      plan.totalSteps,
    );
    if (completed) {
      void handleCompleteChaplet();
      return;
    }
    const nextStep = plan.steps[nextIndex];
    const kind = nextStep?.isTransitionStep ? "transition" : "bead";
    playRosaryChime(audioChimeEnabled, kind);
    triggerRosaryHaptic(hapticsEnabled, kind);
    setStepIndex(nextIndex);
    dispatchTtsSeek(nextIndex);
  }, [
    completedSummary,
    safeIndex,
    plan,
    audioChimeEnabled,
    hapticsEnabled,
    handleCompleteChaplet,
  ]);

  const handleRewind = useCallback(() => {
    if (completedSummary) return;
    const prev = rewindStepIndex(safeIndex);
    if (prev !== safeIndex) {
      playRosaryChime(audioChimeEnabled, "bead");
      triggerRosaryHaptic(hapticsEnabled, "bead");
      setStepIndex(prev);
      dispatchTtsSeek(prev);
    }
  }, [completedSummary, safeIndex, audioChimeEnabled, hapticsEnabled]);

  const swipeRef = useRef<HTMLDivElement | null>(null);
  useSwipeNavigation({
    ref: swipeRef,
    enabled: activeTab === "pray" && !completedSummary && !pocketOpen,
    onSwipeLeft: handleAdvance,
    onSwipeRight: handleRewind,
  });

  const handleJumpToStep = useCallback(
    (index: number) => {
      const clamped = clampStepIndex(index, plan.totalSteps);
      const target = plan.steps[clamped];
      const kind = target?.isTransitionStep ? "transition" : "bead";
      playRosaryChime(audioChimeEnabled, kind);
      triggerRosaryHaptic(hapticsEnabled, kind);
      setStepIndex(clamped);
      dispatchTtsSeek(clamped);
      setCompletedSummary(null);
    },
    [plan, audioChimeEnabled, hapticsEnabled],
  );

  const handleStartNewSession = useCallback(
    async (nextOptions?: Partial<ChapletEngineOptions>) => {
      await discardActiveRosarySessions();
      setOptions((prev) => {
        const merged = { ...prev, ...nextOptions };
        if (merged.traditional15 && merged.mysterySet === "luminous") {
          merged.mysterySet = getRecommendedMysterySet(
            packs.rosary,
            new Date(),
            true,
          );
        }
        return merged;
      });
      setStepIndex(0);
      dispatchTtsSeek(0);
      setElapsedSeconds(0);
      setCompletedSummary(null);
      setSessionId(createNewRosarySessionId());
      setSessionStartedAt(new Date().toISOString());
    },
    [packs.rosary],
  );

  // Keyboard shortcuts: Space / ArrowRight = next, ArrowLeft = prev, M = mute chime, P = pocket
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase(); if(document.body.dataset.overlay) return;
      if (
        tagName === "input" ||
        tagName === "textarea" ||
        tagName === "select" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (activeTab !== "pray" || completedSummary) return;

      if (event.key === "ArrowRight" || event.key === " ") {
        // Avoid hijacking Space when focused on a button/link/switch
        if (
          event.key === " " &&
          (tagName === "button" || tagName === "a")
        ) {
          return;
        }
        event.preventDefault();
        handleAdvance();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        handleRewind();
      } else if (event.key === "m" || event.key === "M") {
        event.preventDefault();
        toggleBooleanPreference("audioChimeEnabled");
      } else if (event.key === "p" || event.key === "P") {
        event.preventDefault();
        setPocketOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeTab,
    completedSummary,
    handleAdvance,
    handleRewind,
    toggleBooleanPreference,
  ]);

  const liturgicalStyle = {
    "--liturgical-active": `var(--liturgical-${plan.liturgicalColor})`,
  } as React.CSSProperties;

  const isLastStep = safeIndex >= plan.totalSteps - 1;

  return (
    <div
      ref={swipeRef}
      data-testid="rosary-workspace"
      style={liturgicalStyle}
      className="space-y-6"
    >
      {/* Pocket Eyes-Free Overlay */}
      {pocketOpen && !completedSummary ? (
        <PocketMode
          plan={plan}
          currentStep={currentStep}
          currentIndex={safeIndex}
          elapsedSeconds={elapsedSeconds}
          intentionText={attachedIntention.text}
          wakeLockActive={wakeLock.active}
          wakeLockSupported={wakeLock.supported}
          onAdvance={handleAdvance}
          onRewind={handleRewind}
          onExit={() => setPocketOpen(false)}
        />
      ) : null}

      {/* Header */}
      <header className="space-y-4 border-b border-hairline pb-5">
        <LiturgicalBadge
          color={plan.liturgicalColor}
          label={
            plan.chapletId === "rosary"
              ? plan.title.en
              : plan.chapletId === "divine-mercy"
                ? "Divine Mercy"
                : "Seven Sorrows"
          }
          detail={
            plan.chapletId === "rosary"
              ? options.traditional15
                ? "Traditional 15-Decade"
                : "4-Mystery Cycle"
              : `${plan.groupCount} Groups`
          }
        />

        <div className="space-y-1">
          <h1 className="font-serif text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            {renderBilingualInline(
              plan.title,
              languageMode,
              showLatinAccents,
            )}
          </h1>
          <p className="text-sm text-muted">
            {renderBilingualInline(
              plan.subtitle,
              languageMode,
              showLatinAccents,
            )}
          </p>
        </div>

        {/* Workspace Section Switcher: Pray / Intentions / History */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setActiveTab("pray")}
            className={cn(
              "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3.5 text-sm transition-colors",
              activeTab === "pray"
                ? "border-liturgical bg-card font-medium text-ink"
                : "border-hairline bg-page text-muted hover:text-ink",
            )}
          >
            <BookOpen className="h-4 w-4" strokeWidth={1.5} />
            <span>Pray</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("intentions")}
            className={cn(
              "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3.5 text-sm transition-colors",
              activeTab === "intentions"
                ? "border-liturgical bg-card font-medium text-ink"
                : "border-hairline bg-page text-muted hover:text-ink",
            )}
          >
            <HeartHandshake className="h-4 w-4" strokeWidth={1.5} />
            <span className="tabular-nums">
              Intentions ({intentions.filter((i) => i.status === "pending").length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={cn(
              "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border px-3.5 text-sm transition-colors",
              activeTab === "history"
                ? "border-liturgical bg-card font-medium text-ink"
                : "border-hairline bg-page text-muted hover:text-ink",
            )}
          >
            <History className="h-4 w-4" strokeWidth={1.5} />
            <span className="tabular-nums">
              History ({logs.length})
            </span>
          </button>
        </div>
      </header>

      {/* Tab Content */}
      {activeTab === "intentions" ? (
        <IntentionsPanel
          intentions={intentions}
          activeIntentionId={attachedIntention.id}
          onAttachIntention={(item) => {
            if (item) {
              setAttachedIntention({ id: item.id, text: item.title });
              setActiveTab("pray");
            } else {
              setAttachedIntention({});
            }
          }}
          onChanged={refreshPersistedLists}
        />
      ) : activeTab === "history" ? (
        <HistoryPanel logs={logs} onChanged={refreshPersistedLists} />
      ) : (
        <div className="space-y-6">
          {/* Chaplet & Mystery Selectors */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setFormatOpen(true)}
              className="inline-flex min-h-[44px] items-center rounded-full border border-hairline bg-page px-4 text-sm font-medium text-ink"
            >
              Format ▾
            </button>
            <button
              type="button"
              data-testid="pocket-mode-launch"
              onClick={() => setPocketOpen(true)}
              disabled={Boolean(completedSummary)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-hairline bg-page px-4 text-sm font-medium text-ink transition-colors hover:border-liturgical hover:bg-card disabled:opacity-45"
            >
              <Eye className="h-4 w-4 text-liturgical" strokeWidth={1.5} aria-hidden="true" />
              <span>Pocket Mode</span>
            </button>
          </div>
          <BottomSheet open={formatOpen} onClose={() => setFormatOpen(false)} title="Rosary format">
          <PaperCard padding="sm" className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <SegmentedToggle
                label="Chaplet selection"
                value={options.chapletId}
                options={CHAPLET_OPTIONS}
                onChange={(nextChaplet) => {
                  void handleStartNewSession({ chapletId: nextChaplet });
                }}
              />

              <div className="flex flex-wrap items-center gap-2">
                {options.chapletId === "rosary" ? (
                  <button
                    type="button"
                    aria-pressed={options.scripturalMode}
                    onClick={() =>
                      setOptions((prev) => ({
                        ...prev,
                        scripturalMode: !prev.scripturalMode,
                      }))
                    }
                    className={cn(
                      "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors",
                      options.scripturalMode
                        ? "border-liturgical bg-page text-ink"
                        : "border-hairline bg-page text-muted hover:text-ink",
                    )}
                  >
                    <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Scriptural Mode</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => { setFormatOpen(false); setPocketOpen(true); }}
                  disabled={Boolean(completedSummary)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border border-hairline bg-page px-3 text-xs font-medium text-ink transition-colors hover:bg-elevated disabled:opacity-45"
                >
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Pocket Mode</span>
                </button>

                <button
                  type="button"
                  aria-expanded={optionsOpen}
                  onClick={() => setOptionsOpen((prev) => !prev)}
                  className={cn(
                    "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors",
                    optionsOpen
                      ? "border-liturgical bg-page text-ink"
                      : "border-hairline bg-page text-muted hover:text-ink",
                  )}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Options</span>
                </button>
              </div>
            </div>

            {/* Rosary Mystery Set Selector */}
            {options.chapletId === "rosary" ? (
              <div className="flex flex-wrap items-center gap-2 border-t border-hairline/70 pt-3">
                {MYSTERY_SET_LIST.map((setItem) => {
                  const disabledByTrad15 =
                    options.traditional15 && setItem.id === "luminous";
                  const active = options.mysterySet === setItem.id;
                  const isToday =
                    getRecommendedMysterySet(
                      packs.rosary,
                      new Date(),
                      options.traditional15,
                    ) === setItem.id;

                  return (
                    <button
                      key={setItem.id}
                      type="button"
                      disabled={disabledByTrad15}
                      onClick={() =>
                        void handleStartNewSession({ mysterySet: setItem.id })
                      }
                      className={cn(
                        "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                        active
                          ? "border-liturgical bg-page text-ink"
                          : "border-hairline bg-page/60 text-muted hover:text-ink",
                      )}
                    >
                      <span>{setItem.shortLabel}</span>
                      {isToday ? (
                        <span className="text-[10px] uppercase tracking-wider text-rubric">
                          Today
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {/* Collapsible Prayer & Feedback Options */}
            {optionsOpen ? (
              <div className="space-y-4 border-t border-hairline pt-3">
                {options.chapletId === "rosary" ? (
                  <div className="space-y-2">
                    <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                      Rosary Traditions &amp; Optional Prayers
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      <OptionSwitch
                        label="Traditional 15-Decade Schedule"
                        description="Mon/Thu Joyful · Tue/Fri Sorrowful · Wed/Sat/Sun Glorious"
                        checked={options.traditional15}
                        onToggle={() => {
                          const nextTrad = !options.traditional15;
                          const recommended = getRecommendedMysterySet(
                            packs.rosary,
                            new Date(),
                            nextTrad,
                          );
                          setOptions((prev) => ({
                            ...prev,
                            traditional15: nextTrad,
                            mysterySet:
                              nextTrad && prev.mysterySet === "luminous"
                                ? recommended
                                : prev.mysterySet,
                          }));
                        }}
                      />
                      <OptionSwitch
                        label="Fatima Prayer"
                        description="After each decade's Gloria Patri"
                        checked={options.includeFatima}
                        onToggle={() =>
                          setOptions((prev) => ({
                            ...prev,
                            includeFatima: !prev.includeFatima,
                          }))
                        }
                      />
                      <OptionSwitch
                        label="Sub Tuum Praesidium"
                        description="Ancient Marian closing antiphon"
                        checked={options.includeSubTuum}
                        onToggle={() =>
                          setOptions((prev) => ({
                            ...prev,
                            includeSubTuum: !prev.includeSubTuum,
                          }))
                        }
                      />
                      <OptionSwitch
                        label="Prayer to St. Michael"
                        description="Optional closing prayer"
                        checked={options.includeStMichael}
                        onToggle={() =>
                          setOptions((prev) => ({
                            ...prev,
                            includeStMichael: !prev.includeStMichael,
                          }))
                        }
                      />
                      <OptionSwitch
                        label="Litany of Loreto"
                        description="Include full bilingual litany at close"
                        checked={options.includeLoreto}
                        onToggle={() =>
                          setOptions((prev) => ({
                            ...prev,
                            includeLoreto: !prev.includeLoreto,
                          }))
                        }
                      />
                    </div>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
                    Typography, Audio &amp; Device Feedback
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    <OptionSwitch
                      label="Latin Stress Accents"
                      description="Show acute/ligature marks (Glória)"
                      checked={showLatinAccents}
                      onToggle={() => toggleBooleanPreference("showLatinAccents")}
                    />
                    <OptionSwitch
                      label="Liturgical Rubrics"
                      description="Show V/. R/. and crimson cues"
                      checked={showRubrics}
                      onToggle={() => toggleBooleanPreference("showRubrics")}
                    />
                    <OptionSwitch
                      label="Chant Markers (* / †)"
                      description="Breath & flex pause indicators"
                      checked={showChantMarkers}
                      onToggle={() => toggleBooleanPreference("showChantMarkers")}
                    />
                    <OptionSwitch
                      label="Bell Chime (M)"
                      description="Web Audio synthesized soft bell"
                      checked={audioChimeEnabled}
                      onToggle={() =>
                        toggleBooleanPreference("audioChimeEnabled")
                      }
                    />
                    <OptionSwitch
                      label="Tactile Haptics"
                      description="Subtle Vibration API pulse on beads"
                      checked={hapticsEnabled}
                      onToggle={() => toggleBooleanPreference("hapticsEnabled")}
                    />
                    <OptionSwitch
                      label="Keep Screen Awake"
                      description={
                        wakeLock.supported
                          ? wakeLock.active
                            ? "Wake Lock active while praying"
                            : "Screen Wake Lock enabled"
                          : "Unsupported in this browser"
                      }
                      checked={keepScreenAwake}
                      onToggle={() =>
                        toggleBooleanPreference("keepScreenAwake")
                      }
                    />
                  </div>
                </div>
              </div>
            ) : null}
          </PaperCard></BottomSheet>

          {/* Completion Summary Card */}
          {completedSummary ? (
            <PaperCard liturgicalRibbon padding="lg" className="oremus-sheet space-y-5">
              <div className="space-y-2">
                <p
                  lang="la"
                  className="text-xs font-medium uppercase tracking-[0.16em] text-rubric"
                >
                  Deo Grátias
                </p>
                <h2 className="font-serif text-3xl font-normal text-ink">
                  Chaplet Completed
                </h2>
                <p className="text-sm text-muted">
                  {completedSummary.title} ·{" "}
                  <span className="tabular-nums">
                    {formatDuration(completedSummary.durationSeconds)}
                  </span>
                </p>
                {completedSummary.intentionText ? (
                  <p className="text-sm italic text-ink/80">
                    Offered for: {completedSummary.intentionText}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void handleStartNewSession()}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-liturgical bg-page px-4 py-2 text-sm font-medium text-ink hover:bg-elevated"
                >
                  <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
                  <span>Pray Another Chaplet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("history")}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-hairline bg-page px-4 py-2 text-sm font-medium text-ink hover:bg-elevated"
                >
                  <History className="h-4 w-4" strokeWidth={1.5} />
                  <span>View History &amp; Streaks</span>
                </button>
              </div>
            </PaperCard>
          ) : (
            /* Main Prayer + Bead Ring Grid */
            <div className="grid gap-6 lg:grid-cols-[310px_minmax(0,1fr)] lg:items-start">
              {/* Left Column (Desktop) / Top (Mobile): Bead Ring & Counters */}
              <PaperCard padding="md" className="space-y-4">
                <div className="flex items-center justify-between border-b border-hairline pb-3 text-xs text-muted">
                  <span className="tabular-nums font-medium text-ink">
                    Step {safeIndex + 1} / {plan.totalSteps}
                  </span>
                  <span className="tabular-nums">
                    {formatTimerClock(elapsedSeconds)}
                  </span>
                </div>

                <BeadRingSVG
                  plan={plan}
                  currentIndex={safeIndex}
                  onSelectStep={handleJumpToStep}
                />
                <div
                  role="group"
                  aria-label={
                    plan.chapletId === "seven-sorrows"
                      ? "Rosary sorrows"
                      : "Rosary decades"
                  }
                  data-testid="rosary-jump-row"
                  className="flex w-full flex-nowrap items-center justify-center gap-1 rounded-full"
                >
                  <HapticTrigger
                    kind="transition"
                    ariaLabel="Jump to opening prayers"
                    ariaPressed={currentStep.section === "opening"}
                    onAction={() => handleJumpToStep(0)}
                    className={cn(
                      "relative h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border px-2 text-[11px] font-medium text-ink transition-colors",
                      currentStep.section === "opening"
                        ? "border-gilt bg-card shadow-[inset_0_0_0_1px_var(--gilt)]"
                        : "border-hairline bg-page hover:bg-card",
                    )}
                  >
                    {currentStep.section === "opening" ? (
                      <motion.span
                        layoutId="decade-pill"
                        transition={SPRING_PILL}
                        className="absolute inset-0 rounded-full border border-gilt bg-card"
                      />
                    ) : null}
                    <span className="relative">Open</span>
                  </HapticTrigger>
                  {[1, 2, 3, 4, 5].map((d) => {
                    const active = currentStep.groupContext?.number === d;
                    return (
                      <HapticTrigger
                        key={d}
                        kind="transition"
                        ariaLabel={`Jump to ${
                          plan.chapletId === "seven-sorrows"
                            ? "Sorrow"
                            : "Decade"
                        } ${d}`}
                        ariaPressed={active}
                        onAction={() =>
                          handleJumpToStep(getGroupStartIndex(plan.steps, d))
                        }
                        className={cn(
                          "relative h-10 w-9 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums transition-colors",
                          active
                            ? "border-gilt bg-card font-medium text-ink shadow-[inset_0_0_0_1px_var(--gilt)]"
                            : "border-hairline bg-page text-muted hover:bg-card hover:text-ink",
                        )}
                      >
                        {active ? (
                          <motion.span
                            layoutId="decade-pill"
                            transition={SPRING_PILL}
                            className="absolute inset-0 rounded-full border border-gilt bg-card"
                          />
                        ) : null}
                        <span className="relative">{d}</span>
                      </HapticTrigger>
                    );
                  })}
                  <HapticTrigger
                    kind="transition"
                    ariaLabel="Jump to closing prayers"
                    ariaPressed={currentStep.section === "closing"}
                    disabled={!plan.steps.some((s) => s.section === "closing")}
                    onAction={() => {
                      const firstClosing = plan.steps.find(
                        (s) => s.section === "closing",
                      );
                      if (firstClosing) handleJumpToStep(firstClosing.index);
                    }}
                    className={cn(
                      "relative h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border px-2 text-[11px] font-medium text-ink transition-colors",
                      currentStep.section === "closing"
                        ? "border-gilt bg-card shadow-[inset_0_0_0_1px_var(--gilt)]"
                        : "border-hairline bg-page hover:bg-card",
                    )}
                  >
                    {currentStep.section === "closing" ? (
                      <motion.span
                        layoutId="decade-pill"
                        transition={SPRING_PILL}
                        className="absolute inset-0 rounded-full border border-gilt bg-card"
                      />
                    ) : null}
                    <span className="relative">Close</span>
                  </HapticTrigger>
                </div>

                {/* Attached Intention Quick Bar */}
                <div className="border-t border-hairline pt-3">
                  {attachedIntention.text ? (
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-medium uppercase tracking-[0.12em] text-muted">
                          Intention
                        </p>
                        <p className="mt-0.5 break-words font-serif text-sm text-ink">
                          {attachedIntention.text}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAttachedIntention({})}
                        className="min-h-[36px] shrink-0 cursor-pointer px-2 text-[11px] text-muted underline-offset-4 hover:text-ink hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveTab("intentions")}
                      className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-hairline bg-page px-3 text-xs text-muted hover:text-ink"
                    >
                      <HeartHandshake className="h-3.5 w-3.5" strokeWidth={1.5} />
                      <span>Attach a Prayer Intention</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-hairline/70 pt-2">
                  <button
                    type="button"
                    onClick={() => toggleBooleanPreference("audioChimeEnabled")}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs text-muted hover:text-ink"
                  >
                    {audioChimeEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} />
                    )}
                    <span>{audioChimeEnabled ? "Chime On" : "Chime Muted"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleStartNewSession()}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs text-muted hover:text-ink"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Restart</span>
                  </button>
                </div>
              </PaperCard>

              {/* Right Column: Active Prayer & Mystery Meditation */}
              <div className="min-w-0 space-y-4">
                {/* Mystery / Group Meditation Card when inside a Decade or Sorrow */}
                {currentStep.groupContext ? (
                  <PaperCard liturgicalRibbon padding="md" className="space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs font-medium uppercase tracking-[0.14em] text-rubric">
                        {plan.chapletId === "seven-sorrows"
                          ? `Sorrow ${currentStep.groupContext.number} of ${currentStep.groupContext.totalGroups}`
                          : `Decade ${currentStep.groupContext.number} of ${currentStep.groupContext.totalGroups}`}
                      </p>
                      {currentStep.beadInGroup != null &&
                      currentStep.groupBeadTotal != null ? (
                        <span className="tabular-nums text-xs font-medium text-muted">
                          Bead {currentStep.beadInGroup} /{" "}
                          {currentStep.groupBeadTotal}
                        </span>
                      ) : null}
                    </div>

                    <h2 className="font-serif text-2xl font-normal text-ink">
                      {renderBilingualInline(
                        currentStep.groupContext.title,
                        languageMode,
                        showLatinAccents,
                      )}
                    </h2>

                    {currentStep.groupContext.fruit ? (
                      <p className="text-xs font-medium text-muted">
                        <RubricText>Fruit: </RubricText>
                        {renderBilingualInline(
                          currentStep.groupContext.fruit,
                          languageMode,
                          showLatinAccents,
                        )}
                      </p>
                    ) : null}

                    {/* Show full meditation on announcement step (and expandable or concise on beads) */}
                    {currentStep.groupContext.meditation &&
                    currentStep.beadKind === "announcement" ? (
                      <div className="border-t border-hairline/70 pt-3">
                        {languageMode === "parallel" ? (
                          <div className="grid gap-3 md:grid-cols-2 md:gap-6">
                            <p lang="en" className="prayer-prose text-ink/90">
                              {currentStep.groupContext.meditation.en}
                            </p>
                            <p lang="la" className="prayer-prose text-ink/85">
                              {pickLatinText(
                                currentStep.groupContext.meditation,
                                showLatinAccents,
                              )}
                            </p>
                          </div>
                        ) : (
                          <p
                            lang={languageMode === "la" ? "la" : "en"}
                            className="prayer-prose text-ink/90"
                          >
                            {languageMode === "la"
                              ? pickLatinText(
                                  currentStep.groupContext.meditation,
                                  showLatinAccents,
                                )
                              : currentStep.groupContext.meditation.en}
                          </p>
                        )}
                      </div>
                    ) : null}

                    {/* Scriptural Mode Block */}
                    {options.scripturalMode && plan.chapletId === "rosary" ? (
                      <div className="space-y-2 rounded-md border border-hairline bg-page p-3.5">
                        {currentStep.beadScripture ? (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-rubric">
                                Bead {currentStep.beadScripture.bead} Scripture
                              </span>
                              <span className="tabular-nums text-xs font-medium text-ink">
                                {currentStep.beadScripture.citation}
                              </span>
                            </div>
                            {currentStep.beadScripture.text ? (
                              languageMode === "parallel" ? (
                                <div className="grid gap-2 md:grid-cols-2 md:gap-4">
                                  <p lang="en" className="font-serif text-base leading-relaxed text-ink">
                                    {currentStep.beadScripture.text.en}
                                  </p>
                                  <p lang="la" className="font-serif text-base leading-relaxed text-ink/90">
                                    {pickLatinText(
                                      currentStep.beadScripture.text,
                                      showLatinAccents,
                                    )}
                                  </p>
                                </div>
                              ) : (
                                <p
                                  lang={languageMode === "la" ? "la" : "en"}
                                  className="font-serif text-base leading-relaxed text-ink"
                                >
                                  {languageMode === "la"
                                    ? pickLatinText(
                                        currentStep.beadScripture.text,
                                        showLatinAccents,
                                      )
                                    : currentStep.beadScripture.text.en}
                                </p>
                              )
                            ) : (
                              <p className="text-xs text-muted">
                                Meditate on{" "}
                                <span className="font-medium text-ink">
                                  {currentStep.beadScripture.citation}
                                </span>{" "}
                                ({currentStep.groupContext.decadeScripture?.citation ?? "Gospel reading"}).
                              </p>
                            )}
                          </>
                        ) : currentStep.groupContext.decadeScripture ? (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-rubric">
                                Decade Scripture
                              </span>
                              <span className="tabular-nums text-xs font-medium text-ink">
                                {currentStep.groupContext.decadeScripture.citation}
                              </span>
                            </div>
                            {languageMode === "parallel" ? (
                              <div className="grid gap-2 md:grid-cols-2 md:gap-4">
                                <p lang="en" className="font-serif text-base leading-relaxed text-ink">
                                  {currentStep.groupContext.decadeScripture.text.en}
                                </p>
                                <p lang="la" className="font-serif text-base leading-relaxed text-ink/90">
                                  {pickLatinText(
                                    currentStep.groupContext.decadeScripture.text,
                                    showLatinAccents,
                                  )}
                                </p>
                              </div>
                            ) : (
                              <p
                                lang={languageMode === "la" ? "la" : "en"}
                                className="font-serif text-base leading-relaxed text-ink"
                              >
                                {languageMode === "la"
                                  ? pickLatinText(
                                      currentStep.groupContext.decadeScripture.text,
                                      showLatinAccents,
                                    )
                                  : currentStep.groupContext.decadeScripture.text.en}
                              </p>
                            )}
                          </>
                        ) : null}
                        {(currentStep.beadScripture?.bibleRef ??
                          currentStep.groupContext.decadeScripture
                            ?.bibleRef) ? (
                          <Link
                            href={bibleRefHref(
                              currentStep.beadScripture?.bibleRef ??
                                currentStep.groupContext.decadeScripture!
                                  .bibleRef,
                            )}
                            className="inline-flex min-h-[44px] items-center text-sm font-medium text-ink underline decoration-hairline underline-offset-4 hover:decoration-liturgical"
                          >
                            Open in Bible reader →
                          </Link>
                        ) : null}
                      </div>
                    ) : null}

                    {currentStep.groupContext.citation &&
                    currentStep.beadKind === "announcement" ? (
                      <p className="text-xs text-muted">
                        Scripture reference: {currentStep.groupContext.citation}
                      </p>
                    ) : null}
                  </PaperCard>
                ) : null}

                {/* Current Prayer Card */}
                <PaperCard padding="lg" className="space-y-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
                        {currentStep.section === "opening"
                          ? "Opening"
                          : currentStep.section === "closing"
                            ? "Closing"
                            : currentStep.beadKind === "announcement"
                              ? "Contemplation"
                              : "Current Prayer"}
                      </p>
                      <h2 className="mt-1 font-serif text-2xl font-normal text-ink">
                        {renderBilingualInline(
                          currentStep.roleTitle,
                          languageMode,
                          showLatinAccents,
                        )}
                      </h2>
                    </div>

                    {currentStep.beadInGroup != null &&
                    currentStep.groupBeadTotal != null ? (
                      <span className="tabular-nums rounded-full border border-hairline bg-page px-2.5 py-0.5 text-xs font-medium text-ink">
                        {currentStep.beadInGroup} / {currentStep.groupBeadTotal}
                      </span>
                    ) : null}
                  </div>

                  {currentStep.entry ? (
                    <BilingualPrayerView entry={currentStep.entry} />
                  ) : (
                    <p className="prayer-prose text-muted">
                      Pause briefly to contemplate this{" "}
                      {plan.chapletId === "seven-sorrows"
                        ? "Sorrow of Our Lady"
                        : "Mystery"}
                      , then advance to begin the decade&rsquo;s{" "}
                      {plan.chapletId === "divine-mercy"
                        ? "Eternal Father"
                        : "Our Father"}
                      .
                    </p>
                  )}

                  {currentStep.entry?.kind === "litany" ? null : (
                  <RosaryAudioControls
                    plan={plan}
                    currentIndex={safeIndex}
                    onStepChange={(step) => setStepIndex(step)}
                    onPrevious={handleRewind}
                    onNext={handleAdvance}
                  />
                  )}
                  {/* Primary Step Controls (44px+ touch targets) */}
                  <div className="flex items-center justify-between gap-3 border-t border-hairline pt-4">
                    <HapticTrigger
                      onAction={handleRewind}
                      disabled={safeIndex === 0}
                      className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-md border border-hairline bg-page px-4 text-sm font-medium text-ink transition-colors hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                      <span>Previous</span>
                    </HapticTrigger>

                    <HapticTrigger
                      onAction={handleAdvance}
                      className="inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-liturgical bg-page px-5 text-sm font-medium text-ink transition-colors hover:bg-elevated sm:flex-initial sm:min-w-[180px]"
                    >
                      <span>
                        {isLastStep
                          ? "Complete Chaplet"
                          : currentStep.beadKind === "announcement"
                            ? "Begin Decade"
                            : "Next Bead"}
                      </span>
                      <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                    </HapticTrigger>
                  </div>

                  <p className="hidden text-[11px] text-muted sm:block">
                    Keyboard: <kbd className="rounded border border-hairline bg-page px-1 py-0.5 font-mono text-[10px]">Space</kbd> or{" "}
                    <kbd className="rounded border border-hairline bg-page px-1 py-0.5 font-mono text-[10px]">→</kbd> advance ·{" "}
                    <kbd className="rounded border border-hairline bg-page px-1 py-0.5 font-mono text-[10px]">←</kbd> previous ·{" "}
                    <kbd className="rounded border border-hairline bg-page px-1 py-0.5 font-mono text-[10px]">M</kbd> mute chime ·{" "}
                    <kbd className="rounded border border-hairline bg-page px-1 py-0.5 font-mono text-[10px]">P</kbd> pocket mode
                  </p>
                </PaperCard>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
