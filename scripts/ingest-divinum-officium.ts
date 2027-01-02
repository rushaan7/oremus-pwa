/**
 * Ingest DivinumOfficium/divinum-officium (MIT) horas data into clean,
 * Zod-validated JSON packs for Oremus.
 *
 * Usage:
 *   git clone --depth 1 https://github.com/DivinumOfficium/divinum-officium /tmp/divinum-officium
 *   npx tsx scripts/ingest-divinum-officium.ts /tmp/divinum-officium
 *
 * Raw clones stay OUT of git (see .gitignore). Only the compact generated
 * packs under public/data/ are committed. English texts are the traditional
 * public-domain renderings shipped by Divinum Officium (Douay-Rheims based);
 * Latin is the Clementine Vulgate / traditional breviary text with stress
 * accents. No ICEL / Revised Grail / Nova Vulgata text is ingested.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OfficePackSchema, type OfficePack } from "../src/lib/liturgy/office-schema";

const root = process.argv[2] ?? "/tmp/divinum-officium";
const horas = join(root, "web/www/horas");
if (!existsSync(horas)) {
  console.error(`Divinum Officium horas not found at ${horas}`);
  console.error("Clone first: git clone --depth 1 https://github.com/DivinumOfficium/divinum-officium /tmp/divinum-officium");
  process.exit(1);
}

function read(lang: "English" | "Latin", rel: string): string {
  const path = join(horas, lang, rel);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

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

function cleanLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => (l.trim() === "_" ? "" : cleanLine(l)))
    .filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== ""))
    .filter((l) => !l.startsWith("$") && !l.startsWith("&") && !l.startsWith("#"));
}

/** Parse [Section] blocks from a Divinum Officium data file. */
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

function bilingual(
  enSections: Map<string, string>,
  laSections: Map<string, string>,
  key: string,
): { en: string[]; la: string[] } | null {
  const en = enSections.get(key);
  const la = laSections.get(key);
  if (en === undefined && la === undefined) return null;
  return { en: cleanLines(en ?? ""), la: cleanLines(la ?? "") };
}

// ---------------------------------------------------------------- psalms
interface Verse { ref: string; en: string; la: string }
const psalms: OfficePack["psalms"] = {};

function parsePsalmFile(text: string): { title?: string; verses: Map<string, string> } {
  const verses = new Map<string, string>();
  let title: string | undefined;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const titleMatch = line.match(/^\((.+)\)$/);
    if (titleMatch && verses.size === 0) {
      title = titleMatch[1]!.replace(/_/g, " ").trim();
      continue;
    }
    const m = line.match(/^(\d+:\d+[a-z]?)\s+(.*)$/);
    if (m) verses.set(m[1]!, cleanLine(m[2]!));
  }
  return { title, verses };
}

const psalmDirEn = join(horas, "English/Psalterium/Psalmorum");
for (const file of readdirSync(psalmDirEn)) {
  const m = file.match(/^Psalm(\d+)\.txt$/);
  if (!m) continue;
  const id = Number(m[1]!);
  const en = parsePsalmFile(read("English", `Psalterium/Psalmorum/${file}`));
  const la = parsePsalmFile(read("Latin", `Psalterium/Psalmorum/${file}`));
  const refs = [...en.verses.keys()];
  const verses: Verse[] = refs
    .map((ref) => ({
      ref,
      en: en.verses.get(ref) ?? "",
      la: la.verses.get(ref) ?? en.verses.get(ref) ?? "",
    }))
    .filter((v) => v.en && v.la);
  if (!verses.length) continue;
  psalms[String(id)] = {
    id,
    kind: id > 150 ? "canticle" : "psalm",
    titleEn: en.title,
    titleLa: la.title,
    verses,
  };
}

// ------------------------------------------------------------ assignments
type Assignment = { antiphonEn: string; antiphonLa: string; ref: string };

function parseAntiphonAssignments(
  enText: string,
  laText: string,
): Assignment[] {
  const parse = (text: string) =>
    text
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.includes(";;"))
      .map((l) => {
        const [ant, ref] = l.split(";;");
        return { ant: cleanLine(ant ?? ""), ref: (ref ?? "").trim() };
      });
  const en = parse(enText);
  const la = parse(laText);
  return en.map((e, i) => ({
    antiphonEn: e.ant,
    antiphonLa: la[i]?.ant ?? "",
    ref: e.ref,
  }));
}

