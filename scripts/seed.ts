/**
 * Seed script: loads /data/*.json into Supabase.
 * Run with `npm run seed`. This is the only place that uses the service role key.
 *
 * Idempotent: every write is an upsert on the table's primary key.
 * Existing creatures keep their current status (it is owned by the vote trigger);
 * the JSON status is applied only to creatures that do not exist yet.
 */
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { validateCreatures } from "../lib/validate-data";
import type { Association, Creature, Degree } from "../lib/types";

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(join(process.cwd(), "data", file), "utf8")) as T;
}

function fail(message: string): never {
  console.error(`Seed aborted: ${message}`);
  process.exit(1);
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    fail("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (see .env.local).");
  }

  const associations = readJson<Association[]>("associations.json");
  const degrees = readJson<Degree[]>("degrees.json");
  const creatures = readJson<Creature[]>("creatures.json");

  const errors = validateCreatures(creatures, associations, degrees);
  if (errors.length > 0) {
    fail(`data validation failed:\n  - ${errors.join("\n  - ")}`);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async function upsert(table: string, rows: object[], onConflict: string) {
    if (rows.length === 0) return;
    const { error } = await supabase.from(table).upsert(rows, { onConflict });
    if (error) fail(`${table}: ${error.message}`);
    console.log(`${table}: ${rows.length} rows upserted`);
  }

  await upsert(
    "associations",
    associations.map((a) => ({
      id: a.id,
      display_name: a.displayName,
      theme: a.theme,
      campus: a.campus,
      color: a.color,
    })),
    "id",
  );

  await upsert(
    "degrees",
    degrees.map((d) => ({ id: d.id, name: d.name, campus: d.campus })),
    "id",
  );

  await upsert(
    "courses",
    degrees.flatMap((d) =>
      d.courses.map((c) => ({ id: c.id, degree_id: d.id, name: c.name, topics: c.topics })),
    ),
    "id",
  );

  const { data: existing, error: existingError } = await supabase
    .from("creatures")
    .select("id");
  if (existingError) fail(`creatures: ${existingError.message}`);
  const existingIds = new Set((existing ?? []).map((r: { id: string }) => r.id));

  const base = (c: Creature) => ({
    id: c.id,
    title: c.title,
    summary: c.summary,
    format: c.format,
    topic: c.topic,
  });
  await upsert(
    "creatures",
    creatures.filter((c) => existingIds.has(c.id)).map(base),
    "id",
  );
  await upsert(
    "creatures",
    creatures
      .filter((c) => !existingIds.has(c.id))
      .map((c) => ({ ...base(c), status: c.status })),
    "id",
  );

  await upsert(
    "creature_degrees",
    creatures.flatMap((c) => c.degreeIds.map((d) => ({ creature_id: c.id, degree_id: d }))),
    "creature_id,degree_id",
  );
  await upsert(
    "creature_associations",
    creatures.flatMap((c) =>
      c.associationIds.map((a) => ({ creature_id: c.id, association_id: a })),
    ),
    "creature_id,association_id",
  );

  // Invite codes: read from a gitignored file, stored only as sha256 hex hashes.
  // The hash must match link_author in the migration:
  // encode(sha256(convert_to(code, 'UTF8')), 'hex').
  const invitesPath = join(process.cwd(), "data", "invite-codes.local.json");
  if (!existsSync(invitesPath)) {
    console.log(
      "association_invites: data/invite-codes.local.json not found, skipping " +
        "(copy data/invite-codes.example.json to create it).",
    );
  } else {
    const codes = JSON.parse(readFileSync(invitesPath, "utf8")) as Record<string, unknown>;
    const knownIds = new Set(associations.map((a) => a.id));
    const rows: { association_id: string; code_hash: string }[] = [];
    for (const [associationId, code] of Object.entries(codes)) {
      if (!knownIds.has(associationId)) fail(`invite codes: unknown association "${associationId}"`);
      if (typeof code !== "string" || code.length === 0) {
        fail(`invite codes: code for "${associationId}" must be a non-empty string`);
      }
      rows.push({
        association_id: associationId,
        code_hash: createHash("sha256").update(code as string, "utf8").digest("hex"),
      });
    }
    await upsert("association_invites", rows, "association_id");
  }

  // Real association names: read from a gitignored file into association_private
  // (service role only). Values are never logged.
  const realNamesPath = join(process.cwd(), "data", "association-real-names.local.json");
  if (!existsSync(realNamesPath)) {
    console.log(
      "association_private: data/association-real-names.local.json not found, skipping " +
        "(see data/association-real-names.example.json and docs/REBRAND.md).",
    );
  } else {
    const names = JSON.parse(readFileSync(realNamesPath, "utf8")) as Record<string, unknown>;
    const knownIds = new Set(associations.map((a) => a.id));
    const rows: { association_id: string; real_name: string }[] = [];
    for (const [associationId, name] of Object.entries(names)) {
      if (!knownIds.has(associationId)) fail(`real names: unknown association "${associationId}"`);
      if (typeof name !== "string" || name.trim().length === 0 || name === "REAL NAME HERE") {
        fail(`real names: value for "${associationId}" must be a real, non-empty string`);
      }
      rows.push({ association_id: associationId, real_name: name });
    }
    await upsert("association_private", rows, "association_id");
  }
  console.log("Seed complete.");
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
