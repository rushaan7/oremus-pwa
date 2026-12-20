"use client";

import { APP_CONFIG } from "@/config/app";
import { useSettingsStore } from "@/lib/store/settings";
import { cn } from "@/lib/utils/cn";

interface OremusWordmarkProps {
  showWhisper?: boolean;
  showSeal?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function OremusWordmark({
  showWhisper = true,
  showSeal = true,
  size = "md",
  className,
}: OremusWordmarkProps) {
  const showLatinAccents = useSettingsStore((s) => s.showLatinAccents);
  const whisper = showLatinAccents
    ? APP_CONFIG.whisper.accented
    : APP_CONFIG.whisper.plain;

  const sealSize = size === "lg" ? 32 : size === "sm" ? 20 : 24;

  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      {showSeal && (
        <svg
          width={sealSize}
          height={sealSize}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className="shrink-0 text-ink"
        >
          <circle
            cx="32"
            cy="32"
            r="22"
            stroke="currentColor"
            strokeWidth="2.5"
          />
          <line
            x1="32"
            y1="17"
            x2="32"
            y2="47"
            stroke="currentColor"
            strokeWidth="2.25"
          />
          <line
            x1="22"
            y1="27"
            x2="42"
            y2="27"
            stroke="currentColor"
            strokeWidth="2.25"
          />
          <circle cx="32" cy="27" r="2.2" fill="var(--rubric)" />
        </svg>
      )}
      <div className="flex flex-col">
        <span
          className={cn(
            "font-sans font-semibold uppercase tracking-[0.18em] text-ink",
            size === "lg" && "text-base",
            size === "md" && "text-sm",
            size === "sm" && "text-xs",
          )}
        >
          {APP_CONFIG.wordmark}
        </span>
        {showWhisper && (
          <span
            lang="la"
            className="font-serif text-xs italic leading-tight text-muted"
          >
            {whisper}
          </span>
        )}
      </div>
    </div>
  );
}
