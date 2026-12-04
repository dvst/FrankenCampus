import { z } from "zod";
import {
  DESCRIPTION_MAX,
  FROM_IDEA_MAX,
  NAME_MAX,
  PAIR_SIZE,
  PROPOSED_TOPIC_MAX,
  ROLE_MAX,
  TOO_LITERAL_MAX,
  TWIST_MAX,
} from "./lab";
import type { CreatureFormat } from "./types";

// Strict schema for the lab model output (requirement 6.3). Pure: no server or
// network access, so it can be unit tested and used as the Bedrock check.
//
// Two shapes, told apart by the required `rejected` boolean:
// - rejected: true  -> the model refused; nothing is saved. Other known keys
//   may be present with any value, since a refusal has no creature.
// - rejected: false -> a creature; every field is checked.
// Unknown keys make the output invalid in both shapes. `status` is the phase 4
// name and stays optional; when present it must agree with `rejected`.
// A refusal wins: `rejected: true` is a refusal whatever `status` says.

export const FORMATS = [
  "workshop",
  "hackathon",
  "mock-trial",
  "talk",
] as const satisfies readonly CreatureFormat[];

export const REASON_MAX = 300;

const text = (max: number) => z.string().trim().min(1).max(max);

export const rejectedOutputSchema = z.strictObject({
  rejected: z.literal(true),
  status: z.enum(["ok", "rejected"]).optional(),
  reason: z.unknown().optional(),
  title: z.unknown().optional(),
  summary: z.unknown().optional(),
  format: z.unknown().optional(),
  topic: z.unknown().optional(),
  twist: z.unknown().optional(),
  fromYourIdea: z.unknown().optional(),
  contributions: z.unknown().optional(),
});

// One entry per selected association (req 2.2).
export const contributionSchema = z.strictObject({
  associationId: z.string(),
  role: text(ROLE_MAX),
});

export const creatureOutputSchema = z.strictObject({
  rejected: z.literal(false),
  status: z.literal("ok").optional(),
  // Empty when not rejected; never shown to the user.
  reason: z.string().max(REASON_MAX).optional(),
  title: text(NAME_MAX),
  summary: text(DESCRIPTION_MAX),
  format: z.enum(FORMATS),
  topic: text(PROPOSED_TOPIC_MAX),
  // Phase 7 (req 3.2, 3.3): the unexpected angle and what was kept.
  twist: text(TWIST_MAX),
  fromYourIdea: text(FROM_IDEA_MAX),
  // Phase 7 (req 2.2, 2.3): one contribution per association; the ids are
  // compared with the selection in validateModelOutput.
  contributions: z.array(contributionSchema).length(PAIR_SIZE),
});

export const labOutputSchema = z.discriminatedUnion("rejected", [
  rejectedOutputSchema,
  creatureOutputSchema,
]);

export type Contribution = { associationId: string; role: string };

export type ModelCreature = {
  title: string;
  /** The model's `summary`; saved as the creature description. */
  description: string;
  format: CreatureFormat;
  /** The topic the model proposes, related to the student's request. */
  topic: string;
  /** The unexpected angle only this pair could deliver (req 3.2). */
  twist: string;
  /** What was kept from the student's idea (req 3.2). */
  fromYourIdea: string;
  /** The selection, in the order given by the caller. */
  associationIds: string[];
  contributions: Contribution[];
};

export type ModelOutputResult =
  | { ok: true; creature: ModelCreature }
  | { ok: false; rejected: true; reason: string }
  | { ok: false; rejected: false; reason: string };

/**
 * True when `ids` holds exactly the selected ids: same set, any order, no
 * duplicates, nothing missing or added.
 */
export function matchesSelection(
  ids: readonly string[],
  selectedIds: readonly string[],
): boolean {
  const got = new Set(ids);
  const want = new Set(selectedIds);
  return (
    got.size === ids.length &&
    got.size === want.size &&
    [...got].every((id) => want.has(id))
  );
}

function wordSet(text: string): Set<string> {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set(words.filter((w) => w.length > 3));
}

/**
 * Jaccard overlap (0..1) of the lowercased word sets (words longer than 3
 * letters) of `a` and `b`. Two texts with no such words overlap 0.
 */
export function wordOverlap(a: string, b: string): number {
  const x = wordSet(a);
  const y = wordSet(b);
  if (x.size === 0 || y.size === 0) return 0;
  let shared = 0;
  for (const w of x) if (y.has(w)) shared += 1;
  return shared / (x.size + y.size - shared);
}

/**
 * True when `output` (title + summary) repeats the student's idea: word-set
 * Jaccard overlap above TOO_LITERAL_MAX (req 3.4).
 */
export function tooLiteral(idea: string, output: string): boolean {
  return wordOverlap(idea, output) > TOO_LITERAL_MAX;
}

function issueReason(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "schema";
  const path = issue.path.map(String).join(".") || "root";
  return `schema:${path}:${issue.code}`;
}

/**
 * Validates parsed model output against the schema and the selection.
 * A refusal is reported as `rejected: true`; any other problem as
 * `rejected: false` with a short machine reason (never shown to the user).
 */
export function validateModelOutput(
  json: unknown,
  selectedIds: readonly string[],
  idea?: string,
): ModelOutputResult {
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    return { ok: false, rejected: false, reason: "not-an-object" };
  }
  const parsed = labOutputSchema.safeParse(json);
  if (!parsed.success) {
    return { ok: false, rejected: false, reason: issueReason(parsed.error) };
  }
  const out = parsed.data;
  if (out.rejected) {
    const reason =
      typeof out.reason === "string" && out.reason.trim()
        ? out.reason.trim().slice(0, REASON_MAX)
        : "rejected";
    return { ok: false, rejected: true, reason };
  }
  // Req 2.3: the contributions cover exactly the selected associations.
  if (
    !matchesSelection(
      out.contributions.map((c) => c.associationId),
      selectedIds,
    )
  ) {
    return { ok: false, rejected: false, reason: "contributions-mismatch" };
  }
  // Req 3.4: the creature must not just repeat the student's idea.
  if (idea !== undefined && tooLiteral(idea, `${out.title} ${out.summary}`)) {
    return { ok: false, rejected: false, reason: "too-literal" };
  }
  return {
    ok: true,
    creature: {
      title: out.title,
      description: out.summary,
      format: out.format,
      topic: out.topic,
      twist: out.twist,
      fromYourIdea: out.fromYourIdea,
      associationIds: [...selectedIds],
      contributions: out.contributions.map((c) => ({ ...c })),
    },
  };
}

/** A usable lab answer: a creature to save, or a refusal (input_rejected). */
export type LabOutput =
  | { kind: "creature"; creature: ModelCreature }
  | { kind: "rejected"; reason: string };

/**
 * Maps parsed model output to a lab answer for the Bedrock check. A refusal is
 * a valid answer (no retry, no fallback); only schema or selection failures
 * make the attempt invalid.
 */
export function toLabOutput(
  json: unknown,
  selectedIds: readonly string[],
  idea?: string,
): { ok: true; value: LabOutput } | { ok: false; reason: string } {
  const result = validateModelOutput(json, selectedIds, idea);
  if (result.ok) {
    return { ok: true, value: { kind: "creature", creature: result.creature } };
  }
  if (result.rejected) {
    return { ok: true, value: { kind: "rejected", reason: result.reason } };
  }
  return { ok: false, reason: result.reason };
}
