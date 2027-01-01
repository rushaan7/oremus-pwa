import type { CanonicalHour } from "@/types";
import {
  marianAntiphonForSeason,
  vulgateToHebrew,
  type LiturgicalDayInfo,
} from "./calendar";
import type {
  BilingualLines,
  CommonEntry,
  OfficePack,
  PsalmAssignment,
} from "./office-schema";

export const HOURS: {
  id: CanonicalHour;
  titleEn: string;
  titleLa: string;
  shortEn: string;
  typicalTime: string;
}[] = [
  { id: "invitatory", titleEn: "Invitatory", titleLa: "Invitatorium", shortEn: "Invitatory", typicalTime: "On waking" },
  { id: "matins", titleEn: "Office of Readings", titleLa: "Matutinum", shortEn: "Matins", typicalTime: "Early morning" },
  { id: "lauds", titleEn: "Morning Prayer", titleLa: "Laudes", shortEn: "Lauds", typicalTime: "Dawn" },
  { id: "terce", titleEn: "Mid-Morning Prayer", titleLa: "Tertia", shortEn: "Terce", typicalTime: "9 AM" },
  { id: "sext", titleEn: "Midday Prayer", titleLa: "Sexta", shortEn: "Sext", typicalTime: "12 PM" },
  { id: "none", titleEn: "Mid-Afternoon Prayer", titleLa: "Nona", shortEn: "None", typicalTime: "3 PM" },
  { id: "vespers", titleEn: "Evening Prayer", titleLa: "Vesperae", shortEn: "Vespers", typicalTime: "Evening" },
  { id: "compline", titleEn: "Night Prayer", titleLa: "Completorium", shortEn: "Compline", typicalTime: "Night" },
];

export function suggestedHour(now: Date = new Date()): CanonicalHour {
  const h = now.getHours();
  if (h < 5) return "matins";
  if (h < 8) return "lauds";
  if (h < 11) return "terce";
  if (h < 14) return "sext";
  if (h < 17) return "none";
  if (h < 21) return "vespers";
  return "compline";
}

export interface OfficeSection {
  id: string;
  kind:
    | "rubric"
    | "versicle"
    | "hymn"
    | "psalm"
    | "capitulum"
    | "responsory"
    | "canticle"
    | "collect"
    | "marian"
    | "examen";
  titleEn: string;
  titleLa: string;
  posture?: string;
  lines?: BilingualLines;
  antiphon?: { en: string; la: string };
  psalmRef?: string;
  psalmTitleEn?: string;
  verses?: { ref: string; en: string; la: string }[];
  scriptureRef?: string;
}

export interface OfficeOptions {
  choirMode: boolean;
  showPostureCues: boolean;
  traditionalConclusion: boolean;
  includeTeDeum: boolean;
}

function seasonKey(day: LiturgicalDayInfo): string {
  if (day.id === "easter_sunday") return "easter";
  switch (day.season) {
    case "ADVENT":
      return "advent";
    case "CHRISTMAS_TIME":
    case "CHRISTMASTIDE":
      return "christmas";
    case "LENT":
    case "PASCHAL_TRIDUUM":
    case "HOLY_WEEK":
      return "lent";
    case "EASTER_TIME":
    case "EASTERTIDE":
      return "easter";
    default:
      return "ordinary";
  }
}


/** Calendar commons labels that map cleanly to one Office common. */
const COMMON_BY_CALENDAR_COMMONS: Record<string, string> = {
  BlessedVirginMary: "c11",
  "VirginMartyrs": "c6",
  "VirginMartyrs|Virgins": "c6",
  Bishops: "c4",
  "Bishops|DoctorsOfTheChurch": "c4a",
  Pastors: "c5",
  "Educators|Pastors": "c5",
  "Pastors|Religious": "c5",
  "DoctorsOfTheChurch|Pastors": "c5a",
  "Nuns|Virgins": "c6a",
};

const SANCTORAL_RANKS = new Set([
  "SOLEMNITY",
  "FEAST",
  "MEMORIAL",
  "OPTIONAL_MEMORIAL",
]);

function commonForDay(
  pack: OfficePack,
  day: LiturgicalDayInfo,
): CommonEntry | null {
  if (!SANCTORAL_RANKS.has(day.rank.toUpperCase())) return null;
  const labels = [...new Set(day.commons.filter((c) => c && c !== "None"))].sort();
  if (!labels.length) return null;
  const id = COMMON_BY_CALENDAR_COMMONS[labels.join("|")];
  if (!id) return null;
  return pack.commons.find((entry) => entry.id === id) ?? null;
}

function antiphonLine(line: string | undefined, fallback: string): string {
  if (!line) return fallback;
  const text = line.split(";;")[0]?.trim();
  return text || fallback;
}

