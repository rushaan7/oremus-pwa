export interface TtsClip {
  file: string;
  sha256: string;
  bytes?: number;
  byteLength?: number;
  frameCount?: number;
  durationSec?: number;
  /** SHA-256 of the canonical visible/spoken text. */
  textHash?: string;
  /**
   * SHA-256 of the exact synthesis input (language, voice, speed and the
   * accented/punctuated text actually sent to Kokoro). Two clips may share a
   * textHash only when this also matches; see validateTtsManifest.
   */
  inputHash?: string;
}

export interface TtsPack {
  language?: string;
  voice?: string;
  legacyPackId?: string;
  revision?: string;
  /** Content-addressed clips keyed by stable clip ID. */
  clips: Record<string, TtsClip>;
  /** Canonical cue key -> ordered clip IDs (call + response may be 2+). */
  cues: Record<string, string[]>; /** Spoken text by clip ID (treasury packs), for occurrence-cue matching. */ texts?: Record<string, string>;
}

export interface TtsManifest {
  schemaVersion: number;
  status: string;
  cacheName: string;
  packs: Record<string, TtsPack>;
}

export interface PackStatus {
  state: "missing" | "partial" | "installed";
  verified: number;
  total: number;
  bytes: number;
  totalBytes: number;
}

const CACHE = "oremus-tts-v1";

/**
 * Presence index over the offline cache. Reading thousands of MP3 response
 * bodies just to answer "is this installed?" costs seconds on a phone; the
 * cache key list answers it exactly in one pass. Bytes come from the manifest,
 * which was SHA-verified when the clip was stored. The index is invalidated
 * whenever clips are added, removed or pruned.
 */
let cachedPaths: Promise<Set<string>> | null = null;

export function invalidateTtsCacheIndex(): void {
  cachedPaths = null;
}

async function cachePathIndex(): Promise<Set<string> | null> {
  if (typeof caches === "undefined") return null;
  if (!cachedPaths) {
    cachedPaths = (async () => {
      try {
        const cache = await caches.open(CACHE);
        return new Set(
          (await cache.keys()).map((request) => new URL(request.url).pathname),
        );
      } catch {
        cachedPaths = null;
        return new Set<string>();
      }
    })();
  }
  return cachedPaths;
}

export function packClipEntries(
  pack: TtsPack | undefined,
): [string, TtsClip][] {
  return pack ? Object.entries(pack.clips) : [];
}

export function packClips(pack: TtsPack | undefined): TtsClip[] {
  return packClipEntries(pack).map(([, clip]) => clip);
}

/**
 * Build-time collision gate (run from unit tests/CI and at controller load):
 * a canonical text key must never map to materially different synthesis
 * inputs (e.g. different Latin stress or question punctuation), every cue
 * must resolve to clips in its own pack, and clip IDs must be unique.
 */
export function validateTtsManifest(manifest: TtsManifest): void {
  if (manifest.schemaVersion !== 2) {
    throw new Error(`unsupported TTS manifest schema ${manifest.schemaVersion}`);
  }
  if (manifest.cacheName !== CACHE) {
    throw new Error(`unexpected TTS cache name ${manifest.cacheName}`);
  }
  const clipOwners = new Map<string, { packId: string; clip: TtsClip }>();
  for (const [packId, pack] of Object.entries(manifest.packs)) {
    if (!pack.revision) throw new Error(`pack ${packId} has no revision`);
    const byText = new Map<string, string>();
    for (const [clipId, clip] of packClipEntries(pack)) {
      const owner = clipOwners.get(clipId);
      if (owner && owner.packId !== packId) {
        // Shared clips (e.g. rosary-core lines reused by prayers-essential)
        // may appear in several packs only with identical metadata.
        if (JSON.stringify(owner.clip) !== JSON.stringify(clip)) {
          throw new Error(
            `clip ${clipId} differs between ${owner.packId} and ${packId}`,
          );
        }
      } else {
        clipOwners.set(clipId, { packId, clip });
      }
      if (clip.textHash && clip.inputHash) {
        const previous = byText.get(clip.textHash);
        if (previous && previous !== clip.inputHash) {
          throw new Error(
            `text ${clip.textHash} maps to different synthesis inputs in ${packId}`,
          );
        }
        byText.set(clip.textHash, clip.inputHash);
      }
    }
    for (const [cueKey, clipIds] of Object.entries(pack.cues)) {
      if (!clipIds.length) throw new Error(`cue ${cueKey} has no clips`);
      for (const clipId of clipIds) {
        if (!pack.clips[clipId]) {
          throw new Error(`cue ${cueKey} references missing clip ${clipId}`);
        }
      }
    }
  }
}

