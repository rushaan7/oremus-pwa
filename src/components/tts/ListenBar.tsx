"use client";

import { useEffect, useId, useRef } from "react";
import type { TtsLanguage, TtsRate } from "@/lib/tts/controller";
import { useAudioDockStore } from "@/lib/tts/dock";

export interface ListenBarSession {
  /** Main toggle label, e.g. Play / Pause / Resume / Download … to play. */
  toggleLabel: string;
  isPlaying: boolean;
  isPreparing: boolean;
  installed: boolean;
  statusText: string | null;
  error: string | null;
  language: TtsLanguage;
  rate: TtsRate;
  onToggle: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  prevNextDisabled?: boolean;
  onLanguageChange: (language: TtsLanguage) => void;
  onRateChange: (rate: TtsRate) => void;
  /** Optional rich session metadata for the site-wide dock. */
  title?: string;
  subtitle?: string;
  stepIndex?: number;
  stepCount?: number | null;
  progress?: number | null;
  onDismiss?: () => void;
  sessionId?: string;
}

export default function ListenBar({
  session,
  toggleTestId = "listen-bar-button",
  offlineAudioHref = "/settings/audio",
  persistent = false,
}: {
  session: ListenBarSession;
  toggleTestId?: string;
  offlineAudioHref?: string;
  /** Keep the dock session alive when the source component unmounts. */
  persistent?: boolean;
}) {
  const generatedId = useId();
  const sessionId = session.sessionId ?? generatedId;
  const registerSession = useAudioDockStore((s) => s.registerSession);
  const clearSession = useAudioDockStore((s) => s.clearSession);
  const persistentRef = useRef(persistent);
  const sessionIdRef = useRef(sessionId);
  const dismissRef = useRef(session.onDismiss);

  useEffect(() => {
    persistentRef.current = persistent;
    sessionIdRef.current = sessionId;
    dismissRef.current = session.onDismiss;
  }, [persistent, sessionId, session.onDismiss]);

  useEffect(() => {
    registerSession({
      id: sessionId,
      title: session.title ?? session.toggleLabel,
      subtitle: session.subtitle,
      toggleTestId,
      toggleLabel: session.toggleLabel,
      isPlaying: session.isPlaying,
      isPreparing: session.isPreparing,
      installed: session.installed,
      statusText: session.statusText,
      error: session.error,
      language: session.language,
      rate: session.rate,
      stepIndex: session.stepIndex,
      stepCount: session.stepCount,
      progress: session.progress,
      onToggle: session.onToggle,
      onPrevious: session.onPrevious,
      onNext: session.onNext,
      prevNextDisabled: session.prevNextDisabled,
      onLanguageChange: session.onLanguageChange,
      onRateChange: session.onRateChange,
      onDismiss: session.onDismiss,
      offlineAudioHref,
    });
  });

  useEffect(() => {
    return () => {
      if (!persistentRef.current) {
        dismissRef.current?.();
        clearSession(sessionIdRef.current);
      }
    };
  }, [clearSession]);

  // The visible player lives in AppShell's AudioDock.
  return null;
}
