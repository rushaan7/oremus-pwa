import { createHash } from "node:crypto";
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { latinToIpa } from "./latin-g2p";
import { sanitizeSpeakable } from "./sanitize";

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const manifests = [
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
type Existing = { clipId: string; file: string; sha256: string };
const byLang: Record<"en" | "la", Map<string, Existing>> = {
  en: new Map(),
  la: new Map(),
};
let rawEntries = 0;
const referencedFiles = new Set<string>();
for (const name of manifests) {
  const manifest = JSON.parse(readFileSync(`src/lib/tts/${name}`, "utf8"));
  const packs = manifest.packs ?? { imported: { clips: manifest.clips ?? {}, language: undefined } };
  for (const [packId, pack] of Object.entries<any>(packs)) {
    const packLang = pack.language ?? pack.lang ?? (packId.endsWith("-la") ? "la" : packId.endsWith("-en") ? "en" : undefined);
    for (const [clipId, clip] of Object.entries<any>(pack.clips ?? {})) {
      const lang = clip.lang ?? packLang;
      if (!clip.textHash || (lang !== "la" && lang !== "en")) continue;
      rawEntries += 1;
      if (clip.file) referencedFiles.add(clip.file);
      if (!byLang[lang].has(clip.textHash))
        byLang[lang].set(clip.textHash, {
          clipId: clip.id ?? clipId,
          file: clip.file,
          sha256: clip.sha256,
        });
    }
  }
}
const audioRoot = "public/audio/tts";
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
const missingFiles = [...referencedFiles].filter((f) => !physical.has(f));
const orphanFiles = [...physical].filter((f) => !referencedFiles.has(f));
console.log(
  `COMMITTED raw=${rawEntries} unique=${referencedFiles.size} physical=${physical.size} missing=${missingFiles.length} orphan=${orphanFiles.length}`,
);
if (orphanFiles.length) console.log(`ORPHAN_FILES ${orphanFiles.slice(0, 10).join(",")}${orphanFiles.length > 10 ? `,+${orphanFiles.length - 10}` : ""}`);

type NewUnit = { pack: string; unitId: string; cue: string; lang: "en" | "la"; text: string };
const newUnits: NewUnit[] = [];
const unknownLatin = new Set<string>();
const seen = new Set<string>();
function add(pack: string, lang: "en" | "la", raw: string, unitId: string) {
  const text = sanitizeSpeakable(pack === "exorcism" ? raw.replace(/\bN\.\s*/g, "") : raw);
  if (!text) return;
  const textHash = hash(text);
  const key = `${pack}:${lang}:${textHash}`;
  if (byLang[lang].has(textHash) || seen.has(key)) return;
  seen.add(key);
  if (lang === "la") {
    try {
      latinToIpa(text);
    } catch (e: any) {
      const match = /unknown Latin word: (\S+)/.exec(String(e?.message ?? e));
      if (match) unknownLatin.add(match[1]!.toLowerCase());
    }
  }
  newUnits.push({
    pack,
    unitId,
    cue: `cue:${pack}:${unitId}:${lang}:${hash([textHash]).slice(0, 16)}`,
    lang,
    text,
  });
}

// rosary-core (core-prayers + mysteries)
const core = JSON.parse(readFileSync("public/data/starter/core-prayers.json", "utf8"));
for (const prayer of Object.values<any>(core.prayers ?? {})) {
  for (const [index, line] of (prayer.lines ?? []).entries()) {
    for (const lang of ["en", "la"] as const)
      if (line[lang]) add("rosary-core", lang, line[lang], `${prayer.id}:${lang}:${index}`);
  }
}
const rosary = JSON.parse(readFileSync("public/data/starter/rosary.json", "utf8"));
for (const set of Object.values<any>(rosary.sets ?? {})) {
  for (const mystery of set.mysteries ?? []) {
    const title = mystery.title?.["en"] ?? mystery.name?.["en"] ?? "";
    if (title) add("rosary-core", "en", title, `mystery:${mystery.id}:en`);
    const titleLa = mystery.title?.["la"] ?? mystery.name?.["la"] ?? "";
    if (titleLa) add("rosary-core", "la", titleLa, `mystery:${mystery.id}:la`);
  }
}
// rosary-extras (core Loreto)
const litany = core.litanies["litany-of-loreto"];
for (const section of litany.sections)
  for (const [index, petition] of section.petitions.entries()) {
    for (const lang of ["en", "la"] as const) {
      add("rosary-extras", lang, petition.call[lang], `litany-of-loreto-${lang}-call-${index}`);
      add("rosary-extras", lang, petition.response[lang], `litany-of-loreto-${lang}-response-${index}`);
    }
  }
for (const lang of ["en", "la"] as const) {
  add("rosary-extras", lang, litany.concludingVersicle[lang], "litany-of-loreto-concluding-versicle");
  add("rosary-extras", lang, litany.concludingResponse[lang], "litany-of-loreto-concluding-response");
  for (const [index, line] of litany.concludingCollect.lines.entries())
    add("rosary-extras", lang, line[lang], `litany-of-loreto-collect-${index}`);
}

const treasury = JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8"));
for (const item of treasury.items.filter((i: { category: string }) => i.category === "essential")) {
  item.sections.forEach((section: any, si: number) => {
    (section.lines?.en ?? []).forEach((line: string, li: number) =>
      add("prayers-essential", "en", line, `${item.slug}-s${si}-l${li}`),
    );
    (section.lines?.la ?? []).forEach((line: string, li: number) =>
      add("prayers-essential", "la", line, `${item.slug}-s${si}-l${li}`),
    );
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
        (lines.la ?? []).forEach((line: string, li: number) =>
          add(packName, "la", line, `${item.slug}-s${si}-l${li}${gender ? `-${gender}` : ""}`),
        );
        (lines.en ?? []).forEach((line: string, li: number) =>
          add(packName, "en", line, `${item.slug}-s${si}-l${li}${gender ? `-${gender}` : ""}`),
        );
      }
    });
  }
}

const byPack: Record<string, { en: number; la: number; total: number }> = {};
for (const unit of newUnits) {
  const entry = (byPack[unit.pack] ??= { en: 0, la: 0, total: 0 });
  entry[unit.lang] += 1;
  entry.total += 1;
}
console.log(`NEW_UNITS total=${newUnits.length} ${JSON.stringify(byPack)}`);
console.log(`UNKNOWN_LATIN count=${unknownLatin.size} ${[...unknownLatin].sort().join(",")}`);
mkdirSync("scripts/tts/.out", { recursive: true });
writeFileSync(
  "scripts/tts/.out/wave2-missing.json",
  JSON.stringify(
    {
      committed: {
        rawEntries,
        uniqueFiles: referencedFiles.size,
        physical: physical.size,
        missingFiles,
        orphanFiles,
      },
      newUnits,
      unknownLatin: [...unknownLatin].sort(),
    },
    null,
    2,
  ) + "\n",
);
