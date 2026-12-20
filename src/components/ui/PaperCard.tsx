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
 * Editorial surface card with crisp 1px hairline border, flat surface contrast,
 * zero gradients, and optional 3px liturgical color ribbon indicator.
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
        "relative rounded-lg border border-hairline bg-card",
        padding === "sm" && "p-4",
        padding === "md" && "p-5 sm:p-6",
        padding === "lg" && "p-6 sm:p-8",
        liturgicalRibbon && "border-l-[3px] border-l-liturgical",
        className,
      )}
    >
      {children}
    </Component>
  );
}
