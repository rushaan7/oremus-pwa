import type { TtsManifest } from "./packs";

/**
 * Lazy per-pack schema v2 manifests. Core stays in manifest.json (rosary
 * cold path); extras/essential load on demand so they never add to the
 * initial bundle. All live under src/lib/tts/, never /audio/tts/.
 */
let merged: Promise<TtsManifest> | null = null;

export function loadTtsManifest(): Promise<TtsManifest> {
  if (!merged) {
    merged = (async () => {
      const [core, extras, essential] = await Promise.all([
        import("./manifest.json"),
        import("./manifest-extras.json"),
        import("./manifest-essential.json"),
      ]);
      const base = core.default as unknown as TtsManifest;
      return {
        ...base,
        packs: {
          ...base.packs,
          ...(extras.default as unknown as TtsManifest).packs,
          ...(essential.default as unknown as TtsManifest).packs,
        },
      };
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
] as const;
