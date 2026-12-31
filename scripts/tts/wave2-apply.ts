import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { cueKeyOf, inputHashOf, packRevisionOf, textHashOf } from "./manifest-builder";
import { sanitizeSpeakable } from "./sanitize";

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const OUT_DIR = "scripts/tts/.out/wave2";
const audioRoot = "public/audio/tts";

type Lang = "en" | "la";
type Part = { lang: Lang; text: string; hash: string; unitId?: string };
type CueSpec = { cue: string; parts: Part[] };
type OccSpec = { unitId: string; cue: string; lang: Lang; text: string; hash: string };
type PackSpec =
  | { kind: "schema"; manifest: string; packId: string; lang: Lang; cues: CueSpec[] }
  | { kind: "raw"; manifest: string; pack: string; occurrences: OccSpec[] };

type SynthClip = {
  id: string;
  pack: string;
  unitId: string;
  lang: Lang;
  text: string;
  hash: string;
  file: string;
  sha256: string;
  bytes: number;
  frames: number;
  duration_s: number;
  voice: string;
  speed: number;
};
type SynthMeta = { clips: SynthClip[]; provenance: any };
type RegistryEntry = {
  lang: Lang;
  hash: string;
  clipId: string;
  file: string;
  sha256: string;
  ownerKind: "schema" | "raw";
  ownerManifest: string;
  ownerPack: string;
  firstUnitId?: string;
  schemaMeta?: any;
  rawMeta?: any;
  isNew?: boolean;
};

const oldCore = JSON.parse(readFileSync("src/lib/tts/manifest.json", "utf8"));
const oldExtras = JSON.parse(readFileSync("src/lib/tts/manifest-extras.json", "utf8"));
const oldEssential = JSON.parse(readFileSync("src/lib/tts/manifest-essential.json", "utf8"));
const rawNames = ["confession", "eucharistic", "stations", "litanies", "rites", "exorcism"] as const;
const oldRaw: Record<string, any> = {};
for (const name of rawNames) oldRaw[name] = JSON.parse(readFileSync(`src/lib/tts/manifest-${name}.json`, "utf8"));
const synthById = new Map<string, SynthClip>();
const synthMeta = JSON.parse(readFileSync("scripts/tts/.out/wave2-clips.json", "utf8")) as SynthMeta;
for (const clip of synthMeta.clips) synthById.set(`${clip.lang}:${clip.hash}`, clip);

const registry = new Map<string, RegistryEntry>();
const register = (entry: RegistryEntry) => {
  const key = `${entry.lang}:${entry.hash}`;
  if (!registry.has(key)) registry.set(key, entry);
};

for (const [manifestName, manifest] of [
  ["manifest.json", oldCore],
  ["manifest-extras.json", oldExtras],
  ["manifest-essential.json", oldEssential],
] as const) {
  for (const [packId, pack] of Object.entries<any>(manifest.packs)) {
    const lang = pack.language as Lang;
    for (const [clipId, clip] of Object.entries<any>(pack.clips)) {
      if (!clip.textHash) continue;
      register({
        lang,
        hash: clip.textHash,
        clipId,
        file: clip.file,
        sha256: clip.sha256,
        ownerKind: "schema",
        ownerManifest: manifestName,
        ownerPack: packId,
        schemaMeta: clip,
      });
    }
  }
}
for (const name of rawNames) {
  const manifest = oldRaw[name]!;
  for (const [clipId, clip] of Object.entries<any>(manifest.clips ?? {})) {
    if (!clip.textHash) continue;
    register({
      lang: clip.lang as Lang,
      hash: clip.textHash,
      clipId: clip.id ?? clipId,
      file: clip.file,
      sha256: clip.sha256,
      ownerKind: "raw",
      ownerManifest: `manifest-${name}.json`,
      ownerPack: name,
      rawMeta: clip,
    });
  }
}

const core = JSON.parse(readFileSync("public/data/starter/core-prayers.json", "utf8"));
const rosary = JSON.parse(readFileSync("public/data/starter/rosary.json", "utf8"));
const treasury = JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8"));

function part(lang: Lang, text: string, unitId?: string): Part {
  const spoken = sanitizeSpeakable(text) ?? text;
  return { lang, text: spoken, hash: textHashOf(spoken), ...(unitId ? { unitId } : {}) };
}

