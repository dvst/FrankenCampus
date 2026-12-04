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

export type CreatureFormat = "workshop" | "hackathon" | "mock-trial" | "talk";

export type CreatureStatus = "proposed" | "voted" | "stitching" | "alive";

/** What one association brings to a creature (Phase 7, req 2.3). */
export type CreatureContribution = {
  associationId: string;
  role: string;
};

export type Creature = {
  id: string;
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
