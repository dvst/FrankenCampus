import { randomUUID } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import {
  callBedrock,
  describeAssociation,
  isLabError,
  parseModelJson,
} from "@/lib/bedrock";
import { CREATURES_TAG } from "@/lib/cache-tags";
import {
  containsBlockedWord,
  validateModelOutput,
  validateSelection,
  validateTopic,
} from "@/lib/lab";
import {
  REJECTION_WINDOW_MINUTES,
  dailyLimitFor,
  decideLimits,
  isJudgeCode,
  parseGlobalCap,
  remainingFor,
  resetLabel,
  type Tier,
} from "@/lib/limits";
import { getAssociations, getDegree } from "@/lib/static-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { withServerTiming } from "@/lib/timing";

// Student lab. POST runs the request flow from the design; GET returns the
// remaining attempts so the page can show them before any submission.
// Every response carries `remaining` (requirement 4.5).

// Worst case is 3 model attempts (main, retry, fallback) at 15 s each, so 60 s covers it.
export const maxDuration = 60;

const JUDGE_HEADER = "x-judge-code";

const MESSAGES = {
  blockedTemp:
    "Too many ideas were turned away in a short time. Please wait a few minutes and try again.",
  retry: "The lab could not stitch a valid creature this time. Please try again.",
  unavailable:
    "Amazon Bedrock is unavailable right now, so the lab can't stitch your creature. Retry, or try demo mode.",
  blocked:
    "That topic includes words we can't use. Please rephrase it in a respectful, educational way.",
  rejected:
    "The lab couldn't turn that idea into a creature. Please rephrase it as a respectful, educational topic.",
  ok: "Your creature is alive and waiting for votes!",
} as const;

type AdminClient = ReturnType<typeof createAdminClient>;

function globalCap(): number {
  return parseGlobalCap(process.env.DAILY_GLOBAL_CAP);
}

function limitMessage(): string {
  return `The lab is resting for today. It wakes up at ${resetLabel()}. You can try demo mode meanwhile.`;
}

/**
 * Tier from the judge code header. The code is compared on the server against
 * JUDGE_ACCESS_CODE, which is never sent to the browser.
 */
function resolveTier(request: Request): { tier: Tier; codeInvalid: boolean } {
  const supplied = request.headers.get(JUDGE_HEADER);
  if (isJudgeCode(supplied, process.env.JUDGE_ACCESS_CODE)) {
    return { tier: "judge", codeInvalid: false };
  }
  return { tier: "friend", codeInvalid: Boolean(supplied?.trim()) };
}

/** Today's calendar date in Europe/Madrid, as YYYY-MM-DD (matches lab_attempts.attempt_day). */
function madridToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

type Counts = {
  userAttemptsToday: number;
  globalAttemptsToday: number;
  recentRejections: number;
};

/** Global count only, for a visitor who has no session yet (no own attempts). */
async function loadGlobalCount(admin: AdminClient): Promise<Counts> {
  const { count, error } = await admin
    .from("lab_attempts")
    .select("id", { count: "exact", head: true })
    .eq("attempt_day", madridToday());
  if (error) throw new Error(`Could not count attempts: ${error.message}`);
  return { userAttemptsToday: 0, globalAttemptsToday: count ?? 0, recentRejections: 0 };
}

async function loadCounts(admin: AdminClient, userId: string): Promise<Counts> {
  const day = madridToday();
  const since = new Date(
    Date.now() - REJECTION_WINDOW_MINUTES * 60_000,
  ).toISOString();
  const [user, all, rejected] = await Promise.all([
    admin
      .from("lab_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("attempt_day", day),
    admin
      .from("lab_attempts")
      .select("id", { count: "exact", head: true })
      .eq("attempt_day", day),
    admin
      .from("lab_rejections")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since),
  ]);
  const error = user.error ?? all.error ?? rejected.error;
  if (error) throw new Error(`Could not count attempts: ${error.message}`);
  return {
    userAttemptsToday: user.count ?? 0,
    globalAttemptsToday: all.count ?? 0,
    recentRejections: rejected.count ?? 0,
  };
}

