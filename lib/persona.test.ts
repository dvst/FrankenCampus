import { describe, expect, it } from "vitest";
import associationsJson from "../data/associations.json";
import degreesJson from "../data/degrees.json";
import degreesMetaJson from "../data/degrees-meta.json";
import {
  authorLabel,
  buildPersonaOptions,
  derivePersona,
  filterPersonaOptions,
  plainStudent,
  readPersonaRow,
  studentLabel,
  type PersonaRow,
  type PersonaRowClient,
} from "./persona";
import { getPersonaIds, getPersonaOptions } from "./persona-catalog";
import { createT } from "./i18n/translate";

const t = createT("en");
const PLAIN_STUDENT = plainStudent(t);

// Phase 8, requirement 6.1 to 6.3.

const OPTIONS = getPersonaOptions();

describe("persona list", () => {
  it("has one student per degree and one author per association", () => {
    const students = OPTIONS.filter((o) => o.kind === "student");
    const authors = OPTIONS.filter((o) => o.kind === "author");
    expect(students.map((o) => o.degreeId).sort()).toEqual(
      degreesJson.map((d) => d.id).sort(),
    );
    expect(authors.map((o) => o.associationId)).toEqual(
      associationsJson.map((a) => a.id),
    );
    expect(new Set(OPTIONS.map((o) => o.value)).size).toBe(OPTIONS.length);
  });

  it("lists students first, named after the degree", () => {
    const first = OPTIONS[0];
    expect(first.kind).toBe("student");
    const ce = OPTIONS.find((o) => o.degreeId === "computer-engineering");
    expect(ce).toMatchObject({
      value: "student:computer-engineering",
      name: "Alex · Computer Engineering",
      label: "Alex · CE student",
      icon: "💻",
    });
  });

  it("labels authors with the association name", () => {
    expect(OPTIONS.find((o) => o.associationId === "ghoul")).toMatchObject({
      value: "author:ghoul",
      name: "GHOUL author",
      label: "GHOUL author",
    });
  });

  it("skips degrees without meta", () => {
    const list = buildPersonaOptions(
      [{ id: "x", name: "X" }, ...degreesJson],
      degreesMetaJson,
      [],
      t,
    );
    expect(list.map((o) => o.degreeId)).not.toContain("x");
    expect(list).toHaveLength(degreesJson.length);
  });

  it("exposes the ids the server action accepts", () => {
    const ids = getPersonaIds();
    expect(ids.degreeIds).toHaveLength(degreesJson.length);
    expect(ids.associationIds).toHaveLength(associationsJson.length);
  });
});

describe("labels", () => {
  it("are in Spanish for the Spanish list (Phase 8, req 5)", () => {
    const es = createT("es");
    expect(studentLabel({ student: "Lucía", code: "LW" }, es)).toBe("Lucía · estudiante de LW");
    expect(authorLabel({ name: "GHOUL" }, es)).toBe("Autor de GHOUL");
    expect(getPersonaOptions("es").find((o) => o.associationId === "ghoul")?.label).toBe(
      "Autor de GHOUL",
    );
    expect(plainStudent(es).label).toBe("Estudiante");
  });

  it("formats student and author labels", () => {
    expect(studentLabel({ student: "Lucía", code: "LW" }, t)).toBe("Lucía · LW student");
    expect(authorLabel({ name: "Dead-Bate Club" }, t)).toBe("Dead-Bate Club author");
  });
});

