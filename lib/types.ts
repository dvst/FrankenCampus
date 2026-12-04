// Fields of data/associations.json, the single source for associations.
export type Association = {
  id: string;
  name: string;
  initials: string;
  category: string;
  color: string;
  tagline: string;
  description: string;
  /** Phase 7 profile fields (data/associations.json); fed to the lab prompt. */
  about: string;
  activities: string[];
  members: string;
  brings: string;
};

export type Course = {
  id: string;
  name: string;
  topics: string[];
};

export type Degree = {
  id: string;
  name: string;
  campus: string;
  courses: Course[];
};

/**
 * Phase 8 (req 1.1, 6.1): identity of a degree from data/degrees-meta.json.
 * `student` is the first name of the demo student persona of that degree.
 */
export type DegreeMeta = {
  code: string;
  icon: string;
  color: string;
  name_es: string;
  student: string;
};

/** What the shared DegreeChip shows (Phase 8, req 1.2): name in the active language. */
export type DegreeChipData = {
  id: string;
  name: string;
  icon: string;
  code: string;
  color: string;
};

export type CreatureFormat = "workshop" | "hackathon" | "mock-trial" | "talk";

export type CreatureStatus = "proposed" | "voted" | "stitching" | "alive";

/** What one association brings to a creature (Phase 7, req 2.3). */
export type CreatureContribution = {
  associationId: string;
  role: string;
};

/** Languages a creature can be written or translated in (lib/i18n/config.ts). */
export type ContentLocale = "en" | "es";

/**
 * Phase 8 (req 5.1, 5.3): the creature texts in one other language, stored in
 * `creatures.i18n` under the locale key. `description` is not stored: lab
 * creatures keep it equal to `summary`, and seed creatures have none.
 */
export type CreatureTranslation = {
  title: string;
  summary: string;
  topic: string;
  twist?: string;
  fromYourIdea?: string;
  /** Same association ids as the base contributions. */
  contributions?: CreatureContribution[];
};

export type CreatureI18n = Partial<Record<ContentLocale, CreatureTranslation>>;

export type Creature = {
  id: string;
  /**
   * Phase 8: the language the base columns (title, summary, …) are written
   * in. Absent before migration 20250101000020 (English).
   */
  sourceLocale?: ContentLocale;
  /** Phase 8: translations into the other language, keyed by locale. */
  i18n?: CreatureI18n;
  /** Phase 8: translation attempts so far (bounds the lazy retry). */
  i18nAttempts?: number;
  title: string;
  /** Legacy text; kept in sync with `description` for new creatures. */
  summary: string;
  /** Falls back to `summary` for creatures created before Phase 7. */
  description: string;
  /** Empty for legacy and demo creatures that have none. */
  contributions: CreatureContribution[];
  /** Phase 7 (req 3.5). Absent for legacy, seed and demo creatures. */
  twist?: string;
  /** What was kept from the student's idea. Absent for legacy creatures. */
  fromYourIdea?: string;
  format: CreatureFormat;
  topic: string;
  degreeIds: string[];
  associationIds: string[];
  votes: number;
  status: CreatureStatus;
};
