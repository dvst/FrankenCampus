// Relative import so Vitest (no path aliases configured) can load this module.
import demoCreaturesJson from "../data/demo-creatures.json";
import type { CreatureFormat } from "./types";

// Pre-generated example creatures for demo mode (requirement 6.6), from
// data/demo-creatures.json. Fictional association ids only, from
// data/associations.json. Showing one never calls Amazon Bedrock and never
// writes to the database.

export type DemoCreature = {
  id: string;
  title: string;
  summary: string;
  format: CreatureFormat;
  topic: string;
  associationIds: string[];
};

export const DEMO_CREATURES: readonly DemoCreature[] =
  demoCreaturesJson as DemoCreature[];

/** Returns a demo creature, never the same one twice in a row when `previousId` is given. */
export function pickDemoCreature(previousId?: string): DemoCreature {
  const pool =
    DEMO_CREATURES.length > 1
      ? DEMO_CREATURES.filter((c) => c.id !== previousId)
      : DEMO_CREATURES;
  return pool[Math.floor(Math.random() * pool.length)];
}
