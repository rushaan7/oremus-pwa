import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { sanitizeSpeakable } from "./sanitize";
import {
  buildManifest,
  buildPack,
  clipIdOf,
  cueKeyOf,
  inputHashOf,
  textHashOf,
  type ClipMeta,
  type PackManifest,
} from "./manifest-builder";

/**
 * Emit schema v2 manifests for rosary-extras + prayers-essential from the
 * Actions synthesis meta. Shared rosary-core clips are included by reference
 * (same clip ID/file/hash) so cues resolve in-pack and removePack ref-counts.
 */
const core = JSON.parse(readFileSync("src/lib/tts/manifest.json", "utf8"));
const meta = JSON.parse(
  readFileSync("scripts/tts/.out/new-packs-meta.json", "utf8"),
) as {
  clips: {
    pack: string; lang: string; voice: string; speed: number; text: string;
    textHash: string; file: string; sha256: string; bytes: number;
    byteLength: number; frameCount: number; durationSec: number;
  }[];
};

const VOICE: Record<string, { voice: string; speed: number }> = {
  en: { voice: "bm_george", speed: 0.92 },
  la: { voice: "im_nicola", speed: 0.9 },
};

// clip lookup by lang+textHash across core + new clips
const clipByKey = new Map<string, [string, ClipMeta]>();
for (const lang of ["en", "la"])
  for (const [clipId, clip] of Object.entries(core.packs[`rosary-core-${lang}`].clips) as [string, ClipMeta][])
    clipByKey.set(`${lang}:${clip.textHash}`, [clipId, clip]);
for (const clip of meta.clips) {
  const clipId = clipIdOf(clip.lang, clip.voice, clip.textHash, clip.sha256);
  clipByKey.set(`${clip.lang}:${clip.textHash}`, [
    clipId,
    {
      file: clip.file, sha256: clip.sha256, bytes: clip.bytes,
      byteLength: clip.byteLength, frameCount: clip.frameCount,
      durationSec: clip.durationSec, textHash: clip.textHash,
      inputHash: inputHashOf(clip.lang, clip.voice, clip.speed, clip.text),
    },
  ]);
}

function clipFor(lang: string, raw: string, into: Record<string, ClipMeta>): string {
  const text = sanitizeSpeakable(raw) ?? raw;
  const found = clipByKey.get(`${lang}:${textHashOf(text)}`);
  if (!found) throw new Error(`no clip for ${lang}: ${text}`);
  into[found[0]] = found[1];
  return found[0];
}

function makePack(
  packId: string,
  lang: string,
  cues: Record<string, string[]>,
  clips: Record<string, ClipMeta>,
): PackManifest {
  return buildPack({
    language: lang,
    voice: VOICE[lang]!.voice,
    legacyPackId: packId,
    clips,
    cues,
  });
}

// --- rosary-extras: Core Loreto petitions + concluding V/R + collect ---
const starter = JSON.parse(readFileSync("public/data/starter/core-prayers.json", "utf8"));
const litany = starter.litanies["litany-of-loreto"];
const extrasPacks: Record<string, PackManifest> = {};
for (const lang of ["en", "la"] as const) {
  const clips: Record<string, ClipMeta> = {};
  const cues: Record<string, string[]> = {};
  const lines: { texts: string[] }[] = [];
  for (const section of litany.sections)
    for (const petition of section.petitions)
      lines.push({ texts: [petition.call[lang], petition.response[lang]] });
  lines.push({ texts: [litany.concludingVersicle[lang]] });
  lines.push({ texts: [litany.concludingResponse[lang]] });
  for (const line of litany.concludingCollect.lines) lines.push({ texts: [line[lang]] });
  lines.forEach((line, index) => {
    const hashes = line.texts.map((t) => textHashOf(sanitizeSpeakable(t) ?? t));
    // Occurrence index in the cue ID: identical repeated petitions
    // (Kyrie, eleison. at rows 0 and 2) must not collapse into one
    // content-hash cue, which shifted every later row by one.
    cues[
      cueKeyOf("litany", `litany-of-loreto-${index}`, lang, hashes)
    ] = line.texts.map((t) => clipFor(lang, t, clips));
  });
  extrasPacks[`rosary-extras-${lang}`] = makePack(`rosary-extras-${lang}`, lang, cues, clips);
}
writeFileSync(
  "src/lib/tts/manifest-extras.json",
  JSON.stringify(buildManifest(extrasPacks), null, 1) + "\n",
);

// --- prayers-essential: one cue per prayer, clips per line ---
const treasury = JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8"));
const essentialPacks: Record<string, PackManifest> = {};
for (const lang of ["en", "la"] as const) {
  const clips: Record<string, ClipMeta> = {};
  const cues: Record<string, string[]> = {};
  for (const item of treasury.items.filter((i: { category: string }) => i.category === "essential")) {
    const texts: string[] = [];
    for (const section of item.sections)
      for (const text of section.lines?.[lang] ?? [])
        if (sanitizeSpeakable(text)) texts.push(text);
    if (!texts.length) continue;
    const hashes = texts.map((t) => textHashOf(sanitizeSpeakable(t) ?? t));
    cues[cueKeyOf("essential", item.slug, lang, hashes)] = texts.map((t) =>
      clipFor(lang, t, clips),
    );
  }
  essentialPacks[`prayers-essential-${lang}`] = makePack(
    `prayers-essential-${lang}`, lang, cues, clips,
  );
}
writeFileSync(
  "src/lib/tts/manifest-essential.json",
  JSON.stringify(buildManifest(essentialPacks), null, 1) + "\n",
);

for (const [name, packs] of [["extras", extrasPacks], ["essential", essentialPacks]] as const)
  for (const [packId, pack] of Object.entries(packs)) {
    const bytes = Object.values(pack.clips).reduce((a, c) => a + c.bytes, 0);
    console.log(name, packId, "clips", Object.keys(pack.clips).length,
      "cues", Object.keys(pack.cues).length, "MiB", (bytes / 1048576).toFixed(2));
  }
void createHash;
