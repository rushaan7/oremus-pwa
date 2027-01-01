#!/usr/bin/env node
/**
 * Deterministic extractor for the 1962 Missale Romanum citation index.
 *
 * Usage:
 *   git clone --depth 1 https://github.com/DivinumOfficium/divinum-officium.git /tmp/do
 *   node scripts/extract-missal-index.mjs /tmp/do
 *
 * Reads only the MIT-licensed Divinum Officium text files and writes
 * public/data/missal/1962-index.json. No prose is copied into the app.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const ROOT = process.argv[2] ?? "/tmp/do";
const BASE = path.join(ROOT, "web", "www", "missa", "English");
const OUT = "public/data/missal/1962-index.json";

const TEMPORAL = {
  "ash-wednesday": "Tempora/Quadp3-3",
  adv1: "Tempora/Adv1-0", adv2: "Tempora/Adv2-0", adv3: "Tempora/Adv3-0", adv4: "Tempora/Adv4-0",
  nat1: "Tempora/Nat1-0", nat2: "Tempora/Nat2-0",
  epi1: "Tempora/Epi1-0", epi2: "Tempora/Epi2-0", epi3: "Tempora/Epi3-0", epi4: "Tempora/Epi4-0",
  epi5: "Tempora/Epi5-0", epi6: "Tempora/Epi6-0",
  quadp1: "Tempora/Quadp1-0", quadp2: "Tempora/Quadp2-0", quadp3: "Tempora/Quadp3-0",
  quad1: "Tempora/Quad1-0", quad2: "Tempora/Quad2-0", quad3: "Tempora/Quad3-0",
  quad4: "Tempora/Quad4-0", quad5: "Tempora/Quad5-0", quad6: "Tempora/Quad6-0",
  pasc0: "Tempora/Pasc0-0", pasc1: "Tempora/Pasc1-0", pasc2: "Tempora/Pasc2-0",
  pasc3: "Tempora/Pasc3-0", pasc4: "Tempora/Pasc4-0", pasc5: "Tempora/Pasc5-0",
  pasc6: "Tempora/Pasc6-0", pasc7: "Tempora/Pasc7-0",
  pent01: "Tempora/Pent01-0", pent02: "Tempora/Pent02-0", pent03: "Tempora/Pent03-0r",
  pent04: "Tempora/Pent04-0", pent05: "Tempora/Pent05-0", pent06: "Tempora/Pent06-0",
  pent07: "Tempora/Pent07-0", pent08: "Tempora/Pent08-0", pent09: "Tempora/Pent09-0",
  pent10: "Tempora/Pent10-0", pent11: "Tempora/Pent11-0", pent12: "Tempora/Pent12-0",
  pent13: "Tempora/Pent13-0", pent14: "Tempora/Pent14-0", pent15: "Tempora/Pent15-0",
  pent16: "Tempora/Pent16-0", pent17: "Tempora/Pent17-0", pent18: "Tempora/Pent18-0",
  pent19: "Tempora/Pent19-0", pent20: "Tempora/Pent20-0", pent21: "Tempora/Pent21-0",
  pent22: "Tempora/Pent22-0", pent23: "Tempora/Pent23-0", pent24: "Tempora/Pent24-0",
};

const SANCTORAL = {
  "01-01": "Sancti/01-01", "01-06": "Sancti/01-06", "01-25": "Sancti/01-25",
  "02-02": "Sancti/02-02", "02-24": "Sancti/02-24", "03-19": "Sancti/03-19",
  "03-25": "Sancti/03-25", "06-24": "Sancti/06-24", "06-29": "Sancti/06-29",
  "08-06": "Sancti/08-06", "08-15": "Sancti/08-15", "09-14": "Sancti/09-14",
  "11-01": "Sancti/11-01", "11-02": "Sancti/11-02m1", "12-08": "Sancti/12-08",
  "12-25": "Sancti/12-25m3", "12-26": "Sancti/12-26",
};

// Missing English sections in the source files are supplied from the parallel
// Latin file / Commune source, never invented by the extractor.
const OVERRIDES = {
  "Tempora/Adv4-0": { gospel: "Luke 3:1-6" },
  "Tempora/Pasc3-0": { gospel: "John 16:16-22" },
  "Tempora/Pent15-0": { gospel: "Luke 7:11-16" },
  "Tempora/Quad6-0": { gospel: "Matthew 26:1-75; 27:1-66" },
  "Tempora/Pent24-0": { introit: "Jeremiah 29:11-12; 29:14", gradual: "Psalm 43:8-9" },
  "Sancti/01-01": { introit: "Isaiah 9:6", gospel: "Luke 2:21" },
  "Sancti/01-25": { gospel: "Luke 12:32-34" },
  "Sancti/02-02": { introit: "Psalm 47:10-11" },
  "Sancti/03-19": { introit: "Psalm 91:13-14", epistle: "Sirach 45:1-6" },
  "Sancti/03-25": { gospel: "Luke 1:26-38" },
  "Sancti/06-29": { gospel: "Matthew 16:13-19" },
  "Sancti/08-06": { gospel: "Matthew 17:1-9" },
  "Sancti/11-02m1": {
    titleEn: "All Souls",
    introit: "4 Esdras 2:34-35",
    gradual: "4 Esdras 2:34-35",
  },
  "Sancti/12-08": {
    titleEn: "Immaculate Conception of the Blessed Virgin Mary",
    epistle: "Proverbs 8:22-35",
  },
  "Sancti/12-25m3": { introit: "Isaiah 9:6" },
};

function sections(file) {
  const text = readFileSync(path.join(BASE, `${file}.txt`), "utf8");
  const out = {};
  let key = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const header = line.match(/^\[(.+?)\](\s+\(.*\))?$/);
    if (header) {
      key = header[1];
      if (!out[key]) out[key] = [];
      continue;
    }
    if (key) out[key].push(line);
  }
  return out;
}

function firstCitation(lines, file) {
  for (const line of lines ?? []) {
    if (!line.startsWith("!")) continue;
    const value = line.slice(1).trim();
    if (!value || /^(Tractus|Pro |For )/.test(value)) continue;
    return normalizeCitation(value);
  }
  if (lines?.length && lines[0]?.startsWith("@")) {
    throw new Error(`Unresolved include in ${file}: ${lines[0]}`);
  }
  return "";
}

function normalizeCitation(input) {
  let value = input.trim().replace(/\.$/, "");
  const books = [
    [/^Ps\.?\s+/i, "Psalm "],
    [/^Isa\.?\s+/i, "Isaiah "],
    [/^Rom\.?\s+/i, "Romans "],
    [/^Phil\.?\s+/i, "Philippians "],
    [/^1\s*Cor\.?\s+/i, "1 Corinthians "],
    [/^2\s*Cor\.?\s+/i, "2 Corinthians "],
    [/^1\s*Thess\.?\s+/i, "1 Thessalonians "],
    [/^2\s*Thess\.?\s+/i, "2 Thessalonians "],
    [/^1\s*Tim\.?\s+/i, "1 Timothy "],
    [/^2\s*Tim\.?\s+/i, "2 Timothy "],
    [/^1\s*Pet\.?\s+/i, "1 Peter "],
    [/^2\s*Pet\.?\s+/i, "2 Peter "],
    [/^1\s*Par\.?\s+/i, "1 Chronicles "],
    [/^Jas\.?\s+/i, "James "],
    [/^Matt\.?\s+/i, "Matthew "],
    [/^Mark\.?\s+/i, "Mark "],
    [/^Luke\.?\s+/i, "Luke "],
    [/^John\.?\s+/i, "John "],
    [/^Apoc\.?\s+/i, "Revelation "],
    [/^Eccli\.?\s+|^Ecclus\.?\s+/i, "Sirach "],
    [/^Esth\.?\s+/i, "Esther "],
    [/^Tob\.?\s+/i, "Tobit "],
    [/^Dan\.?\s+/i, "Daniel "],
    [/^Wis\.?\s+/i, "Wisdom "],
    [/^Prov\.?\s+/i, "Proverbs "],
    [/^Mal\.?\s+/i, "Malachi "],
    [/^Jer\.?\s+/i, "Jeremiah "],
    [/^Col\.?\s+/i, "Colossians "],
    [/^Eph\.?\s+/i, "Ephesians "],
    [/^Gal\.?\s+/i, "Galatians "],
    [/^Heb\.?\s+/i, "Hebrews "],
    [/^1\s*John\s+/i, "1 John "],
  ];
  for (const [pattern, replacement] of books) value = value.replace(pattern, replacement);
  return value
    .replace(/(\d+)\.\s+(\d+)/g, "$1:$2")
    .replace(/:\s+/g, ":")
    .replace(/(\d+:\d+(?:-\d+)?)\s+(\d+:\d+)/g, "$1; $2")
    .replace(/\s+/g, " ")
    .trim();
}

function extract(key, file) {
  const sec = sections(file);
  const override = OVERRIDES[file] ?? {};
  const title =
    override.titleEn ??
    sec.Officium?.find((line) => line && !line.startsWith("@") && !line.startsWith("[")) ??
    "";
  const entry = {
    titleEn: title,
    introit: override.introit ?? firstCitation(sec.Introitus, file),
    gradual:
      override.gradual ??
      firstCitation([...(sec.Graduale ?? []), ...(sec.Tractus ?? []), ...(sec.GradualeP ?? [])], file),
    epistle: override.epistle ?? firstCitation(sec.Lectio, file),
    gospel: override.gospel ?? firstCitation(sec.Evangelium, file),
    source: file,
  };
  for (const field of ["introit", "gradual", "epistle", "gospel"]) {
    if (!entry[field]) throw new Error(`${key} (${file}) missing ${field}`);
  }
  return entry;
}

const temporal = Object.fromEntries(
  Object.entries(TEMPORAL).map(([key, file]) => [key, extract(key, file)]),
);
const sanctoral = Object.fromEntries(
  Object.entries(SANCTORAL).map(([key, file]) => [key, extract(key, file)]),
);
const data = {
  schemaVersion: 1,
  edition: "1962 Missale Romanum (Divinum Officium) — citation index",
  source: {
    repository: "DivinumOfficium/divinum-officium",
    license: "MIT",
    paths: [
      "web/www/missa/English/Tempora",
      "web/www/missa/English/Sancti",
      "web/www/missa/Latin/Tempora",
      "web/www/missa/Latin/Sancti",
    ],
    note: "Citations only. Psalm references use Vulgate numbering. English titles are from the source files; no modern copyrighted translation is bundled.",
  },
  temporal,
  sanctoral,
};
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`wrote ${OUT}: ${Object.keys(temporal).length} temporal, ${Object.keys(sanctoral).length} sanctoral`);