const packSpecs: PackSpec[] = [];
for (const lang of ["en", "la"] as const) {
  const cues: CueSpec[] = [];
  for (const prayer of Object.values<any>(core.prayers ?? {})) {
    const lines: string[] = (prayer.lines ?? []).map((line: any) => line[lang]).filter(Boolean);
    if (!lines.length) continue;
    const parts: Part[] = lines.map((text: string) => part(lang, text));
    cues.push({
      cue: cueKeyOf("prayer", prayer.id, lang, parts.map((p: Part) => p.hash)),
      parts,
    });
  }
  for (const set of Object.values<any>(rosary.sets ?? {})) {
    for (const mystery of set.mysteries ?? []) {
      const title = mystery.title?.[lang] ?? mystery.name?.[lang] ?? "";
      if (!title) continue;
      const spoken = sanitizeSpeakable(title) ?? title;
      const textHash = textHashOf(spoken);
      cues.push({
        cue: `cue:announcement:rosary:${mystery.id}:${lang}:${textHash.slice(0, 16)}`,
        parts: [{ lang, text: spoken, hash: textHash }],
      });
    }
  }
  packSpecs.push({
    kind: "schema",
    manifest: "manifest.json",
    packId: `rosary-core-${lang}`,
    lang,
    cues,
  });
}

for (const lang of ["en", "la"] as const) {
  const cues: CueSpec[] = [];
  const rows: string[][] = [];
  const litany = core.litanies["litany-of-loreto"];
  for (const section of litany.sections)
    for (const petition of section.petitions)
      rows.push([petition.call[lang], petition.response[lang]]);
  rows.push([litany.concludingVersicle[lang]]);
  rows.push([litany.concludingResponse[lang]]);
  for (const line of litany.concludingCollect.lines) rows.push([line[lang]]);
  rows.forEach((texts, index) => {
    const parts = texts.map((text) => part(lang, text));
    cues.push({
      cue: cueKeyOf("litany", `litany-of-loreto-${index}`, lang, parts.map((p) => p.hash)),
      parts,
    });
  });
  packSpecs.push({
    kind: "schema",
    manifest: "manifest-extras.json",
    packId: `rosary-extras-${lang}`,
    lang,
    cues,
  });
}

for (const lang of ["en", "la"] as const) {
  const cues: CueSpec[] = [];
  for (const item of treasury.items.filter((i: any) => i.category === "essential")) {
    const texts: string[] = [];
    for (const section of item.sections)
      for (const text of section.lines?.[lang] ?? [])
        if (sanitizeSpeakable(text)) texts.push(text);
    if (!texts.length) continue;
    const parts = texts.map((text) => part(lang, text));
    cues.push({
      cue: cueKeyOf("essential", item.slug, lang, parts.map((p) => p.hash)),
      parts,
    });
  }
  packSpecs.push({
    kind: "schema",
    manifest: "manifest-essential.json",
    packId: `prayers-essential-${lang}`,
    lang,
    cues,
  });
}

const PACK_CATEGORIES: Record<string, string> = {
  confession: "confession",
  eucharistic: "eucharistic",
  stations: "stations",
  litanies: "litany",
  rites: "rite",
  exorcism: "rite",
};
for (const [packName, category] of Object.entries(PACK_CATEGORIES)) {
  const occurrences: OccSpec[] = [];
  for (const item of treasury.items) {
    if (item.category !== category) continue;
    if (packName === "exorcism" && item.slug !== "rite-major-exorcism") continue;
    if (packName === "rites" && item.slug === "rite-major-exorcism") continue;
    item.sections.forEach((section: any, si: number) => {
      const variants: [string, any][] =
        packName === "exorcism" && section.variants
          ? [
              ["male", section.variants.male],
              ["female", section.variants.female],
            ]
          : [["", section.lines]];
      for (const [gender, lines] of variants) {
        for (const lang of ["la", "en"] as const) {
          (lines[lang] ?? []).forEach((raw: string, li: number) => {
            const text = sanitizeSpeakable(packName === "exorcism" ? raw.replace(/\bN\.\s*/g, "") : raw);
            if (!text) return;
            const textHash = textHashOf(text);
            const unitId = `${item.slug}-s${si}-l${li}${gender ? `-${gender}` : ""}`;
            occurrences.push({
              unitId,
              cue: cueKeyOf(packName, unitId, lang, [textHash]),
              lang,
              text,
              hash: textHash,
            });
          });
        }
      }
    });
  }
  packSpecs.push({
    kind: "raw",
    manifest: `manifest-${packName}.json`,
    pack: packName,
    occurrences,
  });
}

