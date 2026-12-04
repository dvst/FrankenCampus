import { randomUUID } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import {
  callBedrock,
  describeAssociation,
  labOutputCheck,
} from "@/lib/bedrock";
import { CREATURES_TAG } from "@/lib/cache-tags";
import { LAB_SERVER_COPY, labLimitDetail } from "@/lib/copy";
import { buildDemoCreature, pickDemoCreature, type DemoInput } from "@/lib/demo-creatures";
import {
  fallsBackToDemo,
  isLabError,
  labErrorBody,
  type LabErrorCode,
} from "@/lib/lab-errors";
import {
  containsBlockedWord,
  hasTopic,
  PAIR_SIZE,
  validateSelection,
  validateTopic,
} from "@/lib/lab";
import { resolveLabDegree } from "@/lib/lab-idea";
import type { LabOutput } from "@/lib/lab-schema";
import { getPersona } from "@/lib/get-role";
import type { Persona } from "@/lib/persona";
import {
  REJECTION_WINDOW_MINUTES,
  dailyLimitFor,
  decideLimits,
  exceedsLimitsAfterInsert,
  isJudgeCode,
  readLabLimits,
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

// Worst case is 3 model attempts (main, retry, fallback). lib/bedrock.ts caps
// each at 20 s and the whole sequence at 55 s, so 60 s covers it.
export const maxDuration = 60;

const JUDGE_HEADER = "x-judge-code";

// Server-written details shown in the lab banner under the themed title for
// the code. All copy lives in lib/copy.ts. Our own text only: provider
// messages never leave the server.
const MESSAGES = LAB_SERVER_COPY;

type AdminClient = ReturnType<typeof createAdminClient>;

// DAILY_GLOBAL_CAP, LAB_DAILY_LIMIT and LAB_JUDGE_DAILY_LIMIT are read on the
// server only, with defaults for missing or invalid values (phase 8, req 10).
function globalCap(): number {
  return readLabLimits().globalCap;
}

function limitMessage(): string {
  return labLimitDetail(resetLabel());
}

const BEDROCK_MESSAGE: Partial<Record<LabErrorCode, string>> = {
  invalid_output: MESSAGES.invalidOutput,
  rate_limited: MESSAGES.throttled,
  model_unavailable: MESSAGES.unavailable,
};

/**
 * Demo creature for the fallback (req 3.6, 3.8). With a validated request it is
 * built for that pair, degree and idea (twist, fromYourIdea, contributions),
 * checked against the demo creatures of the same category pair. Without one
 * (failure before validation) or if building fails, a pre-generated one.
 * Never calls the model and never writes to the database.
 */
function demoFor(input?: DemoInput) {
  if (input) {
    try {
      return buildDemoCreature(input);
    } catch (e) {
      console.error("[lab] demo build failed", e);
    }
  }
  return pickDemoCreature();
}

/**
 * Typed lab error response: `{ ok: false, code, message }`. When the model
 * can't answer or the limit is reached it also carries a pre-generated demo
 * creature (requirement 6.6), so the UI falls back to demo mode at once.
 */
function labFailure(
  code: LabErrorCode,
  message: string,
  status: number,
  remaining: number,
  extra: Record<string, unknown> = {},
  demoInput?: DemoInput,
) {
  const demo = fallsBackToDemo(code) ? { demo: demoFor(demoInput) } : {};
  return json({ ...extra, ...labErrorBody(code, message), ...demo }, status, remaining);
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

/** Today's attempt counts for the user and for everyone, read after an insert. */
async function loadDayCounts(
  admin: AdminClient,
  userId: string,
): Promise<{ userAttemptsToday: number; globalAttemptsToday: number }> {
  const day = madridToday();
  const [user, all] = await Promise.all([
    admin
      .from("lab_attempts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("attempt_day", day),
    admin
      .from("lab_attempts")
      .select("id", { count: "exact", head: true })
      .eq("attempt_day", day),
  ]);
  const error = user.error ?? all.error;
  if (error) throw new Error(`Could not count attempts: ${error.message}`);
  return { userAttemptsToday: user.count ?? 0, globalAttemptsToday: all.count ?? 0 };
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

/**
 * The caller's persona, or null if the lookup fails. With null the lab falls
 * back to the Phase 7 behaviour (degree from the request), which is what a
 * plain student without a persona gets anyway.
 */
async function personaOrNull(): Promise<Persona | null> {
  try {
    return await getPersona();
  } catch (e) {
    console.error("[lab] persona lookup failed", e);
    return null;
  }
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
      // Out of attempts before any submit: the UI shows the limit_reached banner.
      code: remaining === 0 ? "limit_reached" : undefined,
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
      { error: "no-session", message: MESSAGES.noSession, remaining: 0 },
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
    return json({ error: "bad-request", message: MESSAGES.badRequest }, 400, remaining);
  }
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<
    string,
    unknown
  >;
  const associationIds = b.associationIds;
  // Phase 8 (req 9.1): a student persona's degree is decided on the server;
  // the degree in the body is used only for other personas (Phase 7 picker).
  const { degreeId } = resolveLabDegree(await personaOrNull(), b.degreeId);
  const topicRaw = b.topic;
  // Requirement 2.8: an empty or missing topic is input_rejected, before any
  // limit check, attempt or model call (so it costs no attempt).
  if (!hasTopic(topicRaw)) {
    return labFailure("input_rejected", MESSAGES.emptyTopic, 400, remaining, {
      status: "rejected",
    });
  }
  if (
    !Array.isArray(associationIds) ||
    !associationIds.every((i) => typeof i === "string") ||
    !degreeId
  ) {
    return json({ error: "bad-request", message: MESSAGES.badRequest }, 400, remaining);
  }
  const topic = topicRaw.trim();
  const selected = associationIds as string[];

  // Phase 7 (req 1.2): exactly 2 distinct associations, whatever the UI did.
  // Rejected before any limit check, attempt or model call.
  if (selected.length !== PAIR_SIZE || new Set(selected).size !== selected.length) {
    return labFailure("input_rejected", MESSAGES.pairRequired, 400, remaining, {
      status: "rejected",
    });
  }

  const topicCheck = validateTopic(topic);
  if (!topicCheck.ok) {
    return json({ error: topicCheck.reason, message: MESSAGES.badTopic }, 400, remaining);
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
    return json({ error: selectionCheck.reason, message: MESSAGES.badSelection }, 400, remaining);
  }
  const degree = getDegree(degreeId);
  if (!degree) {
    return json({ error: "bad-degree", message: MESSAGES.badDegree }, 400, remaining);
  }
  const demoInput: DemoInput = { idea: topic, degreeId, associationIds: selected };

  // 3. Offensive-word filter before any model call. Does not use an attempt.
  if (containsBlockedWord(topic)) {
    await recordRejection(admin, userId);
    return labFailure("input_rejected", MESSAGES.blocked, 200, remaining, {
      status: "rejected",
    });
  }

  // 4. Limit check on the server, before the model call (tiers, global cap, temporary block).
  // The daily limits are limit_reached; the short block after repeated
  // rejections is rate_limited. Both fall back to demo mode.
  const decision = decideLimits({ tier, ...counts, globalCap: cap });
  if (!decision.allowed) {
    if (decision.reason === "temp_block") {
      return labFailure("rate_limited", MESSAGES.blockedTemp, 429, remaining, {
        status: "blocked",
      }, demoInput);
    }
    return labFailure("limit_reached", limitMessage(), 429, remaining, {
      status: "limit",
    }, demoInput);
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
  // 5b. Re-check with counts that include this row, so parallel requests
  // cannot slip past the limits together. If over, drop our own row (no
  // model call was made) and refuse. If the re-check itself fails, keep the
  // row and refuse: the attempt is spent rather than risking a bypass.
  try {
    const after = await loadDayCounts(admin, userId);
    if (exceedsLimitsAfterInsert({ tier, ...after, globalCap: cap })) {
      const { error } = await admin.from("lab_attempts").delete().eq("id", attempt.id);
      if (error) console.error("[lab] attempt rollback failed", error);
      const left = remainingFor({
        tier,
        userAttemptsToday: Math.max(0, after.userAttemptsToday - 1),
        globalAttemptsToday: Math.max(0, after.globalAttemptsToday - 1),
        globalCap: cap,
      });
      return labFailure("limit_reached", limitMessage(), 429, left, {
        status: "limit",
      }, demoInput);
    }
  } catch (e) {
    console.error("[lab] limit re-check failed", e);
    return json({ error: "server-error", message: MESSAGES.retry }, 500, Math.max(0, remaining - 1));
  }
  remaining = Math.max(0, remaining - 1);

  const finish = async (status: "ok" | "rejected" | "failed") => {
    const { error } = await admin
      .from("lab_attempts")
      .update({ status })
      .eq("id", attempt.id);
    if (error) console.error("[lab] attempt update failed", error);
  };

  // 6. Bedrock call (main model, one retry, then fallback). The check is the
  // strict output schema plus "associationIds equals the selection"
  // (requirement 6.3), so an invalid answer triggers the retry or the
  // fallback. A refusal is a valid answer and comes back as kind "rejected".
  let output: LabOutput;
  try {
    ({ value: output } = await callBedrock(
      {
        associations: matchable.map(describeAssociation),
        topic,
        degree: { name: degree.name, topics: degree.courses.flatMap((c) => c.topics).slice(0, 12) },
      },
      { check: labOutputCheck(selected, topic) },
    ));
  } catch (e) {
    console.error("[lab] bedrock failed", e);
    const code = isLabError(e) ? e.code : "model_unavailable";
    return labFailure(
      code,
      BEDROCK_MESSAGE[code] ?? MESSAGES.unavailable,
      code === "rate_limited" ? 503 : 502,
      remaining,
      { status: "failed" },
      demoInput,
    );
  }

  // 7. Refusals and the output word filter. Nothing is saved; the model's
  // reason is never shown, only the friendly message.
  const rejectedResponse = async () => {
    // Independent writes run in parallel (requirement 1.3).
    await Promise.all([finish("rejected"), recordRejection(admin, userId)]);
    return labFailure("input_rejected", MESSAGES.rejected, 200, remaining, {
      status: "rejected",
    });
  };
  if (output.kind === "rejected") return rejectedResponse();

  const { creature } = output;
  if (
    containsBlockedWord(creature.title) ||
    containsBlockedWord(creature.description) ||
    containsBlockedWord(creature.topic) ||
    containsBlockedWord(creature.twist) ||
    containsBlockedWord(creature.fromYourIdea) ||
    creature.contributions.some((c) => containsBlockedWord(c.role))
  ) {
    return rejectedResponse();
  }

  // 8. Save: creature (proposed, zero votes) plus its links.
  const creatureId = slugify(creature.title);
  const { error: creatureError } = await admin.from("creatures").insert({
    id: creatureId,
    title: creature.title,
    // `summary` stays filled (not null, read by the current pages) until
    // task 1.3 switches the UI to `description`.
    summary: creature.description,
    description: creature.description,
    format: creature.format,
    topic: creature.topic,
    contributions: creature.contributions,
    twist: creature.twist,
    from_your_idea: creature.fromYourIdea,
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
    { ok: true, status: "ok", message: MESSAGES.ok, creatureId, href: `/creatures/${creatureId}` },
    200,
    remaining,
  );
}
