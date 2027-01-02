/**
 * Resolve raw Divinum Officium `@` directives in the bundled Office commons
 * into clean bilingual text. Run after scripts/ingest-divinum-officium.ts
 * so both generated packs keep their 29 commons fully resolved.
 *
 * Usage:
 *   git clone --depth 1 https://github.com/DivinumOfficium/divinum-officium /tmp/divinum-officium
 *   npx tsx scripts/resolve-office-commons.ts /tmp/divinum-officium
 *
 * Only public/data/office/office-pack.json and
 * public/data/starter/office-starter.json change.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  OfficePackSchema,
  type BilingualLines,
  type OfficePack,
} from "../src/lib/liturgy/office-schema";

const root = process.argv[2] ?? "/tmp/divinum-officium";
const horas = join(root, "web/www/horas");
if (!existsSync(horas)) {
  console.error(`Divinum Officium horas not found at ${horas}`);
  console.error(
    "Clone first: git clone --depth 1 https://github.com/DivinumOfficium/divinum-officium /tmp/divinum-officium",
  );
  process.exit(1);
}

type Lang = "English" | "Latin";

const FIELDS = [
  "antiphonsVespers",
  "hymnVespers",
  "antiphonsLauds",
] as const;
type Field = (typeof FIELDS)[number];

const FIELD_SECTION: Record<Field, string> = {
  antiphonsVespers: "Ant Vespera",
  hymnVespers: "Hymnus Vespera",
  antiphonsLauds: "Ant Laudes",
};

/** Clean Divinum Officium markup from a line of text. */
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

const communeFiles: Record<Lang, Map<string, string>> = {
  English: new Map(),
  Latin: new Map(),
};
for (const lang of ["English", "Latin"] as const) {
  const dir = join(horas, lang, "Commune");
  for (const file of readdirSync(dir)) {
    if (/^C\d+[a-z]?\.txt$/.test(file)) {
      communeFiles[lang].set(file.replace(/\.txt$/, "").toLowerCase(), file);
    }
  }
}

const sectionCache = new Map<string, Map<string, string>>();
function sectionsFor(lang: Lang, commonId: string): Map<string, string> {
  const key = `${lang}:${commonId.toLowerCase()}`;
  const cached = sectionCache.get(key);
  if (cached) return cached;
  const file = communeFiles[lang].get(commonId.toLowerCase());
  if (!file) {
    throw new Error(`Missing Divinum Officium Commune file for ${commonId} (${lang})`);
  }
  const parsed = parseSections(
    readFileSync(join(horas, lang, "Commune", file), "utf8"),
  );
  sectionCache.set(key, parsed);
  return parsed;
}

interface Substitution {
  pattern: string;
  replacement: string;
  flags: string;
}

function applySubstitutions(line: string, subs: Substitution[]): string {
  let out = line;
  for (const sub of subs) {
    out = out.replace(new RegExp(sub.pattern, sub.flags), sub.replacement);
  }
  return out;
}

function parseLineNumber(text: string, directive: string): number {
  const match = text.trim().match(/^(\d+)$/);
  if (!match) throw new Error(`Unsupported line selector "${text}" in ${directive}`);
  const n = Number(match[1]);
  if (!Number.isInteger(n) || n < 1) {
    throw new Error(`Invalid line selector "${text}" in ${directive}`);
  }
  return n;
}

