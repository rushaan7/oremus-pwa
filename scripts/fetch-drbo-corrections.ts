/**
 * Fetch the Douay-Rheims Psalms from DRBO and produce a list of confirmed
 * extraction-typo corrections for the bundled DRC starter Bible.
 *
 * Usage: npx tsx scripts/fetch-drbo-corrections.ts [--write]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const WRITE = process.argv.includes("--write");
const HEBREW_LETTERS = new Set([
  "ALEPH", "BETH", "GIMEL", "DALETH", "HE", "VAU", "ZAIN", "HETH", "TETH",
  "JOD", "CAPH", "LAMED", "MEM", "NUN", "SAMECH", "AIN", "PHE", "SADE",
  "COPH", "RES", "SIN", "TAU",
]);

interface BibleStarter {
  versions: { DRC: { PSA: Record<string, string[]> } };
}

function decode(text: string): string {
  return text
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function norm(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’‘]/g, "'")
    .toLowerCase()
    .match(/[a-z0-9]+(?:'[a-z0-9]+)*/g)
    ?.join(" ") ?? "";
}

async function fetchPsalm(id: number): Promise<Record<number, string>> {
  const url = `https://www.drbo.org/chapter/21${String(id).padStart(3, "0")}.htm`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  const html = await res.text();
  const start = html.indexOf("<td class=textarea");
  const end = html.indexOf("</td>", start);
  const body = html.slice(start, end);
  const verseRe =
    /<a class=vn href="[^"]*l=(\d+)-#x">[^<]*<\/a>([\s\S]*?)(?=<a class=vn |<\/p>|<p class=note|$)/g;
  const verses: Record<number, string> = {};
  let match: RegExpExecArray | null;
  while ((match = verseRe.exec(body))) {
    const number = Number(match[1]);
    const text = decode(match[2] ?? "");
    if (text) verses[number] = text;
  }
  return verses;
}

async function main() {
  const starterPath = "public/data/bible/starter.json";
  const starter = JSON.parse(readFileSync(starterPath, "utf8")) as BibleStarter;
  const drc = starter.versions.DRC.PSA;
  const corrections: { psalm: number; verse: number; from: string; to: string }[] = [];
  const skipped: { psalm: number; reason: string }[] = [];
  const skipVariants = new Set(["17:23", "36:18"]);
  let existingCorrections: typeof corrections = [];
  try {
    existingCorrections =
      (
        JSON.parse(
          readFileSync("scripts/data/office-psalter-drc-corrections.json", "utf8"),
        ) as { corrections?: typeof corrections }
      ).corrections ?? [];
  } catch {
    existingCorrections = [];
  }

  for (let start = 1; start <= 150; start += 8) {
    const batch: Promise<void>[] = [];
    for (let p = start; p < Math.min(151, start + 8); p++) {
      batch.push(
        (async () => {
          const drbo = await fetchPsalm(p);
          const starterVerses = drc[String(p)] ?? [];
          const keys = Object.keys(drbo).map(Number).sort((a, b) => a - b);
          if (
            keys.length !== starterVerses.length ||
            keys.some((verse, index) => verse !== index + 1)
          ) {
            skipped.push({
              psalm: p,
              reason: `DRBO verse keys ${keys.length} (${keys[0]}..${keys[keys.length - 1]}) vs starter ${starterVerses.length}`,
            });
            return;
          }
          for (let v = 1; v <= starterVerses.length; v++) {
            const original = starterVerses[v - 1] ?? "";
            if (skipVariants.has(`${p}:${v}`)) continue;
            const latinLetter = original.match(/^([A-Z]{2,8})\.\s+(.*)$/);
            const prefix =
              latinLetter && HEBREW_LETTERS.has(latinLetter[1]!) &&
              !new RegExp(`^${latinLetter[1]}\\b`).test(drbo[v] ?? "")
                ? `${latinLetter[1]}. `
                : "";
            const baseText = prefix ? latinLetter![2]! : original;
            const drboText = drbo[v] ?? "";
            if (norm(baseText) !== norm(drboText)) {
              corrections.push({
                psalm: p,
                verse: v,
                from: original,
                to: `${prefix}${drboText}`,
              });
            }
          }
        })(),
      );
    }
    await Promise.all(batch);
  }
  const merged = new Map(
    existingCorrections.map((entry) => [
      `${entry.psalm}:${entry.verse}`,
      entry,
    ]),
  );
  for (const entry of corrections) {
    merged.set(`${entry.psalm}:${entry.verse}`, entry);
  }
  const finalCorrections = [...merged.values()].sort(
    (a, b) => a.psalm - b.psalm || a.verse - b.verse,
  );
  skipped.sort((a, b) => a.psalm - b.psalm);

  mkdirSync("scripts/data", { recursive: true });
  writeFileSync(
    "scripts/data/office-psalter-drc-corrections.json",
    JSON.stringify({ corrections: finalCorrections, skipped }, null, 2) + "\n",
  );
  writeFileSync(
    "docs/OFFICE_PSALTER_DRBO_CORRECTIONS.md",
    [
      "# DRC starter Psalm extraction-typo corrections (confirmed against DRBO)",
      "",
      `- Confirmed corrections: ${finalCorrections.length}`,
      `- Skipped psalms (DRBO verse-number offset): ${skipped.map((s) => s.psalm).join(", ") || "none"}`,
      "",
      ...finalCorrections.map(
        (c) =>
          `- Psalm ${c.psalm}:${c.verse}\n  - before: ${c.from}\n  - after: ${c.to}`,
      ),
      "",
    ].join("\n"),
  );

  if (WRITE) {
    for (const correction of finalCorrections) {
      const verses = drc[String(correction.psalm)];
      const current = verses?.[correction.verse - 1];
      if (current === correction.to) continue;
      if (!verses || current !== correction.from) {
        throw new Error(
          `Correction mismatch for Psalm ${correction.psalm}:${correction.verse}`,
        );
      }
      verses[correction.verse - 1] = correction.to;
    }
    writeFileSync(starterPath, JSON.stringify(starter));
  }
  console.log(
    `DRBO corrections: ${finalCorrections.length}; skipped psalms: ${skipped.length}${WRITE ? " (starter updated)" : ""}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
