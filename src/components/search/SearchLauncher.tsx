"use client";

import { Search } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface SearchLauncherProps {
  label?: string;
  hint?: string;
  className?: string;
  testId?: string;
}

/**
 * Opens the global search palette from any editorial surface.
 * The palette itself owns focus, history and keyboard shortcuts.
 */
export function SearchLauncher({
  label = "Search library",
  hint,
  className,
  testId,
}: SearchLauncherProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-haspopup="dialog"
      onPointerDown={() => window.dispatchEvent(new Event("oremus:warm-search"))}
      onClick={() => window.dispatchEvent(new Event("oremus:search"))}
      className={cn(
        "quick-action group flex min-h-[68px] w-full items-center gap-3 rounded-2xl border border-hairline bg-card/85 px-3.5 py-2.5 text-left text-ink shadow-[inset_0_1px_0_var(--codex-edge)]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="quick-action__icon inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-page/70 text-rubric shadow-[inset_0_1px_0_var(--codex-edge)]"
      >
        <Search className="h-[17px] w-[17px]" strokeWidth={1.65} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium leading-tight text-ink">
          {label}
        </span>
        {hint ? (
          <span className="mt-0.5 block text-[11px] leading-snug text-muted">
            {hint}
          </span>
        ) : null}
      </span>
    </button>
  );
}
