import { APP_CONFIG } from "@/config/app";
import type { ThemeMode } from "@/types";
import { cn } from "@/lib/utils/cn";

/**
 * A miniature folio page that previews a theme's paper, ink and gilt in
 * context — used in the Aa sheet and Appearance settings.
 */
export function ThemeMiniature({
  theme,
  className,
}: {
  theme: ThemeMode;
  className?: string;
}) {
  const palette = APP_CONFIG.themes[theme];
  return (
    <span
      aria-hidden="true"
      className={cn("theme-mini w-full", className)}
      style={{
        backgroundColor: palette.background,
        color: palette.ink,
        borderColor: palette.border,
      }}
    >
      <span className="flex items-center gap-1.5">
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: palette.rubric }}
        />
        <span
          className="theme-mini__rule"
          style={{ backgroundColor: palette.border }}
        />
      </span>
      <span className="theme-mini__line theme-mini__line--mid" />
      <span className="theme-mini__line" style={{ opacity: 0.18 }} />
      <span className="theme-mini__line theme-mini__line--short" />
    </span>
  );
}
