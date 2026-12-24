import { createHash } from "node:crypto"; import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { latinToIpa } from "./latin-g2p";
type Unit={id:string;lang:string;text:string;hash:string;ipa?:string};
type PrayerLine={en:string;la:string;laAccented?:string};
type CorePrayers={prayers?:Record<string,{id:string;lines?:PrayerLine[]}>};
type LocalizedText={en?:string;la?:string};
type Mystery={id:string;title?:LocalizedText;name?:LocalizedText};
type Rosary={sets?:Record<string,{mysteries?:Mystery[]}>};
const units=new Map<string,Unit>(); const stress:string[]=[];
function add(id:string,lang:string,text:string,accented?:string){ if(!text) return; const hash=createHash("sha256").update(text).digest("hex"); const key=`${lang}:${hash}`; if(!units.has(key)) units.set(key,{id,lang,text,hash,ipa:lang==="la"?latinToIpa(text,accented):undefined}); if(lang==="la"&&!accented) stress.push(text); }
const core=JSON.parse(readFileSync("public/data/starter/core-prayers.json","utf8")) as CorePrayers;
for(const p of Object.values(core.prayers??{})){ const lines=p.lines; if(lines){ lines.forEach((l,i)=>{add(`${p.id}:en:${i}`,"en",l.en);add(`${p.id}:la:${i}`,"la",l.la,l.laAccented)}); } }
const ros=JSON.parse(readFileSync("public/data/starter/rosary.json","utf8")) as Rosary;
for(const set of Object.values(ros.sets??{})) for(const m of set.mysteries??[]){ add(`mystery:${m.id}:en`,"en",m.title?.en??m.name?.en??""); add(`mystery:${m.id}:la`,"la",m.title?.la??m.name?.la??""); }
mkdirSync("scripts/tts/.out",{recursive:true});
const arr=[...units.values()]; writeFileSync("scripts/tts/.out/units.json",JSON.stringify(arr,null,1));
writeFileSync("scripts/tts/.out/stress-review.txt",[...new Set(stress)].join("\n"));
console.log(`EN ${arr.filter(u=>u.lang==="en").length} LA ${arr.filter(u=>u.lang==="la").length} missingIPA ${arr.filter(u=>u.lang==="la"&&!u.ipa).length} stress ${new Set(stress).size}`);

// --- Schema v2 dry-run parity: builder must reproduce rosary-core exactly ---
import {
  buildManifest,
  buildPack,
  clipIdOf,
  cueKeyOf,
  textHashOf,
  type ClipMeta,
  type PackManifest,
  type TtsManifest,
} from "./manifest-builder";
import { sanitizeSpeakable } from "./sanitize";

const existing = JSON.parse(
  readFileSync("src/lib/tts/manifest.json", "utf8"),
) as TtsManifest;
const rebuiltPacks: Record<string, PackManifest> = {};
for (const lang of ["en", "la"] as const) {
  const packId = `rosary-core-${lang}`;
  const pack = existing.packs[packId]!;
  const clipByTextHash = new Map<string, [string, ClipMeta]>();
  for (const [clipId, clip] of Object.entries(pack.clips))
    clipByTextHash.set(clip.textHash, [clipId, clip]);
  const clips: Record<string, ClipMeta> = {};
  const cues: Record<string, string[]> = {};
  const clipFor = (text: string) => {
    const spoken = sanitizeSpeakable(text) ?? text;
    const found = clipByTextHash.get(textHashOf(spoken));
    if (!found) throw new Error(`parity: no existing clip for ${spoken}`);
    const [clipId, clip] = found;
    if (clipId !== clipIdOf(lang, pack.voice, clip.textHash, clip.sha256))
      throw new Error(`parity: clip id drift for ${clipId}`);
    clips[clipId] = clip;
    return clipId;
  };
  for (const prayer of Object.values(core.prayers ?? {})) {
    const texts = (prayer.lines ?? []).map((line) => line[lang]);
    cues[
      cueKeyOf("prayer", prayer.id, lang, texts.map((t) => textHashOf(sanitizeSpeakable(t) ?? t)))
    ] = texts.map(clipFor);
  }
  for (const set of Object.values(ros.sets ?? {}))
    for (const mystery of set.mysteries ?? []) {
      const title = mystery.title?.[lang] ?? mystery.name?.[lang] ?? "";
      // Announcement cue hash is the title textHash16 (PR #10 format).
      cues[
        `cue:announcement:rosary:${mystery.id}:${lang}:${textHashOf(sanitizeSpeakable(title) ?? title).slice(0, 16)}`
      ] = [clipFor(title)];
    }
  rebuiltPacks[packId] = buildPack({
    language: pack.language,
    voice: pack.voice,
    legacyPackId: pack.legacyPackId,
    revision: pack.revision,
    clips,
    cues,
  });
}
const rebuilt = buildManifest(rebuiltPacks, existing.status);
const canonical = (value: unknown): string =>
  Array.isArray(value)
    ? `[${value.map(canonical).join(",")}]`
    : value && typeof value === "object"
      ? `{${Object.entries(value as Record<string, unknown>)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
          .join(",")}}`
      : JSON.stringify(value);
if (canonical(rebuilt) !== canonical(existing)) {
  for (const packId of Object.keys(existing.packs)) {
    const a = existing.packs[packId]!;
    const b = rebuilt.packs[packId]!;
    for (const section of ["clips", "cues"] as const) {
      const onlyA = Object.keys(a[section]).filter((k) => !(k in b[section]));
      const onlyB = Object.keys(b[section]).filter((k) => !(k in a[section]));
      const changed = Object.keys(a[section]).filter(
        (k) => k in b[section] && canonical(a[section][k]) !== canonical(b[section][k]),
      );
      if (onlyA.length || onlyB.length || changed.length)
        console.error(packId, section, { onlyA, onlyB, changed });
    }
  }
  throw new Error("rosary-core schema v2 parity drift detected");
}
console.log("rosary-core schema v2 parity: zero drift (clips, cues, hashes)");
