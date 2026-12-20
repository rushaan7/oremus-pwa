/** Starter cross-references (scrollmapper cross_references dataset shape). */
export const CROSS_REFS: Record<string, { ref: string; votes: number }[]> = {
  "JHN.1.1": [
    { ref: "GEN 1:1", votes: 420 },
    { ref: "COL 1:15-17", votes: 310 },
    { ref: "HEB 1:2", votes: 260 },
    { ref: "1JN 1:1", votes: 190 },
  ],
  "JHN.3.16": [
    { ref: "ROM 5:8", votes: 380 },
    { ref: "1JN 4:9", votes: 300 },
    { ref: "JHN 6:40", votes: 210 },
  ],
  "PSA.50.1": [
    { ref: "2SA 12:13", votes: 240 },
    { ref: "PSA 129:3", votes: 150 },
  ],
  "LUK.1.28": [
    { ref: "JDG 6:12", votes: 120 },
    { ref: "DAN 9:23", votes: 95 },
  ],
  "MAT.5.3": [
    { ref: "ISA 61:1", votes: 180 },
    { ref: "LUK 6:20", votes: 260 },
  ],
  "GEN.1.1": [
    { ref: "JHN 1:1", votes: 420 },
    { ref: "PSA 32:6", votes: 170 },
    { ref: "HEB 11:3", votes: 200 },
  ],
};

export interface ReadingPlan {
  id: string;
  titleEn: string;
  days: number;
  description: string;
  /** Day -> list of "BOOK chapter" readings */
  schedule: string[][];
}

function range(book: string, from: number, to: number): string[] {
  return Array.from({ length: to - from + 1 }, (_, i) => `${book} ${from + i}`);
}

function chunk(items: string[], days: number): string[][] {
  const per = Math.ceil(items.length / days);
  return Array.from({ length: days }, (_, d) =>
    items.slice(d * per, (d + 1) * per),
  ).filter((d) => d.length);
}

export const READING_PLANS: ReadingPlan[] = [
  {
    id: "gospels-30",
    titleEn: "Gospels in 30 Days",
    days: 30,
    description: "Matthew, Mark, Luke and John, about three chapters a day.",
    schedule: chunk(
      [
        ...range("MAT", 1, 28),
        ...range("MRK", 1, 16),
        ...range("LUK", 1, 24),
        ...range("JHN", 1, 21),
      ],
      30,
    ),
  },
  {
    id: "psalms-30",
    titleEn: "Psalms in 30 Days",
    days: 30,
    description: "All 150 Psalms (Vulgate numbering), five a day.",
    schedule: chunk(range("PSA", 1, 150), 30),
  },
  {
    id: "nt-90",
    titleEn: "New Testament in 90 Days",
    days: 90,
    description: "Matthew to Revelation at a steady daily pace.",
    schedule: chunk(
      [
        ...range("MAT", 1, 28), ...range("MRK", 1, 16), ...range("LUK", 1, 24),
        ...range("JHN", 1, 21), ...range("ACT", 1, 28), ...range("ROM", 1, 16),
        ...range("1CO", 1, 16), ...range("2CO", 1, 13), ...range("GAL", 1, 6),
        ...range("EPH", 1, 6), ...range("PHP", 1, 4), ...range("COL", 1, 4),
        ...range("HEB", 1, 13), ...range("JAS", 1, 5), ...range("REV", 1, 22),
      ],
      90,
    ),
  },
  {
    id: "canonical-year",
    titleEn: "73-Book Canonical Catholic Year",
    days: 365,
    description:
      "The whole Catholic canon, Genesis to Revelation, across one year.",
    schedule: chunk(
      [
        ...range("GEN", 1, 50), ...range("EXO", 1, 40), ...range("LEV", 1, 27),
        ...range("NUM", 1, 36), ...range("DEU", 1, 34), ...range("JOS", 1, 24),
        ...range("JDG", 1, 21), ...range("RUT", 1, 4), ...range("1SA", 1, 31),
        ...range("2SA", 1, 24), ...range("1KI", 1, 22), ...range("2KI", 1, 25),
        ...range("PSA", 1, 150), ...range("PRO", 1, 31), ...range("ISA", 1, 66),
        ...range("JER", 1, 52), ...range("EZK", 1, 48), ...range("DAN", 1, 14),
        ...range("MAT", 1, 28), ...range("MRK", 1, 16), ...range("LUK", 1, 24),
        ...range("JHN", 1, 21), ...range("ACT", 1, 28), ...range("ROM", 1, 16),
        ...range("REV", 1, 22),
      ],
      365,
    ),
  },
];
