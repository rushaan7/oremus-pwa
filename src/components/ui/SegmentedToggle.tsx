"use client";
import { SPRING_PILL } from "@/lib/motion/presets";
import { motion } from "motion/react";
import { cn } from "@/lib/utils/cn";
export interface SegmentedOption<T extends string> { value: T; label: string; hint?: string }
interface Props<T extends string> { label: string; value: T; options: readonly SegmentedOption<T>[]; onChange: (v: T) => void; className?: string; compact?: boolean }
export function SegmentedToggle<T extends string>({ label, value, options, onChange, className, compact = false }: Props<T>) {
  const pillId = `seg-${label.replace(/\W+/g, "-")}`;
  return (
    <div role="radiogroup" aria-label={label} className={cn("relative flex w-full min-w-0 items-stretch rounded-md border border-hairline bg-page p-1 sm:w-auto", className)}>

      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button key={option.value} type="button" role="radio" aria-checked={isActive}
            onClick={() => onChange(option.value)}
            className={cn("relative z-10 flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-[5px] px-3 text-center text-sm transition-colors sm:flex-initial",
              compact ? "min-h-[40px] py-1.5" : "min-h-[44px] py-2",
              isActive ? "font-medium text-ink" : "text-muted hover:text-ink")}>
            {isActive ? <motion.span layoutId={pillId} transition={SPRING_PILL} className="absolute inset-0 rounded-[5px] border border-hairline bg-card" /> : null}<span className="relative truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
