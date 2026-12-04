import { describe, expect, it } from "vitest";
import {
  persistActAs,
  toActAsArgs,
  toAssociationArg,
  type ActAsClient,
} from "./act-as";

const IDS = ["ghoul", "ad-monstra"];

describe("toAssociationArg", () => {
  it("maps student to null and known ids to themselves", () => {
    expect(toAssociationArg("student", IDS)).toBeNull();
    expect(toAssociationArg("ghoul", IDS)).toBe("ghoul");
  });
  it("rejects unknown, empty and non-string values", () => {
    for (const v of ["nope", "", undefined, null, 5, {}, "a\nb"]) {
      expect(toAssociationArg(v, IDS)).toBeUndefined();
    }
  });
});

describe("toActAsArgs (Phase 8 personas)", () => {
  const known = { associationIds: IDS, degreeIds: ["law", "computer-engineering"] };
  it("maps student personas to their degree", () => {
    expect(toActAsArgs("student:law", known)).toEqual({ association: null, degree: "law" });
  });
  it("maps author personas and bare Phase 7 ids to the association", () => {
    expect(toActAsArgs("author:ghoul", known)).toEqual({ association: "ghoul", degree: null });
    expect(toActAsArgs("ghoul", known)).toEqual({ association: "ghoul", degree: null });
  });
  it("keeps plain student as the reset", () => {
    expect(toActAsArgs("student", known)).toEqual({ association: null, degree: null });
  });
  it("rejects unknown or malformed values", () => {
    for (const v of [
      "student:nope",
      "student:",
      "author:nope",
      "author:student",
      "author:",
      "law",
      "",
      null,
      42,
    ]) {
      expect(toActAsArgs(v, known)).toBeUndefined();
    }
  });
});

function fake(opts: {
  user?: boolean;
  signInError?: boolean;
  rpcError?: string;
  rpcErrorCode?: string;
  /** Only the Phase 7 act_as(p_association) exists. */
  phase7Only?: boolean;
}) {
  const calls: string[] = [];
  const client: ActAsClient = {
    auth: {
      getUser: async () => ({ data: { user: opts.user ? { id: "u" } : null } }),
      signInAnonymously: async () => {
        calls.push("signIn");
        return opts.signInError
          ? { data: { session: null }, error: { message: "x" } }
          : { data: { session: {} }, error: null };
      },
    },
    rpc: async (_fn, args) => {
      calls.push(
        `rpc:${args.p_association}` +
          ("p_degree" in args ? `:${args.p_degree}` : ""),
      );
      if (opts.phase7Only && "p_degree" in args) {
        return { error: { message: "Could not find the function", code: "PGRST202" } };
      }
      return {
        error: opts.rpcError
          ? { message: opts.rpcError, code: opts.rpcErrorCode }
          : null,
      };
    },
  };
  return { client, calls };
}

describe("persistActAs", () => {
  it("calls act_as with the existing session", async () => {
    const { client, calls } = fake({ user: true });
    expect(await persistActAs(client, "ghoul")).toEqual({ ok: true });
    expect(calls).toEqual(["rpc:ghoul"]);
  });
  it("starts an anonymous session first when there is none", async () => {
    const { client, calls } = fake({});
    expect((await persistActAs(client, null)).ok).toBe(true);
    expect(calls).toEqual(["signIn", "rpc:null"]);
  });
  it("reports no_session when sign-in fails, without calling the rpc", async () => {
    const { client, calls } = fake({ signInError: true });
    const quiet = console.error;
    console.error = () => {};
    const r = await persistActAs(client, "ghoul");
    console.error = quiet;
    expect(r).toMatchObject({ ok: false, code: "no_session" });
    expect(calls).toEqual(["signIn"]);
  });
  it("sends the degree only for a student persona", async () => {
    const { client, calls } = fake({ user: true });
    expect(await persistActAs(client, null, "law")).toEqual({ ok: true });
    await persistActAs(client, null, null);
    expect(calls).toEqual(["rpc:null:law", "rpc:null"]);
  });
  it("maps invalid_input from the database", async () => {
    expect(
      await persistActAs(
        fake({ user: true, rpcError: "invalid_input" }).client,
        "ghoul",
        "law",
      ),
    ).toMatchObject({ ok: false, code: "invalid_input" });
  });
  it("falls back to the Phase 7 call while the persona migration is missing", async () => {
    const { client, calls } = fake({ user: true, phase7Only: true });
    const quiet = console.error;
    console.error = () => {};
    const r = await persistActAs(client, null, "law");
    console.error = quiet;
    expect(r).toEqual({ ok: true });
    expect(calls).toEqual(["rpc:null:law", "rpc:null"]);
  });
  it("maps database errors to typed codes", async () => {
    expect(
      await persistActAs(fake({ user: true, rpcError: "not_found" }).client, "x"),
    ).toMatchObject({ code: "not_found" });
  });
});
