import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { latinToIpa } from "./latin-g2p";
import { sanitizeSpeakable } from "./sanitize";

/** Parse latin-audition-list.md into synthesis units with Latin IPA. */
const source = readFileSync("scripts/tts/latin-audition-list.md", "utf8");
let lang = "";
const units: { id: string; lang: string; text: string; ipa?: string }[] = [];
for (const line of source.split("\n")) {
  if (line.startsWith("## Latin")) lang = "la";
  else if (line.startsWith("## English")) lang = "en";
  const match = line.match(/^\d+\.\s+(.+)$/);
  if (!match || !lang) continue;
  const text = sanitizeSpeakable(match[1]!) ?? match[1]!;
  const accented = /[áéíóúýǽ]/.test(text) ? text : undefined;
  units.push({
    id: `audition-${lang}-${units.filter((u) => u.lang === lang).length + 1}`,
    lang,
    text,
    ipa: lang === "la" ? latinToIpa(text, accented) : undefined,
  });
}
mkdirSync("scripts/tts/.out", { recursive: true });
writeFileSync("scripts/tts/.out/audition-units.json", JSON.stringify(units, null, 1));
console.log(
  `audition units LA ${units.filter((u) => u.lang === "la").length} EN ${units.filter((u) => u.lang === "en").length}`,
);
