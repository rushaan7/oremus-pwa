export interface TtsClip {
  id?: string;
  file: string;
  sha256: string;
  bytes?: number;
  byteLength?: number;
  frameCount?: number;
  durationSec?: number;
}

export interface TtsManifest {
  schemaVersion: number;
  status: string;
  cacheName: string;
  packs: Record<string, { clips: TtsClip[] }>;
}

export interface PackStatus {
  state: "missing" | "partial" | "installed";
  verified: number;
  total: number;
  bytes: number;
  totalBytes: number;
}

const CACHE = "oremus-tts-v1";

async function sha(buf: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(hash)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function clipBytes(clip: TtsClip): number {
  return clip.bytes ?? clip.byteLength ?? 0;
}

export async function readClipBytes(clip: TtsClip): Promise<ArrayBuffer | null> {
  try {
    if (typeof caches === "undefined") return null;
    const cache = await caches.open(CACHE);
    const response = await cache.match(`/audio/tts/${clip.file}`);
    if (!response) return null;
    const buffer = await response.arrayBuffer();
    return (await sha(buffer)) === clip.sha256 ? buffer : null;
  } catch {
    return null;
  }
}

export const getVerifiedClip = readClipBytes;

export async function getPackStatus(
  packId: string,
  manifest: TtsManifest,
): Promise<PackStatus> {
  const clips = manifest.packs[packId]?.clips ?? [];
  const totalBytes = clips.reduce((sum, clip) => sum + clipBytes(clip), 0);
  if (typeof caches === "undefined") {
    return { state: "missing", verified: 0, total: clips.length, bytes: 0, totalBytes };
  }

  let verified = 0;
  let bytes = 0;
  for (const clip of clips) {
    if (await readClipBytes(clip)) {
      verified += 1;
      bytes += clipBytes(clip);
    }
  }

  return {
    state:
      verified === 0
        ? "missing"
        : verified === clips.length && clips.length > 0
          ? "installed"
          : "partial",
    verified,
    total: clips.length,
    bytes,
    totalBytes,
  };
}

export async function downloadPack(
  packId: string,
  manifest: TtsManifest,
  opts?: {
    signal?: AbortSignal;
    onProgress?: (completed: number, total: number) => void;
  },
): Promise<PackStatus> {
  if (manifest.status !== "approved") throw new Error("manifest not approved");
  const clips = manifest.packs[packId]?.clips;
  if (!clips?.length) throw new Error("pack missing/empty");
  if (typeof caches === "undefined") throw new Error("Cache API unavailable");

  await navigator.storage?.persist?.().catch(() => false);
  const cache = await caches.open(CACHE);
  let completed = 0;

  for (const clip of clips) {
    // Resume cleanly after an interrupted download without refetching clips
    // that are already present and SHA-verified.
    if (!(await readClipBytes(clip))) {
      const response = await fetch(`/audio/tts/${clip.file}`, {
        signal: opts?.signal,
        // The service worker is NetworkOnly for audio; no-store also prevents
        // the browser HTTP cache from making an offline re-download appear to
        // succeed after the user explicitly removed the pack.
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error(`download failed (${response.status}) for ${clip.file}`);
      }
      const buffer = await response.arrayBuffer();
      if ((await sha(buffer)) !== clip.sha256) {
        throw new Error(`hash mismatch ${clip.file}`);
      }
      await cache.put(
        `/audio/tts/${clip.file}`,
        new Response(buffer, {
          headers: {
            "Content-Type": "audio/mpeg",
            "Content-Length": String(buffer.byteLength),
          },
        }),
      );
    }
    completed += 1;
    opts?.onProgress?.(completed, clips.length);
  }

  return getPackStatus(packId, manifest);
}

export async function removePack(
  packId: string,
  manifest: TtsManifest,
): Promise<PackStatus> {
  if (typeof caches !== "undefined") {
    const cache = await caches.open(CACHE);
    for (const clip of manifest.packs[packId]?.clips ?? []) {
      await cache.delete(`/audio/tts/${clip.file}`);
    }
  }
  return getPackStatus(packId, manifest);
}

export async function pruneOrphanClips(manifest: TtsManifest): Promise<void> {
  if (typeof caches === "undefined") return;
  const keep = new Set(
    Object.values(manifest.packs).flatMap((pack) =>
      pack.clips.map((clip) => `/audio/tts/${clip.file}`),
    ),
  );
  const cache = await caches.open(CACHE);
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/audio/tts/") && !keep.has(path)) {
      await cache.delete(request);
    }
  }
}
