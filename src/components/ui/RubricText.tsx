"use client";

import type { ReactNode } from "react";
import { useSettingsStore } from "@/lib/store/settings";
import { cn } from "@/lib/utils/cn";

interface RubricTextProps {
  children: ReactNode;
  variant?: "instruction" | "marker";
  className?: string;
}

/**
 * Displays liturgical instructions (`Ant.`, `V/.`, `R/.`, posture cues) in
 * muted Rubric Crimson (`#8E2424` light / `#CF6A60` dark) and hides cleanly
 * when the user turns off rubrics in Settings.
 */
export function RubricText({
  children,
  variant = "instruction",
  className,
}: RubricTextProps) {
  const showRubrics = useSettingsStore((s) => s.showRubrics);

  if (!showRubrics) {
    return null;
  }

  return (
    <span
      className={cn(
        "text-rubric",
        variant === "instruction" && "font-serif text-[0.92em] italic",
        variant === "marker" &&
          "mr-1.5 inline-block font-serif text-[0.88em] font-semibold tracking-wide",
        className,
      )}
    >
      {children}
    </span>
  );
}