const majorEn = parseSections(read("English", "Psalterium/Psalmi/Psalmi major.txt"));
const majorLa = parseSections(read("Latin", "Psalterium/Psalmi/Psalmi major.txt"));
const matEn = parseSections(read("English", "Psalterium/Psalmi/Psalmi matutinum.txt"));
const matLa = parseSections(read("Latin", "Psalterium/Psalmi/Psalmi matutinum.txt"));

const lauds: Record<string, Assignment[]> = {};
const vespers: Record<string, Assignment[]> = {};
const matins: Record<string, Assignment[]> = {};
for (let day = 0; day <= 6; day++) {
  lauds[String(day)] = parseAntiphonAssignments(
    majorEn.get(`Day${day} Laudes1`) ?? "",
    majorLa.get(`Day${day} Laudes1`) ?? "",
  );
  const vesKey = `Day${day} Vespera`;
  vespers[String(day)] = parseAntiphonAssignments(
    majorEn.get(vesKey) ?? majorEn.get("Day0 Vespera") ?? "",
    majorLa.get(vesKey) ?? majorLa.get("Day0 Vespera") ?? "",
  );
  matins[String(day)] = parseAntiphonAssignments(
    matEn.get(`Day${day}`) ?? "",
    matLa.get(`Day${day}`) ?? "",
  );
}

// Minor hours: weekday antiphon line + psalm refs line
const minorEn = parseSections(read("English", "Psalterium/Psalmi/Psalmi minor.txt"));
const minorLa = parseSections(read("Latin", "Psalterium/Psalmi/Psalmi minor.txt"));
const WEEKDAYS = ["Dominica", "Feria II", "Feria III", "Feria IV", "Feria V", "Feria VI", "Sabbato"];

