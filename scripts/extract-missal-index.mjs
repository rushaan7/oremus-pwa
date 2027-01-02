#!/usr/bin/env node
/**
 * Deterministic extractor for the traditional 1962 Roman Missal daily
 * lectionary table and Mass propers from Divinum Officium.
 *
 * Usage:
 *   git clone --depth 1 https://github.com/DivinumOfficium/divinum-officium.git /tmp/do
 *   node scripts/extract-missal-index.mjs /tmp/do
 *
 * Reads the MIT-licensed Divinum Officium 1960-rubrics Missal files and writes
 * public/data/missal/1962-index.json. The output includes a complete civil-date
 * table for 2026-2032 and full English proper texts/citations for each day's
 * formulary. Citations are normalized to Vulgate psalm numbering and canonical
 * book names for the app's DRC links.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const ROOT = process.argv[2] ?? "/tmp/do";
const WWW = path.join(ROOT, "web", "www");
const MISSA_EN = path.join(WWW, "missa", "English");
const MISSA_LA = path.join(WWW, "missa", "Latin");
const HORAS_EN = path.join(WWW, "horas", "English");
const HORAS_LA = path.join(WWW, "horas", "Latin");
const OUT = "public/data/missal/1962-index.json";

const DAY = 86_400_000;
const RANGE_START = Date.UTC(2026, 0, 1);
const RANGE_END = Date.UTC(2033, 0, 1);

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

const TITLE_OVERRIDES = {
  "temporal:ash-wednesday": "Ash Wednesday",
  "temporal:adv1": "First Sunday of Advent",
  "temporal:adv2": "Second Sunday of Advent",
  "temporal:adv3": "Third Sunday of Advent",
  "temporal:adv4": "Fourth Sunday of Advent",
  "temporal:nat1": "Sunday within the Octave of Christmas",
  "temporal:nat2": "Most Holy Name of Jesus",
  "temporal:epi1": "Holy Family of Jesus, Mary and Joseph",
  "temporal:epi2": "Second Sunday after Epiphany",
  "temporal:epi3": "Third Sunday after Epiphany",
  "temporal:epi4": "Fourth Sunday after Epiphany",
  "temporal:epi5": "Fifth Sunday after Epiphany",
  "temporal:epi6": "Sixth Sunday after Epiphany",
  "temporal:quadp1": "Septuagesima Sunday",
  "temporal:quadp2": "Sexagesima Sunday",
  "temporal:quadp3": "Quinquagesima Sunday",
  "temporal:quad1": "First Sunday of Lent",
  "temporal:quad2": "Second Sunday of Lent",
  "temporal:quad3": "Third Sunday of Lent",
  "temporal:quad4": "Fourth Sunday of Lent",
  "temporal:quad5": "Passion Sunday",
  "temporal:quad6": "Palm Sunday",
  "temporal:pasc0": "Easter Sunday",
  "temporal:pasc1": "Low Sunday, Octave Day of Easter",
  "temporal:pasc2": "Second Sunday after Easter",
  "temporal:pasc3": "Third Sunday after Easter",
  "temporal:pasc4": "Fourth Sunday after Easter",
  "temporal:pasc5": "Fifth Sunday after Easter",
  "temporal:pasc6": "Sunday within the Octave of the Ascension",
  "temporal:pasc7": "Pentecost Sunday",
  "temporal:pent01": "Trinity Sunday",
  "temporal:pent24": "Twenty-fourth and Last Sunday after Pentecost",
  "sanctoral:01-01": "Circumcision of Our Lord",
  "sanctoral:01-06": "Epiphany of Our Lord",
  "sanctoral:01-25": "Conversion of St. Paul the Apostle",
  "sanctoral:02-02": "Purification of the Blessed Virgin Mary",
  "sanctoral:02-24": "St. Matthias the Apostle",
  "sanctoral:03-19": "St. Joseph, Spouse of the Blessed Virgin Mary, Confessor",
  "sanctoral:03-25": "Annunciation of the Blessed Virgin Mary",
  "sanctoral:06-24": "Nativity of St. John the Baptist",
  "sanctoral:06-29": "Sts. Peter and Paul, Apostles",
  "sanctoral:08-06": "Transfiguration of Our Lord Jesus Christ",
  "sanctoral:08-15": "Assumption of the Blessed Virgin Mary",
  "sanctoral:09-14": "Exaltation of the Holy Cross",
  "sanctoral:11-01": "All Saints",
  "sanctoral:11-02": "All Souls",
  "sanctoral:12-08": "Immaculate Conception of the Blessed Virgin Mary",
  "sanctoral:12-25": "Christmas Day, Mass during the Day",
  "sanctoral:12-26": "St. Stephen the First Martyr",
};

const FORCED_FIXED = new Set(Object.keys(SANCTORAL));

const issues = [];
function noteIssue(message) {
  if (issues.length < 400) issues.push(message);
}

// ---------------------------------------------------------------------------
// Source parsing
// ---------------------------------------------------------------------------

const sourceCache = new Map();

function sourceCandidates(lang, rel) {
  const clean = rel.replace(/\.txt$/i, "");
  return lang === "English"
    ? [path.join(MISSA_EN, `${clean}.txt`), path.join(HORAS_EN, `${clean}.txt`)]
    : [path.join(MISSA_LA, `${clean}.txt`), path.join(HORAS_LA, `${clean}.txt`)];
}

function parseSections(text) {
  const sections = new Map();
  const preamble = [];
  let current = null;
  let ignored = false;
  let sawHeader = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const header = line.match(/^\[([^\]]+)\](?:\s*(\(.*\)))?$/);
    if (header) {
      sawHeader = true;
      const name = header[1].trim();
      const qualifier = header[2] ?? "";
      const existing = sections.get(name);
      // Commune files carry an Office collect and a Mass collect; the Mass
      // variant is marked "(ad missam)" and must win for Missal extraction.
      if (!existing || (name === "Oratio" && /ad missam/i.test(qualifier) && !/ad missam/i.test(existing.qualifier))) {
        current = { name, qualifier, lines: [] };
        sections.set(name, current);
        ignored = false;
      } else {
        current = null;
        ignored = true;
      }
      continue;
    }
    if (!sawHeader) {
      preamble.push(raw);
    } else if (current && !ignored) {
      current.lines.push(raw);
    }
  }
  return { sections, preamble };
}

function readSource(lang, rel) {
  const key = `${lang}|${rel.replace(/\.txt$/i, "")}`;
  if (sourceCache.has(key)) return sourceCache.get(key);
  for (const candidate of sourceCandidates(lang, rel)) {
    if (existsSync(candidate)) {
      const text = readFileSync(candidate, "utf8");
      const parsed = { rel, path: candidate, ...parseSections(text) };
      sourceCache.set(key, parsed);
      return parsed;
    }
  }
  sourceCache.set(key, null);
  return null;
}

function metadata(rel) {
  const latin = readSource("Latin", rel);
  const english = readSource("English", rel);
  const get = (src, name) => (src?.sections.get(name)?.lines ?? []).join("\n");
  return {
    officium: get(english, "Officium") || get(latin, "Officium"),
    rank: get(latin, "Rank") || get(english, "Rank"),
    rule: get(latin, "Rule") || get(english, "Rule"),
  };
}

function inheritanceTargets(rel) {
  const meta = metadata(rel);
  const text = `${meta.rank}\n${meta.rule}`;
  const targets = [];
  const re = /(?:^|[;\n\r])\s*(?:ex|vide)\s+([A-Za-z0-9_][A-Za-z0-9_/\-]*)/gi;
  let m;
  while ((m = re.exec(text))) {
    let target = m[1].replace(/[;,.]+$/, "").trim();
    if (!target) continue;
    if (/^C[0-9A-Za-z-]+$/i.test(target)) target = `Commune/${target}`;
    if (!targets.includes(target)) targets.push(target);
  }
  return targets;
}

function applySubstitutions(lines, substitutions) {
  if (!substitutions.length) return lines;
  return lines.map((raw) => {
    let line = raw;
    for (const { pattern, replacement, flags } of substitutions) {
      try {
        line = line.replace(new RegExp(pattern, flags), replacement);
      } catch {
        /* leave an unparsable substitution verbatim */
      }
    }
    return line;
  });
}

