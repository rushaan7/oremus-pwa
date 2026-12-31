// WARNING: after any fresh re-ingest from Divinum Officium, scripts/validate-packs.ts must pass before committing.
/**
 * Build the Treasury pack from real sources:
 *  - DivinumOfficium missa/ Ordo (Order of Mass Ordinary, EN/LA)
 *  - DivinumOfficium horas/ Appendix (table blessing)
 *  - Existing verified starter packs (core prayers, Litany of Loreto,
 *    office psalms for rite psalm sections)
 *  - scripts/data/traditional-treasury.json (traditional public-domain
 *    litanies, devotions, stations and Rituale texts supplied as a file)
 * Output: public/data/treasury/treasury-pack.json (Zod-validated).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  TreasuryPackSchema,
  type TreasuryItem,
  type TreasuryPack,
} from "../src/lib/treasury/schema";

const root = process.argv[2] ?? "/tmp/divinum-officium";
const www = join(root, "web/www");
if (!existsSync(join(www, "missa"))) {
  console.error(`Divinum Officium missa not found under ${www}`);
  process.exit(1);
}

function read(rel: string): string {
  const path = join(www, rel);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

function cleanLine(raw: string): string {
  return raw
    .replace(/\/:.*?:\//g, "")
    .replace(/\{:[^}]*:\}/g, "")
    .replace(/\((?:rubrica|sed|atque|deinde)[^)]*\)/gi, "")
    .replace(/&[A-Za-z_][A-Za-z0-9_]*/g, "")
    .replace(/\bwait\d+\b/g, "")
    .replace(/!!/g, "")
    .replace(/!(\d?\s?[A-Z][a-z]{1,}\s\d)/g, "$1")
    .replace(/†††/g, "†")
    .replace(/(V\/.|R\/.|Ant\.)(?=[^\s])/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}

interface OrdoSection {
  title: string;
  rubrics: string[];
  lines: string[];
}

function parseOrdo(text: string): OrdoSection[] {
  const sections: OrdoSection[] = [];
  let current: OrdoSection = { title: "Incipit", rubrics: [], lines: [] };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("#")) {
      if (current.lines.length || current.rubrics.length) sections.push(current);
      current = {
        title: line.replace(/^#\s*/, "").trim() || "Ordo",
        rubrics: [],
        lines: [],
      };
      continue;
    }
    if (!line || line.startsWith("&") || line.startsWith("$")) continue;
    if (line.startsWith("!")) {
      const rubric = cleanLine(line.replace(/^!\*?\s*/, ""));
      if (rubric) current.rubrics.push(rubric);
      continue;
    }
    const cleaned = cleanLine(line);
    if (cleaned) current.lines.push(cleaned);
  }
  if (current.lines.length || current.rubrics.length) sections.push(current);
  return sections;
}

const ordoEn = parseOrdo(read("missa/English/Ordo/Ordo.txt"));
const ordoLa = parseOrdo(read("missa/Latin/Ordo/Ordo.txt"));

const missalItem: TreasuryItem = {
  slug: "order-of-mass",
  category: "missal",
  titleEn: "Order of Mass — Ordinary",
  titleLa: "Ordo Missae",
  descriptionEn:
    "Public-domain traditional Order of Mass Ordinary parsed from Divinum Officium missa/Ordo, English and Latin.",
  tags: ["mass", "ordinary", "ordo", "gloria", "sanctus", "agnus dei"],
  sections: ordoEn.map((section, i) => ({
    titleEn: section.title,
    titleLa: ordoLa[i]?.title ?? section.title,
    rubricEn: section.rubrics.join(" ") || undefined,
    lines: {
      en: section.lines,
      la: ordoLa[i]?.lines ?? [],
    },
  })),
};

// Table blessing from horas Appendix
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
    } else if (current !== null) buf.push(line);
  }
  flush();
  return sections;
}

