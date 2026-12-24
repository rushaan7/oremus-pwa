import { createHash } from "node:crypto";

/**
 * Schema v2 manifest emission for TTS packs.
 * Manifests stay lazy-importable under src/lib/tts/ (never /audio/tts/,
 * where NetworkOnly would block offline lookups).
 */
export interface ClipMeta {
  file: string;
  sha256: string;
  bytes: number;
  byteLength: number;
  frameCount: number;
  durationSec: number;
  textHash: string;
  inputHash: string;
}
export interface PackManifest {
  language: string;
  voice: string;
  legacyPackId: string;
  revision: string;
  clips: Record<string, ClipMeta>;
  cues: Record<string, string[]>;
}
export interface TtsManifest {
  schemaVersion: 2;
  status: string;
  cacheName: string;
  packs: Record<string, PackManifest>;
}

export const sha256Hex = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const textHashOf = (text: string) => sha256Hex(text);
export const inputHashOf = (
  language: string,
  voice: string,
  speed: number,
  synthesisText: string,
) => sha256Hex([language, voice, String(speed), synthesisText].join("|"));
export const clipIdOf = (
  language: string,
  voice: string,
  textHash: string,
  sha256: string,
) => `clip:${language}:${voice}:${textHash.slice(0, 16)}-${sha256.slice(0, 12)}`;
export const cueKeyOf = (
  kind: string,
  id: string,
  language: string,
  lineTextHashes: string[],
) =>
  `cue:${kind}:${id}:${language}:${sha256Hex(lineTextHashes.join("|")).slice(0, 16)}`;
export const packRevisionOf = (pack: Omit<PackManifest, "revision">) =>
  `rev:${sha256Hex(JSON.stringify(pack)).slice(0, 16)}`;

/** Collision gate mirroring validateTtsManifest in src/lib/tts/packs.ts. */
export function assertManifestValid(manifest: TtsManifest): void {
  if (manifest.schemaVersion !== 2) throw new Error("unsupported schemaVersion");
  if (manifest.cacheName !== "oremus-tts-v1")
    throw new Error(`unexpected cacheName ${manifest.cacheName}`);
  const seenClips = new Set<string>();
  for (const [packId, pack] of Object.entries(manifest.packs)) {
    if (!pack.revision) throw new Error(`missing revision for ${packId}`);
    const byText = new Map<string, string>();
    for (const [clipId, clip] of Object.entries(pack.clips)) {
      if (seenClips.has(clipId)) throw new Error(`duplicate clip ${clipId}`);
      seenClips.add(clipId);
      const previous = byText.get(clip.textHash);
      if (previous && previous !== clip.inputHash)
        throw new Error(
          `text ${clip.textHash} maps to different synthesis inputs in ${packId}`,
        );
      byText.set(clip.textHash, clip.inputHash);
    }
    for (const [cue, clipIds] of Object.entries(pack.cues)) {
      if (!clipIds.length) throw new Error(`empty cue ${cue}`);
      for (const clipId of clipIds)
        if (!pack.clips[clipId])
          throw new Error(`cue ${cue} references missing clip ${clipId}`);
    }
  }
}

export function buildPack(
  pack: Omit<PackManifest, "revision"> & { revision?: string },
): PackManifest {
  const { revision, ...rest } = pack;
  return { ...rest, revision: revision ?? packRevisionOf(rest) };
}

export function buildManifest(
  packs: Record<string, PackManifest>,
  status = "approved",
): TtsManifest {
  const manifest: TtsManifest = {
    schemaVersion: 2,
    status,
    cacheName: "oremus-tts-v1",
    packs,
  };
  assertManifestValid(manifest);
  return manifest;
}

/**
 * Treasury Loreto combined invocation+response lines resolve to ordered
 * [callClipId, responseClipId] cue arrays reusing Core Loreto clips,
 * so the combined line needs zero duplicated synthesis.
 */
export function loretoCueArrays(
  petitions: { call: string; response: string }[],
  language: string,
  clipIdForText: (text: string) => string,
): Record<string, string[]> {
  const cues: Record<string, string[]> = {};
  for (const petition of petitions) {
    const combined = `${petition.call} ${petition.response}`.replace(/\s+/g, " ").trim();
    const key = cueKeyOf("litany", "litany-of-loreto", language, [
      textHashOf(combined),
    ]);
    cues[key] = [clipIdForText(petition.call), clipIdForText(petition.response)];
  }
  return cues;
}