function parseDirective(
  directive: string,
  currentId: string,
  currentSection: string,
) {
  const raw = directive.trim();
  if (!raw.startsWith("@")) throw new Error(`Not a directive: ${raw}`);
  const split = raw.match(/^(.*?)((?:(?::|\s+)s\/.*)?)$/);
  if (!split) throw new Error(`Unparseable directive: ${raw}`);
  const targetPart = split[1]!.trim().replace(/:\s*$/, "");
  const subPart = split[2] ?? "";
  const subs: Substitution[] = [];
  const subRe = /s\/((?:\\.|[^/])*)\/((?:\\.|[^/])*)\/([a-z]*)/g;
  let match: RegExpExecArray | null;
  while ((match = subRe.exec(subPart))) {
    subs.push({
      pattern: match[1]!,
      replacement: match[2]!.replace(/\\(.)/g, "$1"),
      flags: match[3] ?? "",
    });
  }

  const body = targetPart.slice(1);
  let fileId: string;
  let selector: string;
  if (body.startsWith(":")) {
    fileId = currentId;
    selector = body.slice(1);
  } else if (body.startsWith("Commune/")) {
    const rest = body.slice("Commune/".length);
    const colon = rest.indexOf(":");
    if (colon === -1) {
      fileId = rest;
      selector = "";
    } else {
      fileId = rest.slice(0, colon);
      selector = rest.slice(colon + 1);
    }
  } else {
    throw new Error(`Unsupported directive target: ${raw}`);
  }

  let section = currentSection;
  let lineNo: number | undefined;
  if (selector.startsWith(":")) {
    const num = selector.slice(1).trim();
    if (num) lineNo = parseLineNumber(num, raw);
  } else if (selector !== "") {
    const colon = selector.lastIndexOf(":");
    if (colon === -1) {
      section = selector.trim();
    } else {
      section = selector.slice(0, colon).trim();
      lineNo = parseLineNumber(selector.slice(colon + 1), raw);
    }
  }
  return { fileId, section, lineNo, subs };
}

function cleanSectionLines(rawLines: string[], subs: Substitution[]): string[] {
  const cleaned = rawLines
    .map((line) => {
      if (line.trim() === "_") return "";
      return cleanLine(applySubstitutions(line, subs));
    })
    .filter(
      (line) => !line.startsWith("$") && !line.startsWith("&") && !line.startsWith("#"),
    );
  const out: string[] = [];
  for (const line of cleaned) {
    if (line === "" && (out.length === 0 || out[out.length - 1] === "")) continue;
    out.push(line);
  }
  while (out.length > 0 && out[out.length - 1] === "") out.pop();
  return out;
}

function resolveDirective(
  directive: string,
  currentId: string,
  currentSection: string,
  lang: Lang,
): string[] {
  const parsed = parseDirective(directive, currentId, currentSection);
  const sectionText = sectionsFor(lang, parsed.fileId).get(parsed.section);
  if (sectionText === undefined) {
    throw new Error(
      `Missing [${parsed.section}] in ${lang} Commune/${parsed.fileId} for ${directive}`,
    );
  }
  const rawLines = sectionText.split("\n");
  if (parsed.lineNo !== undefined) {
    const nonEmpty = rawLines.filter((line) => line.trim() !== "");
    const selected = nonEmpty[parsed.lineNo - 1];
    if (selected === undefined) {
      throw new Error(
        `Line ${parsed.lineNo} missing in [${parsed.section}] ${lang} Commune/${parsed.fileId}`,
      );
    }
    const cleaned = cleanLine(applySubstitutions(selected, parsed.subs));
    return cleaned ? [cleaned] : [];
  }
  return cleanSectionLines(rawLines, parsed.subs);
}

function resolveField(
  lines: BilingualLines,
  currentId: string,
  field: Field,
): BilingualLines {
  const sources = [...lines.la, ...lines.en];
  if (!sources.some((line) => line.trim().startsWith("@"))) return lines;
  const rawDirectives = lines.la.filter((line) => line.trim() !== "");
  const resolveLang = (lang: Lang): string[] => {
    const out: string[] = [];
    for (const raw of rawDirectives) {
      const trimmed = raw.trim();
      if (trimmed.startsWith("@")) {
        out.push(
          ...resolveDirective(trimmed, currentId, FIELD_SECTION[field], lang),
        );
      } else {
        const cleaned = cleanLine(trimmed);
        if (cleaned) out.push(cleaned);
      }
    }
    return out;
  };
  return { en: resolveLang("English"), la: resolveLang("Latin") };
}

function copyLines(lines: BilingualLines): BilingualLines {
  return { en: [...lines.en], la: [...lines.la] };
}

function stripRef(line: string): string {
  return line.replace(/;;.*$/, "").trim();
}

