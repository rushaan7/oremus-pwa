import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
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
const existingByLang: Record<"en" | "la", Set<string>> = { en: new Set(), la: new Set() };
type Lang = "en" | "la";
for (const name of manifests) {
  const manifest = JSON.parse(readFileSync(`src/lib/tts/${name}`, "utf8"));
  const packs = manifest.packs ?? { imported: { clips: manifest.clips ?? {} } };
  for (const [packId, pack] of Object.entries<any>(packs)) {
    const packLang = pack.language ?? pack.lang ?? (packId.endsWith("-la") ? "la" : packId.endsWith("-en") ? "en" : undefined);
    for (const clip of Object.values<any>(pack.clips ?? {})) {
      const lang = clip.lang ?? packLang;
      if (clip.textHash && (lang === "la" || lang === "en")) existingByLang[lang as Lang].add(clip.textHash);
    }
  }
}

type Unit = { pack: string; unitId: string; lang: "en" | "la"; text: string; hash: string; ipa?: string };
const newUnits: Unit[] = [];
const synthUnits = new Map<string, Unit>();
const seen = new Set<string>();
const unknownLatinWords = new Set<string>();

function latinIpaWithFallback(text: string): string {
  let current = text;
  for (let attempt = 0; attempt < 64; attempt++) {
    try {
      return latinToIpa(current, /[\u0300-\u036f]/u.test(current.normalize("NFD")) ? current : undefined);
    } catch (e: any) {
      const match = /unknown Latin word: (\S+)/.exec(String(e?.message ?? e));
      if (!match) throw e;
      const word = match[1]!;
      unknownLatinWords.add(word.toLowerCase());
      const vowels = [...word.matchAll(/[aeiouyAEIOUY]/g)];
      if (!vowels.length) throw e;
      let vi = Math.max(0, vowels.length - 2);
      while (
        vi > 0 &&
        ((vowels[vi]![0].toLowerCase() === "u" && word[(vowels[vi]!.index ?? 1) - 1]?.toLowerCase() === "q") ||
          (vowels[vi]!.index === (vowels[vi - 1]!.index ?? 0) + 1 && "aeoAEO".includes(vowels[vi - 1]![0])))
      )
        vi--;
      const v = vowels[vi]!;
      const accented: Record<string, string> = {
        a: "á", e: "é", i: "í", o: "ó", u: "ú", y: "ý",
        A: "Á", E: "É", I: "Í", O: "Ó", U: "Ú", Y: "Ý",
      };
      const stressed = word.slice(0, v.index) + accented[v[0]!] + word.slice((v.index ?? 0) + 1);
      current = current.replace(new RegExp(`\\b${word}\\b`), stressed);
    }
  }
  throw new Error(`too many unknown Latin words in: ${text}`);
}

function add(pack: string, lang: "en" | "la", raw: string, unitId: string, ipaSource?: string) {
  const text = sanitizeSpeakable(pack === "exorcism" ? raw.replace(/\bN\.\s*/g, "") : raw);
  if (!text) return;
  const textHash = hash(text);
  if (existingByLang[lang].has(textHash)) return;
  const packKey = `${pack}:${lang}:${textHash}`;
  if (seen.has(packKey)) return;
  seen.add(packKey);
  const unit: Unit = { pack, unitId, lang, text, hash: textHash };
  if (lang === "la") {
    if (ipaSource) {
      const accented = sanitizeSpeakable(ipaSource) ?? ipaSource;
      unit.ipa = latinToIpa(accented, accented);
    } else {
      unit.ipa = latinIpaWithFallback(text);
    }
  }
  newUnits.push(unit);
  const globalKey = `${lang}:${textHash}`;
  if (!synthUnits.has(globalKey)) synthUnits.set(globalKey, unit);
}

const core = JSON.parse(readFileSync("public/data/starter/core-prayers.json", "utf8"));
for (const prayer of Object.values<any>(core.prayers ?? {})) {
  for (const [index, line] of (prayer.lines ?? []).entries()) {
    for (const lang of ["en", "la"] as const) {
      if (!line[lang]) continue;
      add("rosary-core", lang, line[lang], `${prayer.id}:${lang}:${index}`, lang === "la" ? line.laAccented : undefined);
    }
  }
}
const rosary = JSON.parse(readFileSync("public/data/starter/rosary.json", "utf8"));
for (const set of Object.values<any>(rosary.sets ?? {})) {
  for (const mystery of set.mysteries ?? []) {
    const titleEn = mystery.title?.en ?? mystery.name?.en ?? "";
    if (titleEn) add("rosary-core", "en", titleEn, `mystery:${mystery.id}:en`);
    const titleLa = mystery.title?.la ?? mystery.name?.la ?? "";
    if (titleLa) add("rosary-core", "la", titleLa, `mystery:${mystery.id}:la`);
  }
}

const litany = core.litanies["litany-of-loreto"];
for (const section of litany.sections)
  for (const [index, petition] of section.petitions.entries())
    for (const lang of ["en", "la"] as const) {
      add("rosary-extras", lang, petition.call[lang], `litany-of-loreto-${lang}-call-${index}`, lang === "la" ? petition.call.laAccented : undefined);
      add("rosary-extras", lang, petition.response[lang], `litany-of-loreto-${lang}-response-${index}`, lang === "la" ? petition.response.laAccented : undefined);
    }
for (const lang of ["en", "la"] as const) {
  add("rosary-extras", lang, litany.concludingVersicle[lang], "litany-of-loreto-concluding-versicle");
  add("rosary-extras", lang, litany.concludingResponse[lang], "litany-of-loreto-concluding-response");
  for (const [index, line] of litany.concludingCollect.lines.entries())
    add("rosary-extras", lang, line[lang], `litany-of-loreto-collect-${index}`, lang === "la" ? line.laAccented : undefined);
}

const treasury = JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8"));
for (const item of treasury.items.filter((i: { category: string }) => i.category === "essential")) {
  item.sections.forEach((section: any, si: number) => {
    (section.lines?.la ?? []).forEach((line: string, li: number) => add("prayers-essential", "la", line, `${item.slug}-s${si}-l${li}`));
    (section.lines?.en ?? []).forEach((line: string, li: number) => add("prayers-essential", "en", line, `${item.slug}-s${si}-l${li}`));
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
console.log(`NEW_UNITS total=${newUnits.length} synth=${synthUnits.size} ${JSON.stringify(byPack)}`);
console.log(`UNKNOWN_LATIN fallback=${unknownLatinWords.size} ${[...unknownLatinWords].sort().join(",")}`);
mkdirSync("scripts/tts/.out", { recursive: true });
writeFileSync(
  "scripts/tts/.out/wave2-missing.json",
  JSON.stringify(
    {
      newUnits,
      synthUnits: [...synthUnits.values()].map((unit) => ({
        id: `${unit.lang}-${unit.hash.slice(0, 16)}`,
        pack: unit.pack,
        unitId: unit.unitId,
        lang: unit.lang,
        text: unit.text,
        hash: unit.hash,
        ...(unit.ipa ? { ipa: unit.ipa } : {}),
      })),
    },
    null,
    2,
  ) + "\n",
);
