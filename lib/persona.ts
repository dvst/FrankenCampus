// Demo personas for "Act as" (Phase 8, requirement 6). Kept free of Next.js so
// it can be unit tested; lib/get-role.ts binds it to the request.
//
// A persona is a student of one degree or an author of one association. The
// list has one student per degree (data/degrees-meta.json `student`) and one
// author per association (data/associations.json). The visitor's persona is
// stored by act_as() in demo_personas (migration 20250101000016); permissions
// still come only from association_authors, which act_as() keeps in sync.
import { ROLE_COPY } from "./copy";
//
// No data imports here: the PersonaPill client component uses these helpers,
// and lib/persona-catalog.ts builds the list from /data on the server.
import type { Role, Viewer } from "./role";
import type { Association, Degree, DegreeMeta } from "./types";

export const PERSONA_COPY = {
  studentsGroup: "Students",
  authorsGroup: "Authors",
  studentRole: "student",
  authorRole: "author",
  plainStudent: ROLE_COPY.student.label,
  genericAuthor: ROLE_COPY.author.label,
  /** Visually hidden prefix of the pill: "Acting as Alex · CE student". */
  pillPrefix: "Acting as",
  search: "Search personas",
  searchPlaceholder: "Type to filter…",
  noMatch: "No persona matches that search.",
} as const;

export const STUDENT_PREFIX = "student:";
export const AUTHOR_PREFIX = "author:";

/** One entry of the Act as list. */
export type PersonaOption = {
  /** Value sent to the actAs Server Action: "student:<degree>" or "author:<association>". */
  value: string;
  kind: Role;
  degreeId?: string;
  associationId?: string;
  /** Degree emoji for students, the author icon for authors. */
  icon: string;
  /** Degree or association colour, used only as a decorative swatch. */
  color: string;
  /** Text in the list: "Alex · Computer Engineering" or "GHOUL author". */
  name: string;
  /** Short text in the pill: "Alex · CE student" or "GHOUL author". */
  label: string;
};

/** The visitor's current persona, as shown by the pill. */
export type Persona = {
  kind: Role;
  /** Set for a student of one degree; the lab and other forms use it. */
  degreeId?: string;
  /** Set for an author. */
  associationId?: string;
  label: string;
  icon: string;
  color?: string;
  /** Matching PersonaOption value; absent for the plain Phase 7 Student. */
  value?: string;
};

export const PLAIN_STUDENT: Persona = {
  kind: "student",
  label: PERSONA_COPY.plainStudent,
  icon: ROLE_COPY.student.icon,
};

export function studentValue(degreeId: string): string {
  return `${STUDENT_PREFIX}${degreeId}`;
}

export function authorValue(associationId: string): string {
  return `${AUTHOR_PREFIX}${associationId}`;
}

/** "Alex · CE student" */
export function studentLabel(meta: Pick<DegreeMeta, "student" | "code">): string {
  return `${meta.student} · ${meta.code} ${PERSONA_COPY.studentRole}`;
}

/** "GHOUL author" */
export function authorLabel(association: Pick<Association, "name">): string {
  return `${association.name} ${PERSONA_COPY.authorRole}`;
}

/**
 * The Act as list (req 6.1): students first, one per degree that has meta (in
 * the given degree order), then one author per association (file order).
 */
export function buildPersonaOptions(
  degrees: readonly Pick<Degree, "id" | "name">[],
  meta: Readonly<Record<string, DegreeMeta>>,
  associations: readonly Pick<Association, "id" | "name" | "color">[],
): PersonaOption[] {
  const students: PersonaOption[] = degrees.flatMap((d) => {
    const m = Object.hasOwn(meta, d.id) ? meta[d.id] : undefined;
    if (!m) return [];
    return [
      {
        value: studentValue(d.id),
        kind: "student" as const,
        degreeId: d.id,
        icon: m.icon,
        color: m.color,
        name: `${m.student} · ${d.name}`,
        label: studentLabel(m),
      },
    ];
  });
  const authors: PersonaOption[] = associations.map((a) => ({
    value: authorValue(a.id),
    kind: "author" as const,
    associationId: a.id,
    icon: ROLE_COPY.author.icon,
    color: a.color,
    name: authorLabel(a),
    label: authorLabel(a),
  }));
  return [...students, ...authors];
}

