/**
 * Verify every bundled Office hymn against a local Divinum Officium clone.
 *
 * Usage:
 *   git clone --depth 1 https://github.com/DivinumOfficium/divinum-officium /tmp/divinum-officium
 *   npx tsx scripts/verify-office-hymns.ts /tmp/divinum-officium
 *
 * The DO English Minor Special omits [Hymnus Completorium Quad]; its Latin
 * section is checked exactly and the English array is checked stanza-aligned.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { OfficePackSchema, type OfficePack } from "../src/lib/liturgy/office-schema";

const root = process.argv[2] ?? "/tmp/divinum-officium";
const horas = join(root, "web/www/horas");
if (!existsSync(horas)) {
  console.error(`Divinum Officium horas not found at ${horas}`);
  process.exit(1);
}

type Lang = "English" | "Latin";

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

function cleanLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => (l.trim() === "_" ? "" : cleanLine(l)))
    .filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== ""))
    .filter((l) => !l.startsWith("$") && !l.startsWith("&") && !l.startsWith("#"));
}

function parseSections(text: string): Map<string, string> {
  const sections = new Map<string, string>();
  let current: string | null = null;
  let buf: string[] = [];
  const flush = () => {
    if (current !== null && !sections.has(current)) {
      sections.set(current, buf.join("\n").trim());
    }
  };
  for (const line of text.split("\n")) {
    const m = line.match(/^\[([^\]]+)\]/);
    if (m) {
      flush();
      current = m[1]!.trim();
      buf = [];
    } else if (current !== null) {
      buf.push(line);
    }
  }
  flush();
  return sections;
}

const sectionCache = new Map<string, Map<string, string>>();
function sourceSections(lang: Lang, relPath: string): Map<string, string> {
  const key = `${lang}:${relPath}`;
  const cached = sectionCache.get(key);
  if (cached) return cached;
  const path = join(horas, lang, relPath);
  if (!existsSync(path)) throw new Error(`Missing DO source: ${path}`);
  const parsed = parseSections(readFileSync(path, "utf8"));
  sectionCache.set(key, parsed);
  return parsed;
}

const MAJOR = "Psalterium/Special/Major Special.txt";
const MINOR = "Psalterium/Special/Minor Special.txt";
const NATIVITY = "Sancti/12-25.txt";
const PENT01 = "Tempora/Pent01-0.txt";

const HYMN_SOURCES: Record<string, { file: string; section: string }> = {
  "lauds-day0": { file: MAJOR, section: "Hymnus Day0 Laudes" },
  "vespers-day0": { file: MAJOR, section: "Hymnus Day0 Vespera" },
  "lauds-day1": { file: MAJOR, section: "Hymnus Day1 Laudes" },
  "vespers-day1": { file: MAJOR, section: "Hymnus Day1 Vespera" },
  "lauds-day2": { file: MAJOR, section: "Hymnus Day2 Laudes" },
  "vespers-day2": { file: MAJOR, section: "Hymnus Day2 Vespera" },
  "lauds-day3": { file: MAJOR, section: "Hymnus Day3 Laudes" },
  "vespers-day3": { file: MAJOR, section: "Hymnus Day3 Vespera" },
  "lauds-day4": { file: MAJOR, section: "Hymnus Day4 Laudes" },
  "vespers-day4": { file: MAJOR, section: "Hymnus Day4 Vespera" },
  "lauds-day5": { file: MAJOR, section: "Hymnus Day5 Laudes" },
  "vespers-day5": { file: MAJOR, section: "Hymnus Day5 Vespera" },
  "lauds-day6": { file: MAJOR, section: "Hymnus Day6 Laudes" },
  "vespers-day6": { file: PENT01, section: "Hymnus Vespera" },
  "lauds-christmas": { file: NATIVITY, section: "Hymnus Laudes" },
  "vespers-christmas": { file: NATIVITY, section: "Hymnus Vespera" },
  "lauds-advent": { file: MAJOR, section: "Hymnus Adv Laudes" },
  "vespers-advent": { file: MAJOR, section: "Hymnus Adv Vespera" },
  "lauds-lent": { file: MAJOR, section: "Hymnus Quad Laudes" },
  "vespers-lent": { file: MAJOR, section: "Hymnus Quad Vespera" },
  "lauds-easter": { file: MAJOR, section: "Hymnus Pasch Laudes" },
  "vespers-easter": { file: MAJOR, section: "Hymnus Pasch Vespera" },
  terce: { file: MINOR, section: "Hymnus Tertia" },
  sext: { file: MINOR, section: "Hymnus Sexta" },
  none: { file: MINOR, section: "Hymnus Nona" },
  compline: { file: MINOR, section: "Hymnus Completorium" },
  "compline-lent": { file: MINOR, section: "Hymnus Completorium Quad" },
  matins: { file: PENT01, section: "Hymnus Matutinum" },
};

function stanzaChunks(lines: string[]): number[] {
  const chunks: number[] = [];
  let count = 0;
  for (const line of lines) {
    if (line === "") {
      if (count) chunks.push(count);
      count = 0;
    } else {
      count++;
    }
  }
  if (count) chunks.push(count);
  return chunks;
}

const pack = OfficePackSchema.parse(
  JSON.parse(readFileSync("public/data/office/office-pack.json", "utf8")),
);
const starter = OfficePackSchema.parse(
  JSON.parse(readFileSync("public/data/starter/office-starter.json", "utf8")),
);

const keys = Object.keys(pack.hymns).sort();
if (JSON.stringify(keys) !== JSON.stringify(Object.keys(HYMN_SOURCES).sort())) {
  throw new Error("Bundled hymn keys no longer match the DO source map.");
}
if (JSON.stringify(pack.hymns) !== JSON.stringify(starter.hymns)) {
  throw new Error("office-starter.json hymns are out of sync with office-pack.json.");
}

const englishFallback: string[] = [];
for (const key of keys) {
  const hymn = pack.hymns[key]!;
  const source = HYMN_SOURCES[key]!;
  if (hymn.en.length !== hymn.la.length) {
    throw new Error(`${key}: English/Latin line counts differ`);
  }
  if (
    JSON.stringify(stanzaChunks(hymn.en)) !==
    JSON.stringify(stanzaChunks(hymn.la))
  ) {
    throw new Error(`${key}: English/Latin stanza alignment differs`);
  }
  if (!hymn.en.length || !hymn.la.length) {
    throw new Error(`${key}: missing English or Latin text`);
  }
  const latin = cleanLines(
    sourceSections("Latin", source.file).get(source.section) ?? "",
  );
  if (JSON.stringify(latin) !== JSON.stringify(hymn.la)) {
    throw new Error(`${key}: Latin differs from ${source.file} [${source.section}]`);
  }
  const englishText = sourceSections("English", source.file).get(source.section);
  if (englishText === undefined) {
    englishFallback.push(`${key} (Latin source verified; English stanza-aligned)`);
  } else {
    const english = cleanLines(englishText);
    if (JSON.stringify(english) !== JSON.stringify(hymn.en)) {
      throw new Error(`${key}: English differs from ${source.file} [${source.section}]`);
    }
  }
}

const collects = pack.collects;
if (JSON.stringify(collects) !== JSON.stringify(starter.collects)) {
  throw new Error("office-starter.json collects are out of sync with office-pack.json.");
}

console.log(
  `Verified ${keys.length} hymns (${keys.length * 2 - englishFallback.length} source arrays exact).` +
    (englishFallback.length ? ` Structural fallback: ${englishFallback.join(", ")}.` : ""),
);
console.log(`Synchronized ${Object.keys(collects).length} seasonal example collects.`);
