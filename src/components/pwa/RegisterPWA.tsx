"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

/**
 * Monitors Serwist service worker lifecycle events and offers a non-disruptive
 * update prompt when a newer cached shell is waiting to activate.
 */
export function RegisterPWA() {
  const [updateWaiting, setUpdateWaiting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const serwist = window.serwist;
    if (!serwist) {
      return;
    }

    const onWaiting = () => {
      setUpdateWaiting(true);
    };

    const onControlling = () => { if ((window as unknown as {__oremusRefresh?:boolean}).__oremusRefresh) window.location.reload(); };

    serwist.addEventListener("waiting", onWaiting);
    serwist.addEventListener("controlling", onControlling);

    return () => {
      serwist.removeEventListener("waiting", onWaiting);
      serwist.removeEventListener("controlling", onControlling);
    };
  }, []);

  if (!updateWaiting) {
    return null;
  }

  const applyUpdate = () => {
    (window as unknown as {__oremusRefresh?:boolean}).__oremusRefresh=true; window.serwist?.messageSkipWaiting();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-20 z-50 flex items-center gap-3 rounded-lg border border-hairline bg-card px-4 py-3 text-sm text-ink lg:bottom-6"
    >
      <span>New Oremus update available</span>
      <button
        type="button"
        onClick={applyUpdate}
        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-hairline bg-page px-3 py-1 text-xs font-medium text-ink hover:bg-elevated"
      >
        <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
        <span>Refresh</span>
      </button>
    </div>
  );
}
