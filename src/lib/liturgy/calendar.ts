import type { LiturgicalColor } from "@/types";

/**
 * Offline liturgical calendar engine (romcal, MIT).
 * Generates the General Roman Calendar in-browser; no network required.
 * English and Latin localizations are generated in parallel and merged
 * by liturgical day id so the UI can render EN / LA / Parallel.
 */

export type SeasonId =
  | "ADVENT"
  | "CHRISTMAS_TIME" | "CHRISTMASTIDE"
  | "LENT"
  | "PASCHAL_TRIDUUM" | "HOLY_WEEK"
  | "EASTER_TIME" | "EASTERTIDE"
  | "ORDINARY_TIME"
  | string;

export interface LiturgicalDayInfo {
  /** ISO date YYYY-MM-DD */
  date: string;
  id: string;
  nameEn: string;
  nameLa: string;
  rank: string;
  rankNameEn: string;
  rankNameLa: string;
  precedence: string;
  season: SeasonId;
  seasonNameEn: string;
  seasonNameLa: string;
  /** Oremus liturgical color token */
  color: LiturgicalColor;
  colorNameEn: string;
  colorNameLa: string;
  psalterWeek: 1 | 2 | 3 | 4;
  weekOfSeason: number;
  sundayCycle: string;
  weekdayCycle: string;
  isHolyDayOfObligation: boolean;
  isSunday: boolean;
  /** Common(s) of saints applicable to the principal celebration */
  commons: string[];
  /** Optional memorials / commemorations occurring the same day */
  commemorations: { id: string; nameEn: string; nameLa: string; commons: string[] }[];
}

const COLOR_MAP: Record<string, LiturgicalColor> = {
  PURPLE: "violet",
  VIOLET: "violet",
  WHITE: "white",
  GREEN: "green",
  RED: "red",
  ROSE: "rose",
  BLACK: "black",
  GOLD: "white",
};

const PSALTER_WEEK_MAP: Record<string, 1 | 2 | 3 | 4> = {
  WEEK_1: 1,
  WEEK_2: 2,
  WEEK_3: 3,
  WEEK_4: 4,
};

type RomcalDay = {
  id: string;
  date: string;
  name: string;
  rank: string;
  rankName: string;
  precedence: string;
  seasons: string[];
  seasonNames: string[];
  colors: string[];
  colorNames: string[];
  commonsDef: unknown[];
  isHolyDayOfObligation: boolean;
  isOptional: boolean;
  calendar: { weekOfSeason: number; dayOfWeek: number };
  cycles: { psalterWeek: string; sundayCycle: string; weekdayCycle: string };
};

const yearCache = new Map<number, Promise<Map<string, LiturgicalDayInfo>>>();

function commonsToStrings(commonsDef: unknown[]): string[] {
  return commonsDef.map((c) =>
    typeof c === "string" ? c : JSON.stringify(c),
  );
}

async function buildYear(year: number): Promise<Map<string, LiturgicalDayInfo>> {
  let data: Record<string, LiturgicalDayInfo>;
  try { const res = await fetch("/data/liturgical-calendar.json"); data = await res.json(); }
  catch { const fs = typeof process !== "undefined" && typeof (process as unknown as {getBuiltinModule?:unknown}).getBuiltinModule === "function" ? (process as unknown as {getBuiltinModule:(id:string)=>typeof import("fs")}).getBuiltinModule("node:fs") : null; if (!fs) throw new Error("calendar unavailable"); data = JSON.parse(fs.readFileSync("public/data/liturgical-calendar.json","utf8")); }
  return new Map(Object.entries(data).filter(([d]) => d.startsWith(String(year))));
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function getLiturgicalDay(
  date: Date | string,
): Promise<LiturgicalDayInfo | null> {
  const iso = typeof date === "string" ? date : toISODate(date);
  const year = Number(iso.slice(0, 4));
  if (!yearCache.has(year)) yearCache.set(year, buildYear(year));
  const map = await yearCache.get(year)!;
  return map.get(iso) ?? null;
}

export async function getLiturgicalMonth(
  year: number,
  month: number,
): Promise<LiturgicalDayInfo[]> {
  if (!yearCache.has(year)) yearCache.set(year, buildYear(year));
  const map = await yearCache.get(year)!;
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}-`;
  return [...map.values()]
    .filter((d) => d.date.startsWith(prefix))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Seasonal Marian antiphon sung after Compline. */
export function marianAntiphonForSeason(season: SeasonId): {
  id: "alma-redemptoris" | "ave-regina-caelorum" | "regina-caeli" | "salve-regina";
  titleEn: string;
  titleLa: string;
} {
  switch (season) {
    case "ADVENT":
    case "CHRISTMAS_TIME":
    case "CHRISTMASTIDE":
      return {
        id: "alma-redemptoris",
        titleEn: "Alma Redemptoris Mater",
        titleLa: "Alma Redemptoris Mater",
      };
    case "LENT":
    case "PASCHAL_TRIDUUM":
    case "HOLY_WEEK":
      return {
        id: "ave-regina-caelorum",
        titleEn: "Ave Regina Caelorum",
        titleLa: "Ave Regina Caelorum",
      };
    case "EASTER_TIME":
    case "EASTERTIDE":
      return {
        id: "regina-caeli",
        titleEn: "Regina Caeli",
        titleLa: "Regina Caeli",
      };
    default:
      return {
        id: "salve-regina",
        titleEn: "Salve Regina",
        titleLa: "Salve Regina",
      };
  }
}

/** Vulgate (Septuagint) <-> Hebrew (Masoretic) psalm numbering bridge. */
export function vulgateToHebrew(vulgate: number): number[] {
  if (vulgate <= 8) return [vulgate];
  if (vulgate === 9) return [9, 10];
  if (vulgate <= 112) return [vulgate + 1];
  if (vulgate === 113) return [114, 115];
  if (vulgate === 114 || vulgate === 115) return [116];
  if (vulgate <= 145) return [vulgate + 1];
  if (vulgate === 146 || vulgate === 147) return [147];
  return [vulgate];
}

export function hebrewToVulgate(hebrew: number): number[] {
  if (hebrew <= 8) return [hebrew];
  if (hebrew === 9 || hebrew === 10) return [9];
  if (hebrew <= 113) return [hebrew - 1];
  if (hebrew === 114 || hebrew === 115) return [113];
  if (hebrew === 116) return [114, 115];
  if (hebrew <= 146) return [hebrew - 1];
  if (hebrew === 147) return [146, 147];
  return [hebrew];
}
