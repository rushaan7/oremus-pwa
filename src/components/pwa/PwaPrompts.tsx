"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, RefreshCw, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

export function InstallPrompt() {
  // Mounted-only: iOS/standalone detection differs server vs client and
  // hydration-mismatches (React #418) if rendered during first paint.
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [isIos] = useState(
    () => typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent),
  );
  const [standalone] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.matchMedia("(display-mode: standalone)").matches ||
        ("standalone" in navigator &&
          Boolean((navigator as { standalone?: boolean }).standalone))),
  );

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!mounted || dismissed || standalone || (!deferred && !isIos)) return null;
  return (
    <div className="fixed inset-x-4 bottom-24 z-[70] mx-auto max-w-md rounded-lg border border-hairline bg-card p-4 shadow-xl" role="dialog" aria-label="Install Oremus">
      <div className="flex items-start justify-between gap-3">
        <p className="font-serif text-lg text-ink">Install Oremus</p>
        <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss install prompt" className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-muted hover:text-ink">
          <X className="h-4 w-4" />
        </button>
      </div>
      {deferred ? (
        <>
          <p className="text-sm text-muted">Add Oremus to your home screen for full offline prayer.</p>
          <button
            type="button"
            onClick={async () => {
              await deferred.prompt();
              await deferred.userChoice;
              setDismissed(true);
            }}
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-4 text-sm font-medium text-ink hover:bg-elevated"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} /> Install app
          </button>
        </>
      ) : (
        <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-muted">
          <li className="flex items-center gap-2">Tap <Share className="inline h-4 w-4" strokeWidth={1.5} /> Share in Safari</li>
          <li>Choose <span className="font-medium text-ink">Add to Home Screen</span></li>
        </ol>
      )}
    </div>
  );
}

export function ServiceWorkerUpdateToast() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let registration: ServiceWorkerRegistration | undefined;
    navigator.serviceWorker.getRegistration("/").then((reg) => {
      registration = reg;
      if (reg?.waiting) setWaiting(reg.waiting);
      reg?.addEventListener("updatefound", () => {
        const worker = reg.installing;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) {
            setWaiting(worker);
          }
        });
      });
    }).catch(() => {});
    return () => { void registration; };
  }, []);
  if (!waiting) return null;
  return (
    <div className="fixed inset-x-4 bottom-40 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-lg border border-hairline bg-card p-4 shadow-xl lg:bottom-6" role="status">
      <p className="text-sm text-ink">New liturgical update available.</p>
      <button
        type="button"
        onClick={() => {
          waiting.postMessage({ type: "SKIP_WAITING" });
          window.location.reload();
        }}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-hairline bg-page px-3 text-sm font-medium text-ink hover:bg-elevated"
      >
        <RefreshCw className="h-4 w-4" strokeWidth={1.5} /> Refresh
      </button>
    </div>
  );
}