function toPersona(o: PersonaOption): Persona {
  return {
    kind: o.kind,
    ...(o.degreeId ? { degreeId: o.degreeId } : {}),
    ...(o.associationId ? { associationId: o.associationId } : {}),
    label: o.label,
    icon: o.icon,
    color: o.color,
    value: o.value,
  };
}

/** The persona a list entry stands for (used for the optimistic pill label). */
export function personaFromOption(o: PersonaOption): Persona {
  return toPersona(o);
}

/** Row of public.demo_personas as read from Supabase (untrusted shape). */
export type PersonaRow = {
  kind?: unknown;
  degree_id?: unknown;
  association_id?: unknown;
} | null;

/**
 * Persona of the visitor (req 6.2, 6.3). The role always follows `viewer`
 * (association_authors, the source RLS uses), so a stale or missing
 * demo_personas row can never grant author UI:
 * - author: the stored association when the viewer is an author of it, else
 *   the viewer's first association (Phase 7 sessions have no persona row);
 * - student: the stored degree when the row is a known student persona;
 * - otherwise the plain Phase 7 Student, without a degree.
 */
export function derivePersona(
  viewer: Viewer,
  row: PersonaRow,
  options: readonly PersonaOption[],
): Persona {
  const byValue = new Map(options.map((o) => [o.value, o]));
  if (viewer.role === "author" && viewer.associationIds.length > 0) {
    const stored =
      row?.kind === "author" &&
      typeof row.association_id === "string" &&
      viewer.associationIds.includes(row.association_id)
        ? row.association_id
        : viewer.associationIds[0];
    const option = byValue.get(authorValue(stored));
    return option
      ? toPersona(option)
      : {
          kind: "author",
          associationId: stored,
          label: PERSONA_COPY.genericAuthor,
          icon: ROLE_COPY.author.icon,
        };
  }
  if (row?.kind === "student" && typeof row.degree_id === "string") {
    const option = byValue.get(studentValue(row.degree_id));
    if (option) return toPersona(option);
  }
  return { ...PLAIN_STUDENT };
}

/** Lowercase, accents removed, so "lucia" finds "Lucía". */
export function normalizeSearch(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

/** Type-ahead filter of the Act as list: every word must match name or label. */
export function filterPersonaOptions(
  options: readonly PersonaOption[],
  query: string,
): PersonaOption[] {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...options];
  return options.filter((o) => {
    const haystack = normalizeSearch(`${o.name} ${o.label}`);
    return words.every((w) => haystack.includes(w));
  });
}

// Minimal slice of the Supabase client used by readPersonaRow.
export interface PersonaRowClient {
  auth: {
    getClaims(): Promise<{
      data: { claims: { sub?: string } } | null;
      error: unknown;
    }>;
  };
  from(table: "demo_personas"): {
    select(columns: "kind, degree_id, association_id"): {
      eq(
        column: "user_id",
        value: string,
      ): {
        maybeSingle(): PromiseLike<{
          data: PersonaRow;
          error: { message: string; code?: string } | null;
        }>;
      };
    };
  };
}

// The table does not exist until migration 20250101000016 is applied:
// PostgREST answers PGRST205 (unknown table) or Postgres 42P01.
const MISSING_TABLE_CODES = new Set(["PGRST205", "42P01"]);

/**
 * The caller's demo_personas row, or null when there is no session, no row,
 * the migration is not applied yet, or anything fails. Never throws; the
 * caller then falls back to the Phase 7 role from association_authors.
 */
export async function readPersonaRow(client: PersonaRowClient): Promise<PersonaRow> {
  try {
    const { data, error } = await client.auth.getClaims();
    const sub = data?.claims?.sub;
    if (error || !sub) return null;
    const { data: row, error: queryError } = await client
      .from("demo_personas")
      .select("kind, degree_id, association_id")
      .eq("user_id", sub)
      .maybeSingle();
    if (queryError) {
      if (!MISSING_TABLE_CODES.has(queryError.code ?? "")) {
        console.error("Persona lookup failed:", queryError.message);
      }
      return null;
    }
    return row ?? null;
  } catch (err) {
    console.error("Persona lookup failed:", err);
    return null;
  }
}