const packPath = "public/data/office/office-pack.json";
const starterPath = "public/data/starter/office-starter.json";
const pack = JSON.parse(readFileSync(packPath, "utf8")) as OfficePack;
const starter = JSON.parse(readFileSync(starterPath, "utf8")) as OfficePack;

const byId = new Map(pack.commons.map((entry) => [entry.id, entry]));
function requireCommon(id: string): OfficePack["commons"][number] {
  const entry = byId.get(id);
  if (!entry) throw new Error(`Office common ${id} not found`);
  return entry;
}

// Commons whose Lauds antiphons are their Vespers antiphons.
for (const id of ["c1", "c1p", "c2", "c3", "c4", "c5"]) {
  const entry = requireCommon(id);
  if (!entry.antiphonsVespers) {
    throw new Error(`Common ${id} is missing antiphonsVespers`);
  }
  entry.antiphonsLauds = copyLines(entry.antiphonsVespers);
}
// Commons that also drop the `;;psalm` references from each antiphon line.
for (const id of ["c6", "c7", "c8"]) {
  const entry = requireCommon(id);
  if (!entry.antiphonsVespers) {
    throw new Error(`Common ${id} is missing antiphonsVespers`);
  }
  entry.antiphonsLauds = {
    en: entry.antiphonsVespers.en.map(stripRef),
    la: entry.antiphonsVespers.la.map(stripRef),
  };
}

const c3p = requireCommon("c3p");
if (!c3p.hymnVespers) throw new Error("Common c3p is missing hymnVespers");
c3p.hymnVespers = resolveField(c3p.hymnVespers, "c3p", "hymnVespers");

const c9 = requireCommon("c9");
if (!c9.antiphonsLauds) throw new Error("Common c9 is missing antiphonsLauds");
c9.antiphonsLauds = resolveField(c9.antiphonsLauds, "c9", "antiphonsLauds");

const c11 = requireCommon("c11");
if (!c11.antiphonsVespers || !c11.antiphonsLauds) {
  throw new Error("Common c11 is missing antiphonsVespers or antiphonsLauds");
}
c11.antiphonsVespers = resolveField(
  c11.antiphonsVespers,
  "c11",
  "antiphonsVespers",
);
c11.antiphonsLauds = resolveField(
  c11.antiphonsLauds,
  "c11",
  "antiphonsLauds",
);

const c10 = requireCommon("c10");
if (!c11.hymnVespers || !c11.antiphonsLauds) {
  throw new Error("Common c11 has unresolved fields needed by c10");
}
c10.hymnVespers = copyLines(c11.hymnVespers);
c10.antiphonsLauds = copyLines(c11.antiphonsLauds);

const c2 = requireCommon("c2");
const c2p = requireCommon("c2p");
if (!c2.hymnVespers) throw new Error("Common c2 is missing hymnVespers");
c2p.hymnVespers = copyLines(c2.hymnVespers);

const markers = /[@$&#]/;
for (const entry of pack.commons) {
  for (const field of FIELDS) {
    const value = entry[field];
    if (!value) continue;
    if (!value.en.length || !value.la.length) {
      throw new Error(`Common ${entry.id}.${field} is missing English or Latin`);
    }
    if (value.en.length !== value.la.length) {
      throw new Error(
        `Common ${entry.id}.${field} has mismatched spans (${value.en.length}/${value.la.length})`,
      );
    }
    for (const line of [...value.en, ...value.la]) {
      if (markers.test(line)) {
        throw new Error(`Unresolved marker in ${entry.id}.${field}: ${line}`);
      }
    }
  }
}

starter.commons = pack.commons;

const packCheck = OfficePackSchema.safeParse(pack);
if (!packCheck.success) {
  console.error(packCheck.error.issues.slice(0, 10));
  process.exit(1);
}
const starterCheck = OfficePackSchema.safeParse(starter);
if (!starterCheck.success) {
  console.error(starterCheck.error.issues.slice(0, 10));
  process.exit(1);
}

writeFileSync(packPath, JSON.stringify(pack));
writeFileSync(starterPath, JSON.stringify(starter));
console.log(
  `Resolved ${pack.commons.length} Office commons and updated ${packPath} and ${starterPath}.`,
);
