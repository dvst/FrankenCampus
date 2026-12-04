import { describe, expect, it } from "vitest";
import { accountsEnabled } from "./accounts";

describe("accountsEnabled", () => {
  it("defaults to false", () => {
    expect(accountsEnabled({})).toBe(false);
    expect(accountsEnabled({ ENABLE_ACCOUNTS: "" })).toBe(false);
    expect(accountsEnabled({ ENABLE_ACCOUNTS: "false" })).toBe(false);
    expect(accountsEnabled({ ENABLE_ACCOUNTS: "1" })).toBe(false);
  });
  it("is true only for the string true", () => {
    expect(accountsEnabled({ ENABLE_ACCOUNTS: "true" })).toBe(true);
    expect(accountsEnabled({ ENABLE_ACCOUNTS: " TRUE " })).toBe(true);
  });
});
