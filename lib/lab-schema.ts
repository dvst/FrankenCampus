import { z } from "zod";
import { SUMMARY_MAX, TITLE_MAX, TOPIC_MAX } from "./lab";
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
  associationIds: z.unknown().optional(),
});

export const creatureOutputSchema = z.strictObject({
  rejected: z.literal(false),
  status: z.literal("ok").optional(),
  // Empty when not rejected; never shown to the user.
  reason: z.string().max(REASON_MAX).optional(),
  title: text(TITLE_MAX),
  summary: text(SUMMARY_MAX),
  format: z.enum(FORMATS),
  topic: text(TOPIC_MAX),
  associationIds: z.array(z.string()),
});

export const labOutputSchema = z.discriminatedUnion("rejected", [
  rejectedOutputSchema,
  creatureOutputSchema,
]);

export type ModelCreature = {
  title: string;
  summary: string;
  format: CreatureFormat;
  topic: string;
  associationIds: string[];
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
  if (!matchesSelection(out.associationIds, selectedIds)) {
    return { ok: false, rejected: false, reason: "association-mismatch" };
  }
  return {
    ok: true,
    creature: {
      title: out.title,
      summary: out.summary,
      format: out.format,
      topic: out.topic,
      associationIds: [...out.associationIds],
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
): { ok: true; value: LabOutput } | { ok: false; reason: string } {
  const result = validateModelOutput(json, selectedIds);
  if (result.ok) {
    return { ok: true, value: { kind: "creature", creature: result.creature } };
  }
  if (result.rejected) {
    return { ok: true, value: { kind: "rejected", reason: result.reason } };
  }
  return { ok: false, reason: result.reason };
}
