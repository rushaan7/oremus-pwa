/**
 * Align the English Office Psalter (Psalms 1-150) to the bundled Douay-Rheims
 * starter Bible. DO source labels/segmentation are preserved: repeated DO refs
 * are merged, inline DO verse labels are removed, and DO chant markers on
 * unchanged lines are retained.
 *
 * Usage:
 *   git clone --depth 1 https://github.com/DivinumOfficium/divinum-officium /tmp/divinum-officium
 *   npx tsx scripts/align-office-psalter.ts /tmp/divinum-officium [--dry-run]
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { OfficePack, OfficePsalm } from "../src/lib/liturgy/office-schema";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const root = args.find((arg) => !arg.startsWith("--")) ?? "/tmp/divinum-officium";
const horas = join(root, "web/www/horas");
if (!existsSync(horas)) {
  console.error(`Divinum Officium horas not found at ${horas}`);
  process.exit(1);
}

function cleanLine(raw: string): string {
  return raw
    .replace(/\/:.*?:\//g, "")
    .replace(/\{:[^}]*:\}/g, "")
    .replace(/\((?:rubrica|sed|atque|deinde)[^)]*\)/gi, "")
    .replace(/^\s*v\.\s+/i, "")
    .replace(/&[A-Za-z_][A-Za-z0-9_]*/g, "")
    .replace(/\bwait\d+\b/g, "")
    .replace(/!!/g, "")
    .replace(/!(\d?\s?[A-Z][a-z]{1,}\s\d)/g, "$1")
    .replace(/†††/g, "†")
    .replace(/(V\/.|R\/.|Ant\.)(?=[^\s])/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

interface RawLine {
  ref: string;
  text: string;
}

function parsePsalmRaw(lang: "English" | "Latin", id: number): RawLine[] {
  const path = join(horas, lang, `Psalterium/Psalmorum/Psalm${id}.txt`);
  if (!existsSync(path)) throw new Error(`Missing DO psalm file: ${path}`);
  const lines: RawLine[] = [];
  for (const raw of readFileSync(path, "utf8").split("\n")) {
    const match = raw.match(/^(\d+:\d+[a-z]?)\s+(.*)$/);
    if (!match) continue;
    const text = cleanLine(match[2]!);
    if (text) lines.push({ ref: match[1]!, text });
  }
  return lines;
}

interface SourceEntry {
  ref: string;
  enParts: string[];
  laParts: string[];
}

function mergeRefs(enLines: RawLine[], laLines: RawLine[]): SourceEntry[] {
  const order: string[] = [];
  const byRef = new Map<string, SourceEntry>();
  const ensure = (ref: string): SourceEntry => {
    let entry = byRef.get(ref);
    if (!entry) {
      entry = { ref, enParts: [], laParts: [] };
      byRef.set(ref, entry);
      order.push(ref);
    }
    return entry;
  };
  for (const line of enLines) ensure(line.ref).enParts.push(line.text);
  for (const line of laLines) ensure(line.ref).laParts.push(line.text);
  return order.map((ref) => {
    const entry = byRef.get(ref)!;
    if (!entry.laParts.length) {
      throw new Error(`Missing Latin text for DO ref ${ref}`);
    }
    return entry;
  });
}

function normalizeText(text: string): string {
  return text.replace(/[’‘]/g, "'").toLowerCase();
}

function tokens(text: string): string[] {
  return normalizeText(text).match(/[a-z0-9]+(?:'[a-z0-9]+)*/g) ?? [];
}

function stripOfficeLabels(text: string): string {
  return text
    .replace(/\(\d+[a-z]?\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface DrcToken {
  norm: string;
  start: number;
  end: number;
}

function drcTokens(raw: string): DrcToken[] {
  const out: DrcToken[] = [];
  const re = /[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(raw))) {
    out.push({
      norm: normalizeText(match[0]),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return out;
}

type DiffOp = { t: "=" | "-" | "+"; tok: string };

function diffWords(a: string[], b: string[]): DiffOp[] {
  if (!a.length) return b.map((tok) => ({ t: "+" as const, tok }));
  if (!b.length) return a.map((tok) => ({ t: "-" as const, tok }));
  const n = a.length;
  const m = b.length;
  const width = m + 1;
  const table = new Uint16Array((n + 1) * width);
  for (let i = 1; i <= n; i++) {
    const ai = a[i - 1]!;
    const row = i * width;
    const prev = (i - 1) * width;
    for (let j = 1; j <= m; j++) {
      if (ai === b[j - 1]) {
        table[row + j] = (table[prev + j - 1] ?? 0) + 1;
      } else {
        table[row + j] = Math.max(table[prev + j] ?? 0, table[row + j - 1] ?? 0);
      }
    }
  }
  const reversed: DiffOp[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      reversed.push({ t: "=", tok: a[i - 1]! });
      i--;
      j--;
    } else if (
      j === 0 ||
      (i > 0 &&
        (table[(i - 1) * width + j] ?? 0) >= (table[i * width + j - 1] ?? 0))
    ) {
      reversed.push({ t: "-", tok: a[i - 1]! });
      i--;
    } else {
      reversed.push({ t: "+", tok: b[j - 1]! });
      j--;
    }
  }
  reversed.reverse();
  return reversed;
}

interface AlignedLine {
  ref: string;
  en: string;
  la: string;
  changed: boolean;
  originalEn: string;
  drcSlice: string;
}

function alignPsalm(
  id: number,
  entries: SourceEntry[],
  drcVerses: string[],
): { lines: AlignedLine[]; omittedTitle: string; titleTokens: number } {
  const drcRaw = drcVerses.join(" ");
  const drcTok = drcTokens(drcRaw);
  const drcNorms = drcTok.map((token) => token.norm);

  const originalLines = entries.map((entry) => {
    const original = entry.enParts.join(" ").replace(/\s+/g, " ").trim();
    const cleaned = stripOfficeLabels(original);
    return {
      ref: entry.ref,
      original,
      cleaned,
      enTokens: tokens(cleaned),
      la: entry.laParts.join(" ").replace(/\s+/g, " ").trim(),
    };
  });

  const officeTokens = originalLines.flatMap((line) => line.enTokens);
  const ops = diffWords(officeTokens, drcNorms);
  const firstEqual = ops.findIndex((op) => op.t === "=");
  let titleEnd = 0;
  if (firstEqual === -1) {
    titleEnd = drcNorms.length;
  } else {
    for (let index = 0; index < firstEqual; index++) {
      if (ops[index]!.t === "+") titleEnd++;
    }
  }

  const matchDrc = new Int32Array(officeTokens.length).fill(-1);
  let oi = 0;
  let di = 0;
  for (const op of ops) {
    if (op.t === "=") {
      matchDrc[oi] = di;
      oi++;
      di++;
    } else if (op.t === "-") {
      oi++;
    } else {
      di++;
    }
  }

  let cursor = 0;
  const lineStats = originalLines.map((line) => {
    const startOffice = cursor;
    cursor += line.enTokens.length;
    let lastDrc = -1;
    for (let index = startOffice; index < cursor; index++) {
      const found = matchDrc[index] ?? -1;
      if (found > lastDrc) lastDrc = found;
    }
    return { line, lastDrc };
  });

  let startDrc = titleEnd;
  const lines: AlignedLine[] = [];
  for (let index = 0; index < lineStats.length; index++) {
    const { line, lastDrc } = lineStats[index]!;
    const isLast = index === lineStats.length - 1;
    let endDrc: number;
    if (isLast) {
      endDrc = drcTok.length;
    } else if (lastDrc >= startDrc) {
      endDrc = lastDrc + 1;
    } else {
      endDrc = startDrc;
    }
    const sliceTokens = drcNorms.slice(startDrc, endDrc);
    const drcSlice =
      endDrc > startDrc
        ? drcRaw
            .slice(
              drcTok[startDrc]!.start,
              endDrc < drcTok.length ? drcTok[endDrc]!.start : drcRaw.length,
            )
            .trim()
        : "";
    if (!drcSlice) {
      lines.push({
        ref: line.ref,
        en: line.cleaned,
        la: line.la,
        changed: false,
        originalEn: line.cleaned,
        drcSlice: "",
      });
      continue;
    }
    const same =
      line.enTokens.length === sliceTokens.length &&
      line.enTokens.every((token, i) => token === sliceTokens[i]);
    lines.push({
      ref: line.ref,
      en: same ? line.cleaned : drcSlice,
      la: line.la,
      changed: !same,
      originalEn: line.cleaned,
      drcSlice,
    });
    startDrc = endDrc;
  }
  if (startDrc !== drcTok.length) {
    throw new Error(`Psalm ${id} did not consume all DRC tokens`);
  }
  const omittedTitle =
    titleEnd > 0
      ? drcRaw
          .slice(0, titleEnd < drcTok.length ? drcTok[titleEnd]!.start : drcRaw.length)
          .trim()
      : "";
  return { lines, omittedTitle, titleTokens: titleEnd };
}

const pack = JSON.parse(
  readFileSync("public/data/office/office-pack.json", "utf8"),
) as OfficePack;
const starter = JSON.parse(
  readFileSync("public/data/starter/office-starter.json", "utf8"),
) as OfficePack;
const bible = JSON.parse(
  readFileSync("public/data/bible/starter.json", "utf8"),
) as {
  versions: { DRC: { PSA: Record<string, string[]> } };
};
const drc = bible.versions.DRC.PSA;

let totalLines = 0;
let changedLines = 0;
let titlePsalms = 0;
const titleNotes: string[] = [];
const changedNotes: string[] = [];

for (let id = 1; id <= 150; id++) {
  const psalm: OfficePsalm | undefined = pack.psalms[String(id)];
  const verses = drc[String(id)];
  if (!psalm || psalm.kind !== "psalm") {
    throw new Error(`Missing Office psalm ${id}`);
  }
  if (!verses) throw new Error(`Missing DRC Psalm ${id}`);
  const entries = mergeRefs(parsePsalmRaw("English", id), parsePsalmRaw("Latin", id));
  if (entries.length !== psalm.verses.length) {
    throw new Error(
      `Psalm ${id}: DO unique refs ${entries.length} differ from bundled ${psalm.verses.length}`,
    );
  }
  const aligned = alignPsalm(id, entries, verses);
  totalLines += aligned.lines.length;
  if (aligned.titleTokens > 0) {
    titlePsalms++;
    titleNotes.push(`- Psalm ${id}: omitted superscription “${aligned.omittedTitle}”`);
  }
  for (const line of aligned.lines) {
    if (line.changed) {
      changedLines++;
      changedNotes.push(
        `- Psalm ${line.ref}: DO “${line.originalEn}” → DRC “${line.drcSlice}”`,
      );
    }
  }
  psalm.verses = aligned.lines.map((line) => ({
    en: line.en,
    la: line.la,
    ref: line.ref,
  }));
}

const license =
  "Divinum Officium (MIT repository) · English Psalms aligned to the bundled Douay-Rheims starter Bible · Clementine Vulgate Latin · structure and canticles from Divinum Officium";
pack.sourceLicense = license;
starter.sourceLicense = license;
for (const key of Object.keys(starter.psalms)) {
  if (pack.psalms[key]) starter.psalms[key] = pack.psalms[key]!;
}

const reportLines = [
  "# Office Psalter DRC alignment audit",
  "",
  "Generated by `scripts/align-office-psalter.ts` from a Divinum Officium clone and the bundled DRC starter Bible.",
  "",
  `- Psalms compared: 150`,
  `- Office psalm lines: ${totalLines}`,
  `- Lines replaced with matching DRC text: ${changedLines}`,
  `- Psalms with DRC superscription omitted: ${titlePsalms}`,
  "",
  "## Omitted DRC superscriptions",
  "",
  ...(titleNotes.length ? titleNotes : ["- None"]),
  "",
  "## Replaced non-DRC segments",
  "",
  ...(changedNotes.length ? changedNotes : ["- None"]),
  "",
];
writeFileSync("docs/OFFICE_PSALTER_AUDIT.md", reportLines.join("\n"));
console.log(
  `Aligned 150 psalms (${totalLines} lines); ${changedLines} lines replaced; ${titlePsalms} DRC superscriptions omitted.${dryRun ? " Dry run: JSON not written." : ""}`,
);

if (!dryRun) {
  writeFileSync("public/data/office/office-pack.json", JSON.stringify(pack));
  writeFileSync(
    "public/data/starter/office-starter.json",
    JSON.stringify(starter),
  );
}