const voiceDir: Record<Lang, string> = { en: "bm_george", la: "im_nicola" };
const targetFileFor = (spec: PackSpec, lang: Lang, clipIdBase: string): string => {
  if (spec.kind === "raw") return `${lang}-${voiceDir[lang]}/${clipIdBase}.mp3`;
  if (spec.packId.startsWith("rosary-extras-")) return `rosary-extras-${lang}/${clipIdBase}.mp3`;
  return `${lang}-${voiceDir[lang]}/${clipIdBase}.mp3`;
};

function resolveClip(spec: PackSpec, item: Part): RegistryEntry {
  const key = `${item.lang}:${item.hash}`;
  const existing = registry.get(key);
  if (existing) return existing;
  const synth = synthById.get(key);
  if (!synth) throw new Error(`no clip or synthesized audio for ${item.lang}:${item.hash} (${item.text.slice(0, 60)})`);
  const voice = item.lang === "en" ? "bm_george" : "im_nicola";
  const speed = item.lang === "en" ? 0.92 : 0.9;
  const base = `${item.hash.slice(0, 16)}-${synth.sha256.slice(0, 12)}`;
  const file = targetFileFor(spec, item.lang, base);
  const sourcePath = join(OUT_DIR, `${synth.id}.mp3`);
  if (!existsSync(sourcePath)) throw new Error(`missing synthesized mp3 ${sourcePath}`);
  const destination = join(audioRoot, file);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(sourcePath, destination);
  let entry: RegistryEntry;
  if (spec.kind === "schema") {
    const clipId = `clip:${item.lang}:${voice}:${base}`;
    entry = {
      lang: item.lang,
      hash: item.hash,
      clipId,
      file,
      sha256: synth.sha256,
      ownerKind: "schema",
      ownerManifest: spec.manifest,
      ownerPack: spec.packId,
      firstUnitId: item.unitId,
      isNew: true,
      schemaMeta: {
        file,
        sha256: synth.sha256,
        bytes: synth.bytes,
        byteLength: synth.bytes,
        frameCount: synth.frames,
        durationSec: synth.duration_s,
        textHash: item.hash,
        inputHash: inputHashOf(item.lang, voice, speed, synth.text),
      },
    };
  } else {
    const clipId = base;
    entry = {
      lang: item.lang,
      hash: item.hash,
      clipId,
      file,
      sha256: synth.sha256,
      ownerKind: "raw",
      ownerManifest: spec.manifest,
      ownerPack: spec.pack,
      firstUnitId: item.unitId,
      isNew: true,
      rawMeta: {
        id: clipId,
        textHash: item.hash,
        lang: item.lang,
        file,
        text: synth.text,
        voice,
        speed,
        bytes: synth.bytes,
        duration_s: synth.duration_s,
        frames: synth.frames,
        sha256: synth.sha256,
      },
    };
  }
  registry.set(key, entry);
  return entry;
}

const usageByRawPack = new Map<string, Set<string>>();
for (const spec of packSpecs) {
  if (spec.kind === "schema") {
    for (const cue of spec.cues)
      for (const item of cue.parts) resolveClip(spec, item);
  } else {
    const used = new Set<string>();
    for (const occ of spec.occurrences) {
      resolveClip(spec, occ);
      used.add(occ.hash);
    }
    usageByRawPack.set(spec.pack, used);
  }
}

// Reassign an existing raw-owned clip to another raw pack if its old owner no longer uses it.
for (const entry of registry.values()) {
  if (entry.ownerKind !== "raw" || entry.isNew) continue;
  const ownerUsed = usageByRawPack.get(entry.ownerPack)?.has(entry.hash) ?? false;
  if (ownerUsed) continue;
  const nextOwner = rawNames.find((name) => usageByRawPack.get(name)?.has(entry.hash));
  if (nextOwner) {
    entry.ownerPack = nextOwner;
    entry.ownerManifest = `manifest-${nextOwner}.json`;
  }
}