async function recordRejection(admin: AdminClient, userId: string) {
  const { error } = await admin.from("lab_rejections").insert({ user_id: userId });
  if (error) console.error("[lab] rejection log failed", error);
}

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "creature"}-${randomUUID().slice(0, 8)}`;
}

function json(body: Record<string, unknown>, status: number, remaining: number) {
  return NextResponse.json({ ...body, remaining }, { status });
}

async function getUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  // Anonymous sessions are real auth users with an id, so they pass (6.3).
  if (error || !data.user) return null;
  return data.user.id;
}

// Both handlers return their Supabase timings in a Server-Timing header.
export const GET = withServerTiming(handleGet);
export const POST = withServerTiming(handlePost);

// GET is informational only; POST still requires a session and enforces every
// limit. A visitor whose anonymous session is still being created in the
// background (requirement 1.4) gets the allowance of a fresh user, with
// `session: false` so the form can refresh it once the session exists.
async function handleGet(request: Request) {
  const userId = await getUserId();
  try {
    const { tier, codeInvalid } = resolveTier(request);
    const admin = createAdminClient();
    const counts = userId
      ? await loadCounts(admin, userId)
      : await loadGlobalCount(admin);
    const remaining = remainingFor({ tier, ...counts, globalCap: globalCap() });
    return NextResponse.json({
      remaining,
      limit: dailyLimitFor(tier),
      tier,
      codeInvalid,
      session: Boolean(userId),
      message: remaining === 0 ? limitMessage() : undefined,
    });
  } catch {
    return NextResponse.json(
      { error: "server-error", message: MESSAGES.retry, remaining: 0 },
      { status: 500 },
    );
  }
}

async function handlePost(request: Request) {
  // 1. Session.
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json(
      { error: "no-session", message: "Start a session first.", remaining: 0 },
      { status: 401 },
    );
  }

  const { tier } = resolveTier(request);
  const cap = globalCap();
  let admin: AdminClient;
  let counts: Counts;
  let remaining: number;
  try {
    admin = createAdminClient();
    counts = await loadCounts(admin, userId);
    remaining = remainingFor({ tier, ...counts, globalCap: cap });
  } catch (e) {
    console.error("[lab] setup failed", e);
    return NextResponse.json(
      { error: "server-error", message: MESSAGES.retry, remaining: 0 },
      { status: 500 },
    );
  }

  // 2. Validate inputs.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad-request", message: "Invalid request body." }, 400, remaining);
  }
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<
    string,
    unknown
  >;
  const associationIds = b.associationIds;
  const degreeId = b.degreeId;
  const topicRaw = b.topic;
  if (
    !Array.isArray(associationIds) ||
    !associationIds.every((i) => typeof i === "string") ||
    typeof degreeId !== "string" ||
    !degreeId ||
    typeof topicRaw !== "string"
  ) {
    return json({ error: "bad-request", message: "Invalid request body." }, 400, remaining);
  }
  const topic = topicRaw.trim();
  const selected = associationIds as string[];

  const topicCheck = validateTopic(topic);
  if (!topicCheck.ok) {
    return json({ error: topicCheck.reason, message: "Please check the topic text." }, 400, remaining);
  }

  // Server-side matchable check (1.5) against the static data
  // (lib/static-data.ts): keep the selected associations that are matchable.
  const matchable = getAssociations({ matchableOnly: true }).filter((a) =>
    selected.includes(a.id),
  );
  const selectionCheck = validateSelection(
    selected,
    matchable.map((a) => a.id),
  );
  if (!selectionCheck.ok) {
    return json({ error: selectionCheck.reason, message: "Please check the selected associations." }, 400, remaining);
  }
  if (!getDegree(degreeId)) {
    return json({ error: "bad-degree", message: "Please choose a degree." }, 400, remaining);
  }

  // 3. Offensive-word filter before any model call. Does not use an attempt.
  if (containsBlockedWord(topic)) {
    await recordRejection(admin, userId);
    return json({ status: "rejected", message: MESSAGES.blocked }, 200, remaining);
  }

  // 4. Limit check on the server, before the model call (tiers, global cap, temporary block).
  const decision = decideLimits({ tier, ...counts, globalCap: cap });
  if (!decision.allowed) {
    if (decision.reason === "temp_block") {
      return json({ status: "blocked", message: MESSAGES.blockedTemp }, 429, remaining);
    }
    return json({ status: "limit", message: limitMessage() }, 429, remaining);
  }

  // 5. Record the attempt as "failed" first, so a crash still counts.
  const { data: attempt, error: attemptError } = await admin
    .from("lab_attempts")
    .insert({ user_id: userId, status: "failed" })
    .select("id")
    .single();
  if (attemptError || !attempt) {
    console.error("[lab] attempt insert failed", attemptError);
    return json({ error: "server-error", message: MESSAGES.retry }, 500, remaining);
  }
  remaining = Math.max(0, remaining - 1);

  const finish = async (status: "ok" | "rejected" | "failed") => {
    const { error } = await admin
      .from("lab_attempts")
      .update({ status })
      .eq("id", attempt.id);
    if (error) console.error("[lab] attempt update failed", error);
  };

  // 6. Bedrock call (main model, one retry, then fallback).
  let raw: string;
  try {
    raw = await callBedrock({
      associations: matchable.map(describeAssociation),
      topic,
    });
  } catch (e) {
    console.error("[lab] bedrock failed", e);
    return json(
      {
        status: "failed",
        error: isLabError(e) ? e.code : "model_unavailable",
        message: MESSAGES.unavailable,
      },
      502,
      remaining,
    );
  }

  // 7. Parse and validate. The model must not choose associations, so the
  // selected ids are injected before validation.
  const parsed = parseModelJson(raw);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return json({ status: "failed", message: MESSAGES.retry }, 502, remaining);
  }
  const result = validateModelOutput(
    { ...(parsed as Record<string, unknown>), associationIds: selected },
    selected,
  );

  if (!result.ok) {
    if (result.rejected) {
      // Independent writes run in parallel (requirement 1.3).
      await Promise.all([finish("rejected"), recordRejection(admin, userId)]);
      // Nothing is saved. The model's reason is shown only as a friendly note.
      return json({ status: "rejected", message: MESSAGES.rejected }, 200, remaining);
    }
    return json({ status: "failed", message: MESSAGES.retry }, 502, remaining);
  }

  const { creature } = result;
  if (
    containsBlockedWord(creature.title) ||
    containsBlockedWord(creature.summary) ||
    containsBlockedWord(creature.topic)
  ) {
    await Promise.all([finish("rejected"), recordRejection(admin, userId)]);
    return json({ status: "rejected", message: MESSAGES.rejected }, 200, remaining);
  }

  // 8. Save: creature (proposed, zero votes) plus its links.
  const creatureId = slugify(creature.title);
  const { error: creatureError } = await admin.from("creatures").insert({
    id: creatureId,
    title: creature.title,
    summary: creature.summary,
    format: creature.format,
    topic: creature.topic,
    status: "proposed",
  });
  if (creatureError) {
    console.error("[lab] creature insert failed", creatureError);
    return json({ status: "failed", message: MESSAGES.retry }, 500, remaining);
  }

  const [degreeLink, assocLink] = await Promise.all([
    admin
      .from("creature_degrees")
      .insert({ creature_id: creatureId, degree_id: degreeId }),
    admin.from("creature_associations").insert(
      selected.map((id) => ({ creature_id: creatureId, association_id: id })),
    ),
  ]);
  if (degreeLink.error || assocLink.error) {
    console.error("[lab] link insert failed", degreeLink.error ?? assocLink.error);
    // Cascade deletes remove any partial links.
    await admin.from("creatures").delete().eq("id", creatureId);
    return json({ status: "failed", message: MESSAGES.retry }, 500, remaining);
  }

  await finish("ok");
  // The new creature must appear in the cached feed (requirement 1.5).
  // Route Handlers cannot use updateTag; `expire: 0` makes the next read
  // fetch fresh data instead of serving the stale list.
  revalidateTag(CREATURES_TAG, { expire: 0 });
  return json(
    { status: "ok", message: MESSAGES.ok, creatureId, href: `/creatures/${creatureId}` },
    200,
    remaining,
  );
}
