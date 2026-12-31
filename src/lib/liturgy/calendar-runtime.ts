import type { LiturgicalColor } from "@/types";
import type { LiturgicalDayInfo, SeasonId } from "./calendar";

/**
 * Offline fallback for years that are not pre-generated in
 * public/data/liturgical-calendar.json. It implements the movable-date rules
 * of the General Roman Calendar (Gregorian computus, Advent, Lent, Triduum,
 * Easter, Pentecost, Christ the King) and the principal fixed solemnities.
 * It is intentionally small so it can be loaded lazily without adding weight
 * to the home bundle.
 */

const DAY = 86_400_000;

function iso(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}
function utc(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m - 1, d));
}
function add(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY);
}

/** Gregorian Easter Sunday (anonymous Gregorian algorithm). */
export function easterSunday(year: number): Date {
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
  return utc(year, month, day);
}

function advent1(year: number): Date {
  // Fourth Sunday before Christmas: Sunday between Nov 27 and Dec 3.
  const christmas = utc(year, 12, 25);
  const dayOfWeek = christmas.getUTCDay();
  const fourthSundayBefore = add(christmas, -(dayOfWeek === 0 ? 28 : dayOfWeek + 21));
  return fourthSundayBefore;
}

function nthSundayOnOrAfter(date: Date): Date {
  const diff = (7 - date.getUTCDay()) % 7;
  return add(date, diff);
}

interface Fixed {
  m: number;
  d: number;
  id: string;
  en: string;
  la: string;
  rank: "SOLEMNITY" | "FEAST";
  color: LiturgicalColor;
}

const FIXED: Fixed[] = [
  { m: 1, d: 1, id: "mary_mother_of_god", en: "Mary, the Holy Mother of God", la: "Sollemnitas Sanctae Dei Genetricis Mariae", rank: "SOLEMNITY", color: "white" },
  { m: 3, d: 19, id: "joseph_spouse_of_mary", en: "Saint Joseph, Spouse of the Blessed Virgin Mary", la: "Sancti Ioseph Sponsi Beatae Mariae Virginis", rank: "SOLEMNITY", color: "white" },
  { m: 3, d: 25, id: "annunciation_of_the_lord", en: "The Annunciation of the Lord", la: "Annuntiatio Domini", rank: "SOLEMNITY", color: "white" },
  { m: 6, d: 24, id: "nativity_of_john_the_baptist", en: "The Nativity of Saint John the Baptist", la: "Nativitas Sancti Ioannis Baptistae", rank: "SOLEMNITY", color: "white" },
  { m: 6, d: 29, id: "peter_and_paul_apostles", en: "Saints Peter and Paul, Apostles", la: "Sanctorum Petri et Pauli Apostolorum", rank: "SOLEMNITY", color: "red" },
  { m: 8, d: 15, id: "assumption_of_mary", en: "The Assumption of the Blessed Virgin Mary", la: "Assumptio Beatae Mariae Virginis", rank: "SOLEMNITY", color: "white" },
  { m: 11, d: 1, id: "all_saints", en: "All Saints", la: "Omnium Sanctorum", rank: "SOLEMNITY", color: "white" },
  { m: 12, d: 8, id: "immaculate_conception", en: "The Immaculate Conception of the Blessed Virgin Mary", la: "Immaculata Conceptio Beatae Mariae Virginis", rank: "SOLEMNITY", color: "white" },
  { m: 12, d: 25, id: "nativity_of_the_lord", en: "The Nativity of the Lord", la: "Nativitas Domini", rank: "SOLEMNITY", color: "white" },
];

const SEASON_LABEL: Record<string, { en: string; la: string }> = {
  ADVENT: { en: "Advent", la: "Adventus" },
  CHRISTMAS_TIME: { en: "Christmas Time", la: "Nativitatis" },
  LENT: { en: "Lent", la: "Quadragesima" },
  PASCHAL_TRIDUUM: { en: "Paschal Triduum", la: "Triduum Paschale" },
  EASTER_TIME: { en: "Easter Time", la: "Paschae" },
  ORDINARY_TIME: { en: "Ordinary Time", la: "Per annum" },
};