const schemaOut: Record<string, any> = {
  "manifest.json": { schemaVersion: 2, status: oldCore.status, cacheName: oldCore.cacheName, packs: {} },
  "manifest-extras.json": { schemaVersion: 2, status: oldExtras.status, cacheName: oldExtras.cacheName, packs: {} },
  "manifest-essential.json": { schemaVersion: 2, status: oldEssential.status, cacheName: oldEssential.cacheName, packs: {} },
};
for (const spec of packSpecs) {
  if (spec.kind !== "schema") continue;
  const oldPack =
    spec.manifest === "manifest.json"
      ? oldCore.packs[spec.packId]
      : spec.manifest === "manifest-extras.json"
        ? oldExtras.packs[spec.packId]
        : oldEssential.packs[spec.packId];
  if (!oldPack) throw new Error(`missing old pack ${spec.packId}`);
  const clips: Record<string, any> = {};
  const cues: Record<string, string[]> = {};
  for (const cue of spec.cues) {
    cues[cue.cue] = cue.parts.map((item) => {
      const entry = registry.get(`${item.lang}:${item.hash}`)!;
      if (!entry.schemaMeta) throw new Error(`schema clip metadata missing for ${item.lang}:${item.hash}`);
      clips[entry.clipId] = entry.schemaMeta;
      return entry.clipId;
    });
  }
  const basePack = {
    language: oldPack.language,
    voice: oldPack.voice,
    legacyPackId: oldPack.legacyPackId,
  };
  const revision = packRevisionOf({ ...basePack, clips, cues } as any);
  schemaOut[spec.manifest].packs[spec.packId] = {
    ...basePack,
    revision,
    clips,
    cues,
  };
}
// Ensure any schema clip used by a treasury pack remains in its owner schema pack.
for (const entry of registry.values()) {
  if (entry.ownerKind !== "schema" || !entry.schemaMeta) continue;
  for (const spec of packSpecs) {
    if (spec.kind !== "raw") continue;
    if (!spec.occurrences.some((occ) => occ.lang === entry.lang && occ.hash === entry.hash)) continue;
    const manifest = schemaOut[entry.ownerManifest];
    const pack = manifest.packs[entry.ownerPack];
    if (!pack) throw new Error(`owner schema pack missing ${entry.ownerManifest}:${entry.ownerPack}`);
    if (!pack.clips[entry.clipId]) {
      pack.clips[entry.clipId] = entry.schemaMeta;
      const revision = packRevisionOf({
        language: pack.language,
        voice: pack.voice,
        legacyPackId: pack.legacyPackId,
        clips: pack.clips,
        cues: pack.cues,
      } as any);
      pack.revision = revision;
    }
  }
}

const rawOut: Record<string, any> = {};
for (const spec of packSpecs) {
  if (spec.kind !== "raw") continue;
  const old = oldRaw[spec.pack]!;
  const clips: Record<string, any> = {};
  const reused: any[] = [];
  let usedNew = false;
  for (const occ of spec.occurrences) {
    const entry = registry.get(`${occ.lang}:${occ.hash}`)!;
    if (entry.isNew) usedNew = true;
    if (entry.ownerKind === "raw" && entry.ownerPack === spec.pack && entry.rawMeta) {
      clips[entry.clipId] = entry.rawMeta;
    }
    let source: string;
    if (entry.ownerKind === "raw") {
      source = `pack:${entry.ownerPack}:${entry.firstUnitId ?? `${entry.ownerPack}-${entry.hash.slice(0, 16)}`}`;
    } else {
      source = `committed:src/lib/tts/${entry.ownerManifest}:${entry.ownerPack}`;
    }
    reused.push({
      unitId: occ.unitId,
      cue: occ.cue,
      lang: occ.lang,
      textHash: occ.hash,
      clipId: entry.clipId,
      file: entry.file,
      sha256: entry.sha256,
      source,
      sourceCue: null,
    });
  }
  const provenance = usedNew
    ? { ...synthMeta.provenance, segment_gap_s: 0 }
    : old.provenance;
  rawOut[spec.manifest] = {
    pack: old.pack,
    reused,
    segment_gap_s: old.segment_gap_s,
    voices: old.voices,
    provenance,
    clips,
  };
}

