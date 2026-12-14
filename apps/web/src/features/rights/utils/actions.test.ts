import { describe, expect, it } from "vitest";
import { rightsActions } from "./actions.ts";

const dpo = { canWrite: true, canApprove: true };
const editor = { canWrite: true, canApprove: false };
const base = { status: "open" as const, type: "access" as const, principalLinked: true };

describe("rightsActions (mirrors apps/api domain/rights.ts + rights.service.ts)", () => {
  it("open access request, DPO", () =>
    expect(rightsActions(base, dpo)).toEqual(["start", "complete", "reject", "accessPack"]));
  it("editor cannot complete / reject", () =>
    expect(rightsActions(base, editor)).toEqual(["start", "accessPack"]));
  it("in progress: no start", () =>
    expect(rightsActions({ ...base, status: "in_progress" }, dpo)).not.toContain("start"));
  it("erasure needs a linked principal and data.approve", () => {
    const erasure = { ...base, type: "erasure" as const };
    expect(rightsActions(erasure, dpo)).toContain("erase");
    expect(rightsActions({ ...erasure, principalLinked: false }, dpo)).not.toContain("erase");
    expect(rightsActions(erasure, editor)).not.toContain("erase");
  });
  it("correction / nomination by type", () => {
    expect(rightsActions({ ...base, type: "correction" }, editor)).toContain("correct");
    expect(rightsActions({ ...base, type: "nomination" }, editor)).toContain("nominate");
  });
  it("closed requests: nothing", () => {
    expect(rightsActions({ ...base, status: "completed" }, dpo)).toEqual([]);
    expect(rightsActions({ ...base, status: "rejected" }, dpo)).toEqual([]);
    expect(rightsActions({ ...base, status: "pending_verification" }, dpo)).toEqual([]);
  });
  it("read-only role: nothing", () =>
    expect(rightsActions(base, { canWrite: false, canApprove: false })).toEqual([]));
});