function parseMinor(sectionEn: string, sectionLa: string): Record<string, Assignment[]> {
  const out: Record<string, Assignment[]> = {};
  const parseBlock = (text: string) => {
    const byDay = new Map<string, { ant: string; refs: string[] }>();
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i]!.match(/^(.+?)\s*=\s*(.*)$/);
      if (m && WEEKDAYS.includes(m[1]!.trim())) {
        const refs = (lines[i + 1] ?? "")
          .split(",")
          .map((r) => r.trim().replace(/[\[\]']/g, ""))
          .filter(Boolean);
        byDay.set(m[1]!.trim(), { ant: cleanLine(m[2]!), refs });
      }
    }
    return byDay;
  };
  const en = parseBlock(sectionEn);
  const la = parseBlock(sectionLa);
  WEEKDAYS.forEach((day, idx) => {
    const e = en.get(day);
    if (!e) return;
    out[String(idx)] = e.refs.map((ref) => ({
      antiphonEn: e.ant,
      antiphonLa: la.get(day)?.ant ?? "",
      ref,
    }));
  });
  return out;
}

const terce = parseMinor(minorEn.get("Tertia") ?? "", minorLa.get("Tertia") ?? "");
const sext = parseMinor(minorEn.get("Sexta") ?? "", minorLa.get("Sexta") ?? "");
const none = parseMinor(minorEn.get("Nona") ?? "", minorLa.get("Nona") ?? "");
const compline = parseMinor(minorEn.get("Completorium") ?? "", minorLa.get("Completorium") ?? "");

// ------------------------------------------------- hymns / capitula / etc
const majorSpecialEn = parseSections(read("English", "Psalterium/Special/Major Special.txt"));
const majorSpecialLa = parseSections(read("Latin", "Psalterium/Special/Major Special.txt"));
const minorSpecialEn = parseSections(read("English", "Psalterium/Special/Minor Special.txt"));
const minorSpecialLa = parseSections(read("Latin", "Psalterium/Special/Minor Special.txt"));
const nat1En = parseSections(read("English", "Sancti/12-25.txt"));
const nat1La = parseSections(read("Latin", "Sancti/12-25.txt"));
const pent01En = parseSections(read("English", "Tempora/Pent01-0.txt"));
const pent01La = parseSections(read("Latin", "Tempora/Pent01-0.txt"));

// Divinum Officium's English Minor Special omits the Latin [Hymnus Completorium Quad]
// section, so keep the traditional English rendering aligned stanza-for-stanza with it.
const COMPLINE_LENT_EN = cleanLines(`O Christ, who art the Light and Day,
thou drivest darksome night away!
we know thee as the Light of light
illuminating mortal sight.

All holy Lord, we pray to thee,
keep us tonight from danger free;
grant us, dear Lord, in thee to rest,
so be our sleep in quiet blessed.

Let not the tempter round us creep,
With thoughts of evil while we sleep.
Nor with his wiles the flesh allure,
And make us in thy sight impure.

And while the eyes soft slumber take,
still be the heart to thee awake,
be thy right hand upheld above
thy servants resting in thy love.

Yea, our Defender, be thou nigh,
to bid the powers of darkness fly;
keep us from sin, and guide for good
thy servants purchased by thy blood.

Remember us, dear Lord, we pray,
while in this mortal flesh we stay:
'tis thou who dost the soul defend
be present with us to the end.

Almighty Father, hear our cry,
Through Jesus Christ, our Lord most High,
Who, with the Holy Ghost and thee,
Doth live and reign eternally.
Amen.`);

const hymns: OfficePack["hymns"] = {};
const capitula: OfficePack["capitula"] = {};
const responsories: OfficePack["responsories"] = {};
const versicles: OfficePack["versicles"] = {};

function addBilingual(
  target: Record<string, { en: string[]; la: string[] }>,
  outKey: string,
  enSec: Map<string, string>,
  laSec: Map<string, string>,
  sectionKey: string,
) {
  const value = bilingual(enSec, laSec, sectionKey);
  if (value && (value.en.length || value.la.length)) target[outKey] = value;
}

for (let day = 0; day <= 6; day++) {
  addBilingual(hymns, `lauds-day${day}`, majorSpecialEn, majorSpecialLa, `Hymnus Day${day} Laudes`);
  if (day !== 6) {
    addBilingual(hymns, `vespers-day${day}`, majorSpecialEn, majorSpecialLa, `Hymnus Day${day} Vespera`);
  }
}
// The Latin Major Special points Day6 Vespers to Tempora/Pent01-0, and the
// English file has no separate Day6 Vespers section.
addBilingual(hymns, "vespers-day6", pent01En, pent01La, "Hymnus Vespera");
for (const [season, prefix] of [["advent", "Adv"], ["lent", "Quad"], ["easter", "Pasch"]] as const) {
  addBilingual(hymns, `lauds-${season}`, majorSpecialEn, majorSpecialLa, `Hymnus ${prefix} Laudes`);
  addBilingual(hymns, `vespers-${season}`, majorSpecialEn, majorSpecialLa, `Hymnus ${prefix} Vespera`);
  addBilingual(capitula, `lauds-${season}`, majorSpecialEn, majorSpecialLa, `${prefix} Laudes_`);
  addBilingual(capitula, `vespers-${season}`, majorSpecialEn, majorSpecialLa, `${prefix} Vespera_`);
  addBilingual(responsories, `lauds-${season}`, majorSpecialEn, majorSpecialLa, `Responsory ${prefix} Laudes`);
  addBilingual(versicles, `lauds-${season}`, majorSpecialEn, majorSpecialLa, `${prefix} Versum 2_`);
  addBilingual(versicles, `vespers-${season}`, majorSpecialEn, majorSpecialLa, `${prefix} Versum 3`);
}
addBilingual(hymns, "lauds-christmas", nat1En, nat1La, "Hymnus Laudes");
addBilingual(hymns, "vespers-christmas", nat1En, nat1La, "Hymnus Vespera");
addBilingual(hymns, "terce", minorSpecialEn, minorSpecialLa, "Hymnus Tertia");
addBilingual(hymns, "sext", minorSpecialEn, minorSpecialLa, "Hymnus Sexta");
addBilingual(hymns, "none", minorSpecialEn, minorSpecialLa, "Hymnus Nona");
addBilingual(hymns, "compline", minorSpecialEn, minorSpecialLa, "Hymnus Completorium");
addBilingual(hymns, "compline-lent", minorSpecialEn, minorSpecialLa, "Hymnus Completorium Quad");
const complineLent = hymns["compline-lent"];
if (complineLent) {
  if (!complineLent.en.length) complineLent.en = [...COMPLINE_LENT_EN];
} else {
  hymns["compline-lent"] = {
    en: [...COMPLINE_LENT_EN],
    la: cleanLines(minorSpecialLa.get("Hymnus Completorium Quad") ?? ""),
  };
}
addBilingual(hymns, "matins", pent01En, pent01La, "Hymnus Matutinum");

addBilingual(capitula, "lauds-sunday", majorSpecialEn, majorSpecialLa, "Dominica Laudes");
addBilingual(capitula, "lauds-feria", majorSpecialEn, majorSpecialLa, "Feria Laudes");
addBilingual(capitula, "vespers-sunday", majorSpecialEn, majorSpecialLa, "Dominica Vespera_");
addBilingual(capitula, "vespers-feria", majorSpecialEn, majorSpecialLa, "Feria Vespera_");
addBilingual(responsories, "lauds-sunday", majorSpecialEn, majorSpecialLa, "Responsory Dominica Laudes_");
addBilingual(responsories, "lauds-feria", majorSpecialEn, majorSpecialLa, "Responsory Feria Laudes");
addBilingual(responsories, "vespers-sunday", majorSpecialEn, majorSpecialLa, "Responsory Dominica Vespera");
addBilingual(versicles, "lauds-sunday", majorSpecialEn, majorSpecialLa, "Dominica Versum 2_");
addBilingual(versicles, "vespers-sunday", majorSpecialEn, majorSpecialLa, "Dominica Versum 3");
addBilingual(versicles, "lauds-feria", majorSpecialEn, majorSpecialLa, "Feria Versum 2_");

for (const [hour, section] of [["terce", "Tertia"], ["sext", "Sexta"], ["none", "Nona"]] as const) {
  addBilingual(capitula, `${hour}-sunday`, minorSpecialEn, minorSpecialLa, `Dominica ${section}`);
  addBilingual(capitula, `${hour}-feria`, minorSpecialEn, minorSpecialLa, `Feria ${section}`);
  addBilingual(capitula, `${hour}-advent`, minorSpecialEn, minorSpecialLa, `Adv ${section}`);
  addBilingual(responsories, `${hour}-sunday`, minorSpecialEn, minorSpecialLa, `Responsory breve Dominica ${section}`);
  addBilingual(responsories, `${hour}-feria`, minorSpecialEn, minorSpecialLa, `Responsory breve Feria ${section}`);
  addBilingual(versicles, `${hour}-sunday`, minorSpecialEn, minorSpecialLa, `Versum Dominica ${section}_`);
  addBilingual(versicles, `${hour}-feria`, minorSpecialEn, minorSpecialLa, `Versum Feria ${section}`);
}
addBilingual(capitula, "compline", minorSpecialEn, minorSpecialLa, "Lectio Completorium");
addBilingual(responsories, "compline", minorSpecialEn, minorSpecialLa, "Responsory Completorium");

// ---------------------------------------------------------------- ordinary
const prayersEn = parseSections(read("English", "Psalterium/Common/Prayers.txt"));
const prayersLa = parseSections(read("Latin", "Psalterium/Common/Prayers.txt"));
const ordinary: OfficePack["ordinary"] = {};
for (const key of [
  "Deus in adjutorium", "Domine labia", "Adjutorium nostrum", "Converte nos",
  "Confiteor_", "Misereatur", "Indulgentiam", "Kyrie", "Te Deum",
  "Benedicamus Domino", "Fidelium animae", "Divinum auxilium", "Gloria",
  "Pater noster", "Ave Maria", "Credo",
]) {
  addBilingual(ordinary, key.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, ""), prayersEn, prayersLa, key);
}
ordinary["invitatory"] = {
  en: cleanLines(read("English", "Psalterium/Invitatorium.txt")),
  la: cleanLines(read("Latin", "Psalterium/Invitatorium.txt")),
};

