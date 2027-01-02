import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { sanitizeSpeakable } from "./sanitize";
import { latinToIpa } from "./latin-g2p";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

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

const existing = new Set<string>();
for (const name of MANIFESTS) {
  const m = JSON.parse(readFileSync(`src/lib/tts/${name}`, "utf8"));
  if (m.packs) {
    for (const [packId, pack] of Object.entries<any>(m.packs)) {
      const lang = pack.language ?? (packId.endsWith("-la") ? "la" : "en");
      for (const clip of Object.values<any>(pack.clips ?? {})) {
        existing.add(`${lang}:${clip.textHash}`);
      }
    }
  } else if (m.clips) {
    for (const clip of Object.values<any>(m.clips)) {
      existing.add(`${clip.lang}:${clip.textHash}`);
    }
  }
}

function latinIpaWithFallback(text: string): string {
  let current = text;
  for (let attempt = 0; attempt < 64; attempt++) {
    try {
      return latinToIpa(
        current,
        /[\u0300-\u036f]/u.test(current.normalize("NFD")) ? current : undefined,
      );
    } catch (e: any) {
      const m = /unknown Latin word: (\S+)/.exec(String(e?.message ?? e));
      if (!m) throw e;
      const word = m[1]!;
      const vowels = [...word.matchAll(/[aeiouyAEIOUY]/g)];
      if (!vowels.length) throw e;
      let vi = Math.max(0, vowels.length - 2);
      while (
        vi > 0 &&
        ((vowels[vi]![0].toLowerCase() === "u" &&
          word[(vowels[vi]!.index ?? 1) - 1]?.toLowerCase() === "q") ||
          (vowels[vi]!.index === (vowels[vi - 1]!.index ?? 0) + 1 &&
            "aeoAEO".includes(vowels[vi - 1]![0])))
      )
        vi--;
      const v = vowels[vi]!;
      const accented: Record<string, string> = {
        a: "á", e: "é", i: "í", o: "ó", u: "ú", y: "ý",
        A: "Á", E: "É", I: "Í", O: "Ó", U: "Ú", Y: "Ý",
      };
      const stressed =
        word.slice(0, v.index) + accented[v[0]!] + word.slice((v.index ?? 0) + 1);
      current = current.replace(new RegExp(`\\b${word}\\b`), stressed);
    }
  }
  throw new Error(`too many unknown Latin words in: ${text}`);
}

type Unit = { id: string; lang: "en" | "la"; text: string; hash: string; ipa?: string };
const units = new Map<string, Unit>();

function requireUnit(lang: "en" | "la", raw: string, ipa?: () => string): void {
  const text = sanitizeSpeakable(raw);
  if (!text) return;
  const hash = sha(text);
  const key = `${lang}:${hash}`;
  if (existing.has(key) || units.has(key)) return;
  const id = `${lang}:${hash.slice(0, 16)}`;
  units.set(key, { id, lang, text, hash, ...(lang === "la" ? { ipa: ipa!() } : {}) });
}

const core = JSON.parse(readFileSync("public/data/starter/core-prayers.json", "utf8"));
for (const prayer of Object.values<any>(core.prayers ?? {})) {
  for (const line of prayer.lines ?? []) {
    requireUnit("en", line.en);
    requireUnit("la", line.la, () =>
      line.laAccented
        ? latinToIpa(sanitizeSpeakable(line.la) ?? line.la, line.laAccented)
        : latinIpaWithFallback(sanitizeSpeakable(line.la) ?? line.la),
    );
  }
}

const rosary = JSON.parse(readFileSync("public/data/starter/rosary.json", "utf8"));
for (const set of Object.values<any>(rosary.sets ?? {})) {
  for (const mystery of set.mysteries ?? []) {
    const titleEn = mystery.title?.en ?? mystery.name?.en ?? "";
    const titleLa = mystery.title?.la ?? mystery.name?.la ?? "";
    requireUnit("en", titleEn);
    requireUnit("la", titleLa, () => latinIpaWithFallback(sanitizeSpeakable(titleLa) ?? titleLa));
  }
}

const treasury = JSON.parse(readFileSync("public/data/treasury/treasury-pack.json", "utf8"));
for (const item of treasury.items ?? []) {
  if (item.category !== "essential" && item.category !== "eucharistic") continue;
  for (const section of item.sections ?? []) {
    for (const raw of section.lines?.en ?? []) requireUnit("en", raw);
    for (const raw of section.lines?.la ?? []) {
      requireUnit("la", raw, () => latinIpaWithFallback(sanitizeSpeakable(raw) ?? raw));
    }
  }
}

const list = [...units.values()];
writeFileSync("/tmp/provenance-plan.json", JSON.stringify({ units: list }, null, 1));
console.log(`existing keys: ${existing.size}; new units: ${list.length}`);
for (const u of list) console.log(`${u.lang} ${u.hash.slice(0, 12)} ${u.text.slice(0, 72)}`);
