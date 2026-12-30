import { cn } from "@/lib/utils/cn";

export function CardOrnament({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 120 12"
      className={cn("mx-auto h-3 w-28 text-rubric opacity-50", className)}
    >
      <line x1="0" y1="6" x2="48" y2="6" stroke="currentColor" strokeWidth="1" />
      <path d="M60 1v10M55 4h10" stroke="currentColor" strokeWidth="1" />
      <circle cx="60" cy="6" r="2.6" fill="var(--bg-card)" stroke="currentColor" strokeWidth="0.8" />
      <line x1="72" y1="6" x2="120" y2="6" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}
