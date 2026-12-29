import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

interface PaperCardProps {
  children: ReactNode;
  className?: string;
  liturgicalRibbon?: boolean;
  padding?: "sm" | "md" | "lg";
  as?: "section" | "article" | "div";
}

/**
 * Editorial codex surface: warm paper, a hairline rule, soft layered shadow,
 * and an optional liturgical ribbon.
 */
export function PaperCard({
  children,
  className,
  liturgicalRibbon = false,
  padding = "md",
  as: Component = "section",
}: PaperCardProps) {
  return (
    <Component
      className={cn(
        "codex-card relative rounded-[18px]",
        padding === "sm" && "p-4",
        padding === "md" && "p-5 sm:p-6",
        padding === "lg" && "p-6 sm:p-8",
        liturgicalRibbon && "codex-card--ribbon pl-7 sm:pl-9",
        className,
      )}
    >
      {children}
    </Component>
  );
}
