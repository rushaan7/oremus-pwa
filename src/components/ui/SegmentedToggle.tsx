"use client";

import { cn } from "@/lib/utils/cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

interface SegmentedToggleProps<T extends string> {
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  className?: string;
  compact?: boolean;
}

/**
 * Accessible hairline-bordered segmented control with 44px+ minimum touch targets.
 */
export function SegmentedToggle<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
  compact = false,
}: SegmentedToggleProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "flex w-full min-w-0 items-stretch rounded-md border border-hairline bg-page p-1 sm:w-auto",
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
              "flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-[5px] px-3 text-center text-sm transition-colors sm:flex-initial",
              compact ? "min-h-[40px] py-1.5" : "min-h-[44px] py-2",
              isActive
                ? "border border-hairline bg-card font-medium text-ink"
                : "border border-transparent text-muted hover:text-ink",
            )}
          >
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
