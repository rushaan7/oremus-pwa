"use client";
import { useId } from "react";
import { motion } from "motion/react";
import { SPRING_PILL } from "@/lib/motion/presets";
import { cn } from "@/lib/utils/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

interface Props<T extends string> {
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (v: T) => void;
  className?: string;
  compact?: boolean;
}

/**
 * Calm segmented control. The sliding pill is scoped to this instance
 * (useId) and starts in place — it never projects across route changes
 * or drops in from an earlier layout.
 */
export function SegmentedToggle<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  compact = false,
}: Props<T>) {
  const instanceId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pillId = `seg-${label.replace(/\W+/g, "-")}-${instanceId}`;
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "oremus-settle-in relative flex w-full min-w-0 items-stretch rounded-full border border-hairline bg-page/70 p-1 shadow-[inset_0_1px_2px_rgba(60,40,20,0.06)] sm:w-auto",
        className,
      )}
    >
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative z-10 flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-full px-3.5 text-center text-[13px] tracking-[0.01em] transition-colors sm:flex-initial",
              compact ? "min-h-[38px] py-1.5" : "min-h-[42px] py-2",
              isActive ? "font-medium text-ink" : "text-muted hover:text-ink",
            )}
          >
            {isActive ? (
              <motion.span
                layoutId={pillId}
                initial={false}
                transition={SPRING_PILL}
                aria-hidden="true"
                className="absolute inset-0 rounded-full border border-hairline bg-gradient-to-b from-card to-page/90 shadow-[0_3px_10px_-5px_rgba(50,35,15,0.4),inset_0_1px_0_var(--codex-edge)]"
              />
            ) : null}
            <span className="relative truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
