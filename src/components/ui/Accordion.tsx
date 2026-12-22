"use client";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
export function Accordion({ title, preview, children, defaultOpen = false }: { title: string; preview?: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-hairline">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-[44px] w-full items-center justify-between gap-3 py-3 text-left">
        <span><span className="block text-sm font-medium text-ink">{title}</span>{!open && preview ? <span className="block truncate text-xs text-muted">{preview}</span> : null}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform duration-300 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>
      <div className="grid transition-[grid-template-rows] duration-300 [transition-timing-function:var(--ease-calm)] motion-reduce:transition-none" style={{ gridTemplateRows: open ? "1fr" : "0fr" }}>
        <div className="overflow-hidden"><div className="pb-4">{children}</div></div>
      </div>
    </div>
  );
}