export function invitatoryAntiphon(
  day: LiturgicalDayInfo,
  season: string,
): { en: string[]; la: string[] } {
  const isApostles =
    day.commons.some((c) => /apostle/i.test(c)) ||
    /\bApostles?\b/.test(day.nameEn);
  if (isApostles && season === "ordinary")
    return {
      en: ["Ant. Come, let us adore the Lord, the King of apostles."],
      la: ["Ant. Venite, adoremus Dominum, regem apostolorum."],
    };
  switch (season) {
    case "advent":
      return {
        en: ["Ant. The King who is to come, O come, let us adore."],
        la: ["Ant. Regem venturum Dominum, venite, adoremus."],
      };
    case "christmas":
      return {
        en: ["Ant. Christ is born for us: O come, let us adore."],
        la: ["Ant. Christus natus est nobis: venite, adoremus."],
      };
    case "lent":
      return {
        en: ["Ant. Come, let us adore the Lord, who was tempted and suffered for us."],
        la: ["Ant. Venite, adoremus Dominum, qui pro nobis tentatus est et passus."],
      };
    case "easter":
      return {
        en: ["Ant. The Lord is risen indeed, alleluia: O come, let us adore."],
        la: ["Ant. Surrexit Dominus vere, alleluia: venite, adoremus."],
      };
    default:
      return {
        en: ["Ant. Come, let us adore the Lord."],
        la: ["Ant. Venite, adoremus Dominum."],
      };
  }
}

