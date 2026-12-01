export type Association = {
  id: string;
  displayName: string;
  theme: string;
  campus: string;
  color: string;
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

export type Creature = {
  id: string;
  title: string;
  summary: string;
  format: CreatureFormat;
  topic: string;
  degreeIds: string[];
  associationIds: string[];
  votes: number;
  status: CreatureStatus;
};