// ---------------------------------------------------------- marian antiphons
const mariaEn = parseSections(read("English", "Psalterium/Mariaant.txt"));
const mariaLa = parseSections(read("Latin", "Psalterium/Mariaant.txt"));
const marianAntiphons: OfficePack["marianAntiphons"] = {};
for (const [outKey, section] of [
  ["alma-redemptoris-advent", "Advent"],
  ["alma-redemptoris-christmas", "Nativiti"],
  ["ave-regina-caelorum", "Quadragesimae"],
  ["regina-caeli", "Paschalis"],
  ["salve-regina", "Postpentecost"],
] as const) {
  addBilingual(marianAntiphons, outKey, mariaEn, mariaLa, section);
}

// ------------------------------------------------------------------ commons
const commons: OfficePack["commons"] = [];
const communeDir = join(horas, "English/Commune");
for (const file of readdirSync(communeDir).sort()) {
  if (!/^C\d+[a-z]?\.txt$/.test(file)) continue;
  const enSec = parseSections(read("English", `Commune/${file}`));
  const laSec = parseSections(read("Latin", `Commune/${file}`));
  const titleEn = cleanLines(enSec.get("Officium") ?? "")[0];
  if (!titleEn) continue;
  const entry: OfficePack["commons"][number] = {
    id: file.replace(".txt", "").toLowerCase(),
    titleEn,
    titleLa: cleanLines(laSec.get("Officium") ?? "")[0],
  };
  const antV = bilingual(enSec, laSec, "Ant Vespera");
  if (antV) entry.antiphonsVespers = antV;
  const hymnV = bilingual(enSec, laSec, "Hymnus Vespera");
  if (hymnV) entry.hymnVespers = hymnV;
  const antL = bilingual(enSec, laSec, "Ant Laudes");
  if (antL) entry.antiphonsLauds = antL;
  commons.push(entry);
}