describe("derivePersona", () => {
  const student = { role: "student" as const, associationIds: [] };
  const row = (r: PersonaRow) => r;

  it("is the student of the stored degree, exposing the degree", () => {
    const p = derivePersona(
      student,
      row({ kind: "student", degree_id: "law", association_id: null }),
      OPTIONS,
      t,
    );
    expect(p).toMatchObject({ kind: "student", degreeId: "law", value: "student:law" });
    expect(p.label).toMatch(/ · LW student$/);
  });

  it("falls back to the plain Student without a row, or with an unknown degree", () => {
    expect(derivePersona(student, null, OPTIONS, t)).toEqual(PLAIN_STUDENT);
    expect(
      derivePersona(student, row({ kind: "student", degree_id: "nope" }), OPTIONS, t),
    ).toEqual(PLAIN_STUDENT);
  });

  it("never grants author from a stale row: the role follows association_authors", () => {
    expect(
      derivePersona(student, row({ kind: "author", association_id: "ghoul" }), OPTIONS, t),
    ).toEqual(PLAIN_STUDENT);
  });

  it("is the author of the membership, with or without a persona row (Phase 7)", () => {
    const author = { role: "author" as const, associationIds: ["ghoul"] };
    for (const r of [null, row({ kind: "author", association_id: "ghoul" })]) {
      expect(derivePersona(author, r, OPTIONS, t)).toMatchObject({
        kind: "author",
        associationId: "ghoul",
        label: "GHOUL author",
        value: "author:ghoul",
      });
    }
  });

  it("prefers the stored association only when the viewer is its author", () => {
    const author = { role: "author" as const, associationIds: ["ghoul", "isa"] };
    expect(
      derivePersona(author, row({ kind: "author", association_id: "isa" }), OPTIONS, t)
        .associationId,
    ).toBe("isa");
    expect(
      derivePersona(author, row({ kind: "author", association_id: "i2crypt" }), OPTIONS, t)
        .associationId,
    ).toBe("ghoul");
  });

  it("keeps an author of an unknown association an author", () => {
    const author = { role: "author" as const, associationIds: ["gone"] };
    expect(derivePersona(author, null, OPTIONS, t)).toMatchObject({
      kind: "author",
      associationId: "gone",
    });
  });
});

describe("filterPersonaOptions", () => {
  it("returns everything for an empty query", () => {
    expect(filterPersonaOptions(OPTIONS, "  ")).toHaveLength(OPTIONS.length);
  });
  it("ignores case and accents", () => {
    const hits = filterPersonaOptions(OPTIONS, "LUCIA");
    expect(hits.map((o) => o.degreeId)).toEqual(["law"]);
  });
  it("needs every word to match", () => {
    expect(filterPersonaOptions(OPTIONS, "ghoul author").map((o) => o.value)).toEqual([
      "author:ghoul",
    ]);
    expect(filterPersonaOptions(OPTIONS, "zzz")).toEqual([]);
  });
});

type Fake = {
  sub?: string;
  row?: PersonaRow;
  error?: { message: string; code?: string };
  throws?: boolean;
};

function fakeClient(opts: Fake) {
  const queries: string[] = [];
  const client: PersonaRowClient = {
    auth: {
      getClaims: async () => {
        if (opts.throws) throw new Error("down");
        return { data: opts.sub ? { claims: { sub: opts.sub } } : null, error: null };
      },
    },
    from: (table) => ({
      select: (columns) => ({
        eq: (column, value) => ({
          maybeSingle: async () => {
            queries.push(`${table}.${columns} ${column}=${value}`);
            return { data: opts.error ? null : (opts.row ?? null), error: opts.error ?? null };
          },
        }),
      }),
    }),
  };
  return { client, queries };
}

async function quiet<T>(fn: () => Promise<T>): Promise<{ value: T; logged: number }> {
  const original = console.error;
  let logged = 0;
  console.error = () => {
    logged += 1;
  };
  try {
    return { value: await fn(), logged };
  } finally {
    console.error = original;
  }
}

describe("readPersonaRow", () => {
  it("reads the caller's own row", async () => {
    const r = { kind: "student", degree_id: "law", association_id: null };
    const { client, queries } = fakeClient({ sub: "u1", row: r });
    expect(await readPersonaRow(client)).toEqual(r);
    expect(queries).toEqual(["demo_personas.kind, degree_id, association_id user_id=u1"]);
  });

  it("skips the query without a session", async () => {
    const { client, queries } = fakeClient({});
    expect(await readPersonaRow(client)).toBeNull();
    expect(queries).toEqual([]);
  });

  it("returns null quietly while the migration is not applied", async () => {
    const { client } = fakeClient({
      sub: "u1",
      error: { message: "Could not find the table", code: "PGRST205" },
    });
    const { value, logged } = await quiet(() => readPersonaRow(client));
    expect(value).toBeNull();
    expect(logged).toBe(0);
  });

  it("returns null on other errors and when auth throws", async () => {
    const failed = fakeClient({ sub: "u1", error: { message: "boom" } });
    expect((await quiet(() => readPersonaRow(failed.client))).value).toBeNull();
    const thrown = fakeClient({ throws: true });
    expect((await quiet(() => readPersonaRow(thrown.client))).value).toBeNull();
  });
});
