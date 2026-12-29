"use client";

import { create } from "zustand";
import type { TtsLanguage, TtsRate } from "./controller";

export interface DockSession {
  id: string;
  title: string;
  subtitle?: string;
  toggleTestId?: string;
  toggleLabel: string;
  isPlaying: boolean;
  isPreparing: boolean;
  installed: boolean;
  statusText: string | null;
  error: string | null;
  language: TtsLanguage;
  rate: TtsRate;
  stepIndex?: number;
  stepCount?: number | null;
  progress?: number | null;
  dismissible?: boolean;
  onToggle: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
  prevNextDisabled?: boolean;
  onLanguageChange: (language: TtsLanguage) => void;
  onRateChange: (rate: TtsRate) => void;
  onDismiss?: () => void;
  offlineAudioHref?: string;
}

interface DockStore {
  session: DockSession | null;
  expanded: boolean;
  registerSession: (session: DockSession) => void;
  patchSession: (id: string, patch: Partial<DockSession>) => void;
  clearSession: (id?: string) => void;
  dismissSession: (id: string) => void;
  reviveSession: (id: string) => void;
  setExpanded: (expanded: boolean) => void;
  toggleExpanded: () => void;
}

/**
 * Session ids dismissed while their source surface is still mounted stay
 * hidden until playback starts again (or the reader taps a line to listen).
 */
const dismissedIds = new Set<string>();

/**
 * Site-wide audio dock state. A ListenBar registers its live session here;
 * the dock lives in AppShell so playback controls stay reachable across
 * routes and can collapse into a quiet mini-player while reading.
 */
export const useAudioDockStore = create<DockStore>((set, get) => ({
  session: null,
  expanded: false,
  registerSession: (session) => {
    if (dismissedIds.has(session.id)) {
      if (session.isPlaying || session.isPreparing) {
        dismissedIds.delete(session.id);
      } else {
        return;
      }
    }
    const previous = get().session;
    if (previous && previous.id !== session.id) {
      // A new reading surface takes over: stop the previous source cleanly.
      previous.onDismiss?.();
    }
    set({ session });
  },
  patchSession: (id, patch) => {
    const current = get().session;
    if (!current || current.id !== id) return;
    set({ session: { ...current, ...patch } });
  },
  clearSession: (id) => {
    const current = get().session;
    if (!current) return;
    if (id && current.id !== id) return;
    set({ session: null, expanded: false });
  },
  dismissSession: (id) => {
    dismissedIds.add(id);
    const current = get().session;
    if (!current || current.id !== id) return;
    current.onDismiss?.();
    set({ session: null, expanded: false });
  },
  reviveSession: (id) => {
    dismissedIds.delete(id);
  },
  setExpanded: (expanded) => set({ expanded }),
  toggleExpanded: () => set((state) => ({ expanded: !state.expanded })),
}));