function cleanLines(text: string, lang: "en" | "la" = "en"): string[] {
  return text
    .split("\n")
    .map((l) => {
      const trimmed = l.trim();
      if (trimmed === "$Oremus") return lang === "en" ? "Let us pray." : "Oremus.";
      return cleanLine(l);
    })
    .filter((l) => {
      if (!l || l === "_" || l === "~" || l.startsWith("#")) return false;
      if (l.startsWith("$") || l.startsWith("@") || l.startsWith("&")) return false;
      return true;
    });
}

function resolveTableSection(
  key: string,
  rawSections: Map<string, string>,
  seen = new Set<string>(),
): string {
  const raw = rawSections.get(key) ?? "";
  if (seen.has(key)) return raw;
  const nextSeen = new Set(seen).add(key);
  return raw
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith("@:")) return line;
      const match = /^@:([^:]+)(?::(.*))?$/.exec(trimmed);
      if (!match) return line;
      let expanded = resolveTableSection(match[1]!.trim(), rawSections, nextSeen);
      const substitutions = match[2] ?? "";
      for (const sub of substitutions.matchAll(/s\/(.*?)\/(.*?)\/([a-z]*)/g)) {
        try {
          expanded = expanded.replace(new RegExp(sub[1]!, sub[3] || ""), sub[2]!);
        } catch {
          /* leave an unparsable substitution verbatim */
        }
      }
      return expanded;
    })
    .join("\n");
}

const mensaEn = parseSections(read("horas/English/Appendix/Benedictio mensae.txt"));
const mensaLa = parseSections(read("horas/Latin/Appendix/Benedictio mensae.txt"));
const tableSections = [...mensaEn.keys()]
  .filter((key) => cleanLines(resolveTableSection(key, mensaEn), "en").length)
  .map((key) => ({
    titleEn: key,
    titleLa: key,
    lines: {
      en: cleanLines(resolveTableSection(key, mensaEn), "en"),
      la: cleanLines(resolveTableSection(key, mensaLa), "la"),
    },
  }));

const tableItem: TreasuryItem = {
  slug: "table-blessings",
  category: "rite",
  titleEn: "Table Blessings",
  titleLa: "Benedictio Mensae",
  descriptionEn: "Traditional prayers before and after meals.",
  tags: ["blessing", "table", "meals", "rituale"],
  sections: tableSections.length
    ? tableSections
    : [{ titleEn: "Blessing", lines: { en: [], la: [] } }],
};

// Core prayers + Loreto from verified starter pack
interface CorePrayers {
  prayers: Record<
    string,
    {
      id: string;
      title: { en: string; la: string };
      lines: { en: string; la: string; laAccented?: string }[];
    }
  >;
  litanies: Record<
    string,
    {
      title: { en: string; la: string };
      sections: {
        heading: { en: string; la: string };
        petitions: {
          call: { en: string; la: string };
          response: { en: string; la: string };
        }[];
      }[];
      concluding?: { en: string; la: string };
    }
  >;
}
const core = JSON.parse(
  readFileSync("public/data/starter/core-prayers.json", "utf8"),
) as CorePrayers;

const CORE_DESCRIPTIONS: Record<string, string> = {
  "sign-of-cross": "In the name of the Father, and of the Son, and of the Holy Spirit.",
  "apostles-creed": "The ancient baptismal profession of faith.",
  "our-father": "The Lord’s Prayer, taught by Christ himself.",
  "hail-mary": "Gabriel’s greeting and Elizabeth’s blessing, with the Church’s petition.",
  "glory-be": "Doxology to the Father, Son and Holy Spirit.",
  "fatima-prayer": "O my Jesus, forgive us our sins… prayed after each decade.",
  "hail-holy-queen": "Salve Regina, sung after Compline from Trinity to Advent.",
  "rosary-collect": "Collect concluding the Rosary.",
  "sub-tuum-praesidium": "The oldest known Marian prayer, from third-century Egypt.",
  "st-michael": "Prayer to St Michael the Archangel for protection in battle.",
  "eternal-father": "Divine Mercy chaplet offering of the Body and Blood of Christ.",
  "sorrowful-passion": "For the sake of his sorrowful Passion, have mercy on us.",
  "holy-god-trisagion": "Holy God, Holy Mighty One, Holy Immortal One.",
  "divine-mercy-closing": "Closing prayer of the Divine Mercy chaplet.",
  "act-of-contrition": "Sorrow for sin and firm purpose of amendment.",
  "seven-sorrows-versicle": "Versicle of the Seven Sorrows chaplet.",
  "seven-sorrows-collect": "Collect of the Seven Sorrows of Our Lady.",
};

