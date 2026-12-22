"use client";

import { useRef, useState } from "react";
import { Bell, Download, Eye, EyeOff, Lock, Upload } from "lucide-react";
import { downloadBackup, exportBackup, importBackup } from "@/lib/backup";
import { PaperCard } from "@/components/ui/PaperCard";

const PIN_KEY = "oremus_privacy_pin_hash";

async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
const REMINDER_KEY = "oremus_reminders";

export function DataPrivacySection() {
  const [status, setStatus] = useState("");
  const [pin, setPin] = useState("");
  const [locked, setLocked] = useState(false);
  const [hasPin, setHasPin] = useState(
    () => typeof window !== "undefined" && Boolean(localStorage.getItem(PIN_KEY)),
  );
  const [reminders, setReminders] = useState(
    () => typeof window !== "undefined" && localStorage.getItem(REMINDER_KEY) === "on",
  );
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-4">
      <PaperCard padding="lg" className="space-y-3">
        <h2 className="font-serif text-2xl font-normal text-ink">Backup &amp; Restore</h2>
        <p className="text-sm text-muted">
          Export a validated <code>.oremus.json</code> backup (Rosary logs,
          intentions, Office checkboxes, highlights, notes, bookmarks, reading
          plans and settings), or import one on another device.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              const backup = await exportBackup();
              const filename = downloadBackup(backup);
              setStatus(`Exported ${filename}.`);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-4 text-sm font-medium text-ink hover:bg-card"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} /> Export backup
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-4 text-sm font-medium text-ink hover:bg-card"
          >
            <Upload className="h-4 w-4" strokeWidth={1.5} /> Import backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".oremus.json,.json,application/json"
            className="hidden"
            aria-label="Import backup file"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const raw = JSON.parse(await file.text()) as unknown;
                const { imported } = await importBackup(raw);
                const total = Object.values(imported).reduce((a, b) => a + b, 0);
                setStatus(`Imported ${total} records from ${file.name}.`);
              } catch {
                setStatus("Import failed: that file is not a valid Oremus backup.");
              }
            }}
          />
        </div>
        {status ? <p className="text-sm text-ink" role="status">{status}</p> : null}
        <p className="text-xs text-muted">
          Third-party Bible and liturgical requests expose your IP and requested passage/date to those hosts. Sync is local-only by default with zero backend credentials. An
          optional Supabase adapter (Row-Level Security) is available for
          deployers — see the README.
        </p>
      </PaperCard>

    </div>
  );
}