function parseRef(ref: string): { id: number; from?: number; to?: number } {
  const m = ref.match(
    /^(\d+)(?:\(\s*['"]?(\d+)[a-z]?['"]?\s*[-–]\s*['"]?(\d+)[a-z]?['"]?\s*\)?)?/i,
  );
  if (!m) return { id: 0 };
  return {
    id: Number(m[1]),
    from: m[2] ? Number(m[2]) : undefined,
    to: m[3] ? Number(m[3]) : undefined,
  };
}

function psalmSection(
  pack: OfficePack,
  assignment: PsalmAssignment,
  index: number,
): OfficeSection | null {
  const { id, from, to } = parseRef(assignment.ref);
  const psalm = pack.psalms[String(id)];
  if (!psalm) return null;
  let verses = psalm.verses;
  if (from !== undefined && to !== undefined) {
    verses = verses.filter((v) => {
      const n = Number(v.ref.split(":")[1]?.replace(/[a-z]/g, ""));
      return n >= from && n <= to;
    });
    if (!verses.length) verses = psalm.verses;
  }
  const hebrew = id <= 150 ? vulgateToHebrew(id).join("/") : null;
  const titleEn =
    psalm.kind === "canticle"
      ? (psalm.titleEn ?? `Canticle ${id}`)
      : `Psalm ${id}${hebrew && hebrew !== String(id) ? ` [${hebrew} Hebrew]` : ""}`;
  return {
    id: `psalm-${index}-${assignment.ref}`,
    kind: psalm.kind === "canticle" ? "canticle" : "psalm",
    titleEn,
    titleLa: psalm.titleLa ?? `Psalmus ${id}`,
    antiphon: { en: assignment.antiphonEn, la: assignment.antiphonLa },
    psalmRef: assignment.ref,
    verses,
    scriptureRef: psalm.kind === "psalm" ? `Ps ${id}` : psalm.titleEn,
  };
}

function linesSection(
  id: string,
  kind: OfficeSection["kind"],
  titleEn: string,
  titleLa: string,
  lines: BilingualLines | undefined,
  posture?: string,
): OfficeSection | null {
  if (!lines || (!lines.en.length && !lines.la.length)) return null;
  return { id, kind, titleEn, titleLa, lines, posture };
}

export function buildHour(
  pack: OfficePack,
  day: LiturgicalDayInfo,
  hour: CanonicalHour,
  options: OfficeOptions,
): OfficeSection[] {
  const weekday = String(new Date(`${day.date}T12:00:00`).getDay());
  const season = seasonKey(day);
  const isSunday = day.isSunday;
  const sections: (OfficeSection | null)[] = [];
  const ordinary = pack.ordinary;
  const common = commonForDay(pack, day);

  const assignmentsFor = (
    h: Exclude<CanonicalHour, "invitatory">,
  ): PsalmAssignment[] | undefined => {
    const table = pack.assignments[h];
    // Honor four-week Psalter data when the pack provides week-specific keys;
    // the bundled pack currently ships a one-week weekday cycle, so it falls
    // back to the weekday row below.
    return (
      table[`${day.psalterWeek}-${weekday}`] ??
      table[`week${day.psalterWeek}-${weekday}`] ??
      table[weekday]
    );
  };

  const opening = () =>
    linesSection(
      "opening",
      "versicle",
      "Opening Versicle",
      "Versiculus",
      ordinary["deus-in-adjutorium"],
      "Stand · Sign of the Cross",
    );

  const hymnFor = (h: CanonicalHour): BilingualLines | undefined => {
    if (
      h === "vespers" &&
      common?.hymnVespers &&
      (common.hymnVespers.en.length || common.hymnVespers.la.length)
    ) {
      return common.hymnVespers;
    }
    if (h === "matins") {
      return (
        pack.hymns[`matins-${season}`] ??
        pack.hymns[`matins-day${weekday}`] ??
        pack.hymns.matins
      );
    }
    if (h === "lauds" || h === "vespers") {
      return (
        pack.hymns[`${h}-${season}`] ??
        pack.hymns[`${h}-day${weekday}`] ??
        pack.hymns[`${h}-day0`]
      );
    }
    if (h === "compline" && season === "lent") {
      return pack.hymns["compline-lent"] ?? pack.hymns["compline"];
    }
    return pack.hymns[h];
  };

  const capitulumFor = (h: CanonicalHour): BilingualLines | undefined => {
    if (h === "compline") return pack.capitula["compline"];
    return (
      pack.capitula[`${h}-${season}`] ??
      pack.capitula[`${h}-${isSunday ? "sunday" : "feria"}`] ??
      pack.capitula[`${h}-feria`]
    );
  };
  const responsoryFor = (h: CanonicalHour): BilingualLines | undefined =>
    pack.responsories[`${h}-${season}`] ??
    pack.responsories[`${h}-${isSunday ? "sunday" : "feria"}`] ??
    pack.responsories[`${h}-feria`] ??
    pack.responsories[h];
  const versicleFor = (h: CanonicalHour): BilingualLines | undefined =>
    pack.versicles[`${h}-${season}`] ??
    pack.versicles[`${h}-${isSunday ? "sunday" : "feria"}`] ??
    pack.versicles[`${h}-feria`];

  const collect = (): OfficeSection | null => {
    const key =
      season === "advent"
        ? `advent-${Math.min(4, Math.max(1, day.weekOfSeason))}`
        : season;
    return linesSection(
      "collect",
      "collect",
      "Collect · Seasonal Example",
      "Oratio · Exemplum Temporale",
      pack.collects[key] ?? pack.collects["ordinary"],
      "Stand",
    );
  };

  const conclusion = (): (OfficeSection | null)[] => {
    if (options.traditionalConclusion) {
      return [
        linesSection("benedicamus", "versicle", "Dismissal", "Benedicamus", ordinary["benedicamus-domino"]),
        linesSection("fidelium", "versicle", "For the Faithful Departed", "Fidelium Animae", ordinary["fidelium-animae"]),
        linesSection("divinum-auxilium", "versicle", "Divine Assistance", "Divinum Auxilium", ordinary["divinum-auxilium"]),
      ];
    }
    return [
      {
        id: "conclusion-contemporary",
        kind: "versicle",
        titleEn: "Conclusion",
        titleLa: "Conclusio",
        lines: {
          en: ["V. May the Lord bless us, protect us from all evil, and bring us to everlasting life.", "R. Amen."],
          la: ["V. Benedicat nos omnipotens Deus, Pater, et Filius, et Spiritus Sanctus.", "R. Amen."],
        },
      },
    ];
  };

  const psalmody = (
    assignments: PsalmAssignment[] | undefined,
    hour?: CanonicalHour,
  ) => {
    const commonLines =
      hour === "vespers"
        ? common?.antiphonsVespers
        : hour === "lauds"
          ? common?.antiphonsLauds
          : undefined;
    return (assignments ?? [])
      .map((a, i) =>
        psalmSection(
          pack,
          {
            ...a,
            antiphonEn: antiphonLine(commonLines?.en[i], a.antiphonEn),
            antiphonLa: antiphonLine(commonLines?.la[i], a.antiphonLa),
          },
          i,
        ),
      )
      .filter((s): s is OfficeSection => s !== null);
  };

  switch (hour) {
    case "invitatory": {
      sections.push(
        linesSection("domine-labia", "versicle", "Opening of the Lips", "Domine, Labia Mea Aperies", ordinary["domine-labia"], "Stand · Sign of the Cross on the lips"),
        linesSection("invitatory-antiphon", "versicle", "Invitatory Antiphon", "Antiphona Invitatoria", invitatoryAntiphon(day, season)),
        psalmSection(pack, { antiphonEn: "", antiphonLa: "", ref: "94" }, 0),
      );
      break;
    }
    case "matins": {
      sections.push(
        opening(),
        linesSection("matins-hymn", "hymn", "Hymn", "Hymnus", hymnFor("matins"), "Stand"),
        ...psalmody(assignmentsFor("matins"), "matins"),
        linesSection("matins-reading", "capitulum", "Short Reading", "Lectio Brevis", capitulumFor("lauds"), "Sit"),
      );
      const showTeDeum =
        options.includeTeDeum && season !== "lent" && (isSunday || day.rank === "SOLEMNITY" || day.rank === "FEAST");
      if (showTeDeum) {
        sections.push(linesSection("te-deum", "hymn", "Te Deum", "Te Deum Laudamus", ordinary["te-deum"], "Stand"));
      }
      sections.push(collect(), ...conclusion());
      break;
    }
    case "lauds":
    case "vespers": {
      const canticleId = hour === "lauds" ? "231" : "232";
      const canticleTitle = hour === "lauds" ? "Benedictus" : "Magnificat";
      sections.push(
        opening(),
        linesSection("hymn", "hymn", "Hymn", "Hymnus", hymnFor(hour), "Stand"),
        ...psalmody(assignmentsFor(hour), hour),
        linesSection("capitulum", "capitulum", "Short Reading", "Capitulum", capitulumFor(hour), "Sit"),
        linesSection("responsory", "responsory", "Short Responsory", "Responsorium Breve", responsoryFor(hour)),
        linesSection("versicle", "versicle", "Versicle", "Versiculus", versicleFor(hour)),
        psalmSection(pack, { antiphonEn: "", antiphonLa: "", ref: canticleId }, 99),
      );
      const cant = sections[sections.length - 1];
      if (cant) {
        cant.titleEn = `Gospel Canticle · ${canticleTitle}`;
        cant.posture = "Stand · Sign of the Cross";
        cant.scriptureRef = hour === "lauds" ? "Luke 1:68-79" : "Luke 1:46-55";
      }
      sections.push(
        linesSection("kyrie", "versicle", "Kyrie", "Kyrie Eleison", ordinary["kyrie"]),
        linesSection("pater", "versicle", "Our Father", "Pater Noster", ordinary["pater-noster"]),
        collect(),
        ...conclusion(),
      );
      break;
    }
    case "terce":
    case "sext":
    case "none": {
      sections.push(
        opening(),
        linesSection("hymn", "hymn", "Hymn", "Hymnus", hymnFor(hour), "Stand"),
        ...psalmody(assignmentsFor(hour), hour),
        linesSection("capitulum", "capitulum", "Short Reading", "Capitulum", capitulumFor(hour), "Sit"),
        linesSection("responsory", "responsory", "Short Responsory", "Responsorium Breve", responsoryFor(hour)),
        linesSection("versicle", "versicle", "Versicle", "Versiculus", versicleFor(hour)),
        collect(),
        ...conclusion(),
      );
      break;
    }
    case "compline": {
      const marian = marianAntiphonForSeason(day.season);
      const marianKey =
        marian.id === "alma-redemptoris"
          ? season === "christmas"
            ? "alma-redemptoris-christmas"
            : "alma-redemptoris-advent"
          : marian.id;
      sections.push(
        {
          id: "examen",
          kind: "examen",
          titleEn: "Examination of Conscience",
          titleLa: "Examen Conscientiae",
          posture: "Kneel or sit",
          lines: {
            en: ["In silence, review the day with gratitude; ask pardon for faults, and commend the night to God."],
            la: ["In silentio diem cum gratitudine recense; veniam pro culpis pete, et noctem Deo commenda."],
          },
        },
        linesSection("adjutorium", "versicle", "Our Help", "Adjutorium Nostrum", ordinary["adjutorium-nostrum"]),
        linesSection("confiteor", "versicle", "Confession", "Confiteor", ordinary["confiteor"]),
        linesSection("misereatur", "versicle", "Absolution", "Misereatur", ordinary["misereatur"]),
        linesSection("converte", "versicle", "Convert Us", "Converte Nos", ordinary["converte-nos"]),
        opening(),
        linesSection("hymn", "hymn", "Hymn", "Hymnus", hymnFor("compline"), "Stand"),
        ...psalmody(assignmentsFor("compline"), "compline"),
        linesSection("capitulum", "capitulum", "Short Reading", "Capitulum", capitulumFor("compline"), "Sit"),
        linesSection("responsory", "responsory", "Short Responsory", "Responsorium Breve", responsoryFor("compline")),
        psalmSection(pack, { antiphonEn: "", antiphonLa: "", ref: "233" }, 99),
      );
      const nunc = sections[sections.length - 1];
      if (nunc) {
        nunc.titleEn = "Gospel Canticle · Nunc Dimittis";
        nunc.posture = "Stand · Sign of the Cross";
        nunc.scriptureRef = "Luke 2:29-32";
      }
      sections.push(
        collect(),
        linesSection("marian", "marian", marian.titleEn, marian.titleLa, pack.marianAntiphons[marianKey], "Stand or kneel"),
        ...conclusion(),
      );
      break;
    }
  }

  return sections.filter((s): s is OfficeSection => s !== null);
}