const coreItems: TreasuryItem[] = Object.values(core.prayers).map((prayer) => ({
  slug: prayer.id,
  category: "essential" as const,
  titleEn: prayer.title.en,
  titleLa: prayer.title.la,
  descriptionEn: CORE_DESCRIPTIONS[prayer.id] ?? "Traditional prayer.",
  tags: ["prayer", "daily"],
  sections: [
    {
      titleEn: prayer.title.en,
      titleLa: prayer.title.la,
      lines: {
        en: prayer.lines.map((l) => l.en),
        la: prayer.lines.map((l) => l.laAccented ?? l.la),
      },
    },
  ],
}));

const loreto = core.litanies["litany-of-loreto"];
const loretoItem: TreasuryItem | null = loreto
  ? {
      slug: "litany-of-loreto",
      category: "litany",
      titleEn: loreto.title.en,
      titleLa: loreto.title.la,
      descriptionEn: "Litany of the Blessed Virgin Mary (current form, incl. 2020 invocations).",
      tags: ["litany", "mary", "loreto"],
      sections: loreto.sections.map((section) => ({
        titleEn: section.heading.en,
        titleLa: section.heading.la,
        lines: {
          en: section.petitions.map((p) => `${p.call.en} ${p.response.en}`),
          la: section.petitions.map((p) => `${p.call.la} ${p.response.la}`),
        },
      })),
    }
  : null;

// Traditional supplied items + readings index
const traditional = JSON.parse(
  readFileSync("scripts/data/traditional-treasury.json", "utf8"),
) as { items: TreasuryItem[]; readingsIndex: TreasuryPack["readingsIndex"] };

// Fill rite psalm sections with full verses from the office pack
const office = JSON.parse(
  readFileSync("public/data/office/office-pack.json", "utf8"),
) as {
  psalms: Record<
    string,
    { verses: { ref: string; en: string; la: string }[] }
  >;
};
for (const item of traditional.items) {
  for (const section of item.sections) {
    if (section.psalmRef && office.psalms[section.psalmRef]) {
      const verses = office.psalms[section.psalmRef]!.verses;
      section.lines = {
        en: verses.map((v) => `${v.ref.split(":")[1]} ${v.en}`),
        la: verses.map((v) => `${v.ref.split(":")[1]} ${v.la}`),
      };
    }
  }
}

const items = [
  ...coreItems,
  ...traditional.items,
  ...(loretoItem ? [loretoItem] : []),
  tableItem,
  missalItem,
];

const pack: TreasuryPack = {
  packId: "treasury-divinum-officium",
  version: 1,
  sourceLicense:
    "MIT (DivinumOfficium data) · Traditional texts; per-corpus provenance notes in docs/LEGAL.md",
  items,
  readingsIndex: traditional.readingsIndex,
};

const parsed = TreasuryPackSchema.safeParse(pack);
if (!parsed.success) {
  console.error("Treasury pack failed Zod validation:");
  console.error(parsed.error.issues.slice(0, 10));
  process.exit(1);
}

mkdirSync("public/data/treasury", { recursive: true });
writeFileSync(
  "public/data/treasury/treasury-pack.json",
  JSON.stringify(pack),
);
console.log(
  `Treasury pack: ${items.length} items (${missalItem.sections.length} missal sections), ${pack.readingsIndex.length} readings index entries.`,
);
