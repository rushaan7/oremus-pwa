import type { LiturgicalDayInfo } from "@/lib/liturgy/calendar";

export interface MissalProper {
  key: string;
  labelEn: string;
  /** Canonical identity of the day, independent of any index table. */
  properId: string;
  bundled: boolean;
  note: string;
}

const ORDINAL = [
  "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth",
  "Ninth", "Tenth", "Eleventh", "Twelfth", "Thirteenth", "Fourteenth",
  "Fifteenth", "Sixteenth", "Seventeenth", "Eighteenth", "Nineteenth",
  "Twentieth", "Twenty-first", "Twenty-second", "Twenty-third",
  "Twenty-fourth", "Twenty-fifth", "Twenty-sixth", "Twenty-seventh",
  "Twenty-eighth", "Twenty-ninth", "Thirtieth", "Thirty-first",
  "Thirty-second", "Thirty-third", "Thirty-fourth",
];

const WEEKDAYS = [
  "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];

function seasonLabel(season: string): string {
  const s = season.toUpperCase();
  if (s.includes("ADVENT")) return "Advent";
  if (s.includes("CHRISTMAS")) return "Christmas Time";
  if (s.includes("LENT")) return "Lent";
  if (s.includes("TRIDUUM")) return "Paschal Triduum";
  if (s.includes("EASTER")) return "Easter Time";
  return "Ordinary Time";
}

/**
 * Algorithmically resolve the liturgical proper for any date from the calendar
 * day itself, rather than from a fixed list of years. The returned key selects
 * an entry in the bundled reference index when one exists; otherwise the
 * caller shows the computed proper name and an explicit "not bundled" note.
 */
export function resolveMissalProper(day: LiturgicalDayInfo): MissalProper {
  const date = day.date;
  const month = Number(date.slice(5, 7));
  const dayOfMonth = Number(date.slice(8, 10));
  const dow = new Date(`${date}T12:00:00`).getDay();
  const season = seasonLabel(day.season);
  const weekday = WEEKDAYS[dow] ?? "Weekday";
  const cycle = day.sundayCycle?.replace("YEAR_", "") ?? "A";

  if (day.id === "nativity_of_the_lord" || (month === 12 && dayOfMonth === 25)) {
    return {
      key: "christmas-day",
      labelEn: "The Nativity of the Lord (Christmas Day)",
      properId: "christmas-day",
      bundled: true,
      note: "Christmas Day",
    };
  }
  if (day.id === "easter_sunday") {
    return {
      key: "easter-sunday",
      labelEn: "Easter Sunday of the Resurrection of the Lord",
      properId: "easter-sunday",
      bundled: true,
      note: "Easter Day",
    };
  }
  if (day.id === "holy_thursday") {
    return { key: "holy-thursday", labelEn: "Holy Thursday", properId: "holy-thursday", bundled: false, note: "Mass of the Lord's Supper" };
  }
  if (day.id === "friday_of_the_passion_of_the_lord") {
    return { key: "good-friday", labelEn: "Friday of the Passion of the Lord", properId: "good-friday", bundled: false, note: "Good Friday" };
  }
  if (day.id === "holy_saturday") {
    return { key: "holy-saturday", labelEn: "Holy Saturday / Easter Vigil", properId: "holy-saturday", bundled: false, note: "Easter Vigil" };
  }
  if (day.id.startsWith("lent_") && day.id.endsWith("_sunday")) {
    const week = Number(day.id.match(/_(\d+)_/)?.[1] ?? day.weekOfSeason);
    return {
      key: week === 1 ? "lent-1-sunday" : `lent-${week}-sunday`,
      labelEn: `${ORDINAL[Math.max(0, week - 1)] ?? week} Sunday of Lent`,
      properId: `lent-${week}-sunday`,
      bundled: week === 1,
      note: week === 1 ? "First Sunday of Lent" : `Lent week ${week}`,
    };
  }
  if (season === "Advent") {
    if (month === 12 && dayOfMonth >= 17 && dayOfMonth <= 24 && dow !== 0) {
      return {
        key: `advent-dec-${dayOfMonth}`,
        labelEn: `December ${dayOfMonth} in Advent`,
        properId: `advent-dec-${dayOfMonth}`,
        bundled: true,
        note: "Weekday of the late Advent weekdays",
      };
    }
    if (dow === 0) {
      const week = Math.max(1, Math.min(4, day.weekOfSeason));
      return {
        key: `advent-${week}-sunday`,
        labelEn: `${ORDINAL[week - 1]} Sunday of Advent`,
        properId: `advent-${week}-sunday`,
        bundled: true,
        note: `Year ${cycle}`,
      };
    }
  }
  if (dow === 0) {
    const week = Math.max(1, Math.min(34, day.weekOfSeason));
    return {
      key: "ordinary-sunday",
      labelEn: `${ORDINAL[week - 1] ?? week} Sunday in Ordinary Time · Year ${cycle}`,
      properId: `ordinary-${week}-sunday-${cycle}`,
      bundled: false,
      note: "Sunday propers vary; reference index not bundled for every Sunday.",
    };
  }
  const week = Math.max(1, day.weekOfSeason || 1);
  return {
    key: "not-indexed",
    labelEn: `${weekday} · ${season} Week ${week}${day.weekdayCycle ? ` · Cycle ${day.weekdayCycle.replace("YEAR_", "")}` : ""}`,
    properId: `${day.season.toLowerCase()}-week-${week}-${dow}-${day.weekdayCycle ?? "1"}`,
    bundled: false,
    note: `${weekday} of ${season.toLowerCase()} week ${week}.`,
  };
}

/**
 * Legacy key helper kept for callers that only know civil date and season.
 * Prefer resolveMissalProper when a LiturgicalDayInfo is available.
 */
export function getMissalReadingKey(
  date: Date,
  season: string,
  weekOfSeason: number,
): string {
  const normalizedSeason = season.toLowerCase();
  const isSunday = date.getDay() === 0;
  const dayOfMonth = date.getDate();

  if (normalizedSeason.includes("advent")) {
    if (date.getMonth() === 11 && dayOfMonth >= 17 && dayOfMonth <= 24 && !isSunday) {
      return `advent-dec-${dayOfMonth}`;
    }
    if (isSunday) {
      return `advent-${Math.min(4, Math.max(1, weekOfSeason))}-sunday`;
    }
    return "not-indexed";
  }
  if (normalizedSeason.includes("christmas")) {
    return date.getMonth() === 11 && dayOfMonth === 25 ? "christmas-day" : "not-indexed";
  }
  if (normalizedSeason.includes("lent")) {
    return isSunday && weekOfSeason === 1 ? "lent-1-sunday" : "not-indexed";
  }
  if (normalizedSeason.includes("easter")) {
    return isSunday && weekOfSeason === 1 ? "easter-sunday" : "not-indexed";
  }
  return isSunday ? "ordinary-sunday" : "not-indexed";
}
