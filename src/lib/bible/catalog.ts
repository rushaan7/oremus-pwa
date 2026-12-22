export interface BibleBook {
  id: string;
  nameEn: string;
  nameLa: string;
  group:
    | "Pentateuch"
    | "Historical"
    | "Wisdom"
    | "Prophets"
    | "Gospels"
    | "Acts"
    | "Epistles"
    | "Apocalypse";
  deuterocanonical?: boolean;
  aliases: string[];
}

const B = (
  id: string,
  nameEn: string,
  nameLa: string,
  group: BibleBook["group"],
  aliases: string[],
  deuterocanonical = false,
): BibleBook => ({ id, nameEn, nameLa, group, aliases, deuterocanonical });

export const BIBLE_BOOKS: BibleBook[] = [
  B("GEN", "Genesis", "Genesis", "Pentateuch", ["gen", "gn"]),
  B("EXO", "Exodus", "Exodus", "Pentateuch", ["exod", "ex"]),
  B("LEV", "Leviticus", "Leviticus", "Pentateuch", ["lev", "lv"]),
  B("NUM", "Numbers", "Numeri", "Pentateuch", ["num", "nm"]),
  B("DEU", "Deuteronomy", "Deuteronomium", "Pentateuch", ["deut", "dt"]),
  B("JOS", "Joshua", "Iosue", "Historical", ["josh", "jos"]),
  B("JDG", "Judges", "Iudicum", "Historical", ["judg", "jdg"]),
  B("RUT", "Ruth", "Ruth", "Historical", ["ruth", "ru"]),
  B("1SA", "1 Samuel", "1 Regum", "Historical", ["1 sam", "1sam", "1 sa"]),
  B("2SA", "2 Samuel", "2 Regum", "Historical", ["2 sam", "2sam", "2 sa"]),
  B("1KI", "1 Kings", "3 Regum", "Historical", ["1 kings", "1ki", "1 kgs"]),
  B("2KI", "2 Kings", "4 Regum", "Historical", ["2 kings", "2ki", "2 kgs"]),
  B("1CH", "1 Chronicles", "1 Paralipomenon", "Historical", ["1 chron", "1ch"]),
  B("2CH", "2 Chronicles", "2 Paralipomenon", "Historical", ["2 chron", "2ch"]),
  B("EZR", "Ezra", "Esdrae", "Historical", ["ezra", "ezr"]),
  B("NEH", "Nehemiah", "Nehemiae", "Historical", ["neh"]),
  B("TOB", "Tobit", "Tobiae", "Historical", ["tobit", "tob"], true),
  B("JDT", "Judith", "Iudith", "Historical", ["judith", "jdt"], true),
  B("EST", "Esther", "Esther", "Historical", ["esther", "est"]),
  B("1MA", "1 Maccabees", "1 Machabaeorum", "Historical", ["1 macc", "1ma", "1 mac"], true),
  B("2MA", "2 Maccabees", "2 Machabaeorum", "Historical", ["2 macc", "2ma", "2 mac"], true),
  B("JOB", "Job", "Iob", "Wisdom", ["job", "jb"]),
  B("PSA", "Psalms", "Psalmi", "Wisdom", ["psalm", "psalms", "ps", "pss"]),
  B("PRO", "Proverbs", "Proverbia", "Wisdom", ["prov", "pro"]),
  B("ECC", "Ecclesiastes", "Ecclesiastes", "Wisdom", ["eccl", "ecc"]),
  B("SNG", "Song of Songs", "Canticum Canticorum", "Wisdom", ["song", "cant", "sng"]),
  B("WIS", "Wisdom", "Sapientiae", "Wisdom", ["wisdom", "wis"], true),
  B("SIR", "Sirach", "Ecclesiasticus", "Wisdom", ["sirach", "sir", "ecclesiasticus"], true),
  B("ISA", "Isaiah", "Isaias", "Prophets", ["isaiah", "isa", "is"]),
  B("JER", "Jeremiah", "Ieremias", "Prophets", ["jeremiah", "jer"]),
  B("LAM", "Lamentations", "Threni", "Prophets", ["lam"]),
  B("BAR", "Baruch", "Baruch", "Prophets", ["baruch", "bar"], true),
  B("EZK", "Ezekiel", "Ezechiel", "Prophets", ["ezekiel", "ezek", "ezk"]),
  B("DAN", "Daniel", "Daniel", "Prophets", ["daniel", "dan"]),
  B("HOS", "Hosea", "Osee", "Prophets", ["hosea", "hos"]),
  B("JOL", "Joel", "Ioel", "Prophets", ["joel", "jol"]),
  B("AMO", "Amos", "Amos", "Prophets", ["amos", "amo"]),
  B("OBA", "Obadiah", "Abdias", "Prophets", ["obadiah", "oba"]),
  B("JON", "Jonah", "Ionas", "Prophets", ["jonah", "jon"]),
  B("MIC", "Micah", "Michaeas", "Prophets", ["micah", "mic"]),
  B("NAM", "Nahum", "Nahum", "Prophets", ["nahum", "nam"]),
  B("HAB", "Habakkuk", "Habacuc", "Prophets", ["habakkuk", "hab"]),
  B("ZEP", "Zephaniah", "Sophonias", "Prophets", ["zephaniah", "zep"]),
  B("HAG", "Haggai", "Aggaeus", "Prophets", ["haggai", "hag"]),
  B("ZEC", "Zechariah", "Zacharias", "Prophets", ["zechariah", "zec"]),
  B("MAL", "Malachi", "Malachias", "Prophets", ["malachi", "mal"]),
  B("MAT", "Matthew", "Matthaeus", "Gospels", ["matthew", "matt", "mat", "mt"]),
  B("MRK", "Mark", "Marcus", "Gospels", ["mark", "mar", "mrk", "mk"]),
  B("LUK", "Luke", "Lucas", "Gospels", ["luke", "luk", "lk"]),
  B("JHN", "John", "Ioannes", "Gospels", ["john", "jhn", "jn"]),
  B("ACT", "Acts", "Actus Apostolorum", "Acts", ["acts", "act"]),
  B("ROM", "Romans", "Ad Romanos", "Epistles", ["romans", "rom"]),
  B("1CO", "1 Corinthians", "1 Ad Corinthios", "Epistles", ["1 cor", "1cor", "1 co"]),
  B("2CO", "2 Corinthians", "2 Ad Corinthios", "Epistles", ["2 cor", "2cor", "2 co"]),
  B("GAL", "Galatians", "Ad Galatas", "Epistles", ["galatians", "gal"]),
  B("EPH", "Ephesians", "Ad Ephesios", "Epistles", ["ephesians", "eph"]),
  B("PHP", "Philippians", "Ad Philippenses", "Epistles", ["philippians", "phil", "php"]),
  B("COL", "Colossians", "Ad Colossenses", "Epistles", ["colossians", "col"]),
  B("1TH", "1 Thessalonians", "1 Ad Thessalonicenses", "Epistles", ["1 thess", "1th"]),
  B("2TH", "2 Thessalonians", "2 Ad Thessalonicenses", "Epistles", ["2 thess", "2th"]),
  B("1TI", "1 Timothy", "1 Ad Timotheum", "Epistles", ["1 tim", "1ti"]),
  B("2TI", "2 Timothy", "2 Ad Timotheum", "Epistles", ["2 tim", "2ti"]),
  B("TIT", "Titus", "Ad Titum", "Epistles", ["titus", "tit"]),
  B("PHM", "Philemon", "Ad Philemonem", "Epistles", ["philemon", "phm"]),
  B("HEB", "Hebrews", "Ad Hebraeos", "Epistles", ["hebrews", "heb"]),
  B("JAS", "James", "Iacobi", "Epistles", ["james", "jas"]),
  B("1PE", "1 Peter", "1 Petri", "Epistles", ["1 pet", "1pe"]),
  B("2PE", "2 Peter", "2 Petri", "Epistles", ["2 pet", "2pe"]),
  B("1JN", "1 John", "1 Ioannis", "Epistles", ["1 john", "1jn"]),
  B("2JN", "2 John", "2 Ioannis", "Epistles", ["2 john", "2jn"]),
  B("3JN", "3 John", "3 Ioannis", "Epistles", ["3 john", "3jn"]),
  B("JUD", "Jude", "Iudae", "Epistles", ["jude", "jud"]),
  B("REV", "Revelation", "Apocalypsis", "Apocalypse", ["revelation", "rev", "apocalypse"]),
];

