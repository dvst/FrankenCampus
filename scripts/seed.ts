/**
 * Seed script: loads /data/*.json into Supabase.
 * Run with `npm run seed`. This is the only place that uses the service role key.
 *
 * Idempotent: every write is an upsert on the table's primary key.
 * Existing creatures keep their current status (it is owned by the vote trigger);
 * the JSON status is applied only to creatures that do not exist yet.
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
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

  console.log("Seed complete.");
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