writeFileSync("src/lib/tts/manifest.json", JSON.stringify(schemaOut["manifest.json"], null, 2) + "\n");
writeFileSync("src/lib/tts/manifest-extras.json", JSON.stringify(schemaOut["manifest-extras.json"], null, 1) + "\n");
writeFileSync("src/lib/tts/manifest-essential.json", JSON.stringify(schemaOut["manifest-essential.json"], null, 1) + "\n");
for (const name of rawNames) {
  writeFileSync(`src/lib/tts/manifest-${name}.json`, JSON.stringify(rawOut[`manifest-${name}.json`], null, 2) + "\n");
}

// Collect all files referenced by any of the nine manifests, then delete only unreferenced MP3s.
const referenced = new Set<string>();
let rawEntryCount = 0;
const allManifests = [
  schemaOut["manifest.json"],
  schemaOut["manifest-extras.json"],
  schemaOut["manifest-essential.json"],
  ...rawNames.map((name) => rawOut[`manifest-${name}.json`]),
];
for (const manifest of allManifests) {
  if (manifest.packs) {
    for (const pack of Object.values<any>(manifest.packs))
      for (const clip of Object.values<any>(pack.clips)) {
        rawEntryCount += 1;
        referenced.add(clip.file);
      }
  } else {
    for (const clip of Object.values<any>(manifest.clips ?? {})) {
      rawEntryCount += 1;
      referenced.add(clip.file);
    }
    for (const entry of manifest.reused ?? []) referenced.add(entry.file);
  }
}
const physical = new Set<string>();
const walk = (dir: string) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (entry.isFile() && entry.name.endsWith(".mp3"))
      physical.add(relative(audioRoot, path).split(sep).join("/"));
  }
};
walk(audioRoot);
const missingFiles = [...referenced].filter((file) => !physical.has(file));
const orphanFiles = [...physical].filter((file) => !referenced.has(file));
for (const file of missingFiles) console.error(`MISSING ${file}`);
const removed: string[] = [];
for (const file of orphanFiles) {
  const path = join(audioRoot, file);
  unlinkSync(path);
  removed.push(file);
}
console.log(`APPLIED rawEntries=${rawEntryCount} referenced=${referenced.size} physicalBefore=${physical.size} deletedOrphans=${removed.length} physicalAfter=${physical.size - removed.length}`);
if (removed.length) console.log(`DELETED ${removed.slice(0, 10).join(",")}${removed.length > 10 ? `,+${removed.length - 10}` : ""}`);
console.log(`SYNTH_CLIPS ${synthMeta.clips.length} NEW_REGISTRY ${[...registry.values()].filter((e) => e.isNew).length}`);

// Report test-relevant aggregate stats.
for (const name of ["manifest-rites.json", "manifest-litanies.json"]) {
  const data = name === "manifest-rites.json" ? rawOut[name] : rawOut[name];
  const stats: Record<string, { count: number; bytes: number }> = {};
  for (const lang of ["en", "la"]) {
    const ids = new Set<string>();
    for (const clip of Object.values<any>(data.clips ?? {})) if (clip.lang === lang) ids.add(clip.id);
    for (const entry of data.reused ?? []) if (entry.lang === lang) ids.add(entry.clipId);
    const known = new Map<string, number>();
    for (const manifest of allManifests) {
      if (manifest.packs) {
        for (const pack of Object.values<any>(manifest.packs))
          for (const [id, clip] of Object.entries<any>(pack.clips)) if (!known.has(id)) known.set(id, clip.bytes);
      } else {
        for (const [id, clip] of Object.entries<any>(manifest.clips ?? {})) if (!known.has(id)) known.set(id, clip.bytes);
      }
    }
    stats[lang] = { count: ids.size, bytes: [...ids].reduce((sum, id) => sum + (known.get(id) ?? 0), 0) };
  }
  console.log(`STATS ${name} ${JSON.stringify(stats)}`);
}
let treasuryUnique = 0;
for (const name of rawNames) {
  const data = rawOut[`manifest-${name}.json`];
  treasuryUnique += Object.keys(data.clips ?? {}).length;
}
console.log(`TREASURY_RAW_CLIPS_TOTAL ${treasuryUnique}`);
