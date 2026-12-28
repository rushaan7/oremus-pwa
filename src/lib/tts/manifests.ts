import type { TtsClip, TtsManifest, TtsPack } from "./packs";

/**
 * Lazy per-pack schema v2 manifests. Core stays in manifest.json (rosary
 * cold path); extras/essential and the treasury packs load on demand so
 * they never add to the initial bundle. All live under src/lib/tts/.
 *
 * Treasury manifests (confession/eucharistic/stations/litanies) arrive in
 * generator shape: { pack, reused[], voices, clips{} }. Each is converted
 * here into en/la TtsPacks: unique clips only (new clips plus reused clips
 * resolved against already-known packs, so shared files keep one identity
 * and exact byte counts), reused occurrence cues, and a texts map for the
 * new clips (kept off the clip objects so a shared clipId stays identical
 * in every pack that references it).
 */
interface RawClip extends TtsClip {
  frames?: number;
  duration_s?: number;
  text?: string;
  lang?: string;
}
interface RawReused {
  cue: string;
  lang: string;
  clipId: string;
  file: string;
}
interface RawTreasuryPack {
  pack: string;
  reused?: RawReused[];
  voices?: Record<string, { voice: string }>;
  clips?: Record<string, RawClip>;
}

function canonicalClip(clip: RawClip): TtsClip {
  const { file, sha256, bytes, textHash, inputHash } = clip;
  return {
    file,
    sha256,
    bytes,
    byteLength: clip.byteLength ?? clip.bytes ?? 0,
    frameCount: clip.frameCount ?? clip.frames,
    durationSec: clip.durationSec ?? clip.duration_s,
    textHash,
    inputHash,
  };
}

function convertTreasuryPack(raw: RawTreasuryPack, known: Map<string, TtsClip>): Record<string, TtsPack> {
  const packs: Record<string, TtsPack> = {};
  for (const lang of ["en", "la"] as const) {
    const clips: Record<string, TtsClip> = {};
    const texts: Record<string, string> = {};
    const cues: Record<string, string[]> = {};
    for (const [clipId, clip] of Object.entries(raw.clips ?? {})) {
      if (clip.lang !== lang) continue;
      clips[clipId] = canonicalClip(clip);
      if (clip.text) texts[clipId] = clip.text;
    }
    for (const reused of raw.reused ?? []) {
      if (reused.lang !== lang) continue;
      const clip = known.get(reused.clipId) ?? known.get(reused.file) ?? clips[reused.clipId];
      if (!clip) throw new Error(`unknown reused clip ${reused.clipId} (${reused.file}) in ${raw.pack}`);
      clips[reused.clipId] = canonicalClip(clip as RawClip);
      cues[reused.cue] = [reused.clipId];
    }
    const clipCount = Object.keys(clips).length;
    const totalBytes = Object.values(clips).reduce((sum, clip) => sum + (clip.bytes ?? clip.byteLength ?? 0), 0);
    packs[`${raw.pack}-${lang}`] = {
      language: lang,
      voice: raw.voices?.[lang]?.voice ?? "",
      clips,
      cues,
      texts,
      revision: `rev:${raw.pack}-${lang}-${clipCount}-${totalBytes}`,
    };
  }
  return packs;
}

let merged: Promise<TtsManifest> | null = null;
export function loadTtsManifest(): Promise<TtsManifest> {
  if (!merged) {
    merged = (async () => {
      const [core, extras, essential, confession, eucharistic, stations, litanies, rites, exorcism] = await Promise.all([
        import("./manifest.json"),
        import("./manifest-extras.json"),
        import("./manifest-essential.json"),
        import("./manifest-confession.json"),
        import("./manifest-eucharistic.json"),
        import("./manifest-stations.json"),
        import("./manifest-litanies.json"),
        import("./manifest-rites.json"),
        import("./manifest-exorcism.json"),
      ]);
      const base = core.default as unknown as TtsManifest;
      const knownPacks: Record<string, TtsPack> = {
        ...base.packs,
        ...(extras.default as unknown as TtsManifest).packs,
        ...(essential.default as unknown as TtsManifest).packs,
      };
      const known = new Map<string, TtsClip>();
      for (const pack of Object.values(knownPacks)) {
        for (const [clipId, clip] of Object.entries(pack.clips)) {
          if (!known.has(clipId)) known.set(clipId, clip);
          if (!known.has(clip.file)) known.set(clip.file, clip);
        }
      }
      const raws = [confession, eucharistic, stations, litanies, rites, exorcism].map(
        (mod) => mod.default as unknown as RawTreasuryPack,
      );
      // Register every new treasury clip first so reused entries can resolve
      // clips generated for another treasury pack.
      for (const raw of raws) {
        for (const [clipId, clip] of Object.entries(raw.clips ?? {})) {
          if (!known.has(clipId)) known.set(clipId, canonicalClip(clip));
          if (!known.has(clip.file)) known.set(clip.file, canonicalClip(clip));
        }
      }
      const treasuryPacks = Object.assign({}, ...raws.map((raw) => convertTreasuryPack(raw, known)));
      return { ...base, packs: { ...knownPacks, ...treasuryPacks } };
    })();
  }
  return merged;
}

export const TTS_PACK_GROUPS = [
  {
    id: "rosary-core",
    label: "Rosary Core",
    packs: { en: "rosary-core-en", la: "rosary-core-la" },
  },
  {
    id: "rosary-extras",
    label: "Rosary Extras (Litany of Loreto)",
    packs: { en: "rosary-extras-en", la: "rosary-extras-la" },
  },
  {
    id: "prayers-essential",
    label: "Essential Prayers",
    packs: { en: "prayers-essential-en", la: "prayers-essential-la" },
  },
  {
    id: "confession",
    label: "Confession",
    packs: { en: "confession-en", la: "confession-la" },
  },
  {
    id: "eucharistic",
    label: "Eucharistic Adoration",
    packs: { en: "eucharistic-en", la: "eucharistic-la" },
  },
  {
    id: "stations",
    label: "Stations of the Cross",
    packs: { en: "stations-en", la: "stations-la" },
  },
  {
    id: "litanies",
    label: "Litanies",
    packs: { en: "litanies-en", la: "litanies-la" },
  },
  {
    id: "rites",
    label: "Blessings & Rites",
    packs: { en: "rites-en", la: "rites-la" },
  },
  {
    id: "exorcism",
    label: "Rite of Major Exorcism",
    packs: { en: "exorcism-en", la: "exorcism-la" },
  },
] as const;
