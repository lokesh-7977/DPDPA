import { describe, expect, it } from "vitest";
import { findingNeedsNote, findingTargets, taskNeedsNote, taskTargets } from "./rules.ts";

describe("taskTargets (apps/api domain/remediation.ts assertTaskTransition)", () => {
  it("todo → in progress / done / won't do (DPO)", () =>
    expect(taskTargets("todo", { canWrite: true, canApprove: true })).toEqual(["in_progress", "done", "wont_do"]));
  it("won't do needs data.approve", () =>
    expect(taskTargets("todo", { canWrite: true, canApprove: false })).toEqual(["in_progress", "done"]));
  it("done and won't do only reopen", () => {
    expect(taskTargets("done", { canWrite: true, canApprove: true })).toEqual(["todo"]);
    expect(taskTargets("wont_do", { canWrite: true, canApprove: true })).toEqual(["todo"]);
  });
  it("read-only: nothing", () => expect(taskTargets("todo", { canWrite: false, canApprove: false })).toEqual([]));
  it("won't do needs a note", () => {
    expect(taskNeedsNote("wont_do")).toBe(true);
    expect(taskNeedsNote("done")).toBe(false);
  });
});

describe("findingTargets (apps/api domain/findings.ts)", () => {
  it("accepted risk / false positive are DPO / admin only", () => {
    expect(findingTargets({ canWrite: true, canApprove: false })).toEqual(["open", "in_progress", "resolved"]);
    expect(findingTargets({ canWrite: true, canApprove: true })).toContain("accepted_risk");
  });
  it("note required for accepted risk / false positive", () => {
    expect(findingNeedsNote("false_positive")).toBe(true);
    expect(findingNeedsNote("resolved")).toBe(false);
  });
});
