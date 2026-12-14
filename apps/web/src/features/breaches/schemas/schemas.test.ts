import { describe, expect, it } from "vitest";
import { BreachListSearch, parseIdList, ReportBreachSchema } from "./index.ts";

describe("BreachListSearch", () => {
  it("junk filters fall back to none", () =>
    expect(BreachListSearch.parse({ status: "nope", severity: 3 })).toEqual({ limit: 100 }));
});

describe("ReportBreachSchema", () => {
  it("awareAt from datetime-local becomes ISO", () => {
    const r = ReportBreachSchema.parse({
      title: "t",
      description: "d",
      severity: "low",
      awareAt: "2026-01-01T10:00",
    });
    expect(r.awareAt).toBe(new Date("2026-01-01T10:00").toISOString());
  });
  it("invalid date refused", () =>
    expect(
      ReportBreachSchema.safeParse({ title: "t", description: "d", severity: "low", awareAt: "x" }).success,
    ).toBe(false));
});

describe("parseIdList", () => {
  it("splits lines and commas, drops blanks", () =>
    expect(parseIdList(" a\n\nb, c ")).toEqual(["a", "b", "c"]));
});
