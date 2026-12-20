import type {
  FontFamilyPreset,
  LanguageMode,
  LineHeightPreset,
  LiturgicalColor,
  ThemeMode,
} from "@/types";

export interface ThemePalette {
  readonly id: ThemeMode;
  readonly label: string;
  readonly subtitle: string;
  readonly colorScheme: "light" | "dark";
  readonly background: string;
  readonly surface: string;
  readonly elevated: string;
  readonly ink: string;
  readonly secondaryInk: string;
  readonly border: string;
  readonly rubric: string;
}

export interface LiturgicalColorToken {
  readonly id: LiturgicalColor;
  readonly label: string;
  readonly seasonHint: string;
  readonly hex: string;
}

export const APP_CONFIG = {
  repoSlug: "oremus-pwa",
  name: "Oremus",
  shortName: "Oremus",
  fullName: "Oremus — Daily Office, Rosary & Sacred Scripture",
  description:
    "Offline-first Rosary, Liturgy of the Hours, Rites, and public-domain Catholic Bible in English and Ecclesiastical Latin.",
  wordmark: "OREMUS",
  whisper: {
    accented: "Orémus",
    plain: "Oremus",
  },
  storagePrefix: "oremus_",
  settingsStorageKey: "oremus_settings",
  dbName: "oremus-db",
  dbVersion: 1,
  backup: {
    filePrefix: "oremus-backup-",
    fileExtension: ".oremus.json",
    acceptedExtensions: [".oremus.json", ".json"] as const,
  },
  defaults: {
    theme: "parchment" as ThemeMode,
    languageMode: "en" as LanguageMode,
    fontSize: 18,
    lineHeight: "book" as LineHeightPreset,
    fontFamily: "serif" as FontFamilyPreset,
    liturgicalColor: "green" as LiturgicalColor,
  },
  typography: {
    fontSizeMin: 14,
    fontSizeMax: 28,
    fontSizeStep: 1,
    readingMaxWidthCh: 65,
    lineHeights: {
      compact: { label: "Compact", value: 1.48 },
      book: { label: "Book", value: 1.72 },
      airy: { label: "Airy", value: 2.0 },
    },
    fonts: {
      serif: { label: "Classical Serif", family: "EB Garamond" },
      sans: { label: "Humanist Sans", family: "Inter" },
      accessible: { label: "Hyperlegible", family: "Atkinson Hyperlegible" },
    },
  },
  themes: {
    parchment: {
      id: "parchment",
      label: "Parchment",
      subtitle: "Warm daylight paper",
      colorScheme: "light",
      background: "#FAF8F3",
      surface: "#F3EFE6",
      elevated: "#ECE6D8",
      ink: "#1C1B19",
      secondaryInk: "#64615B",
      border: "#E4DFD4",
      rubric: "#8E2424",
    },
    vellum: {
      id: "vellum",
      label: "Vellum",
      subtitle: "Aged sepia reading",
      colorScheme: "light",
      background: "#F2E9D8",
      surface: "#EAE0CC",
      elevated: "#E1D5BD",
      ink: "#2B2118",
      secondaryInk: "#68594A",
      border: "#DDD0B8",
      rubric: "#8E2424",
    },
    nocturne: {
      id: "nocturne",
      label: "Nocturne",
      subtitle: "True dark OLED",
      colorScheme: "dark",
      background: "#0E0E0F",
      surface: "#161618",
      elevated: "#1E1E22",
      ink: "#E8E4DC",
      secondaryInk: "#959088",
      border: "#262629",
      rubric: "#CF6A60",
    },
  } satisfies Record<ThemeMode, ThemePalette>,
  liturgicalColors: {
    green: {
      id: "green",
      label: "Ordinary Green",
      seasonHint: "Ordinary Time",
      hex: "#2D5A3D",
    },
    violet: {
      id: "violet",
      label: "Advent & Lent Violet",
      seasonHint: "Advent · Lent",
      hex: "#543864",
    },
    white: {
      id: "white",
      label: "Feast White-Gold",
      seasonHint: "Christmas · Easter · Solemnities",
      hex: "#9A7B3E",
    },
    red: {
      id: "red",
      label: "Martyr & Spirit Red",
      seasonHint: "Pentecost · Martyrs · Passion",
      hex: "#8B2626",
    },
    rose: {
      id: "rose",
      label: "Gaudete & Laetare Rose",
      seasonHint: "Gaudete · Laetare Sundays",
      hex: "#9E5A6B",
    },
    black: {
      id: "black",
      label: "Requiem Charcoal",
      seasonHint: "All Souls · Office of the Dead",
      hex: "#2E2E30",
    },
  } satisfies Record<LiturgicalColor, LiturgicalColorToken>,
  attribution: {
    licenseBadge:
      "Public Domain · Traditional Roman Rite / Douay-Rheims & Clementine Vulgate",
    complianceNote:
      "Strict public-domain & open-source architecture — no copyrighted ICEL, Revised Grail, NABRE, RSV-2CE, NRSV, NIV, ESV, or Nova Vulgata texts bundled.",
    privacyNote:
      "100% local-first. Zero accounts, zero tracking cookies, zero required API keys.",
  },
} as const;

/** Build the portable export filename `oremus-backup-YYYY-MM-DD.oremus.json`. */
export function buildBackupFilename(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${APP_CONFIG.backup.filePrefix}${year}-${month}-${day}${APP_CONFIG.backup.fileExtension}`;
}
