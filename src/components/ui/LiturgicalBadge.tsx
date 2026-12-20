import { APP_CONFIG } from "@/config/app";
import type { LiturgicalColor } from "@/types";
import { cn } from "@/lib/utils/cn";

interface LiturgicalBadgeProps {
  color?: LiturgicalColor;
  label: string;
  detail?: string;
  className?: string;
}

export function LiturgicalBadge({
  color = APP_CONFIG.defaults.liturgicalColor,
  label,
  detail,
  className,
}: LiturgicalBadgeProps) {
  const token = APP_CONFIG.liturgicalColors[color];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-hairline bg-card px-3 py-1 text-xs font-medium text-ink",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: token.hex }}
      />
      <span>{label}</span>
      {detail ? (
        <span className="tabular-nums text-muted">· {detail}</span>
      ) : null}
    </span>
  );
}