function parseIncludeSpec(spec, rel, section) {
  let clean = spec.replace(/\s+\([^)]*\)\s*$/, "").trim();
  const substitutions = [];
  const subIndex = clean.indexOf(":s/");
  if (subIndex >= 0) {
    const subPart = clean.slice(subIndex + 1);
    clean = clean.slice(0, subIndex);
    for (const m of subPart.matchAll(/s\/(.*?)\/(.*?)\/([a-z]*)/g)) {
      substitutions.push({ pattern: m[1], replacement: m[2], flags: m[3] ?? "" });
    }
  }
  let targetRel;
  let targetSection;
  if (clean.startsWith(":")) {
    targetRel = rel;
    targetSection = clean.slice(1).trim() || section;
  } else {
    const colon = clean.indexOf(":");
    if (colon > 0) {
      targetRel = clean.slice(0, colon).trim();
      targetSection = clean.slice(colon + 1).trim() || section;
    } else {
      targetRel = clean;
      targetSection = section;
    }
  }
  return { targetRel, targetSection, substitutions };
}

function hasMeaningfulLines(lines) {
  return lines.some((raw) => {
    const line = raw.trim();
    if (!line || line === "_" || line === "~" || line.startsWith("!")) return false;
    if (/^\([^)]*\)$/.test(line)) return false;
    return true;
  });
}

function expandIncludes(lines, lang, rel, section, stack) {
  const out = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line.startsWith("@")) {
      out.push(raw);
      continue;
    }
    const spec = line.replace(/^@+/, "").trim();
    const { targetRel, targetSection, substitutions } = parseIncludeSpec(spec, rel, section);
    const resolved = resolveSection(lang, targetRel, targetSection, stack);
    if (resolved && resolved.length) {
      out.push(...applySubstitutions(resolved, substitutions));
    } else {
      noteIssue(`Unresolved include @${spec} in ${rel} [${section}]`);
    }
  }
  return out;
}

function resolvePreambleSection(lang, rel, name, stack) {
  const source = readSource(lang, rel);
  if (!source) return null;
  const out = [];
  for (const raw of source.preamble) {
    const line = raw.trim();
    if (!line.startsWith("@")) continue;
    const spec = line.replace(/^@+/, "").trim();
    const { targetRel, targetSection, substitutions } = parseIncludeSpec(spec, rel, name);
    const resolved = resolveSection(lang, targetRel, targetSection, stack);
    if (resolved && resolved.length) out.push(...applySubstitutions(resolved, substitutions));
  }
  return out.length ? out : null;
}

