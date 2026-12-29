export type ThemeMode = "parchment" | "vellum" | "nocturne";
export type ThemePreference = "system" | ThemeMode;

export type LanguageMode = "en" | "la" | "parallel";

export type LineHeightPreset = "compact" | "book" | "airy";

export type FontFamilyPreset = "serif" | "sans" | "accessible";

export type LiturgicalColor =
  | "green"
  | "violet"
  | "white"
  | "red"
  | "rose"
  | "black";

export interface BilingualText {
  en: string;
  la: string;
  laAccented?: string;
  rubric?: string;
  citation?: string;
}

export type PrayerNodeType =
  | "rubric"
  | "versicle_response"
  | "prayer"
  | "antiphon"
  | "psalm"
  | "canticle"
  | "reading"
  | "hymn"
  | "silence";

export interface PrayerNode {
  id: string;
  type: PrayerNodeType;
  title?: BilingualText;
  body?: BilingualText;
  versicle?: BilingualText;
  response?: BilingualText;
  verses?: Array<{
    number?: number;
    vulgateNumber?: number;
    text: BilingualText;
  }>;
  posture?: "stand" | "sit" | "kneel" | "bow" | "sign_of_cross";
}

export type CanonicalHour =
  | "invitatory"
  | "matins"
  | "lauds"
  | "terce"
  | "sext"
  | "none"
  | "vespers"
  | "compline";

export interface LiturgicalHourDoc {
  id: string;
  dateKey: string;
  hour: CanonicalHour;
  title: BilingualText;
  season: string;
  color: LiturgicalColor;
  rank?: string;
  psalterWeek?: 1 | 2 | 3 | 4;
  sourceLicense: string;
  nodes: PrayerNode[];
}

export type RosaryMysterySetId =
  | "joyful"
  | "sorrowful"
  | "glorious"
  | "luminous";

export type RosaryMode = "standard" | "scriptural" | "pocket";

export type ChapletId = "rosary" | "divine-mercy" | "seven-sorrows";

export interface ChapletSessionOptions {
  traditional15: boolean;
  scripturalMode: boolean;
  includeFatima: boolean;
  includeSubTuum: boolean;
  includeStMichael: boolean;
  includeLoreto: boolean;
}

export interface RosarySession {
  id: string;
  chapletId: ChapletId | string;
  mysterySet: RosaryMysterySetId;
  mode: RosaryMode;
  beadIndex: number;
  totalSteps?: number;
  stepSummary?: string;
  elapsedSeconds?: number;
  options?: ChapletSessionOptions;
  startedAt: string;
  updatedAt: string;
  intentionId?: string;
  intentionText?: string;
  completed: boolean;
}

export interface RosaryLogEntry {
  id: string;
  chapletId: string;
  mysterySet: RosaryMysterySetId;
  mode: RosaryMode;
  completedAt: string;
  durationSeconds: number;
  intentionText?: string;
}

export interface PersonalIntention {
  id: string;
  title: string;
  notes?: string;
  status: "pending" | "answered";
  createdAt: string;
  answeredAt?: string;
}

export interface OfficeCompletionEntry {
  id: string;
  dateKey: string;
  hour: CanonicalHour;
  completedAt: string;
  scrollOffset?: number;
}

export interface CachedLiturgicalDay {
  dateKey: string;
  title: string;
  season: string;
  color: LiturgicalColor;
  rank: string;
  psalterWeek: 1 | 2 | 3 | 4;
  source: "romcal" | "litcal" | "divinum-officium";
  cachedAt: string;
  payload: Record<string, unknown>;
}

export interface LiturgicalPackRecord {
  id: string;
  name: string;
  edition: "traditional-roman" | "post-v2-public-domain" | "byo-licensed";
  license: string;
  isByo: boolean;
  installedAt: string;
  sizeBytes: number;
  payload: Record<string, unknown>;
}

export interface BiblePackMeta {
  id: string;
  code: string;
  name: string;
  language: "en" | "la";
  canon: "73-catholic" | "66-protestant" | "66-apocrypha";
  license: string;
  statusNote?: string;
  source: "starter" | "scrollmapper" | "helloao" | "wldeh";
  installedAt: string;
  sizeBytes: number;
  checksum: string;
  bookCount: number;
  verseCount: number;
}

export interface VerseRecord {
  id: string;
  packId: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  vulgateVerse?: number;
  text: string;
}

export interface CrossRefRecord {
  id: string;
  fromKey: string;
  toKey: string;
  votes: number;
}

export type HighlightTone = "ochre" | "sage" | "slate" | "rose";

export interface HighlightRecord {
  id: string;
  packId: string;
  bookId: string;
  chapter: number;
  verse: number;
  tone: HighlightTone;
  createdAt: string;
}

export interface NoteRecord {
  id: string;
  packId: string;
  bookId: string;
  chapter: number;
  verse: number;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookmarkRecord {
  id: string;
  type: "bible" | "office" | "prayer";
  ref: string;
  label: string;
  createdAt: string;
}

export interface ReadingPlanProgress {
  planId: string;
  completedDays: number[];
  currentDay: number;
  startedAt: string;
  updatedAt: string;
}

export interface SearchIndexMeta {
  id: string;
  scope: "bible" | "prayers" | "office";
  packId: string;
  entryCount: number;
  updatedAt: string;
}

export interface AppSettingsPreferences {
  theme: ThemeMode;
  /** Explicit manual choice, or "system" to follow the OS color scheme. */
  themePreference: ThemePreference;
  languageMode: LanguageMode;
  fontSize: number;
  lineHeight: LineHeightPreset;
  fontFamily: FontFamilyPreset;
  showLatinAccents: boolean;
  showRubrics: boolean;
  showChantMarkers: boolean;
  showVerseNumbers: boolean;
  showDualPsalmNumbers: boolean;
  keepScreenAwake: boolean;
  hapticsEnabled: boolean;
  motionPreference: "full" | "subtle" | "off"; ttsVoiceId?: string; ttsSpeed?: 0.85|1|1.25; ttsParallelLanguage?: "en"|"la";
  audioChimeEnabled: boolean;
  readingFocusMode: boolean;
  highContrast: boolean;
  primaryBibleVersion: string;
}

export interface AppBackupV1 {
  version: 1;
  exportedAt: string;
  app: "oremus-pwa";
  settings: AppSettingsPreferences;
  data: {
    rosarySessions: RosarySession[];
    rosaryLogs: RosaryLogEntry[];
    intentions: PersonalIntention[];
    officeCompletions: OfficeCompletionEntry[];
    highlights: HighlightRecord[];
    notes: NoteRecord[];
    bookmarks: BookmarkRecord[];
    readingPlans: ReadingPlanProgress[];
  };
}
