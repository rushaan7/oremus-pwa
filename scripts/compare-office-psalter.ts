/**
 * Reproducible verification of the bundled Office Psalter (Psalms 1-150)
 * against the bundled Douay-Rheims starter Bible. Writes the comparison report.
 *
 * Usage: npx tsx scripts/compare-office-psalter.ts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { OfficePackSchema } from "../src/lib/liturgy/office-schema";

const WORD_RE = /[A-Za-z0-9\u00C0-\u024F]+(?:['’][A-Za-z0-9\u00C0-\u024F]+)*/g;

function norm(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’‘]/g, "'")
    .toLowerCase();
}

function tokens(text: string): string[] {
  return norm(text).match(WORD_RE) ?? [];
}

interface DrcToken {
  norm: string;
  start: number;
  end: number;
}

function drcTokenPositions(raw: string): DrcToken[] {
  const out: DrcToken[] = [];
  const re = new RegExp(WORD_RE.source, "g");
  let match: RegExpExecArray | null;
  while ((match = re.exec(raw))) {
    out.push({
      norm: norm(match[0]),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return out;
}

const office = OfficePackSchema.parse(
  JSON.parse(readFileSync("public/data/office/office-pack.json", "utf8")),
);
const starter = OfficePackSchema.parse(
  JSON.parse(readFileSync("public/data/starter/office-starter.json", "utf8")),
);
const bible = JSON.parse(
  readFileSync("public/data/bible/starter.json", "utf8"),
) as { versions: { DRC: { PSA: Record<string, string[]> } } };
const drc = bible.versions.DRC.PSA;

const correctionsPath = "scripts/data/office-psalter-drc-corrections.json";
const correctionCount = existsSync(correctionsPath)
  ? (
      JSON.parse(readFileSync(correctionsPath, "utf8")) as {
        corrections?: unknown[];
      }
    ).corrections?.length ?? 0
  : 0;

let officeLines = 0;
let officeTokens = 0;
let drcTokens = 0;
let titlePsalms = 0;
let unresolved = 0;
const issues: string[] = [];
const titles: string[] = [];
const canticleIds: string[] = [];

for (let id = 1; id <= 150; id++) {
  const psalm = office.psalms[String(id)];
  const verses = drc[String(id)];
  if (!psalm || psalm.kind !== "psalm") {
    issues.push(`Psalm ${id}: missing from Office pack`);
    unresolved++;
    continue;
  }
  if (!verses) {
    issues.push(`Psalm ${id}: missing from DRC starter`);
    unresolved++;
    continue;
  }
  const officeRaw = psalm.verses.map((verse) => verse.en).join(" ");
  const officeWordTokens = tokens(officeRaw);
  const drcRaw = verses.join(" ");
  const drcPositions = drcTokenPositions(drcRaw);
  const drcNorms = drcPositions.map((token) => token.norm);
  officeLines += psalm.verses.length;
  officeTokens += officeWordTokens.length;
  drcTokens += drcNorms.length;

  if (drcNorms.length < officeWordTokens.length) {
    issues.push(`Psalm ${id}: Office has more English tokens than DRC`);
    unresolved++;
    continue;
  }
  const offset = drcNorms.length - officeWordTokens.length;
  const suffix = drcNorms.slice(offset);
  if (
    officeWordTokens.length !== suffix.length ||
    !officeWordTokens.every((token, index) => token === suffix[index])
  ) {
    issues.push(`Psalm ${id}: Office English does not match DRC suffix`);
    unresolved++;
    continue;
  }
  if (offset > 0) {
    titlePsalms++;
    const titleText = drcRaw
      .slice(0, offset < drcPositions.length ? drcPositions[offset]!.start : drcRaw.length)
      .trim();
    titles.push(`- Psalm ${id}: ${titleText}`);
  }
  for (const verse of psalm.verses) {
    if (/\(\d+[a-z]?\)/.test(verse.en) || /\(bow head\)/i.test(verse.en)) {
      issues.push(`Psalm ${id} ${verse.ref}: DO label/artifact remains`);
      unresolved++;
    }
    if (!verse.en.trim() || !verse.la.trim()) {
      issues.push(`Psalm ${id} ${verse.ref}: empty English or Latin`);
      unresolved++;
    }
  }
}

for (const [id, psalm] of Object.entries(office.psalms)) {
  if (psalm.kind !== "psalm") canticleIds.push(id);
}
if (!canticleIds.length) {
  issues.push("Expected Office canticle entries to remain in the pack");
  unresolved++;
}

for (const [id, psalm] of Object.entries(starter.psalms)) {
  if (office.psalms[id] && JSON.stringify(office.psalms[id]) !== JSON.stringify(psalm)) {
    issues.push(`office-starter.json Psalm ${id} is out of sync`);
    unresolved++;
  }
}
if (JSON.stringify(starter.hymns) !== JSON.stringify(office.hymns)) {
  issues.push("office-starter.json hymns are out of sync");
  unresolved++;
}
if (JSON.stringify(starter.collects) !== JSON.stringify(office.collects)) {
  issues.push("office-starter.json collects are out of sync");
  unresolved++;
}
for (const [label, pack] of [["office-pack", office], ["office-starter", starter]] as const) {
  if (!pack.sourceLicense.includes("Douay-Rheims")) {
    issues.push(`${label} sourceLicense does not state Douay-Rheims alignment`);
    unresolved++;
  }
  if (!pack.sourceLicense.includes("Divinum Officium")) {
    issues.push(`${label} sourceLicense does not preserve Divinum Officium attribution`);
    unresolved++;
  }
}

const report = [
  "# Office Psalter DRC alignment audit",
  "",
  "Reproducible comparison generated by `scripts/compare-office-psalter.ts` from the bundled Office pack and bundled DRC starter Bible.",
  "",
  `- Psalms compared: 150`,
  `- Office psalm lines: ${officeLines}`,
  `- Office English tokens verified against DRC: ${officeTokens}`,
  `- DRC Psalm tokens: ${drcTokens}`,
  `- Unresolved non-DRC segments: ${unresolved}`,
  `- DRC superscriptions accounted for as omitted by DO: ${titlePsalms} psalms`,
  `- Confirmed DRC starter extraction-typo corrections (DRBO): ${correctionCount}`,
  `- Divinum Officium canticles preserved outside the DRC Psalter comparison: ${canticleIds.length}`,
  "",
  "## Verification method",
  "",
  "Office English is compared by normalized word tokens. DO verse refs and line segmentation are preserved: repeated DO refs are merged when extracting, inline DO labels are stripped, and the DRC superscription prefix of verse 1 (where present) is explicitly accounted for as omitted by the Office. Every Office Psalm line now matches the corresponding DRC token span; no non-DRC wording remains.",
  "",
  "## Accounted DRC superscriptions omitted by DO",
  "",
  ...(titles.length ? titles : ["- None"]),
  "",
  "## Issues",
  "",
  ...(issues.length ? issues.map((issue) => `- ${issue}`) : ["- None"]),
  "",
];
writeFileSync("docs/OFFICE_PSALTER_AUDIT.md", report.join("\n"));
console.log(
  `Office Psalter comparison: ${officeLines} lines, ${unresolved} unresolved, ${titlePsalms} accounted superscriptions, ${canticleIds.length} canticles preserved.`,
);
if (unresolved > 0) {
  console.error(issues.join("\n"));
  process.exit(1);
}
