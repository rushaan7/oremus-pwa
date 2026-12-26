import { readFileSync, writeFileSync } from "node:fs";
import { latinToIpa } from "./latin-g2p";
import { sanitizeSpeakable } from "./sanitize";

/** Category breakdown of Treasury Prayers Latin G2P errors. */
type Row = { category: string; slug: string; line: string; error?: string };
const rows: Row[] = [];
function check(category: string, slug: string, raw: string, accented?: string) {
  const spoken = sanitizeSpeakable(raw);
  if (!spoken) return;
  const acc = accented
    ? sanitizeSpeakable(accented)
    : /[áéíóúýǽ]/.test(spoken)
      ? spoken
      : null;
  try {
    latinToIpa(spoken, acc ?? undefined);
    rows.push({ category, slug, line: spoken });
  } catch (error) {
    rows.push({ category, slug, line: spoken, error: String(error) });
  }
}

const core = JSON.parse(
  readFileSync("public/data/starter/core-prayers.json", "utf8"),
);
const litany = core.litanies["litany-of-loreto"];
for (const section of litany.sections)
  for (const petition of section.petitions) {
    check("Core Loreto", "core-loreto-call", petition.call.la, petition.call.laAccented);
    check("Core Loreto", "core-loreto-response", petition.response.la, petition.response.laAccented);
  }
check("Core Loreto", "litany-of-loreto", litany.concludingVersicle.la, litany.concludingVersicle.laAccented);
check("Core Loreto", "litany-of-loreto", litany.concludingResponse.la, litany.concludingResponse.laAccented);
for (const line of litany.concludingCollect.lines)
  check("Core Loreto", "litany-collect", line.la, line.laAccented);

const categoryMap: Record<string, string> = {
  essential: "Essential",
  litany: "Litanies",
  eucharistic: "Eucharistic",
  confession: "Confession",
  stations: "Stations",
  rite: "Rites",
};
const treasury = JSON.parse(
  readFileSync("public/data/treasury/treasury-pack.json", "utf8"),
);
for (const item of treasury.items) {
  const category =
    item.slug === "litany-of-loreto" ? "Core Loreto" : categoryMap[item.category];
  if (!category) continue;
  for (const section of item.sections)
    for (const line of section.lines?.la ?? []) check(category, item.slug, line);
}

let totalErrors = 0;
for (const category of [...new Set(rows.map((r) => r.category))]) {
  const inCategory = rows.filter((r) => r.category === category);
  const errors = inCategory.filter((r) => r.error);
  totalErrors += errors.length;
  console.log(
    `${category}: ${inCategory.length} lines, ${errors.length} G2P errors`,
  );
}
console.log(`TOTAL: ${rows.length} lines, ${totalErrors} G2P errors`);

// ~30-line ready-to-audition Latin list: new Essential vocabulary, saints'
// names, ti+vowel, gn, sc, æ/œ, and the chunked Nicene Creed.
const essential = treasury.items.filter((i: { category: string }) => i.category === "essential");
const lines: string[] = [];
for (const item of essential)
  for (const section of item.sections)
    for (const line of section.lines?.la ?? []) {
      const spoken = sanitizeSpeakable(line);
      if (spoken)
        for (const sentence of spoken.split(/(?<=[.;])\s+/))
          if (sentence.trim()) lines.push(sentence.trim());
    }
const pick = (pattern: RegExp, count: number) =>
  lines.filter((l) => pattern.test(l)).slice(0, count);
const audition = [
  ...new Set([
    ...pick(/Michael|Gabriel|Raphael|Maria|Ioseph|Ioannes/i, 4),
    ...pick(/ti[aeiou]/i, 5),
    ...pick(/gn/i, 4),
    ...pick(/sc[ei]/i, 4),
    ...pick(/[æœ]/i, 5),
    ...lines.filter((l) => l.length > 60 && l.length < 180).slice(0, 10),
    ...lines.filter((l) => l.length >= 40 && l.length < 120).slice(10, 16),
    treasury.items.find((i: { slug: string }) => i.slug === "nicene-creed")
      .sections[0].lines.la[0],
  ]),
].slice(0, 30);
if (process.argv.includes("--write-audition")) writeFileSync(
  "scripts/tts/latin-audition-list.md",
  [
    "# Latin audition list (PR 3a)",
    "",
    "New Essential vocabulary, saints' names, ti+vowel, gn, sc, æ/œ,",
    "and the chunked Nicene Creed (last line). Voice: im_nicola @ 0.90.",
    "",
    ...audition.map((line, i) => `${i + 1}. ${line}`),
    "",
  ].join("\n"),
);
console.log(`audition list: ${audition.length} lines`);
