import { describe, expect, it } from "vitest";
import { answersFromState, findTodoMarkers, policyActions } from "./program.ts";

describe("findTodoMarkers (apps/api domain/policy-documents.ts TO_COMPLETE)", () => {
  it("lists every marker", () =>
    expect(findTodoMarkers("a [[TO COMPLETE: DPO name]] b [[TO COMPLETE: address]]")).toEqual([
      "DPO name",
      "address",
    ]));
  it("none", () => expect(findTodoMarkers("All done.")).toEqual([]));
});

describe("answersFromState", () => {
  const questions = [
    { id: "children", kind: "yes_no" as const },
    { id: "sdf_notified", kind: "choice" as const },
    { id: "sensitive_data", kind: "multi" as const },
  ];
  it("maps yes_no to booleans, keeps choice and multi values", () =>
    expect(answersFromState(questions, { children: "yes", sdf_notified: "expecting", sensitive_data: ["health"] })).toEqual({
      children: true,
      sdf_notified: "expecting",
      sensitive_data: ["health"],
    }));
  it("unanswered questions are reported", () =>
    expect(() => answersFromState(questions, { children: "no" })).toThrow(/sdf_notified/));
});

describe("policyActions (draft → in_review → approved; approver not a contributor)", () => {
  const me = "u-1";
  it("draft: edit + submit for writers; submit blocked by markers", () => {
    expect(policyActions({ status: "draft", hasMarkers: false, contributors: [me] }, me, { canWrite: true, canApprove: false })).toEqual(["edit", "submit"]);
    expect(policyActions({ status: "draft", hasMarkers: true, contributors: [me] }, me, { canWrite: true, canApprove: false })).toEqual(["edit"]);
  });
  it("in review: DPO who did not contribute approves / rejects", () => {
    expect(policyActions({ status: "in_review", hasMarkers: false, contributors: ["u-2"] }, me, { canWrite: true, canApprove: true })).toEqual(["approve", "reject"]);
    expect(policyActions({ status: "in_review", hasMarkers: false, contributors: [me] }, me, { canWrite: true, canApprove: true })).toEqual([]);
  });
  it("approved / superseded: frozen", () =>
    expect(policyActions({ status: "approved", hasMarkers: false, contributors: [] }, me, { canWrite: true, canApprove: true })).toEqual([]));
});
