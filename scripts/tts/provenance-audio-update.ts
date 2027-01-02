import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { sanitizeSpeakable } from "./sanitize";
import {
  buildManifest,
  buildPack,
  clipIdOf,
  cueKeyOf,
  inputHashOf,
  textHashOf,
} from "./manifest-builder";

const MANIFESTS = [
  "manifest.json",
  "manifest-extras.json",
  "manifest-essential.json",
  "manifest-confession.json",
  "manifest-eucharistic.json",
  "manifest-stations.json",
  "manifest-litanies.json",
  "manifest-rites.json",
  "manifest-exorcism.json",
];
const VOICE: Record<"en" | "la", { voice: string; speed: number }> = {
  en: { voice: "bm_george", speed: 0.92 },
  la: { voice: "im_nicola", speed: 0.9 },
};

type CanonClip = {
  lang: "en" | "la";
  textHash: string;
  file: string;
  sha256: string;
  bytes: number;
  frameCount: number;
  durationSec: number;
  inputHash: string;
  voice: string;
  speed: number;
  text: string;
};

const clipMap = new Map<string, CanonClip>();
for (const name of MANIFESTS) {
  const m = JSON.parse(readFileSync(`src/lib/tts/${name}`, "utf8"));
  if (m.packs) {
    for (const [packId, pack] of Object.entries<any>(m.packs)) {
      const lang: "en" | "la" =
        pack.language ?? (packId.endsWith("-la") ? "la" : "en");
      for (const clip of Object.values<any>(pack.clips ?? {})) {
        const key = `${lang}:${clip.textHash}`;
        if (!clipMap.has(key)) {
          clipMap.set(key, {
            lang,
            textHash: clip.textHash,
            file: clip.file,
            sha256: clip.sha256,
            bytes: clip.bytes ?? clip.byteLength ?? 0,
            frameCount: clip.frameCount ?? 0,
            durationSec: clip.durationSec ?? 0,
            inputHash: clip.inputHash,
            voice: pack.voice,
            speed: VOICE[lang].speed,
            text: "",
          });
        }
      }
    }
  } else if (m.clips) {
    for (const clip of Object.values<any>(m.clips)) {
      const lang: "en" | "la" = clip.lang;
      const key = `${lang}:${clip.textHash}`;
      if (!clipMap.has(key)) {
        clipMap.set(key, {
          lang,
          textHash: clip.textHash,
          file: clip.file,
          sha256: clip.sha256,
          bytes: clip.bytes,
          frameCount: clip.frames,
          durationSec: clip.duration_s,
          inputHash:
            clip.inputHash ??
            inputHashOf(lang, clip.voice, clip.speed, clip.text),
          voice: clip.voice,
          speed: clip.speed,
          text: clip.text,
        });
      }
    }
  }
}

const newClips = JSON.parse(readFileSync("/tmp/newclips.json", "utf8")) as {
  lang: "en" | "la";
  text: string;
  hash: string;
  voice: string;
  speed: number;
  file: string;
  bytes: number;
  duration_s: number;
  frames: number;
  sha256: string;
}[];
for (const c of newClips) {
  const key = `${c.lang}:${c.hash}`;
  clipMap.set(key, {
    lang: c.lang,
    textHash: c.hash,
    file: c.file,
    sha256: c.sha256,
    bytes: c.bytes,
    frameCount: c.frames,
    durationSec: c.duration_s,
    inputHash: inputHashOf(c.lang, c.voice, c.speed, c.text),
    voice: c.voice,
    speed: c.speed,
    text: c.text,
  });
  const dest = join("public/audio/tts", c.file);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(join("/tmp/newclips", c.file), dest);
}

function clipFor(lang: "en" | "la", raw: string): CanonClip {
  const text = sanitizeSpeakable(raw) ?? raw;
  const hash = textHashOf(text);
  const clip = clipMap.get(`${lang}:${hash}`);
  if (!clip) throw new Error(`missing clip ${lang}:${hash} for ${JSON.stringify(raw)}`);
  return clip;
}