// ----------------------------------------------------------------- collects
// Seasonal example collects (not daily proper collects) for the eight bundled keys.
const collects: OfficePack["collects"] = {};
for (const [key, file] of [
  ["advent-1", "Adv1-0"], ["advent-2", "Adv2-0"], ["advent-3", "Adv3-0"], ["advent-4", "Adv4-0"],
  ["christmas", "Nat1-0"], ["lent", "Quad1-0"], ["easter", "Pasc1-0"], ["ordinary", "Pent04-0"],
] as const) {
  const enSec = parseSections(read("English", `Tempora/${file}.txt`));
  const laSec = parseSections(read("Latin", `Tempora/${file}.txt`));
  addBilingual(collects, key, enSec, laSec, "Oratio");
}

// ------------------------------------------------------------------- output
const pack: OfficePack = {
  packId: "office-divinum-officium",
  version: 1,
  sourceLicense:
    "MIT (DivinumOfficium data) · Traditional public-domain English & Clementine Vulgate Latin",
  generatedFrom: {
    repo: "DivinumOfficium/divinum-officium",
    paths: [
      "web/www/horas/English/Psalterium",
      "web/www/horas/Latin/Psalterium",
      "web/www/horas/English/Commune",
      "web/www/horas/Latin/Commune",
    ],
  },
  psalms,
  assignments: { lauds, vespers, matins, terce, sext, none, compline },
  hymns,
  capitula,
  responsories,
  versicles,
  ordinary,
  marianAntiphons,
  collects,
  commons,
};

const parsed = OfficePackSchema.safeParse(pack);
if (!parsed.success) {
  console.error("Office pack failed Zod validation:");
  console.error(parsed.error.issues.slice(0, 10));
  process.exit(1);
}

mkdirSync("public/data/office", { recursive: true });
mkdirSync("public/data/starter", { recursive: true });
writeFileSync("public/data/office/office-pack.json", JSON.stringify(pack));

// Compact starter subset: Compline + Invitatory + gospel canticles boot instantly.
const starterIds = ["4", "90", "133", "94", "231", "232", "233"];
const starter: OfficePack = {
  ...pack,
  packId: "office-starter",
  psalms: Object.fromEntries(
    starterIds
      .filter((id) => pack.psalms[id])
      .map((id) => [id, pack.psalms[id]!]),
  ),
};
writeFileSync("public/data/starter/office-starter.json", JSON.stringify(starter));

console.log(
  `Office pack: ${Object.keys(psalms).length} psalms/canticles, ` +
    `${Object.keys(hymns).length} hymns, ${commons.length} commons, ` +
    `${Object.keys(marianAntiphons).length} Marian antiphons.`,
);
console.log("Wrote public/data/office/office-pack.json and public/data/starter/office-starter.json");