/** Resolve a cue by its stable prefix; exactly one cue may match. */
export function resolveCueClipIds(
  pack: TtsPack | undefined,
  cuePrefix: string,
): string[] {
  if (!pack) return [];
  const matches = Object.entries(pack.cues).filter(([key]) =>
    key.startsWith(cuePrefix),
  );
  if (matches.length > 1) {
    throw new Error(`ambiguous TTS cue prefix ${cuePrefix}`);
  }
  return matches[0]?.[1] ?? [];
}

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
  const clips = packClips(manifest.packs[packId]);
  const totalBytes = clips.reduce((sum, clip) => sum + clipBytes(clip), 0);
  const paths = await cachePathIndex();
  if (!paths) {
    return { state: "missing", verified: 0, total: clips.length, bytes: 0, totalBytes };
  }

  let verified = 0;
  let bytes = 0;
  for (const clip of clips) {
    if (paths.has(`/audio/tts/${clip.file}`)) {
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
  const clips = packClips(manifest.packs[packId]);
  if (!clips.length) throw new Error("pack missing/empty");
  if (typeof caches === "undefined") throw new Error("Cache API unavailable");

  const cache = await caches.open(CACHE);
  let completed = 0;

  for (const clip of clips) {
    // Resume cleanly after an interrupted download without refetching clips
    // that are already present and SHA-verified. This is also the v1.3.2 ->
    // schema v2 zero-refetch path: same cache, same file paths and hashes.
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

  invalidateTtsCacheIndex();
  const status = await getPackStatus(packId, manifest);
  if (status.state === "installed") {
    // Best-effort only: denial/unsupported must never surface as an error.
    try {
      await navigator.storage?.persist?.();
    } catch {
      // Ignore: persistence is a hint, not a requirement.
    }
  }
  return status;
}

/** File paths still referenced by other *installed* packs. */
async function installedReferencePaths(
  manifest: TtsManifest,
  exceptPackId?: string,
): Promise<Set<string>> {
  const keep = new Set<string>();
  for (const [packId, pack] of Object.entries(manifest.packs)) {
    if (packId === exceptPackId) continue;
    const status = await getPackStatus(packId, manifest);
    if (status.state !== "installed") continue;
    for (const clip of packClips(pack)) keep.add(`/audio/tts/${clip.file}`);
  }
  return keep;
}

export async function removePack(
  packId: string,
  manifest: TtsManifest,
): Promise<PackStatus> {
  if (!manifest.packs[packId]) return getPackStatus(packId, manifest);
  if (typeof caches !== "undefined") {
    // Ref-counted removal: never delete a clip path another installed pack
    // still references. Once that pack is removed too, its clips clean up.
    const keep = await installedReferencePaths(manifest, packId);
    const cache = await caches.open(CACHE);
    for (const clip of packClips(manifest.packs[packId])) {
      const path = `/audio/tts/${clip.file}`;
      if (!keep.has(path)) await cache.delete(path);
    }
  }
  invalidateTtsCacheIndex();
  return getPackStatus(packId, manifest);
}

export async function pruneOrphanClips(manifest: TtsManifest): Promise<void> {
  if (typeof caches === "undefined") return;
  const keep = await installedReferencePaths(manifest);
  const cache = await caches.open(CACHE);
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/audio/tts/") && !keep.has(path)) {
      await cache.delete(request);
    }
  }
  invalidateTtsCacheIndex();
}

/** Unique cached clip bytes across every pack (shared clips counted once). */
export async function uniqueCachedClipBytes(
  manifest: TtsManifest,
): Promise<{ clips: number; bytes: number }> {
  const byPath = new Map<string, number>();
  for (const pack of Object.values(manifest.packs))
    for (const clip of packClips(pack))
      byPath.set(`/audio/tts/${clip.file}`, clipBytes(clip));
  if (typeof caches === "undefined") return { clips: 0, bytes: 0 };
  const paths = await cachePathIndex();
  if (!paths) return { clips: 0, bytes: 0 };
  let clips = 0;
  let bytes = 0;
  for (const [path, size] of byPath) {
    if (paths.has(path)) {
      clips += 1;
      bytes += size;
    }
  }
  return { clips, bytes };
}
