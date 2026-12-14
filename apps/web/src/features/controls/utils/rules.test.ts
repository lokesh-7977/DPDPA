import { describe, expect, it } from "vitest";
import { canReview, CadenceSchema, evidenceActions } from "./rules.ts";

const pending = { status: "pending" as const, submittedBy: "u-1" };

describe("evidenceActions (apps/api compliance.service: DPO / admin, not the submitter, decided once)", () => {
  it("DPO decides someone else's pending evidence", () =>
    expect(evidenceActions(pending, "u-2", true)).toEqual(["accept", "reject"]));
  it("submitter cannot decide their own", () => expect(evidenceActions(pending, "u-1", true)).toEqual([]));
  it("without data.approve: nothing", () => expect(evidenceActions(pending, "u-2", false)).toEqual([]));
  it("already decided: nothing", () =>
    expect(evidenceActions({ status: "accepted", submittedBy: "u-1" }, "u-2", true)).toEqual([]));
});

describe("CadenceSchema (review every 7-730 days)", () => {
  it.each([[6, false], [7, true], [730, true], [731, false], [7.5, false]])("%s → %s", (n, ok) =>
    expect(CadenceSchema.safeParse(n).success).toBe(ok));
});

describe("canReview (owner, privacy_officer or org_admin)", () => {
  it("owner", () => expect(canReview({ ownerUserId: "u-1" }, "u-1", false)).toBe(true));
  it("DPO / admin", () => expect(canReview({ ownerUserId: "u-1" }, "u-2", true)).toBe(true));
  it("anyone else", () => expect(canReview({ ownerUserId: null }, "u-2", false)).toBe(false));
});
