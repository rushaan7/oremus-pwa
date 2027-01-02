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
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’‘]/g, "'")
    .toLowerCase();
}

const WORD_RE = /[A-Za-z0-9\u00C0-\u024F]+(?:['’][A-Za-z0-9\u00C0-\u024F]+)*/g;

function tokens(text: string): string[] {
  return normalizeText(text).match(WORD_RE) ?? [];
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
  verse: number;
}

function buildDrcDocument(verses: string[]): {
  raw: string;
  tokens: DrcToken[];
  ranges: { start: number; end: number; verse: number }[];
} {
  const ranges: { start: number; end: number; verse: number }[] = [];
  let offset = 0;
  for (let index = 0; index < verses.length; index++) {
    const text = verses[index]!;
    ranges.push({ start: offset, end: offset + text.length, verse: index + 1 });
    offset += text.length + 1;
  }
  const raw = verses.join(" ");
  const list: DrcToken[] = [];
  let match: RegExpExecArray | null;
  const re = new RegExp(WORD_RE.source, "g");
  while ((match = re.exec(raw))) {
    const start = match.index;
    const range = ranges.find((item) => start >= item.start && start <= item.end);
    list.push({
      norm: normalizeText(match[0]),
      start,
      end: start + match[0].length,
      verse: range?.verse ?? 0,
    });
  }
  return { raw, tokens: list, ranges };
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

const TITLE_WORDS =
  /\b(unto the end|to the end|psalm|prayer|understanding|canticle|david|asaph|core|idithun|ethan|maeleth|ezrahite|alleluia|gradual|octave|title|inscription|kings|sabbath|moses|solomon|aggeus|zacharias|when|for the sons|for the presses|for the winepresses|for the hidden|for the morning|for them that|destroy not|corrupt not|in verses|in praises|in hymns|on the first day|of the sons|before he was|when he was|when he fled|for the servant|for the same)\b/i;

function findContentStart(
  document: { raw: string; tokens: DrcToken[] },
  fullOps: DiffOp[],
): number {
  const firstEqual = fullOps.findIndex((op) => op.t === "=");
  if (firstEqual === -1) return 0;
  let firstMatchIndex = 0;
  for (let index = 0; index < firstEqual; index++) {
    if (fullOps[index]!.t === "+") firstMatchIndex++;
  }
  if (firstMatchIndex <= 0) return 0;
  const prefixRaw = document.raw.slice(0, document.tokens[firstMatchIndex]!.start);
  if (!TITLE_WORDS.test(prefixRaw)) return 0;
  const lastPeriod = prefixRaw.lastIndexOf(".");
  if (lastPeriod >= 0) {
    const after = lastPeriod + 1;
    const nextIndex = document.tokens.findIndex((token) => token.start >= after);
    if (nextIndex >= 0 && nextIndex <= firstMatchIndex) return nextIndex;
  }
  return firstMatchIndex;
}

function refNumber(ref: string): number {
  return Number(ref.match(/^\d+:(\d+)/)?.[1] ?? 0);
}

interface AlignedLine {
  ref: string;
  en: string;
  la: string;
  changed: boolean;
  empty: boolean;
  originalEn: string;
  drcSlice: string;
}

function rangeText(raw: string, tokens: DrcToken[], indices: number[], nextIndex: number): string {
  if (!indices.length) return "";
  const first = indices[0]!;
  const last = indices[indices.length - 1]!;
  const endToken = tokens[last + 1] ?? tokens[nextIndex];
  const start = tokens[first]!.start;
  const end = endToken ? endToken.start : raw.length;
  return raw.slice(start, end).trim();
}

function alignPsalm(
  id: number,
  entries: SourceEntry[],
  drcVerses: string[],
): { lines: AlignedLine[]; omittedTitle: string; titleTokens: number } {
  const document = buildDrcDocument(drcVerses);

  const originalLines = entries.map((entry) => {
    const original = entry.enParts.join(" ").replace(/\s+/g, " ").trim();
    const cleaned = stripOfficeLabels(original);
    return {
      ref: entry.ref,
      refNum: refNumber(entry.ref),
      original,
      cleaned,
      enTokens: tokens(cleaned),
      la: entry.laParts.join(" ").replace(/\s+/g, " ").trim(),
    };
  });

  const officeTokens = originalLines.flatMap((line) => line.enTokens);
  const officeLineOfToken: number[] = [];
  originalLines.forEach((line, lineIndex) => {
    for (let i = 0; i < line.enTokens.length; i++) officeLineOfToken.push(lineIndex);
  });

  const firstRef = originalLines[0]?.refNum ?? 1;
  let base: number;
  let ops: DiffOp[];
  if (firstRef > 1) {
    const found = document.tokens.findIndex((token) => token.verse >= firstRef);
    base = found >= 0 ? found : 0;
    const contentTokens = document.tokens.slice(base);
    ops = diffWords(
      officeTokens,
      contentTokens.map((token) => token.norm),
    );
  } else {
    const fullNorms = document.tokens.map((token) => token.norm);
    const fullOps = diffWords(officeTokens, fullNorms);
    base = findContentStart(document, fullOps);
    if (base > 0) {
      const contentTokens = document.tokens.slice(base);
      ops = diffWords(
        officeTokens,
        contentTokens.map((token) => token.norm),
      );
    } else {
      ops = fullOps;
    }
  }
  const contentTokens = document.tokens.slice(base);
  const contentNorms = contentTokens.map((token) => token.norm);

  const lineTokenIndices: number[][] = originalLines.map(() => []);
  const matchedByVerse = new Map<number, { line: number; di: number }[]>();
  const insertionRuns: { start: number; end: number; oi: number }[] = [];

  let oi = 0;
  let di = 0;
  for (let opIndex = 0; opIndex < ops.length; opIndex++) {
    const op = ops[opIndex]!;
    if (op.t === "=") {
      const line = officeLineOfToken[oi]!;
      lineTokenIndices[line]!.push(di);
      const verse = contentTokens[di]!.verse;
      const pairs = matchedByVerse.get(verse) ?? [];
      pairs.push({ line, di });
      matchedByVerse.set(verse, pairs);
      oi++;
      di++;
    } else if (op.t === "-") {
      oi++;
    } else {
      const start = di;
      while (opIndex < ops.length && ops[opIndex]!.t === "+") {
        di++;
        opIndex++;
      }
      opIndex--;
      insertionRuns.push({ start, end: di, oi });
    }
  }

  const assignInsertion = (insertionDi: number, oiAtRun: number): number => {
    const verse = contentTokens[insertionDi]!.verse;
    const sameVerse = matchedByVerse.get(verse);
    if (sameVerse?.length) {
      let best = sameVerse[0]!;
      for (const candidate of sameVerse) {
        if (Math.abs(candidate.di - insertionDi) < Math.abs(best.di - insertionDi)) {
          best = candidate;
        }
      }
      return best.line;
    }
    const prevLine =
      oiAtRun > 0 ? officeLineOfToken[oiAtRun - 1] : undefined;
    const nextLine =
      oiAtRun < officeTokens.length ? officeLineOfToken[oiAtRun] : undefined;
    if (prevLine !== undefined && prevLine === nextLine) return prevLine;
    const exact = originalLines.findIndex((line) => line.refNum === verse);
    if (exact !== -1) return exact;
    const nextByNumber = originalLines.findIndex((line) => line.refNum >= verse);
    if (nextByNumber !== -1) return nextByNumber;
    return nextLine ?? prevLine ?? originalLines.length - 1;
  };

  for (const run of insertionRuns) {
    for (let index = run.start; index < run.end; index++) {
      const line = assignInsertion(index, run.oi);
      lineTokenIndices[line]!.push(index);
    }
  }
  for (let index = 0; index < contentTokens.length; index++) {
    if (!lineTokenIndices.some((list) => list.includes(index))) {
      const line = assignInsertion(index, officeTokens.length);
      lineTokenIndices[line]!.push(index);
    }
  }

  let cursor = 0;
  const lines: AlignedLine[] = [];
  for (let lineIndex = 0; lineIndex < originalLines.length; lineIndex++) {
    const line = originalLines[lineIndex]!;
    const indices = [...new Set(lineTokenIndices[lineIndex]!)].sort((a, b) => a - b);
    const expectedCount = line.enTokens.length;
    if (indices.length && indices[0]! < cursor) {
      throw new Error(
        `Psalm ${id} ${line.ref}: token assignment moved backwards (${indices[0]} < ${cursor})`,
      );
    }
    if (indices.length) cursor = indices[indices.length - 1]! + 1;
    const sliceTokens = indices.map((index) => contentNorms[index]!);
    const nextIndex = indices.length ? indices[indices.length - 1]! + 1 : cursor;
    const drcSlice = rangeText(document.raw, contentTokens, indices, nextIndex);
    if (!drcSlice) {
      lines.push({
        ref: line.ref,
        en: line.cleaned,
        la: line.la,
        changed: false,
        empty: true,
        originalEn: line.cleaned,
        drcSlice: "",
      });
      continue;
    }
    const same =
      expectedCount === sliceTokens.length &&
      line.enTokens.every((token, i) => token === sliceTokens[i]);
    lines.push({
      ref: line.ref,
      en: same ? line.cleaned : drcSlice,
      la: line.la,
      changed: !same,
      empty: false,
      originalEn: line.cleaned,
      drcSlice,
    });
  }
  const titleRaw =
    base > 0
      ? document.raw
          .slice(
            0,
            base < document.tokens.length ? document.tokens[base]!.start : document.raw.length,
          )
          .trim()
      : "";
  return { lines, omittedTitle: titleRaw, titleTokens: base };
}

const pack = JSON.parse(
  readFileSync("public/data/office/office-pack.json", "utf8"),
) as OfficePack;
const starter = JSON.parse(
  readFileSync("public/data/starter/office-starter.json", "utf8"),
) as OfficePack;
const biblePath = "public/data/bible/starter.json";
const bible = JSON.parse(readFileSync(biblePath, "utf8")) as {
  versions: { DRC: { PSA: Record<string, string[]> } };
};
let correctionsApplied = 0;
const correctionsPath = "scripts/data/office-psalter-drc-corrections.json";
if (existsSync(correctionsPath)) {
  const parsed = JSON.parse(readFileSync(correctionsPath, "utf8")) as {
    corrections: { psalm: number; verse: number; from: string; to: string }[];
  };
  for (const correction of parsed.corrections ?? []) {
    const verses = bible.versions.DRC.PSA[String(correction.psalm)];
    const current = verses?.[correction.verse - 1];
    if (current === correction.to) continue;
    if (current !== correction.from) {
      throw new Error(
        `DRC correction mismatch at Psalm ${correction.psalm}:${correction.verse}`,
      );
    }
    verses![correction.verse - 1] = correction.to;
    correctionsApplied++;
  }
}
const drc = bible.versions.DRC.PSA;

let totalLines = 0;
let changedLines = 0;
let emptyLines = 0;
let titlePsalms = 0;
const titleNotes: string[] = [];
const changedNotes: string[] = [];
const emptyNotes: string[] = [];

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
    if (line.empty) {
      emptyLines++;
      emptyNotes.push(`- Psalm ${line.ref}: DO “${line.originalEn}” has no DRC counterpart`);
    }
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
  "- Psalms compared: 150",
  `- Office psalm lines: ${totalLines}`,
  `- Lines replaced with matching DRC text: ${changedLines}`,
  `- Lines without a DRC counterpart: ${emptyLines}`,
  `- Psalms with DRC superscription omitted: ${titlePsalms}`,
  "",
  "## Omitted DRC superscriptions",
  "",
  ...(titleNotes.length ? titleNotes : ["- None"]),
  "",
  "## Lines without a DRC counterpart",
  "",
  ...(emptyNotes.length ? emptyNotes : ["- None"]),
  "",
  "## Replaced non-DRC segments",
  "",
  ...(changedNotes.length ? changedNotes : ["- None"]),
  "",
];
writeFileSync("docs/OFFICE_PSALTER_AUDIT.md", reportLines.join("\n"));
console.log(
  `Aligned 150 psalms (${totalLines} lines); ${changedLines} lines replaced; ${emptyLines} empty; ${titlePsalms} DRC superscriptions omitted.${dryRun ? " Dry run: JSON not written." : ""}`,
);

if (!dryRun) {
  writeFileSync("public/data/office/office-pack.json", JSON.stringify(pack));
  writeFileSync(
    "public/data/starter/office-starter.json",
    JSON.stringify(starter),
  );
  if (correctionsApplied > 0) writeFileSync(biblePath, JSON.stringify(bible));
}