function schemaV2Clip(clip: CanonClip) {
  return {
    file: clip.file,
    sha256: clip.sha256,
    bytes: clip.bytes,
    byteLength: clip.bytes,
    frameCount: clip.frameCount,
    durationSec: clip.durationSec,
    textHash: clip.textHash,
    inputHash: clip.inputHash,
  };
}

const core = JSON.parse(readFileSync("public/data/starter/core-prayers.json", "utf8"));
const rosary = JSON.parse(readFileSync("public/data/starter/rosary.json", "utf8"));
const treasury = JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8"));

// Rebuild rosary-core packs.
const coreManifest = JSON.parse(readFileSync("src/lib/tts/manifest.json", "utf8"));
const corePacks: Record<string, any> = {};
for (const lang of ["en", "la"] as const) {
  const packId = `rosary-core-${lang}`;
  const previous = coreManifest.packs[packId];
  const clips: Record<string, any> = {};
  const cues: Record<string, string[]> = {};
  for (const prayer of Object.values<any>(core.prayers ?? {})) {
    const lineHashes: string[] = [];
    const clipIds: string[] = [];
    for (const line of prayer.lines ?? []) {
      const raw = lang === "en" ? line.en : line.la;
      const clip = clipFor(lang, raw);
      const id = clipIdOf(lang, clip.voice, clip.textHash, clip.sha256);
      clips[id] = schemaV2Clip(clip);
      lineHashes.push(clip.textHash);
      clipIds.push(id);
    }
    cues[cueKeyOf("prayer", prayer.id, lang, lineHashes)] = clipIds;
  }
  for (const set of Object.values<any>(rosary.sets ?? {})) {
    for (const mystery of set.mysteries ?? []) {
      const raw =
        lang === "en"
          ? (mystery.title?.en ?? mystery.name?.en ?? "")
          : (mystery.title?.la ?? mystery.name?.la ?? "");
      const clip = clipFor(lang, raw);
      const id = clipIdOf(lang, clip.voice, clip.textHash, clip.sha256);
      clips[id] = schemaV2Clip(clip);
      cues[
        `cue:announcement:rosary:${mystery.id}:${lang}:${clip.textHash.slice(0, 16)}`
      ] = [id];
    }
  }
  corePacks[packId] = buildPack({
    language: previous.language,
    voice: previous.voice,
    legacyPackId: previous.legacyPackId,
    clips,
    cues,
  });
}
corePacks["rosary-core-en"] = corePacks["rosary-core-en"]!;
corePacks["rosary-core-la"] = corePacks["rosary-core-la"]!;
const rebuiltCore = buildManifest(
  { "rosary-core-en": corePacks["rosary-core-en"], "rosary-core-la": corePacks["rosary-core-la"] },
  coreManifest.status,
);
writeFileSync("src/lib/tts/manifest.json", JSON.stringify(rebuiltCore, null, 2) + "\n");

// Rebuild prayers-essential packs.
const essentialManifest = JSON.parse(
  readFileSync("src/lib/tts/manifest-essential.json", "utf8"),
);
const essentialPacks: Record<string, any> = {};
for (const lang of ["en", "la"] as const) {
  const packId = `prayers-essential-${lang}`;
  const previous = essentialManifest.packs[packId];
  const clips: Record<string, any> = {};
  const cues: Record<string, string[]> = {};
  for (const item of treasury.items ?? []) {
    if (item.category !== "essential") continue;
    const hashes: string[] = [];
    const clipIds: string[] = [];
    for (const section of item.sections ?? []) {
      for (const raw of section.lines?.[lang] ?? []) {
        if (!sanitizeSpeakable(raw)) continue;
        const clip = clipFor(lang, raw);
        const id = clipIdOf(lang, clip.voice, clip.textHash, clip.sha256);
        clips[id] = schemaV2Clip(clip);
        hashes.push(clip.textHash);
        clipIds.push(id);
      }
    }
    if (hashes.length) cues[cueKeyOf("essential", item.slug, lang, hashes)] = clipIds;
  }
  essentialPacks[packId] = buildPack({
    language: previous.language,
    voice: previous.voice,
    legacyPackId: previous.legacyPackId,
    clips,
    cues,
  });
}
const rebuiltEssential = buildManifest(
  {
    "prayers-essential-en": essentialPacks["prayers-essential-en"]!,
    "prayers-essential-la": essentialPacks["prayers-essential-la"]!,
  },
  essentialManifest.status,
);
writeFileSync(
  "src/lib/tts/manifest-essential.json",
  JSON.stringify(rebuiltEssential, null, 1) + "\n",
);

