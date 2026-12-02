import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { callBedrock } from "@/lib/bedrock";
import {
  containsBlockedWord,
  validateModelOutput,
  validateSelection,
  validateTopic,
} from "@/lib/lab";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Student lab. POST runs the request flow from the design; GET returns the
// remaining attempts so the page can show them before any submission.
// Every response carries `remaining` (requirement 4.5).


const USER_DAILY_LIMIT = 3;
const DEFAULT_GLOBAL_CAP = 100;

const MESSAGES = {
  limit: "Your lab needs to recharge. Come back tomorrow.",
  retry: "The lab could not stitch a valid creature this time. Please try again.",
  blocked:
    "That topic includes words we can't use. Please rephrase it in a respectful, educational way.",
  rejected:
    "The lab couldn't turn that idea into a creature. Try a respectful, educational topic.",
  ok: "Your creature is alive and waiting for votes!",
} as const;

type AdminClient = ReturnType<typeof createAdminClient>;

function globalCap(): number {
  const n = Number.parseInt(process.env.DAILY_GLOBAL_CAP ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_GLOBAL_CAP;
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

async function remainingAttempts(
  admin: AdminClient,
  userId: string,
): Promise<number> {
  const { count, error } = await admin
    .from("lab_attempts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("attempt_day", madridToday());
  if (error) throw new Error(`Could not count attempts: ${error.message}`);
  return Math.max(0, USER_DAILY_LIMIT - (count ?? 0));
}

/** Parses model text as JSON, tolerating code fences and surrounding prose. */
function parseModelJson(text: string): unknown {
  let s = text.trim();
  const fenced = s.match(/^```[a-zA-Z]*\s*([\s\S]*?)\s*```$/);
  if (fenced) s = fenced[1].trim();
  try {
    return JSON.parse(s);
  } catch {
    const start = s.indexOf("{");
    const end = s.lastIndexOf("}");
    if (start === -1 || end <= start) return undefined;
    try {
      return JSON.parse(s.slice(start, end + 1));
    } catch {
      return undefined;
    }
  }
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

export async function GET() {
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json(
      { error: "no-session", message: "Start a session first.", remaining: 0 },
      { status: 401 },
    );
  }
  try {
    const remaining = await remainingAttempts(createAdminClient(), userId);
    return NextResponse.json({ remaining, limit: USER_DAILY_LIMIT });
  } catch {
    return NextResponse.json(
      { error: "server-error", message: MESSAGES.retry, remaining: 0 },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  // 1. Session.
  const userId = await getUserId();
  if (!userId) {
    return NextResponse.json(
      { error: "no-session", message: "Start a session first.", remaining: 0 },
      { status: 401 },
    );
  }

  let admin: AdminClient;
  let remaining: number;
  try {
    admin = createAdminClient();
    remaining = await remainingAttempts(admin, userId);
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

  // Server-side matchable check (1.5): fetch the selected rows that are matchable.
  const [assocRes, degreeRes] = await Promise.all([
    admin
      .from("associations")
      .select("id, theme")
      .eq("matchable", true)
      .in("id", selected.length > 0 ? selected : [""]),
    admin.from("degrees").select("id").eq("id", degreeId).maybeSingle(),
  ]);
  if (assocRes.error || degreeRes.error) {
    console.error("[lab] lookup failed", assocRes.error ?? degreeRes.error);
    return json({ error: "server-error", message: MESSAGES.retry }, 500, remaining);
  }
  const matchable = assocRes.data ?? [];
  const selectionCheck = validateSelection(
    selected,
    matchable.map((a) => a.id as string),
  );
  if (!selectionCheck.ok) {
    return json({ error: selectionCheck.reason, message: "Please check the selected associations." }, 400, remaining);
  }
  if (!degreeRes.data) {
    return json({ error: "bad-degree", message: "Please choose a degree." }, 400, remaining);
  }

  // 3. Offensive-word filter before any model call. Does not use an attempt.
  if (containsBlockedWord(topic)) {
    return json({ status: "rejected", message: MESSAGES.blocked }, 200, remaining);
  }

  // 4. Limit check in the database, before the model call.
  const { data: allowed, error: limitError } = await admin.rpc("check_lab_limits", {
    p_user: userId,
    p_global_cap: globalCap(),
  });
  if (limitError) {
    console.error("[lab] check_lab_limits failed", limitError);
    return json({ error: "server-error", message: MESSAGES.retry }, 500, remaining);
  }
  if (allowed !== true) {
    return json({ status: "limit", message: MESSAGES.limit }, 429, remaining);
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

  // 6. One Bedrock call.
  let raw: string;
  try {
    raw = await callBedrock({
      associationThemes: matchable.map((a) => a.theme as string),
      topic,
    });
  } catch (e) {
    console.error("[lab] bedrock failed", e);
    return json({ status: "failed", message: MESSAGES.retry }, 502, remaining);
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
      await finish("rejected");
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
    await finish("rejected");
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
  return json(
    { status: "ok", message: MESSAGES.ok, creatureId, href: `/creatures/${creatureId}` },
    200,
    remaining,
  );
}
