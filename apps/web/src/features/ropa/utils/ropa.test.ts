import { describe, expect, it } from "vitest";
import { activityActions, jobPollMs, suggestionLabel } from "./ropa.ts";

describe("activityActions (apps/api domain/ropa.ts assertTransition + statusAfterEdit)", () => {
  const all = { canWrite: true, canApprove: true };
  it("draft: edit, submit, archive", () => expect(activityActions("draft", all)).toEqual(["edit", "submit", "archive"]));
  it("in review: approve / reject (DPO) + archive", () =>
    expect(activityActions("in_review", all)).toEqual(["approve", "reject", "archive"]));
  it("in review, editor: archive only", () =>
    expect(activityActions("in_review", { canWrite: true, canApprove: false })).toEqual(["archive"]));
  it("approved: edit (back to draft) and archive", () => expect(activityActions("approved", all)).toEqual(["edit", "archive"]));
  it("archived: frozen", () => expect(activityActions("archived", all)).toEqual([]));
});

describe("jobPollMs", () => {
  it("polls while queued / running", () => {
    expect(jobPollMs("queued")).toBe(2000);
    expect(jobPollMs("running")).toBe(2000);
  });
  it("stops on succeeded / dead", () => {
    expect(jobPollMs("succeeded")).toBe(false);
    expect(jobPollMs("dead")).toBe(false);
  });
});

describe("suggestionLabel (payload is untyped JSON)", () => {
  it("uses the suggested name", () => expect(suggestionLabel("add_system", { name: "orders-db" })).toBe("Add system: orders-db"));
  it("falls back when the name is missing or not text", () =>
    expect(suggestionLabel("add_recipient", { name: 3 })).toBe("Add recipient"));
});
