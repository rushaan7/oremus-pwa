/**
 * Read-only Scripture authenticity audit. Never modifies data.
 * Run: npm run audit:scripture
 */
import { readFileSync } from "node:fs";

const findings: string[] = [];
const note = (sev: string, msg: string) => findings.push(`- **${sev}** ${msg}`);

const catalog = JSON.parse(readFileSync("public/data/bible/catalog.json", "utf8"));
const books = catalog.books as { id: string; chapters: number }[];
const totalChapters = books.reduce((a, b) => a + b.chapters, 0);
console.log(`Catalog: ${books.length} books, ${totalChapters} chapters`);
if (books.length !== 73) note("P0", `Catalog book count ${books.length} != 73`);
if (totalChapters !== 1334) note("P0", `Catalog chapters ${totalChapters} != 1334`);

const starter = JSON.parse(readFileSync("public/data/bible/starter.json", "utf8"));
type VerseMap = Record<string, Record<string, string[]>>;
const versions = starter.versions as Record<string, VerseMap>;

function verse(v: string, book: string, ch: number, vs: number): string {
  return versions[v]?.[book]?.[String(ch)]?.[vs - 1] ?? "";
}
const fingerprints: [string, string, number, number, RegExp, string][] = [
  ["DRC", "GEN", 1, 1, /In the beginning God created heaven/, "Gen 1:1 DRC"],
  ["VulgClementine", "GEN", 1, 1, /In principio creavit Deus/, "Gen 1:1 Vulg"],
  ["DRC", "PSA", 22, 1, /Lord ruleth me|ruleth me/, "Ps 22:1 DRC"],
  ["DRC", "MAT", 6, 33, /kingdom of God, and his justice/, "Mt 6:33 DRC"],
  ["DRC", "LUK", 1, 28, /full of grace/, "Lk 1:28 DRC"],
  ["VulgClementine", "LUK", 1, 28, /gratia plena/, "Lk 1:28 Vulg"],
  ["DRC", "JHN", 1, 1, /In the beginning was the Word/, "Jn 1:1 DRC"],
];
for (const [v, b, c, vs, re, label] of fingerprints) {
  const text = verse(v, b, c, vs);
  console.log(`${label}: ${text.slice(0, 90)}`);
  if (!text) note("P1", `${label} missing in starter`);
  else if (!re.test(text)) note("P1", `${label} fingerprint mismatch: "${text.slice(0, 90)}"`);
}

// Corruption scan
let dup = 0, empty = 0, markers = 0, dbl = 0;
for (const [v, bookMap] of Object.entries(versions)) {
  for (const [book, chMap] of Object.entries(bookMap)) {
    for (const [ch, verses] of Object.entries(chMap)) {
      verses.forEach((t, i) => {
        if (!t.trim()) { empty++; note("P1", `Empty verse ${v} ${book} ${ch}:${i + 1}`); }
        if (i > 0 && t === verses[i - 1]) { dup++; note("P1", `Duplicate consecutive ${v} ${book} ${ch}:${i}-${i + 1}`); }
        if (/[\[\]{}]|\\[fv]\b|wait\d|!!|&[A-Z]/.test(t)) { markers++; note("P2", `Marker in ${v} ${book} ${ch}:${i + 1}: ${t.slice(0, 60)}`); }
        if (/  /.test(t)) dbl++;
      });
    }
  }
}
console.log(`Scan: dup=${dup} empty=${empty} markers=${markers} doubleSpaces=${dbl}`);

// Rosary refs
const rosary = JSON.parse(readFileSync("public/data/starter/rosary.json", "utf8"));
const refs: string[] = [];
JSON.stringify(rosary, (k, val) => { if (k === "bibleRef" && typeof val === "string") refs.push(val); return val; });
const bookIds = new Set(books.map((b) => b.id));
let broken = 0;
for (const r of refs) {
  const m = r.match(/^([1-3]?[A-Z]{2,4})[. ](\d+)[:.](\d+)/);
  if (!m || !bookIds.has(m[1] ?? "")) { broken++; note("P1", `Rosary broken bibleRef: ${r}`); }
}
console.log(`Rosary bibleRefs: ${refs.length}, broken=${broken}`);

// Copyrighted names in packs (outside prohibitions)
for (const f of ["public/data/bible/starter.json", "public/data/treasury/treasury-pack.json", "public/data/office/office-pack.json"]) {
  const raw = readFileSync(f, "utf8");
  for (const name of ["NABRE", "RSV-2CE", "NRSV", "Nova Vulgata", "Revised Grail"]) {
    if (raw.includes(name)) note("P0", `${name} mentioned in ${f} (verify prohibition-only)`);
  }
}

if (process.argv.includes("--live")) {
  console.log("Live sweep: fetch HelloAO chapter counts (see docs/SCRIPTURE_AUDIT.md addendum).");
}
console.log("\nFindings:");
console.log(findings.length ? findings.join("\n") : "none");
