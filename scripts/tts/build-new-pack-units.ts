import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { latinToIpa } from "./latin-g2p";
import { sanitizeSpeakable } from "./sanitize";

/**
 * Deduped NEW clips for rosary-extras + prayers-essential.
 * Lines already in rosary-core (exact textHash) are excluded and reused
 * via cue arrays in the emitted manifests.
 */
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const manifest = JSON.parse(readFileSync("src/lib/tts/manifest.json", "utf8"));
const existing: Record<string, Set<string>> = { en: new Set(), la: new Set() };
for (const lang of ["en", "la"])
  for (const clip of Object.values(manifest.packs[`rosary-core-${lang}`].clips) as { textHash: string }[])
    existing[lang]!.add(clip.textHash);

type Unit = { pack: string; lang: string; text: string; hash: string; ipa?: string };
const units = new Map<string, Unit>();
function add(pack: string, lang: string, raw: string, accented?: string) {
  const text = sanitizeSpeakable(raw);
  if (!text) return;
  const textHash = hash(text);
  if (existing[lang]!.has(textHash)) return;
  const key = `${pack}:${lang}:${textHash}`;
  if (units.has(key)) return;
  const acc = accented
    ? sanitizeSpeakable(accented)
    : /[áéíóúýǽ]/.test(text)
      ? text
      : null;
  units.set(key, {
    pack,
    lang,
    text,
    hash: textHash,
    ipa: lang === "la" ? latinToIpa(text, acc ?? undefined) : undefined,
  });
}

const core = JSON.parse(readFileSync("public/data/starter/core-prayers.json", "utf8"));
const litany = core.litanies["litany-of-loreto"];
for (const section of litany.sections)
  for (const petition of section.petitions) {
    add("rosary-extras", "la", petition.call.la, petition.call.laAccented);
    add("rosary-extras", "en", petition.call.en);
    add("rosary-extras", "la", petition.response.la, petition.response.laAccented);
    add("rosary-extras", "en", petition.response.en);
  }
add("rosary-extras", "la", litany.concludingVersicle.la);
add("rosary-extras", "en", litany.concludingVersicle.en);
add("rosary-extras", "la", litany.concludingResponse.la);
add("rosary-extras", "en", litany.concludingResponse.en);
for (const line of litany.concludingCollect.lines) {
  add("rosary-extras", "la", line.la, line.laAccented);
  add("rosary-extras", "en", line.en);
}

const treasury = JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8"));
for (const item of treasury.items.filter((i: { category: string }) => i.category === "essential"))
  for (const section of item.sections) {
    for (const text of section.lines?.la ?? []) add("prayers-essential", "la", text);
    for (const text of section.lines?.en ?? []) add("prayers-essential", "en", text);
  }

const list = [...units.values()];
mkdirSync("scripts/tts/.out", { recursive: true });
writeFileSync("scripts/tts/.out/new-pack-units.json", JSON.stringify(list, null, 1));
for (const pack of ["rosary-extras", "prayers-essential"])
  for (const lang of ["la", "en"])
    console.log(pack, lang, list.filter((u) => u.pack === pack && u.lang === lang).length);