const COLOR_LA: Record<string, string> = {
  white: "albus",
  red: "ruber",
  green: "viridis",
  violet: "violaceus",
  rose: "roseus",
  black: "niger",
};

export function buildRuntimeYear(year: number): Map<string, LiturgicalDayInfo> {
  const map = new Map<string, LiturgicalDayInfo>();
  const easter = easterSunday(year);
  const ashWednesday = add(easter, -46);
  const palmSunday = add(easter, -7);
  const holyThursday = add(easter, -3);
  const goodFriday = add(easter, -2);
  const holySaturday = add(easter, -1);
  const ascension = add(easter, 39);
  const pentecost = add(easter, 49);
  const trinity = add(easter, 56);
  const corpusChristi = add(easter, 60);
  const sacredHeart = add(easter, 68);
  const christmas = utc(year, 12, 25);
  const advent = advent1(year);
  const baptism = add(utc(year, 1, 6), 7 + ((7 - utc(year, 1, 6).getUTCDay()) % 7));
  const ashKey = iso(ashWednesday);
  const easterKey = iso(easter);
  const adventKey = iso(advent);

  const fixed = new Map<string, Fixed>();
  for (const f of FIXED) fixed.set(iso(utc(year, f.m, f.d)), f);

  const special = new Map<string, { id: string; en: string; la: string; rank: string; color: LiturgicalColor }>([
    [ashKey, { id: "ash_wednesday", en: "Ash Wednesday", la: "Feria IV Cinerum", rank: "WEEKDAY", color: "violet" }],
    [iso(palmSunday), { id: "palm_sunday_of_the_passion_of_the_lord", en: "Palm Sunday of the Passion of the Lord", la: "Dominica in Palmis", rank: "SOLEMNITY", color: "red" }],
    [iso(holyThursday), { id: "holy_thursday", en: "Holy Thursday", la: "Feria V in Cena Domini", rank: "SOLEMNITY", color: "white" }],
    [iso(goodFriday), { id: "friday_of_the_passion_of_the_lord", en: "Friday of the Passion of the Lord", la: "Feria VI in Passione Domini", rank: "SOLEMNITY", color: "red" }],
    [iso(holySaturday), { id: "holy_saturday", en: "Holy Saturday/Easter Vigil", la: "Sabbatum Sanctum", rank: "SOLEMNITY", color: "white" }],
    [easterKey, { id: "easter_sunday", en: "Easter Sunday of the Resurrection of the Lord", la: "Dominica Paschae in Resurrectione Domini", rank: "SOLEMNITY", color: "white" }],
    [iso(ascension), { id: "ascension_of_the_lord", en: "The Ascension of the Lord", la: "In Ascensione Domini", rank: "SOLEMNITY", color: "white" }],
    [iso(pentecost), { id: "pentecost_sunday", en: "Pentecost Sunday", la: "Dominica Pentecostes", rank: "SOLEMNITY", color: "red" }],
    [iso(trinity), { id: "most_holy_trinity", en: "The Most Holy Trinity", la: "Ssmae Trinitatis", rank: "SOLEMNITY", color: "white" }],
    [iso(corpusChristi), { id: "most_holy_body_and_blood_of_christ", en: "The Most Holy Body and Blood of Christ", la: "Ssmi Corporis et Sanguinis Christi", rank: "SOLEMNITY", color: "white" }],
    [iso(sacredHeart), { id: "most_sacred_heart_of_jesus", en: "The Most Sacred Heart of Jesus", la: "Sacratissimi Cordis Iesu", rank: "SOLEMNITY", color: "white" }],
    [iso(add(advent, -7)), { id: "our_lord_jesus_christ_king_of_the_universe", en: "Our Lord Jesus Christ, King of the Universe", la: "D. N. I. C. Universorum Regis", rank: "SOLEMNITY", color: "white" }],
    [adventKey, { id: "advent_1_sunday", en: "First Sunday of Advent", la: "Dominica I Adventus", rank: "SUNDAY", color: "violet" }],
    [iso(utc(year, 12, 26)), { id: "saint_stephen", en: "Saint Stephen, First Martyr", la: "Sancti Stephani Protomartyris", rank: "FEAST", color: "red" }],
    [iso(utc(year, 12, 27)), { id: "john_apostle", en: "Saint John, Apostle and Evangelist", la: "Sancti Ioannis Apostoli et Evangelistae", rank: "FEAST", color: "white" }],
    [iso(utc(year, 12, 28)), { id: "holy_innocents", en: "The Holy Innocents, Martyrs", la: "Sanctorum Innocentium Martyrum", rank: "FEAST", color: "red" }],
  ]);

  const ordSundayCycle = ["YEAR_A", "YEAR_B", "YEAR_C"][year % 3 === 0 ? 2 : year % 3 === 1 ? 0 : 1]!;
  const weekdayCycle = year % 2 === 1 ? "YEAR_1" : "YEAR_2";
  const christmasKey = iso(christmas);

  for (let d = utc(year, 1, 1); d.getUTCFullYear() === year; d = add(d, 1)) {
    const key = iso(d);
    const dow = d.getUTCDay();
    const isSunday = dow === 0;
    let season: SeasonId;
    if (key >= adventKey) season = "ADVENT";
    else if (key >= christmasKey || key <= iso(baptism)) season = "CHRISTMAS_TIME";
    else if (key >= iso(holyThursday) && key < easterKey) season = "PASCHAL_TRIDUUM";
    else if (key >= iso(ashWednesday) && key < iso(holyThursday)) season = "LENT";
    else if (key >= easterKey && key < iso(add(easter, 57))) season = "EASTER_TIME";
    else season = "ORDINARY_TIME";

    // Week of season / psalter approximations for the fallback range.
    let weekOfSeason = 1;
    if (season === "ADVENT") {
      weekOfSeason = Math.min(4, Math.max(1, Math.floor((d.getTime() - advent.getTime()) / (7 * DAY)) + 1));
    } else if (season === "LENT") {
      weekOfSeason = Math.min(6, Math.max(1, Math.floor((d.getTime() - ashWednesday.getTime()) / (7 * DAY)) + 1));
    } else if (season === "EASTER_TIME") {
      weekOfSeason = Math.min(8, Math.max(1, Math.floor((d.getTime() - easter.getTime()) / (7 * DAY)) + 1));
    } else if (season === "ORDINARY_TIME") {
      weekOfSeason = 1;
    }

    const spec = special.get(key) ?? fixed.get(key);
    const isAdvent = season === "ADVENT";
    const isLent = season === "LENT";
    const isTriduum = season === "PASCHAL_TRIDUUM";
    const isChristmas = season === "CHRISTMAS_TIME";
    const isEaster = season === "EASTER_TIME";

    let id: string;
    let nameEn: string;
    let nameLa: string;
    let rank = "WEEKDAY";
    let rankNameEn = "Weekday";
    let rankNameLa = "Feria";
    let color: LiturgicalColor = "green";
    if (isAdvent) color = "violet";
    else if (isChristmas) color = "white";
    else if (isLent) color = "violet";
    else if (isTriduum) color = "white";
    else if (isEaster) color = "white";

    if (spec) {
      id = spec.id;
      nameEn = spec.en;
      nameLa = spec.la;
      rank = spec.rank;
      rankNameEn = rank === "SOLEMNITY" ? "Solemnity" : rank === "FEAST" ? "Feast" : rank === "SUNDAY" ? "Sunday" : "Weekday";
      rankNameLa = rank === "SOLEMNITY" ? "Sollemnitas" : rank === "FEAST" ? "Festum" : rank === "SUNDAY" ? "Dominica" : "Feria";
      color = spec.color;
    } else if (isAdvent && isSunday) {
      id = `advent_${weekOfSeason}_sunday`;
      nameEn = `The ${["First", "Second", "Third", "Fourth"][weekOfSeason - 1]} Sunday of Advent`;
      nameLa = `Dominica ${["I", "II", "III", "IV"][weekOfSeason - 1]} Adventus`;
      rank = "SUNDAY";
      rankNameEn = "Sunday";
      rankNameLa = "Dominica";
      color = "violet";
    } else if (isLent && isSunday) {
      id = `lent_${weekOfSeason}_sunday`;
      nameEn = weekOfSeason === 1
        ? "First Sunday of Lent"
        : `${["First", "Second", "Third", "Fourth", "Fifth"][weekOfSeason - 1]} Sunday of Lent`;
      nameLa = `Dominica ${["I", "II", "III", "IV", "V"][weekOfSeason - 1]} Quadragesimae`;
      rank = "SUNDAY";
      rankNameEn = "Sunday";
      rankNameLa = "Dominica";
      color = weekOfSeason === 4 ? "rose" : "violet";
    } else if (isEaster && isSunday) {
      id = `easter_${weekOfSeason}_sunday`;
      nameEn = weekOfSeason === 2 ? "Second Sunday of Easter" : `${["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth"][weekOfSeason - 1]} Sunday of Easter`;
      nameLa = `Dominica ${["I", "II", "III", "IV", "V", "VI", "VII", "VIII"][weekOfSeason - 1]} Paschae`;
      rank = "SUNDAY";
      rankNameEn = "Sunday";
      rankNameLa = "Dominica";
      color = "white";
    } else if (isSunday) {
      const sundayInOrdinary = Math.max(1, Math.min(34, Math.floor((d.getTime() - utc(year, 1, 1).getTime()) / (7 * DAY)) + 1));
      weekOfSeason = sundayInOrdinary;
      id = `ordinary_time_${sundayInOrdinary}_sunday`;
      nameEn = `${["First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth", "Thirteenth", "Fourteenth", "Fifteenth", "Sixteenth", "Seventeenth", "Eighteenth", "Nineteenth", "Twentieth", "Twenty-first", "Twenty-second", "Twenty-third", "Twenty-fourth", "Twenty-fifth", "Twenty-sixth", "Twenty-seventh", "Twenty-eighth", "Twenty-ninth", "Thirtieth", "Thirty-first", "Thirty-second", "Thirty-third", "Thirty-fourth"][sundayInOrdinary - 1]} Sunday in Ordinary Time`;
      nameLa = `Dominica ${sundayInOrdinary} per annum`;
      rank = "SUNDAY";
      rankNameEn = "Sunday";
      rankNameLa = "Dominica";
      color = "green";
    } else {
      id = `${key}_weekday`;
      nameEn = `${isAdvent ? "Advent" : isLent ? "Lent" : isEaster ? "Easter" : isChristmas ? "Christmas" : "Ordinary Time"} Weekday`;
      nameLa = "Feria";
      color = isChristmas || isEaster ? "white" : isAdvent || isLent ? "violet" : "green";
    }

    map.set(key, {
      date: key,
      id,
      nameEn,
      nameLa,
      rank,
      rankNameEn,
      rankNameLa,
      precedence: "WEEKDAY_13",
      season,
      seasonNameEn: SEASON_LABEL[season]?.en ?? "Ordinary Time",
      seasonNameLa: SEASON_LABEL[season]?.la ?? "Per annum",
      color,
      colorNameEn: color,
      colorNameLa: COLOR_LA[color] ?? color,
      psalterWeek: ((Math.floor((d.getTime() - advent.getTime()) / (7 * DAY)) + 4) % 4 + 4) % 4 + 1 as 1 | 2 | 3 | 4,
      weekOfSeason,
      sundayCycle: ordSundayCycle,
      weekdayCycle,
      isHolyDayOfObligation: spec?.rank === "SOLEMNITY",
      isSunday,
      commons: [],
      commemorations: [],
    });
  }
  return map;
}
