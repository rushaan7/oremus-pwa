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
            r="27.5"
            stroke="currentColor"
            strokeWidth="0.8"
            strokeDasharray="1.2 4.4"
            opacity="0.42"
          />
          <circle
            cx="32"
            cy="32"
            r="21"
            stroke="currentColor"
            strokeWidth="2.1"
          />
          <circle
            cx="32"
            cy="32"
            r="16.5"
            stroke="var(--gilt)"
            strokeWidth="0.7"
            opacity="0.55"
          />
          <path
            d="M32 15.5V48.5M21.5 26.5H42.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="32" cy="26.5" r="2.1" fill="var(--rubric)" />
          <circle cx="32" cy="9.5" r="1.15" fill="var(--gilt)" />
          <circle cx="54.5" cy="32" r="1" fill="var(--gilt)" opacity="0.72" />
          <circle cx="32" cy="54.5" r="1" fill="var(--gilt)" opacity="0.72" />
          <circle cx="9.5" cy="32" r="1" fill="var(--gilt)" opacity="0.72" />
        </svg>
      )}
      <div className="flex flex-col">
        <span
          className={cn(
            "font-sans font-semibold uppercase leading-none tracking-[0.2em] text-ink",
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