function resolveSection(lang, rel, name, stack = new Set()) {
  const key = `${lang}|${rel}|${name}`;
  if (stack.has(key)) return null;
  const nextStack = new Set(stack);
  nextStack.add(key);

  const source = readSource(lang, rel);
  const section = source?.sections.get(name);
  if (section) {
    const expanded = expandIncludes(section.lines, lang, rel, name, nextStack);
    if (hasMeaningfulLines(expanded)) return expanded;
  }

  if (lang === "English") {
    // Some Tempora files begin with a whole-file @Base include before their
    // first [Section]; unnamed sections inherit from that base file.
    const preamble = resolvePreambleSection(lang, rel, name, nextStack);
    if (preamble && hasMeaningfulLines(preamble)) return preamble;
    // If the English file omits a section that the Latin counterpart builds
    // from @-includes, reuse those English referenced files.
    const latinSection = readSource("Latin", rel)?.sections.get(name);
    if (latinSection && latinSection.lines.some((line) => line.trim().startsWith("@"))) {
      const expanded = expandIncludes(latinSection.lines, lang, rel, name, nextStack);
      if (hasMeaningfulLines(expanded)) return expanded;
    }
    // Some Sancti files refer to Oratio1 while the source uses Oratio.
    const numbered = name.match(/^([A-Za-z]+)\d+$/);
    if (numbered) {
      const base = source?.sections.get(numbered[1]);
      if (base) {
        const expanded = expandIncludes(base.lines, lang, rel, numbered[1], nextStack);
        if (hasMeaningfulLines(expanded)) return expanded;
      }
    }
    for (const target of inheritanceTargets(rel)) {
      const resolved = resolveSection(lang, target, name, nextStack);
      if (resolved && hasMeaningfulLines(resolved)) return resolved;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Text and citation cleanup
// ---------------------------------------------------------------------------

const prayerFile = () => readSource("English", "Ordo/Prayers");
const prefaceFile = () => readSource("English", "Ordo/Prefationes");

function findSectionCaseInsensitive(source, name) {
  if (!source) return null;
  const wanted = name.trim().replace(/[.;,]+$/, "").toLowerCase();
  for (const [key, value] of source.sections) {
    if (key.trim().replace(/_+$/, "").toLowerCase() === wanted) return value;
  }
  return null;
}

function cleanTextLines(rawLines, relForLog) {
  const parts = [];
  let buffer = "";

  const flush = () => {
    const value = buffer.replace(/\s+/g, " ").trim();
    if (value) parts.push(value);
    buffer = "";
  };

  for (const raw of rawLines) {
    let line = raw.trim();
    if (!line || line === "_" || line === "~" || /^!{2,}/.test(line) || /^#/.test(line)) {
      if (!line || line === "_") flush();
      continue;
    }
    if (line.startsWith("!")) continue;
    if (line.startsWith("$")) {
      flush();
      const macro = line.slice(1).trim();
      const prayer = findSectionCaseInsensitive(prayerFile(), macro);
      if (prayer) {
        const cleaned = cleanTextLines(prayer.lines, relForLog);
        if (cleaned) parts.push(cleaned);
      } else {
        noteIssue(`Unresolved macro $${macro} in ${relForLog}`);
      }
      continue;
    }
    if (line.startsWith("&")) {
      flush();
      if (/Gloria/i.test(line)) {
        const gloria = findSectionCaseInsensitive(prayerFile(), "Gloria");
        if (gloria) {
          const cleaned = cleanTextLines(gloria.lines, relForLog);
          if (cleaned) parts.push(cleaned);
        }
      }
      continue;
    }
    line = line.replace(/^(?:v\.|V\.|r\.|R\.|P\.|S\.|M\.|A\.|O\.)\s*/, "");
    line = line.replace(/\/:.*?:\//g, " ").replace(/\{:[^}]*:\}/g, " ");
    line = line.replace(/\([^)]*\)/g, " ");
    const continues = /~\s*$/.test(line);
    line = line.replace(/~\s*$/, "").replace(/\s+/g, " ").trim();
    if (!line) {
      if (!continues) flush();
      continue;
    }
    buffer += `${buffer ? " " : ""}${line}`;
    if (!continues) flush();
  }
  flush();
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

const BOOK_REPLACEMENTS = [
  [/^4\s*Esd(?:ras)?\.?\s*/i, "4 Esdras "],
  [/^3\s*Esd(?:ras)?\.?\s*/i, "3 Esdras "],
  [/^2\s*Esd(?:ras)?\.?\s*/i, "Nehemiah "],
  [/^1\s*Esd(?:ras)?\.?\s*/i, "Ezra "],
  [/^1\s*Par(?:al)?\.?\s*/i, "1 Chronicles "],
  [/^2\s*Par(?:al)?\.?\s*/i, "2 Chronicles "],
  [/^1\s*Mac(?:c)?\.?\s*/i, "1 Maccabees "],
  [/^2\s*Mac(?:c)?\.?\s*/i, "2 Maccabees "],
  [/^1\s*Sam(?:uel)?\.?\s*/i, "1 Samuel "],
  [/^2\s*Sam(?:uel)?\.?\s*/i, "2 Samuel "],
  [/^3\s*K(?:ings|gs)?\.?\s*/i, "1 Kings "],
  [/^4\s*K(?:ings|gs)?\.?\s*/i, "2 Kings "],
  [/^1\s*K(?:ings|gs)?\.?\s*/i, "1 Samuel "],
  [/^2\s*K(?:ings|gs)?\.?\s*/i, "2 Samuel "],
  [/^1\s*Cor(?:inthians)?\.?\s*/i, "1 Corinthians "],
  [/^2\s*Cor(?:inthians)?\.?\s*/i, "2 Corinthians "],
  [/^1\s*Thess(?:alonicians|alonians)?\.?\s*/i, "1 Thessalonians "],
  [/^2\s*Thess(?:alonicians|alonians)?\.?\s*/i, "2 Thessalonians "],
  [/^1\s*Tim(?:othy)?\.?\s*/i, "1 Timothy "],
  [/^2\s*Tim(?:othy)?\.?\s*/i, "2 Timothy "],
  [/^1\s*Pet(?:er)?\.?\s*/i, "1 Peter "],
  [/^2\s*Pet(?:er)?\.?\s*/i, "2 Peter "],
  [/^1\s*(?:John|Joann|Joan)\.?\s*/i, "1 John "],
  [/^2\s*(?:John|Joann|Joan)\.?\s*/i, "2 John "],
  [/^3\s*(?:John|Joann|Joan)\.?\s*/i, "3 John "],
  [/^Ps(?:alm|alms)?\.?\s*/i, "Psalm "],
  [/^Gen(?:esis)?\.?\s*/i, "Genesis "],
  [/^Exod(?:us)?\.?\s*/i, "Exodus "],
  [/^Ex\.?\s*/i, "Exodus "],
  [/^Lev(?:iticus)?\.?\s*/i, "Leviticus "],
  [/^Num(?:eri)?\.?\s*/i, "Numbers "],
  [/^Deut(?:eronomy)?\.?\s*/i, "Deuteronomy "],
  [/^Jos(?:h)?(?:ua)?\.?\s*/i, "Joshua "],
  [/^Judg(?:es)?\.?\s*/i, "Judges "],
  [/^Ruth\.?\s*/i, "Ruth "],
  [/^Tob(?:it|ias)?\.?\s*/i, "Tobit "],
  [/^Judith\.?\s*/i, "Judith "],
  [/^Jdt\.?\s*/i, "Judith "],
  [/^Esth(?:er)?\.?\s*/i, "Esther "],
  [/^Job\.?\s*/i, "Job "],
  [/^Prov(?:erbia)?\.?\s*/i, "Proverbs "],
  [/^Eccles\.?\s*/i, "Ecclesiastes "],
  [/^Eccl\.?\s*/i, "Ecclesiastes "],
  [/^Eccli\.?\s*/i, "Sirach "],
  [/^Ecclus\.?\s*/i, "Sirach "],
  [/^Sir\.?\s*/i, "Sirach "],
  [/^Cant(?:icum)?\.?\s*/i, "Song of Songs "],
  [/^Song\.?\s*/i, "Song of Songs "],
  [/^Wis(?:dom)?\.?\s*/i, "Wisdom "],
  [/^Is\.?\s*/i, "Isaiah "],
  [/^Isa(?:ias|iah)?\.?\s*/i, "Isaiah "],
  [/^Jer(?:emias|emiah)?\.?\s*/i, "Jeremiah "],
  [/^Lam(?:entations)?\.?\s*/i, "Lamentations "],
  [/^Bar(?:uch)?\.?\s*/i, "Baruch "],
  [/^Ezech(?:iel)?\.?\s*/i, "Ezekiel "],
  [/^Ezek(?:iel)?\.?\s*/i, "Ezekiel "],
  [/^Dan(?:iel)?\.?\s*/i, "Daniel "],
  [/^Osee\.?\s*/i, "Hosea "],
  [/^Hos(?:ea)?\.?\s*/i, "Hosea "],
  [/^Joel\.?\s*/i, "Joel "],
  [/^Amos\.?\s*/i, "Amos "],
  [/^Abd(?:ias)?\.?\s*/i, "Obadiah "],
  [/^Jonas\.?\s*/i, "Jonah "],
  [/^Jon(?:ah)?\.?\s*/i, "Jonah "],
  [/^Mich(?:aeas|ah)?\.?\s*/i, "Micah "],
  [/^Nah(?:um)?\.?\s*/i, "Nahum "],
  [/^Hab(?:acuc|akkuk)?\.?\s*/i, "Habakkuk "],
  [/^Soph(?:onias)?\.?\s*/i, "Zephaniah "],
  [/^Agg(?:aeus)?\.?\s*/i, "Haggai "],
  [/^Zach(?:arias|ariah)?\.?\s*/i, "Zechariah "],
  [/^Mal(?:achias|achi)?\.?\s*/i, "Malachi "],
  [/^Matt(?:hew)?\.?\s*/i, "Matthew "],
  [/^Mar(?:k)?\.?\s*/i, "Mark "],
  [/^Luc(?:as|e)?\.?\s*/i, "Luke "],
  [/^Lk\.?\s*/i, "Luke "],
  [/^Joann(?:es)?\.?\s*/i, "John "],
  [/^John\.?\s*/i, "John "],
  [/^Jn\.?\s*/i, "John "],
  [/^Acts?\s*/i, "Acts "],
  [/^Rom(?:ans)?\.?\s*/i, "Romans "],
  [/^Gal(?:atians)?\.?\s*/i, "Galatians "],
  [/^Eph(?:esians)?\.?\s*/i, "Ephesians "],
  [/^Phil(?:ippians)?\.?\s*/i, "Philippians "],
  [/^Col(?:ossians)?\.?\s*/i, "Colossians "],
  [/^Tit(?:us)?\.?\s*/i, "Titus "],
  [/^Philem(?:on)?\.?\s*/i, "Philemon "],
  [/^Heb(?:rews)?\.?\s*/i, "Hebrews "],
  [/^Jas(?:mes)?\.?\s*/i, "James "],
  [/^Apoc(?:alypsis)?\.?\s*/i, "Revelation "],
  [/^Rev(?:elation)?\.?\s*/i, "Revelation "],
];

function looksLikeCitation(value) {
  return /^(?:[1-4]\s*)?(?:Ps|Psalm|Gen|Exod|Ex|Lev|Num|Deut|Jos|Judg|Ruth|Sam|Kings|Kgs|Par|Esd|Tob|Judith|Jdt|Esth|Job|Prov|Eccles|Eccl|Eccli|Ecclus|Sir|Cant|Song|Wis|Is|Isa|Jer|Lam|Bar|Ezech|Ezek|Dan|Osee|Hos|Joel|Amos|Abd|Jonas|Jon|Mich|Nah|Hab|Soph|Agg|Zach|Mal|Matt|Mar|Mark|Luc|Luke|Lk|Joann|John|Jn|Acts?|Rom|Cor|Gal|Eph|Phil|Col|Thess|Tim|Tit|Philem|Heb|Jas|Pet|Jude|Apoc|Rev)\.?\s+\d/i.test(
    value,
  );
}

function normalizeCitation(input) {
  let value = input.trim().replace(/^!+\s*/, "").replace(/\.$/, "").trim();
  for (const [pattern, replacement] of BOOK_REPLACEMENTS) {
    if (pattern.test(value)) {
      value = value.replace(pattern, replacement);
      break;
    }
  }
  return value
    .replace(/(\d+)\.\s+(\d+)/g, "$1:$2")
    .replace(/:\s+/g, ":")
    .replace(/\s*,\s*/g, ", ")
    .replace(/(\d+:\d+(?:-\d+)?)\s+(\d+:\d+)/g, "$1; $2")
    .replace(/\s+/g, " ")
    .trim();
}

function extractCitation(lines) {
  for (const raw of lines) {
    const line = raw.trim();
    if (!line.startsWith("!")) continue;
    const value = line.replace(/^!+\s*/, "").trim();
    if (!value || /^(Tractus?|Tract|Pro |For |Prayer|Ant(?:iphon)?\.?|Commemoratio|Rubric|Lesson|Continuation|Beginning|Sequence|Sequentia|In illo|Post Missam)\b/i.test(value)) {
      continue;
    }
    if (!looksLikeCitation(value)) continue;
    return normalizeCitation(value);
  }
  return "";
}

// ---------------------------------------------------------------------------
// Proper extraction
// ---------------------------------------------------------------------------

function getTitle(rel) {
  for (const source of [readSource("English", rel), readSource("Latin", rel)]) {
    if (!source) continue;
    const officium = source.sections.get("Officium")?.lines ?? [];
    for (const raw of officium) {
      const line = raw.trim();
      if (!line || line.startsWith("@") || line.startsWith("!") || line.startsWith("$") || line.startsWith("[")) continue;
      return line.replace(/\s+/g, " ");
    }
    const rank = source.sections.get("Rank")?.lines ?? [];
    for (const raw of rank) {
      const line = raw.trim();
      if (!line || line.startsWith("@") || line.startsWith(";")) continue;
      const title = line.split(/;;|;/)[0]?.trim();
      if (title) return title.replace(/\s+/g, " ");
    }
  }
  return rel;
}

function prefaceKeyFor(rel, rule) {
  const explicit = rule.match(/Prefatio(?:1960)?=([A-Za-z0-9_]+)/i)?.[1];
  if (explicit) return explicit;
  if (/^Tempora\/Adv/i.test(rel)) return "Adv";
  if (/^Tempora\/Nat/i.test(rel) || /^Sancti\/(12-(?:2[5-9]|3[01])|01-0[1-5])$/i.test(rel)) return "Nat";
  if (/^Tempora\/Epi/i.test(rel) || rel === "Sancti/01-06") return "Epi";
  if (/^Tempora\/Quad5/i.test(rel) || /^Tempora\/Quad6/i.test(rel)) return "Quad5";
  if (/^Tempora\/Quad/i.test(rel)) return "Quad";
  if (/^Tempora\/Pasc[0-4]/i.test(rel)) return "Pasch";
  if (/^Tempora\/Pasc5-(?:4|5|6)/i.test(rel) || /^Tempora\/Pasc6/i.test(rel)) return "Asc";
  if (/^Tempora\/Pasc7/i.test(rel)) return "Spiritu";
  if (/-0(?:r|t)?$/i.test(rel) || /^Tempora\/(?:Pent|Epi|Nat|Adv)/i.test(rel)) return "Trinitate";
  return "Communis";
}

function getPreface(rel, rule) {
  const source = prefaceFile();
  const rawKey = prefaceKeyFor(rel, rule);
  const aliases = [rawKey, `${rawKey}_`].filter(Boolean);
  let section = null;
  let usedKey = rawKey;
  const entries = [...(source?.sections.entries() ?? [])];
  for (const alias of aliases) {
    const found = source?.sections.get(alias) ?? entries.find(([k]) => k.toLowerCase() === alias.toLowerCase())?.[1];
    if (found) {
      section = found;
      usedKey = alias;
      break;
    }
  }
  if (!section) {
    section = source?.sections.get("Communis") ?? entries.find(([k]) => k.toLowerCase() === "communis")?.[1];
    usedKey = "Communis";
  }
  if (!section) return { title: "Preface", text: "" };
  let title = "";
  for (const raw of section.lines) {
    const line = raw.trim();
    if (line.startsWith("!")) {
      title = line.replace(/^!+\s*/, "").trim();
      break;
    }
  }
  if (!title) title = usedKey;
  if (/^of /i.test(title)) title = title.slice(3);
  const text = cleanTextLines(section.lines, `${rel} preface ${usedKey}`).replace(/\*[^*]+\*/g, "Feast");
  return { title: `Preface of ${title}`, text };
}

function extractProper(id, rel, kind) {
  const source = readSource("English", rel);
  if (!source) {
    noteIssue(`Missing English source ${rel} for ${id}`);
    return null;
  }
  const meta = metadata(rel);
  const titleEn = TITLE_OVERRIDES[id] || getTitle(rel);

  const definitions = {
    introit: { sections: ["Introitus"], citation: true },
    collect: { sections: ["Oratio"], citation: false },
    epistle: { sections: ["Lectio"], citation: true },
    gospel: { sections: ["Evangelium"], citation: true },
    offertory: { sections: ["Offertorium"], citation: true },
    secret: { sections: ["Secreta"], citation: false },
    communion: { sections: ["Communio"], citation: true },
    postcommunion: { sections: ["Postcommunio"], citation: false },
  };

  const text = {};
  const citations = {};

  for (const [field, def] of Object.entries(definitions)) {
    let lines = null;
    let usedSection = def.sections[0];
    for (const sectionName of def.sections) {
      lines = resolveSection("English", rel, sectionName);
      if (lines && lines.length) {
        usedSection = sectionName;
        break;
      }
    }
    if (!lines || !lines.length) {
      noteIssue(`Missing section ${def.sections[0]} in ${rel} for ${id}`);
      return null;
    }
    const cleaned = cleanTextLines(lines, rel);
    if (!cleaned) {
      noteIssue(`Empty text for ${field} in ${rel} for ${id}`);
      return null;
    }
    text[field] = cleaned;
    let citation = def.citation ? extractCitation(lines) : "";
    if (def.citation && !citation) {
      const latinLines = resolveSection("Latin", rel, usedSection);
      if (latinLines && latinLines.length) citation = extractCitation(latinLines);
    }
    citations[field] = citation;
  }

  // Gradual / Alleluia / Tract selection follows the Missal season.
  let gradualLines = resolveSection("English", rel, "Graduale");
  let gradualSource = "Graduale";
  if (/^Tempora\/Pasc/i.test(rel)) {
    const alleluia = resolveSection("English", rel, "GradualeP");
    if (alleluia && alleluia.length) {
      gradualLines = alleluia;
      gradualSource = "GradualeP";
    }
  }
  if (!gradualLines || !gradualLines.length) {
    const tract = resolveSection("English", rel, "Tractus");
    if (tract && tract.length) {
      gradualLines = tract;
      gradualSource = "Tractus";
    }
  }
  if (!gradualLines || !gradualLines.length) {
    const alleluia = resolveSection("English", rel, "GradualeP");
    if (alleluia && alleluia.length) {
      gradualLines = alleluia;
      gradualSource = "GradualeP";
    }
  }
  if (!gradualLines || !gradualLines.length) {
    noteIssue(`Missing Gradual in ${rel} for ${id}`);
    return null;
  }
  let gradualText = cleanTextLines(gradualLines, rel);
  let gradualCitation = extractCitation(gradualLines);
  if (!gradualCitation) {
    const latinGradual = resolveSection("Latin", rel, gradualSource);
    if (latinGradual && latinGradual.length) gradualCitation = extractCitation(latinGradual);
  }
  if (!gradualCitation) {
    for (const alternative of ["Tractus", "GradualeP", "Graduale"]) {
      const altLines = resolveSection("English", rel, alternative) ?? resolveSection("Latin", rel, alternative);
      if (altLines && altLines.length) {
        gradualCitation = extractCitation(altLines);
        if (gradualCitation) break;
      }
    }
  }
  if (/^Tempora\/(?:Quad|Quadp)/i.test(rel)) {
    const tract = resolveSection("English", rel, "Tractus");
    if (tract && tract.length) {
      const tractText = cleanTextLines(tract, rel);
      if (tractText) {
        gradualText = `${gradualText} ${tractText}`;
        if (!gradualCitation) gradualCitation = extractCitation(tract);
      }
    }
  }
  if (!gradualText) {
    noteIssue(`Empty Gradual in ${rel} for ${id}`);
    return null;
  }
  text.gradual = gradualText;
  citations.gradual = gradualCitation;
  if (!citations.gradual) {
    noteIssue(`Missing Gradual citation in ${rel} for ${id} (${gradualSource})`);
  }

  const preface = getPreface(rel, meta.rule);
  if (!preface.text) {
    noteIssue(`Missing Preface text for ${rel} for ${id}`);
    return null;
  }
  text.preface = preface.text;
  citations.preface = preface.title;

  for (const requiredCitation of ["introit", "epistle", "gospel", "offertory", "communion"]) {
    if (!citations[requiredCitation]) {
      noteIssue(`Missing ${requiredCitation} citation in ${rel} for ${id}`);
    }
  }

  return {
    id,
    titleEn,
    kind,
    source: rel,
    citations,
    text: {
      introit: text.introit,
      collect: text.collect,
      epistle: text.epistle,
      gradual: text.gradual,
      gospel: text.gospel,
      offertory: text.offertory,
      secret: text.secret,
      preface: text.preface,
      communion: text.communion,
      postcommunion: text.postcommunion,
    },
  };
}

const properCache = new Map();
function getProper(id, rel, kind) {
  if (properCache.has(id)) return properCache.get(id);
  const proper = extractProper(id, rel, kind);
  properCache.set(id, proper);
  return proper;
}

// ---------------------------------------------------------------------------
// Fixed (sanctoral) candidates
// ---------------------------------------------------------------------------

function parseRankNumber(rel) {
  const meta = metadata(rel);
  let max = 0;
  for (const line of meta.rank.split(/\r?\n/)) {
    if (!line.trim()) continue;
    for (const part of line.split(";;")) {
      const value = part.trim();
      if (/^\d+(?:\.\d+)?$/.test(value)) max = Math.max(max, Number(value));
    }
  }
  return max;
}

const fixedCandidates = new Map();
const sanctiDir = path.join(MISSA_EN, "Sancti");
if (existsSync(sanctiDir)) {
  for (const file of readdirSync(sanctiDir)) {
    const m = file.match(/^(\d{2}-\d{2})\.txt$/);
    if (!m) continue;
    const md = m[1];
    const rel = SANCTORAL[md] ?? `Sancti/${md}`;
    if (!readSource("English", rel)) continue;
    fixedCandidates.set(md, { md, rel, rank: parseRankNumber(rel) });
  }
}
for (const [md, rel] of Object.entries(SANCTORAL)) {
  if (!fixedCandidates.has(md) && readSource("English", rel)) {
    fixedCandidates.set(md, { md, rel, rank: parseRankNumber(rel) });
  } else if (fixedCandidates.has(md)) {
    fixedCandidates.get(md).rel = rel;
    fixedCandidates.get(md).rank = parseRankNumber(rel);
  }
}

// ---------------------------------------------------------------------------
// Date helpers (traditional 1962 temporal cycle)
// ---------------------------------------------------------------------------

function isoUTC(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}
function addDays(ms, days) {
  return ms + days * DAY;
}
function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(year, month - 1, day);
}
function advent1(year) {
  const christmas = Date.UTC(year, 11, 25);
  const dow = new Date(christmas).getUTCDay();
  return addDays(christmas, -(dow === 0 ? 28 : dow + 21));
}
function firstEpiphanySunday(year) {
  const epiphany = Date.UTC(year, 0, 6);
  const dow = new Date(epiphany).getUTCDay();
  return addDays(epiphany, dow === 0 ? 7 : 7 - dow);
}
function sundayKeyFor(ms) {
  const year = new Date(ms).getUTCFullYear();
  const easter = easterSunday(year);
  const christmas = Date.UTC(year, 11, 25);
  const advent = advent1(year);
  const ash = addDays(easter, -46);
  const sept = addDays(easter, -63);
  const pentecost = addDays(easter, 49);
  const trinity = addDays(easter, 56);
  const epiphanySunday = firstEpiphanySunday(year);

  if (ms >= advent && ms < christmas) {
    const week = Math.max(1, Math.min(4, Math.floor((ms - advent) / (7 * DAY)) + 1));
    return `adv${week}`;
  }
  if (ms >= christmas && ms < christmas + 7 * DAY) return "nat1";
  if (ms >= Date.UTC(year, 0, 1) && ms < epiphanySunday) return "nat2";
  if (ms >= epiphanySunday && ms < sept) {
    const n = Math.floor((ms - epiphanySunday) / (7 * DAY)) + 1;
    return `epi${Math.max(1, Math.min(6, n))}`;
  }
  if (ms >= sept && ms < ash) {
    const n = Math.floor((ms - sept) / (7 * DAY)) + 1;
    if (n <= 3) return `quadp${n}`;
  }
  if (ms >= ash && ms < addDays(easter, -7)) {
    if (ms < addDays(ash, 4)) return "ash-wednesday";
    const n = Math.floor((ms - addDays(ash, 4)) / (7 * DAY)) + 1;
    return `quad${Math.max(1, Math.min(5, n))}`;
  }
  if (ms >= addDays(easter, -7) && ms < easter) return "quad6";
  if (ms >= easter && ms <= pentecost) {
    const week = Math.floor((ms - easter) / (7 * DAY));
    return `pasc${Math.max(0, Math.min(7, week))}`;
  }
  if (ms >= trinity) {
    const n = Math.floor((ms - trinity) / (7 * DAY)) + 1;
    return `pent${String(Math.max(1, Math.min(24, n))).padStart(2, "0")}`;
  }
  return null;
}

function temporalInfo(ms) {
  const date = isoUTC(ms);
  const dow = new Date(ms).getUTCDay();
  const year = new Date(ms).getUTCFullYear();
  const easter = easterSunday(year);
  const christmas = Date.UTC(year, 11, 25);
  const advent = advent1(year);
  const ash = addDays(easter, -46);
  const sept = addDays(easter, -63);
  const palm = addDays(easter, -7);
  const trinity = addDays(easter, 56);
  const epiphanySunday = firstEpiphanySunday(year);

  if (dow === 0) {
    return { date, dow, sunday: true, key: sundayKeyFor(ms), weekdayRel: null, fallback: false };
  }
  if (ms === ash) {
    return { date, dow, sunday: false, key: "ash-wednesday", weekdayRel: null, fallback: false };
  }

  let weekdayRel = null;
  let fallbackKey = null;

  if (ms >= advent && ms < christmas) {
    const week = Math.max(1, Math.min(4, Math.floor((ms - advent) / (7 * DAY)) + 1));
    weekdayRel = `Tempora/Adv${week}-${dow}`;
    fallbackKey = `adv${week}`;
  } else if (ms >= christmas && ms < christmas + 6 * DAY) {
    fallbackKey = "nat1";
  } else if (ms >= christmas + 6 * DAY && ms < Date.UTC(year + 1, 0, 6)) {
    fallbackKey = "nat2";
  } else if (ms >= Date.UTC(year, 0, 1) && ms < epiphanySunday) {
    fallbackKey = "nat2";
  } else if (ms >= epiphanySunday && ms < sept) {
    const n = Math.max(1, Math.min(6, Math.floor((ms - epiphanySunday) / (7 * DAY)) + 1));
    weekdayRel = `Tempora/Epi${n}-${dow}`;
    fallbackKey = `epi${n}`;
  } else if (ms >= sept && ms < ash) {
    const n = Math.max(1, Math.min(3, Math.floor((ms - sept) / (7 * DAY)) + 1));
    weekdayRel = `Tempora/Quadp${n}-${dow}`;
    fallbackKey = `quadp${n}`;
  } else if (ms >= ash && ms < palm) {
    const week = Math.floor((ms - sept) / (7 * DAY)) + 1; // 3 = Ash Wed week
    const prefix = week <= 3 ? `Quadp${week}` : `Quad${Math.max(1, Math.min(5, week - 3))}`;
    weekdayRel = `Tempora/${prefix}-${dow}`;
    fallbackKey = week <= 3 ? "quadp3" : `quad${Math.max(1, Math.min(5, week - 3))}`;
  } else if (ms >= palm && ms < easter) {
    const dowIndex = Math.floor((ms - palm) / DAY);
    weekdayRel = `Tempora/Quad6-${dowIndex}`;
    fallbackKey = "quad6";
  } else if (ms >= easter && ms < trinity) {
    const week = Math.max(0, Math.min(7, Math.floor((ms - easter) / (7 * DAY))));
    weekdayRel = `Tempora/Pasc${week}-${dow}`;
    fallbackKey = `pasc${week}`;
  } else if (ms >= trinity) {
    const n = Math.max(1, Math.min(24, Math.floor((ms - trinity) / (7 * DAY)) + 1));
    const key = `pent${String(n).padStart(2, "0")}`;
    weekdayRel = `Tempora/Pent${String(n).padStart(2, "0")}-${dow}`;
    fallbackKey = key;
  }

  if (!fallbackKey) {
    fallbackKey = sundayKeyFor(ms) ?? sundayKeyFor(ms - dow * DAY);
  }
  return { date, dow, sunday: false, key: fallbackKey, weekdayRel, fallback: true };
}

// ---------------------------------------------------------------------------
// Build propers and day table
// ---------------------------------------------------------------------------

const propers = {};
const days = {};

function temporalProperId(key) {
  return `temporal:${key}`;
}
function weekdayProperId(weekdayRel) {
  return `temporal:${weekdayRel.replace(/^Tempora\//, "").toLowerCase()}`;
}

function ensureTemporalSunday(key) {
  const rel = TEMPORAL[key];
  if (!rel) return null;
  const id = temporalProperId(key);
  if (propers[id]) return id;
  const proper = getProper(id, rel, "temporal");
  if (!proper) return null;
  propers[id] = proper;
  return id;
}

function ensureTemporalWeekday(weekdayRel) {
  if (!weekdayRel || !readSource("English", weekdayRel)) return null;
  const id = weekdayProperId(weekdayRel);
  if (properCache.has(id)) return properCache.get(id) ? id : null;
  const sections = readSource("English", weekdayRel)?.sections;
  if (!sections || !sections.has("Introitus") || !sections.has("Oratio") || !sections.has("Evangelium")) {
    properCache.set(id, null);
    return null;
  }
  const proper = getProper(id, weekdayRel, "temporal");
  if (!proper) return null;
  propers[id] = proper;
  return id;
}

function ensureSanctoral(md) {
  const candidate = fixedCandidates.get(md);
  if (!candidate) return null;
  const id = `sanctoral:${md}`;
  if (propers[id]) return id;
  const proper = getProper(id, candidate.rel, "sanctoral");
  if (!proper) return null;
  propers[id] = proper;
  return id;
}

// Legacy compatibility citation maps for the original 54 temporal keys and 17
// fixed feasts, while the day table itself uses the complete daily records.
const legacyTemporal = {};
for (const key of Object.keys(TEMPORAL)) {
  const id = ensureTemporalSunday(key);
  if (!id) {
    noteIssue(`Legacy temporal proper unavailable: ${key} (${TEMPORAL[key]})`);
    continue;
  }
  const proper = propers[id];
  legacyTemporal[key] = {
    titleEn: proper.titleEn,
    introit: proper.citations.introit,
    gradual: proper.citations.gradual,
    epistle: proper.citations.epistle,
    gospel: proper.citations.gospel,
    source: proper.source,
  };
}
const legacySanctoral = {};
for (const md of Object.keys(SANCTORAL)) {
  const id = ensureSanctoral(md);
  if (!id) {
    noteIssue(`Legacy sanctoral proper unavailable: ${md} (${SANCTORAL[md]})`);
    continue;
  }
  const proper = propers[id];
  legacySanctoral[md] = {
    titleEn: proper.titleEn,
    introit: proper.citations.introit,
    gradual: proper.citations.gradual,
    epistle: proper.citations.epistle,
    gospel: proper.citations.gospel,
    source: proper.source,
  };
}

function titleForDay(date, weekdayRel, fallbackProper) {
  if (weekdayRel && readSource("English", weekdayRel)) {
    const title = getTitle(weekdayRel);
    if (title && !title.startsWith("Tempora/") && title !== weekdayRel) return title;
  }
  return fallbackProper.titleEn;
}

function isPrivilegedTemporal(temporal) {
  if (!temporal || temporal.sunday) return false;
  if (temporal.key === "ash-wednesday") return true;
  if (temporal.key === "quad6" || temporal.key === "pasc0") return true;
  if (temporal.weekdayRel && /^Tempora\/(?:Quad6|Pasc0)-/.test(temporal.weekdayRel)) return true;
  if (temporal.weekdayRel && /^Tempora\/Quadp3-[456]$/.test(temporal.weekdayRel)) return true;
  return false;
}

let unresolvedDays = 0;
for (let ms = RANGE_START; ms < RANGE_END; ms += DAY) {
  const date = isoUTC(ms);
  const md = date.slice(5);
  const temporal = temporalInfo(ms);
  let chosen = null;
  let dayTitle = null;
  let weekdayFallback = false;

  const fixedCandidate = fixedCandidates.get(md);
  if (fixedCandidate && !isPrivilegedTemporal(temporal)) {
    let useFixed = false;
    if (FORCED_FIXED.has(md)) useFixed = true;
    else if (temporal.sunday) {
      useFixed = fixedCandidate.rank >= 6 && !/^(adv|quad|pasc|pent01)/.test(temporal.key ?? "");
    } else {
      useFixed = fixedCandidate.rank >= 3;
    }
    if (useFixed) {
      const id = ensureSanctoral(md);
      if (id) {
        const proper = propers[id];
        chosen = { properId: id, titleEn: proper.titleEn, kind: "sanctoral", weekdayFallback: false };
        dayTitle = proper.titleEn;
      }
    }
  }

  if (!chosen) {
    if (!temporal.sunday && temporal.weekdayRel) {
      const weekdayId = ensureTemporalWeekday(temporal.weekdayRel);
      if (weekdayId) {
        const proper = propers[weekdayId];
        chosen = {
          properId: weekdayId,
          titleEn: proper.titleEn,
          kind: "temporal",
          weekdayFallback: false,
        };
        dayTitle = titleForDay(date, temporal.weekdayRel, proper);
        weekdayFallback = false;
      }
    }
    if (!chosen) {
      const sundayId = ensureTemporalSunday(temporal.key);
      if (sundayId) {
        const proper = propers[sundayId];
        const isFallback = temporal.fallback;
        chosen = {
          properId: sundayId,
          titleEn: proper.titleEn,
          kind: "temporal",
          weekdayFallback: isFallback,
        };
        weekdayFallback = isFallback;
        dayTitle = temporal.sunday ? proper.titleEn : titleForDay(date, temporal.weekdayRel, proper);
      }
    }
  }

  if (!chosen) {
    unresolvedDays++;
    noteIssue(`No proper available for ${date}`);
    continue;
  }
  days[date] = {
    properId: chosen.properId,
    titleEn: dayTitle || chosen.titleEn,
    kind: chosen.kind,
    weekdayFallback,
  };
}

// ---------------------------------------------------------------------------
// Validate and write
// ---------------------------------------------------------------------------

const PROPERS_FIELDS = [
  "introit",
  "collect",
  "epistle",
  "gradual",
  "gospel",
  "offertory",
  "secret",
  "preface",
  "communion",
  "postcommunion",
];

let dayCount = 0;
for (let ms = RANGE_START; ms < RANGE_END; ms += DAY) {
  const date = isoUTC(ms);
  const day = days[date];
  if (!day) {
    noteIssue(`Missing day table row for ${date}`);
    continue;
  }
  const proper = propers[day.properId];
  if (!proper) {
    noteIssue(`Day ${date} references missing proper ${day.properId}`);
    continue;
  }
  for (const field of PROPERS_FIELDS) {
    if (!proper.text[field]?.trim()) {
      noteIssue(`Proper ${day.properId} missing ${field} for ${date}`);
    }
  }
  dayCount++;
}

const data = {
  schemaVersion: 2,
  edition: "1962 Missale Romanum (Divinum Officium) — daily lectionary table and Mass propers",
  range: { start: "2026-01-01", end: "2032-12-31" },
  source: {
    repository: "DivinumOfficium/divinum-officium",
    license: "MIT (repository); see docs/LEGAL.md §7 for English Missal translation provenance",
    paths: [
      "web/www/missa/English/Tempora",
      "web/www/missa/English/Sancti",
      "web/www/missa/English/Ordo",
      "web/www/horas/English/Commune",
    ],
    note: "Complete civil-date table for 2026-2032 with traditional 1962 Mass propers. Citations use Vulgate psalm numbering; non-Gospel/non-Psalm books are reference-only in the bundled DRC starter. English translation provenance is documented in docs/LEGAL.md §7.",
  },
  days,
  propers,
  temporal: legacyTemporal,
  sanctoral: legacySanctoral,
};

mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(data)}\n`);
console.log(
  `wrote ${OUT}: ${dayCount} days (${Object.keys(days).length} table rows), ${Object.keys(propers).length} propers, ${Object.keys(legacyTemporal).length} legacy temporal, ${Object.keys(legacySanctoral).length} legacy sanctoral, ${unresolvedDays} unresolved days`,
);
if (issues.length) {
  console.log(`extraction notes (${issues.length} shown):`);
  for (const issue of issues.slice(0, 80)) console.log(`- ${issue}`);
}
if (unresolvedDays > 0 || dayCount !== Math.round((RANGE_END - RANGE_START) / DAY)) {
  console.error(`Incomplete day table: ${dayCount} resolved days, ${unresolvedDays} unresolved`);
  process.exit(1);
}