// Rebuild raw eucharistic manifest.
const eucharistic = JSON.parse(
  readFileSync("src/lib/tts/manifest-eucharistic.json", "utf8"),
);
const rawClips: Record<string, any> = {};
const rawReused: any[] = [];
for (const item of treasury.items ?? []) {
  if (item.category !== "eucharistic") continue;
  (item.sections ?? []).forEach((section: any, sectionIndex: number) => {
    for (const lang of ["la", "en"] as const) {
      (section.lines?.[lang] ?? []).forEach((raw: string, lineIndex: number) => {
        if (!sanitizeSpeakable(raw)) return;
        const clip = clipFor(lang, raw);
        const rawId = `${clip.textHash.slice(0, 16)}-${clip.sha256.slice(0, 12)}`;
        rawClips[rawId] = {
          id: rawId,
          textHash: clip.textHash,
          lang,
          file: clip.file,
          text: clip.text,
          voice: clip.voice,
          speed: clip.speed,
          bytes: clip.bytes,
          duration_s: clip.durationSec,
          frames: clip.frameCount,
          sha256: clip.sha256,
        };
        const unitId = `${item.slug}-s${sectionIndex}-l${lineIndex}`;
        rawReused.push({
          unitId,
          cue: cueKeyOf("eucharistic", unitId, lang, [clip.textHash]),
          lang,
          textHash: clip.textHash,
          clipId: rawId,
          file: clip.file,
          sha256: clip.sha256,
          source: `pack:eucharistic:eucharistic-${rawId.slice(0, 16)}`,
          sourceCue: null,
        });
      });
    }
  });
}
const rebuiltEucharistic = {
  ...eucharistic,
  reused: rawReused,
  clips: rawClips,
};
writeFileSync(
  "src/lib/tts/manifest-eucharistic.json",
  JSON.stringify(rebuiltEucharistic, null, 2) + "\n",
);

// Delete physical MP3s no longer referenced by any manifest.
const referenced = new Set<string>();
let rawEntries = 0;
for (const name of MANIFESTS) {
  const m = JSON.parse(readFileSync(`src/lib/tts/${name}`, "utf8"));
  if (m.packs) {
    for (const pack of Object.values<any>(m.packs)) {
      for (const clip of Object.values<any>(pack.clips ?? {})) {
        rawEntries += 1;
        referenced.add(clip.file);
      }
    }
  } else {
    for (const clip of Object.values<any>(m.clips ?? {})) {
      referenced.add(clip.file);
    }
    for (const entry of m.reused ?? []) {
      rawEntries += 1;
      if (entry.file) referenced.add(entry.file);
    }
  }
}
const audioRoot = "public/audio/tts";
const physical: string[] = [];
const walk = (dir: string): void => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.isFile() && entry.name.endsWith(".mp3"))
      physical.push(relative(audioRoot, path).split(sep).join("/"));
  }
};
walk(audioRoot);
let removed = 0;
for (const file of physical) {
  if (!referenced.has(file)) {
    rmSync(join(audioRoot, file));
    removed += 1;
  }
}
const missing = [...referenced].filter((f) => !existsSync(join(audioRoot, f)));
const physicalAfter = physical.length - removed;
console.log(
  `rebuilt manifests: rawEntries=${rawEntries} uniqueFiles=${referenced.size} physicalMp3=${physicalAfter} removed=${removed} missing=${missing.length}`,
);
if (missing.length) {
  console.error("missing files:", missing.slice(0, 20));
  process.exit(1);
}
if (newClips.length) console.log(`new clips: ${newClips.length}`);
void createHash;
void statSync;