export const BOOK_BY_ID = new Map(BIBLE_BOOKS.map((b) => [b.id, b]));

export interface BibleVersion {
  code: string;
  name: string;
  language: "en" | "la";
  canonBadge: string;
  license: string;
  source: string;
  helloaoId: string;
  note?: string;
  psalmNumbering: "vulgate" | "hebrew";
}

export const BIBLE_VERSIONS: BibleVersion[] = [
  {
    code: "DRC",
    name: "Douay-Rheims (Challoner)",
    language: "en",
    canonBadge: "73-book Catholic Canon",
    license: "Public Domain",
    source: "bible.helloao.org · eng_dra (eBible)",
    helloaoId: "eng_dra",
    psalmNumbering: "vulgate",
  },
  {
    code: "VulgClementine",
    name: "Clementine Vulgate",
    language: "la",
    canonBadge: "73-book Catholic Canon",
    license: "Public Domain",
    source: "bible.helloao.org · lat_clv",
    helloaoId: "lat_clv",
    psalmNumbering: "vulgate",
  },
  {
    code: "WEBC",
    name: "World English Bible (Catholic)",
    language: "en",
    canonBadge: "73-book Catholic Canon",
    license: "Public Domain",
    source: "bible.helloao.org · eng_webc",
    helloaoId: "eng_webc",
    note: "WEBC includes the deuterocanonical books (73); standard WEB is the 66-book Protestant canon.",
    psalmNumbering: "hebrew",
  },
  {
    code: "WEB",
    name: "World English Bible",
    language: "en",
    canonBadge: "66-book Canon",
    license: "Public Domain",
    source: "bible.helloao.org · eng_web",
    helloaoId: "eng_web",
    note: "Standard WEB (66 books) — distinct from WEBC, the 73-book Catholic edition.",
    psalmNumbering: "hebrew",
  },
  {
    code: "KJVA",
    name: "King James Version with Apocrypha",
    language: "en",
    canonBadge: "66 + Apocrypha",
    license: "Public Domain",
    source: "bible.helloao.org · eng_kjv",
    helloaoId: "eng_kjv",
    psalmNumbering: "hebrew",
  },
  {
    code: "ASV",
    name: "American Standard Version (1901)",
    language: "en",
    canonBadge: "66-book Canon",
    license: "Public Domain",
    source: "bible.helloao.org · eng_asv",
    helloaoId: "eng_asv",
    psalmNumbering: "hebrew",
  },
  {
    code: "BSB",
    name: "Berean Standard Bible",
    language: "en",
    canonBadge: "66-book Canon",
    license: "Public Domain (CC0 dedication)",
    source: "bible.helloao.org · BSB",
    helloaoId: "BSB",
    psalmNumbering: "hebrew",
  },
  {
    code: "YLT",
    name: "Young's Literal Translation",
    language: "en",
    canonBadge: "66-book Canon",
    license: "Public Domain",
    source: "scrollmapper/bible_databases",
    helloaoId: "",
    note: "Import-only: supplied via a local Scrollmapper import, not fetched from HelloAO.",
    psalmNumbering: "hebrew",
  },
  {
    code: "OEB",
    name: "Open English Bible",
    language: "en",
    canonBadge: "66 + Apocrypha",
    license: "CC0 / Public Domain",
    source: "scrollmapper/bible_databases",
    helloaoId: "",
    note: "Import-only: supplied via a local Scrollmapper import, not fetched from HelloAO.",
    psalmNumbering: "hebrew",
  },
  {
    code: "CPDV",
    name: "Catholic Public Domain Version",
    language: "en",
    canonBadge: "73-book Catholic Canon",
    license: "Public Domain",
    source: "scrollmapper/bible_databases",
    helloaoId: "",
    note: "Scholarly note: the CPDV is a public-domain translation from the Clementine Vulgate. It has not received the ecclesiastical approval contemplated by Canon 825 for publication of Scripture, so it is offered here as a study text, not a liturgical one.",
    psalmNumbering: "vulgate",
  },
];

export const VERSION_BY_CODE = new Map(BIBLE_VERSIONS.map((v) => [v.code, v]));

/** Parse a natural-language citation like "John 3:16", "Ps 50", "Sir 2:1-5", "1 Cor 13". */
export function parseCitation(
  input: string,
): { bookId: string; chapter: number; verse?: number } | null {
  const m = input
    .trim()
    .match(/^(.+?)\s+(\d+)(?::(\d+)(?:-\d+)?)?$/);
  if (!m) return null;
  const name = m[1]!.toLowerCase().replace(/\./g, "").trim();
  const book =
    BIBLE_BOOKS.find(
      (b) =>
        b.nameEn.toLowerCase() === name ||
        b.aliases.includes(name) ||
        b.id.toLowerCase() === name,
    ) ?? null;
  if (!book) return null;
  return {
    bookId: book.id,
    chapter: Number(m[2]),
    verse: m[3] ? Number(m[3]) : undefined,
  };
}

export function bibleHref(
  version: string,
  bookId: string,
  chapter: number,
  verse?: number,
): string {
  return `/bible/read?v=${version}&b=${bookId}&c=${chapter}${verse ? `#v${verse}` : ""}`;
}
